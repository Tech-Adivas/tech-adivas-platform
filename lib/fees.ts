import {acknowledgementFor, flagIfUnacknowledged} from './policy';
import type {Db} from '@tech-adivas-tass/platform-kit/lib/db-types';
import {notify, recipientsWith} from './notifications';
import {Denied, audit, can, requirePermission, type Actor} from '@tech-adivas-tass/platform-kit/lib/rbac';
import {buildSchedule, checkSchedule, dayStart, type Instalment} from './instalments';
import {institute, instituteGstin} from './institute';
import {rupeesInWords} from './money-words';

/** Largest single fee or invoice, in whole rupees. */
export const MAX_FEE = 10_000_000;
const money = (n: unknown) => typeof n === 'number' && Number.isInteger(n) && n >= 0 && n <= MAX_FEE;

/** Internal fee schedule. Only roles with fees.read. Never reachable by learners, trainers or the public. */
export async function feeSchedule(db: Db, actor: Actor | null) {
  await requirePermission(db, actor, 'fees.read');
  const fees = (await db.prepare('SELECT f.course_id,c.title,f.amount,f.updated FROM course_fees f JOIN courses c ON c.id=f.course_id ORDER BY c.title').all()).results;
  const proposals = (await db.prepare("SELECT p.id,p.course_id,c.title,p.proposed_amount,p.reason,p.proposed_by,p.created FROM fee_proposals p JOIN courses c ON c.id=p.course_id WHERE p.status='pending' ORDER BY p.created").all()).results;
  await audit(db, actor!, 'fees-read', 'schedule');
  return {fees, proposals, me: actor!.id, canApprove: await can(db, actor!, 'fees.approve')};   // the screen shows Approve and Reject only to people who may use them
}

/** Approved fee for one course, for a quotation. Needs fees.read, or the explicit fees.quote grant (counsellors). */
export async function quoteFee(db: Db, actor: Actor | null, courseId: string) {
  if (!actor || !(await can(db, actor, 'fees.quote') || await can(db, actor, 'fees.read'))) throw new Denied(403);
  const row = await db.prepare('SELECT f.course_id,c.title,f.amount FROM course_fees f JOIN courses c ON c.id=f.course_id WHERE f.course_id=?').bind(courseId).first();
  if (!row) throw new Denied(404, 'No approved fee for this course.');
  await audit(db, actor, 'fee-quote', courseId);
  return row;
}

/** Approved fees on course pages are restricted to administrator roles. Other staff, even with a quotation grant, receive no amounts. */
export async function staffFeeNotes(db: Db, actor: Actor | null) {
  if (!actor || !['super_admin', 'finance_admin'].includes(actor.role) || !await can(db, actor, 'fees.read')) return {fees: [] as {course_id: string; amount: number}[]};
  const fees = (await db.prepare('SELECT course_id,amount FROM course_fees').all()).results as {course_id: string; amount: number}[];
  // One audit row per person per ten minutes: every public page view asks for these notes, and a row each time would bury the log.
  if (!await db.prepare("SELECT 1 AS ok FROM audit WHERE actor=? AND action='fee-notes' AND created>?").bind(actor.id, Date.now() - 600_000).first()) await audit(db, actor, 'fee-notes', 'public-pages');
  return {fees};
}

export async function proposeFee(db: Db, actor: Actor | null, courseId: string, amount: unknown, reason: unknown) {
  await requirePermission(db, actor, 'fees.propose');
  if (!money(amount)) throw new Denied(400, 'Enter a whole-rupee amount between 0 and 10,000,000.');
  if (typeof reason !== 'string' || reason.trim().length < 10 || reason.length > 500) throw new Denied(400, 'Give a reason of at least 10 characters.');
  if (!await db.prepare('SELECT id FROM courses WHERE id=?').bind(courseId).first()) throw new Denied(404, 'Course not found.');
  if (await db.prepare("SELECT id FROM fee_proposals WHERE course_id=? AND status='pending'").bind(courseId).first()) throw new Denied(409, 'A proposal for this course is already awaiting approval.');
  const id = crypto.randomUUID();
  await db.prepare('INSERT INTO fee_proposals(id,course_id,proposed_amount,reason,proposed_by,created) VALUES(?,?,?,?,?,?)').bind(id, courseId, amount, reason.trim(), actor!.id, Date.now()).run();
  await audit(db, actor!, 'fee-propose', id);
  await notify(db, await recipientsWith(db, 'fees.approve', {exclude: [actor!.id]}), {kind: 'fee.proposal', title: 'A fee proposal needs your decision', link: '/admin/fees', dedupeKey: `fee-proposal:${id}`});
  return {id};
}

/** Maker-checker: a different authorised person approves or rejects. The database also enforces proposer != decider. */
export async function decideFee(db: Db, actor: Actor | null, proposalId: string, approve: boolean) {
  await requirePermission(db, actor, 'fees.approve');
  const p = await db.prepare('SELECT id,course_id,proposed_amount,proposed_by,status FROM fee_proposals WHERE id=?').bind(proposalId).first<any>();
  if (!p) throw new Denied(404, 'Proposal not found.');
  if (p.status !== 'pending') throw new Denied(409, 'This proposal has already been decided.');
  if (p.proposed_by === actor!.id) throw new Denied(403, 'Another authorised person must approve your proposal.');
  const now = Date.now();
  // The decision and the fee change are one transaction, and the fee is written only from a proposal this very call just decided: if the
  // proposer withdrew, or another approver decided first, the guarded UPDATE matches nothing, the fee is left alone and the caller is told.
  const statements = [db.prepare('UPDATE fee_proposals SET status=?,decided_by=?,decided_at=? WHERE id=? AND status=?').bind(approve ? 'approved' : 'rejected', actor!.id, now, proposalId, 'pending')];
  if (approve) statements.push(db.prepare("INSERT INTO course_fees(course_id,amount,updated_by,updated) SELECT course_id,proposed_amount,?,? FROM fee_proposals WHERE id=? AND status='approved' AND decided_by=? AND decided_at=? ON CONFLICT(course_id) DO UPDATE SET amount=EXCLUDED.amount,updated_by=EXCLUDED.updated_by,updated=EXCLUDED.updated").bind(actor!.id, now, proposalId, actor!.id, now));
  const done = await db.batch(statements) as Array<{meta?: {changes?: number}}>;
  if (done[0]?.meta?.changes === 0) throw new Denied(409, 'This proposal was withdrawn or decided by someone else just now. Nothing was changed.');
  await audit(db, actor!, approve ? 'fee-approve' : 'fee-reject', proposalId);
  await notify(db, [p.proposed_by], {kind: 'fee.decided', title: approve ? 'Your fee proposal was approved' : 'Your fee proposal was rejected', link: '/admin/fees', dedupeKey: `fee-decided:${proposalId}`});
  return {ok: true};
}

/** The proposer takes back their own proposal before anyone decides it. The row is kept as withdrawn. */
export async function withdrawFeeProposal(db: Db, actor: Actor | null, proposalId: string) {
  await requirePermission(db, actor, 'fees.propose');
  const p = await db.prepare('SELECT proposed_by,status FROM fee_proposals WHERE id=?').bind(proposalId).first<any>();
  if (!p) throw new Denied(404, 'Proposal not found.');
  if (p.proposed_by !== actor!.id) throw new Denied(403, 'Only the person who proposed this change can withdraw it.');
  if (p.status !== 'pending') throw new Denied(409, 'This proposal has already been decided.');
  const r = await db.prepare("UPDATE fee_proposals SET status='withdrawn',decided_at=? WHERE id=? AND status='pending' AND proposed_by=?").bind(Date.now(), proposalId, actor!.id).run();
  if (!r.meta.changes) throw new Denied(409, 'This proposal was just decided by someone else.');
  await audit(db, actor!, 'fee-withdraw', proposalId);
  return {ok: true};
}

/** Explicitly lets one counsellor (or other user) read approved fees for quotations. */
export async function grantQuotePermission(db: Db, actor: Actor | null, userId: string) {
  await requirePermission(db, actor, 'permissions.grant');
  const u = await db.prepare('SELECT id,role FROM students WHERE id=? AND active=1').bind(userId).first<any>();
  if (!u || !['counsellor', 'finance_admin'].includes(u.role)) throw new Denied(400, 'Quote access can only be granted to an active counsellor.');
  await db.prepare('INSERT INTO user_permissions(user_id,permission,granted_by,granted) VALUES(?,?,?,?) ON CONFLICT DO NOTHING').bind(userId, 'fees.quote', actor!.id, Date.now()).run();
  await audit(db, actor!, 'permission-grant', userId + ':fees.quote');
  return {ok: true};
}

export async function revokeQuotePermission(db: Db, actor: Actor | null, userId: string) {
  await requirePermission(db, actor, 'permissions.grant');
  await db.prepare('DELETE FROM user_permissions WHERE user_id=? AND permission=?').bind(userId, 'fees.quote').run();
  await audit(db, actor!, 'permission-revoke', userId + ':fees.quote');
  return {ok: true};
}

// ---- Invoices: a learner reads only their own. -------------------------------------------------------------------------
const num = (v: unknown) => Number(v ?? 0);
export const PAYMENT_METHODS = ['cash', 'upi', 'card', 'bank_transfer', 'cheque', 'other'] as const;

/** An invoice with what has been received and returned. balance = still to collect; net = money the institute is holding. */
const withTotals = (r: any) => ({...r, amount: num(r.amount), created: num(r.created), paid: num(r.paid), refunded: num(r.refunded), balance: r.status === 'cancelled' ? 0 : Math.max(0, num(r.amount) - num(r.paid)), net: num(r.paid) - num(r.refunded)});
const INVOICE_COLS = 'i.id,i.invoice_no,i.gst_percent,i.base_amount,i.gst_amount,i.tax_mode,i.student_id,i.course_id,c.title,i.amount,i.list_amount,i.status,i.created,i.void_reason,t.paid,t.refunded';
const INVOICE_FROM = 'FROM invoices i JOIN courses c ON c.id=i.course_id JOIN invoice_totals t ON t.invoice_id=i.id';

const scheduleOf = async (db: Db, ids: string[]) => {
  if (!ids.length) return new Map<string, any[]>();
  const rows = (await db.prepare('SELECT invoice_id,seq,due_on,amount,paid_amount FROM invoice_instalment_status WHERE invoice_id = ANY(?::text[]) ORDER BY invoice_id,seq').bind(ids).all<any>()).results;
  const out = new Map<string, any[]>();
  for (const r of rows) { const a = out.get(r.invoice_id) ?? []; a.push({seq: Number(r.seq), due_on: num(r.due_on), amount: num(r.amount), paid: num(r.paid_amount), balance: num(r.amount) - num(r.paid_amount)}); out.set(r.invoice_id, a); }
  return out;
};

export async function myInvoices(db: Db, actor: Actor | null) {
  if (!actor) throw new Denied(403, 'Sign in to continue.');
  const list = (await db.prepare(`SELECT ${INVOICE_COLS} ${INVOICE_FROM} WHERE i.student_id=? ORDER BY i.created DESC`).bind(actor.id).all()).results.map(withTotals), sched = await scheduleOf(db, list.map((r: any) => r.id));
  return list.map((r: any) => ({...r, instalments: sched.get(r.id) ?? []}));
}

export async function getInvoice(db: Db, actor: Actor | null, id: string) {
  if (!actor) throw new Denied(403, 'Sign in to continue.');
  const row = await db.prepare(`SELECT ${INVOICE_COLS},s.name AS learner,s.email AS learner_email ${INVOICE_FROM} JOIN students s ON s.id=i.student_id WHERE i.id=?`).bind(id).first<any>();
  // Same answer for "missing" and "not yours", so invoice ids cannot be probed.
  const staff = !!row && row.student_id !== actor.id && await can(db, actor, 'invoices.read_all');
  if (!row || (row.student_id !== actor.id && !staff)) throw new Denied(404, 'Invoice not found.');
  if (staff) await audit(db, actor, 'invoice-read', id);
  const payments = (await db.prepare('SELECT p.id,p.kind,p.amount,p.method,p.reference,p.note,p.received_on,p.receipt_no,p.created,s.name AS recorded_by FROM invoice_payments p JOIN students s ON s.id=p.recorded_by WHERE p.invoice_id=? ORDER BY p.created,p.receipt_no').bind(id).all<any>()).results
    .map(p => ({...p, amount: num(p.amount), received_on: num(p.received_on), created: num(p.created), recorded_by: staff ? p.recorded_by : undefined}));
  const instalments = (await scheduleOf(db, [id])).get(id) ?? [];
  const concessions = staff ? (await db.prepare('SELECT c.id,c.kind,c.amount,c.reason,c.status,c.created,c.decided_at,c.requested_by AS requested_by_id,r.name AS requested_by,d.name AS decided_by FROM invoice_concessions c JOIN students r ON r.id=c.requested_by LEFT JOIN students d ON d.id=c.decided_by WHERE c.invoice_id=? ORDER BY c.created').bind(id).all<any>()).results.map(c => ({...c, amount: num(c.amount), created: num(c.created), decided_at: c.decided_at == null ? null : num(c.decided_at)})) : [];
  return {...withTotals(row), ...(staff ? {} : {learner: undefined, learner_email: undefined}), list_amount: num(row.list_amount ?? row.amount), me: actor.id, institute: {gstin: process.env.INSTITUTE_GSTIN || ''}, payments, instalments, concessions};
}

export type InvoiceOptions = {planId?: string; startOn?: unknown; dueOn?: unknown; instalments?: unknown; gstPercent?: unknown; taxMode?: unknown; split?: unknown};
/** GST is worked out in whole rupees. Inclusive: the amount entered is what the learner pays. Exclusive: GST is added to the amount entered. The stored amount is always the total payable. */
export function taxSplit(entered: number, percent: number, mode: 'none' | 'inclusive' | 'exclusive') {
  if (mode === 'none' || percent === 0) return {total: entered, base: entered, gst: 0};
  if (mode === 'exclusive') { const gst = Math.round(entered * percent / 100); return {total: entered + gst, base: entered, gst}; }
  const base = Math.round(entered * 100 / (100 + percent)); return {total: entered, base, gst: entered - base};
}
/**
 * Raises an invoice. With a plan, the schedule follows the plan (down payment, number of instalments, days between); with a written list of instalments, that list is used;
 * otherwise the whole amount is due on one day (dueOn, or today).
 */
export async function createInvoice(db: Db, actor: Actor | null, studentId: string, courseId: string, amount: unknown, email = '', opts: InvoiceOptions = {}) {
  await requirePermission(db, actor, 'invoices.write');
  if (typeof amount !== 'number' || !Number.isInteger(amount) || amount <= 0 || amount > MAX_FEE) throw new Denied(400, 'Enter a valid amount (a whole number up to 10,000,000).');
  const s = studentId
    ? await db.prepare("SELECT id FROM students WHERE id=? AND role='learner' AND active=1").bind(studentId).first<{id: string}>()
    : await db.prepare("SELECT id FROM students WHERE lower(email)=lower(?) AND role='learner' AND active=1").bind(email).first<{id: string}>();
  if (!s || !await db.prepare('SELECT id FROM courses WHERE id=?').bind(courseId).first()) throw new Denied(404, 'Learner or course not found.');
  studentId = s.id;
  const pct = opts.gstPercent === undefined || opts.gstPercent === '' || opts.gstPercent === null ? 0 : Number(opts.gstPercent), mode = pct > 0 ? (opts.taxMode === 'exclusive' ? 'exclusive' : 'inclusive') : 'none';
  if (!Number.isInteger(pct) || pct < 0 || pct > 28) throw new Denied(400, 'Enter a GST rate from 0 to 28 whole percent.');
  const entered: number = amount, tax = taxSplit(entered, pct, mode);
  if (tax.total > MAX_FEE) throw new Denied(400, 'The total with GST is above the largest invoice allowed.');
  const total = tax.total;
  const now = Date.now(), start = dayStart(opts.startOn ?? opts.dueOn ?? now);
  if (start === null) throw new Denied(400, 'Enter a valid start date.');
  let schedule: Instalment[], planId: string | null = null;
  try {
    if (opts.planId) {
      const p = await db.prepare("SELECT id,course_id,instalments,down_payment_percent,interval_days,valid_from,valid_to,status FROM instalment_plans WHERE id=?").bind(opts.planId).first<any>();
      if (!p || p.status !== 'approved') throw new Denied(409, 'Choose an approved instalment plan.');
      if (p.course_id && p.course_id !== courseId) throw new Denied(409, 'This plan is for a different course.');
      if ((p.valid_from != null && now < Number(p.valid_from)) || (p.valid_to != null && now > Number(p.valid_to))) throw new Denied(409, 'This plan is not valid today.');
      planId = p.id; schedule = buildSchedule(total, {instalments: Number(p.instalments), down_payment_percent: Number(p.down_payment_percent), interval_days: Number(p.interval_days)}, start);
    } else if (opts.split && typeof opts.split === 'object') {
      const sp = opts.split as {count?: unknown; intervalDays?: unknown; downPercent?: unknown}, count = Number(sp.count), every = Number(sp.intervalDays ?? 30), down = Number(sp.downPercent ?? 0);
      if (!Number.isInteger(count) || count < 2 || count > 60 || !Number.isInteger(every) || every < 1 || every > 180 || !Number.isInteger(down) || down < 0 || down > 90) throw new Denied(400, 'Choose 2 to 60 instalments, 1 to 180 days apart, with a down payment of 0 to 90 percent.');
      schedule = buildSchedule(total, {instalments: count, down_payment_percent: down, interval_days: every}, start);
    } else if (opts.instalments !== undefined) schedule = checkSchedule(total, opts.instalments);
    else schedule = [{due_on: start, amount: total}];
  } catch (e) { if (e instanceof RangeError) throw new Denied(400, e.message); throw e; }
  const id = crypto.randomUUID();
  // One statement checks for an open invoice and inserts, so two simultaneous requests cannot both pass the check; the instalments are written only if it was inserted.
  const done = await db.batch([
    db.prepare("INSERT INTO invoices(id,student_id,course_id,amount,list_amount,base_amount,gst_percent,gst_amount,tax_mode,plan_id,created_by,created) SELECT ?,?,?,?,?,?,?,?,?,?,?,? WHERE NOT EXISTS (SELECT 1 FROM invoices WHERE student_id=? AND course_id=? AND status='due')")
      .bind(id, studentId, courseId, total, total, tax.base, pct, tax.gst, mode, planId, actor!.id, now, studentId, courseId),
    ...schedule.map((x, k) => db.prepare('INSERT INTO invoice_instalments(id,invoice_id,seq,due_on,amount) SELECT ?,?,?,?,? WHERE EXISTS (SELECT 1 FROM invoices WHERE id=?)').bind(crypto.randomUUID(), id, k + 1, x.due_on, x.amount, id)),
  ]) as Array<{meta?: {changes?: number}}>;
  if (!done[0]?.meta?.changes) throw new Denied(409, 'This learner already has an unpaid invoice for this course.');
  const fee = await db.prepare('SELECT amount FROM course_fees WHERE course_id=?').bind(courseId).first<any>();
  await audit(db, actor!, 'invoice-create', id, {student: studentId, course: courseId, amount: total, courseFee: fee ? num(fee.amount) : null, gst: {percent: pct, mode, base: tax.base, gst: tax.gst}, plan: planId, instalments: schedule.length});
  const no = await db.prepare('SELECT invoice_no FROM invoices WHERE id=?').bind(id).first<any>();
  return {id, invoiceNo: no?.invoice_no as string, instalments: schedule.length};
}

type MoneyInput = {amount?: unknown; method?: unknown; reference?: unknown; note?: unknown; receivedOn?: unknown};
const RECEIPT_CHARS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const receiptNo = (now: number) => { const d = new Date(now + 19_800_000).toISOString().slice(0, 10).replace(/-/g, ''); const r = crypto.getRandomValues(new Uint8Array(5)); return `RC-${d}-${[...r].map(b => RECEIPT_CHARS[b % RECEIPT_CHARS.length]).join('')}`; };

function cleanMoney(i: MoneyInput, now: number, noteMin: number) {
  const amount = i.amount, method = String(i.method ?? ''), reference = typeof i.reference === 'string' ? i.reference.trim().slice(0, 60) : '', note = typeof i.note === 'string' ? i.note.trim().slice(0, 300) : '';
  if (typeof amount !== 'number' || !Number.isInteger(amount) || amount <= 0 || amount > MAX_FEE) throw new Denied(400, 'Enter a whole-rupee amount greater than zero.');
  if (!(PAYMENT_METHODS as readonly string[]).includes(method)) throw new Denied(400, 'Choose how the money was paid.');
  if (note.length < noteMin) throw new Denied(400, noteMin ? `Give a reason (at least ${noteMin} characters).` : 'Note is too short.');
  const receivedOn = i.receivedOn === undefined || i.receivedOn === '' || i.receivedOn === null ? now : Number(i.receivedOn);
  if (!Number.isFinite(receivedOn) || receivedOn > now + 24 * 3600_000 || receivedOn < Date.UTC(2020, 0, 1)) throw new Denied(400, 'Enter a valid date (not in the future).');
  return {amount, method, reference, note, receivedOn};
}

const isDuplicate = (e: unknown) => (e as {code?: string})?.code === '23505' && /reference/.test(String((e as Error).message));

/**
 * Records money received against an invoice (the whole amount or a part). The row is inserted only while the amount still fits the unpaid balance,
 * and the invoice becomes 'paid' in the same transaction once the balance reaches zero, so two people recording at once cannot overpay it.
 */
export async function recordPayment(db: Db, actor: Actor | null, invoiceId: string, input: MoneyInput, now = Date.now()) {
  await requirePermission(db, actor, 'invoices.write');
  const v = cleanMoney(input, now, 0);
  const inv = await db.prepare('SELECT status,amount,student_id FROM invoices WHERE id=?').bind(invoiceId).first<any>();
  if (!inv) throw new Denied(404, 'Invoice not found.');
  if (inv.status === 'cancelled') throw new Denied(409, 'This invoice was cancelled; money cannot be recorded against it.');
  if (inv.status === 'paid') throw new Denied(409, 'This invoice is already paid in full.');
  const id = crypto.randomUUID(), receipt = receiptNo(now);
  let done: Array<{meta?: {changes?: number}}>;
  try {
    done = await db.batch([
      db.prepare(`INSERT INTO invoice_payments(id,invoice_id,kind,amount,method,reference,note,received_on,receipt_no,recorded_by,created)
        SELECT ?,i.id,'payment',?,?,?,?,?,?,?,? FROM invoices i JOIN invoice_totals t ON t.invoice_id=i.id WHERE i.id=? AND i.status='due' AND ? <= i.amount - t.paid`)
        .bind(id, v.amount, v.method, v.reference, v.note, v.receivedOn, receipt, actor!.id, now, invoiceId, v.amount),
      db.prepare("UPDATE invoices SET status='paid' WHERE id=? AND status='due' AND amount <= (SELECT paid FROM invoice_totals WHERE invoice_id=?)").bind(invoiceId, invoiceId),
      ...(v.method === 'cheque' ? [db.prepare("INSERT INTO payment_clearances(payment_id,status,created) SELECT ?,'pending',? WHERE EXISTS (SELECT 1 FROM invoice_payments WHERE id=?)").bind(id, now, id)] : []),
    ]) as typeof done;
  } catch (e) { if (isDuplicate(e)) throw new Denied(409, 'This reference was already recorded for this invoice.'); throw e; }
  if (done[0]?.meta?.changes === 0) {
    const t = await db.prepare('SELECT i.status,i.amount,t.paid FROM invoices i JOIN invoice_totals t ON t.invoice_id=i.id WHERE i.id=?').bind(invoiceId).first<any>();
    throw new Denied(409, t?.status === 'due' ? `That is more than the balance. Still to collect: ₹${(num(t.amount) - num(t.paid)).toLocaleString('en-IN')}.` : 'This invoice changed while you were recording. Open it again and check.');
  }
  const after = await db.prepare('SELECT i.status,i.amount,t.paid FROM invoices i JOIN invoice_totals t ON t.invoice_id=i.id WHERE i.id=?').bind(invoiceId).first<any>();
  await audit(db, actor!, 'payment-record', invoiceId, {payment: id, receipt, amount: v.amount, method: v.method, reference: v.reference, balanceAfter: Math.max(0, num(after.amount) - num(after.paid)), status: after.status});
  await flagIfUnacknowledged(db, invoiceId, now).catch(() => false);   // a payment is never held back for a missing acknowledgement: it is flagged for follow-up
  await notify(db, [inv.student_id], {kind: 'fees.receipt', title: `Payment received: ₹${v.amount.toLocaleString('en-IN')}`, body: `Receipt ${receipt}${v.method === 'cheque' ? '. The cheque is subject to clearance.' : ''} Balance to pay: ₹${Math.max(0, num(after.amount) - num(after.paid)).toLocaleString('en-IN')}.`, link: '/learn/fees', dedupeKey: `receipt:${id}`}, now);
  return {id, receiptNo: receipt, status: after.status as string, balance: Math.max(0, num(after.amount) - num(after.paid))};
}

/** Largest refund that is posted straight away; above it a different Finance approver must approve. */
export const REFUND_LIMIT = 5000;
/** Writes one refund row (only while it fits what was received and not yet returned) and cancels a fully refunded paid invoice. Used by recordRefund and by an approved request. */
async function postRefund(db: Db, byUser: string, invoiceId: string, v: {amount: number; method: string; reference: string; note: string; receivedOn: number}, now: number) {
  const id = crypto.randomUUID(), receipt = receiptNo(now).replace('RC-', 'RF-');
  let done: Array<{meta?: {changes?: number}}>;
  try {
    done = await db.batch([
      db.prepare(`INSERT INTO invoice_payments(id,invoice_id,kind,amount,method,reference,note,received_on,receipt_no,recorded_by,created)
        SELECT ?,i.id,'refund',?,?,?,?,?,?,?,? FROM invoices i JOIN invoice_totals t ON t.invoice_id=i.id WHERE i.id=? AND ? <= t.paid - t.refunded`)
        .bind(id, v.amount, v.method, v.reference, v.note, v.receivedOn, receipt, byUser, now, invoiceId, v.amount),
      db.prepare("UPDATE invoices SET status='cancelled',void_reason='Fully refunded',voided_by=?,voided_at=? WHERE id=? AND status='paid' AND (SELECT paid FROM invoice_totals WHERE invoice_id=?) <= (SELECT refunded FROM invoice_totals WHERE invoice_id=?)").bind(byUser, now, invoiceId, invoiceId, invoiceId),
    ]) as typeof done;
  } catch (e) { if (isDuplicate(e)) throw new Denied(409, 'This reference was already recorded for this invoice.'); throw e; }
  if (done[0]?.meta?.changes === 0) {
    const t = await db.prepare('SELECT t.paid,t.refunded FROM invoice_totals t WHERE t.invoice_id=?').bind(invoiceId).first<any>();
    throw new Denied(409, `You can refund at most ₹${Math.max(0, num(t?.paid) - num(t?.refunded)).toLocaleString('en-IN')} (received minus already refunded).`);
  }
  const after = await db.prepare('SELECT status FROM invoices WHERE id=?').bind(invoiceId).first<any>();
  return {id, receipt, status: after.status as string};
}

/**
 * Returns money to the learner. Only what was actually received (and not yet returned) can be refunded; a reason is required. A fully refunded paid invoice is cancelled.
 * Up to REFUND_LIMIT it is posted at once; above it, it waits for a different Finance approver (decideRefund).
 */
export async function recordRefund(db: Db, actor: Actor | null, invoiceId: string, input: MoneyInput, now = Date.now()) {
  await requirePermission(db, actor, 'invoices.write');
  const v = cleanMoney(input, now, 10);
  if (!await db.prepare('SELECT 1 AS ok FROM invoices WHERE id=?').bind(invoiceId).first()) throw new Denied(404, 'Invoice not found.');
  // The limit is on what is returned in total for the invoice, not on each refund: five refunds of ₹5,000 are a ₹25,000 refund and need the second approver like any other.
  const refundedSoFar = num((await db.prepare('SELECT t.refunded FROM invoice_totals t WHERE t.invoice_id=?').bind(invoiceId).first<any>())?.refunded);
  if (refundedSoFar + v.amount <= REFUND_LIMIT) {
    const r = await postRefund(db, actor!.id, invoiceId, v, now);
    await audit(db, actor!, 'payment-refund', invoiceId, {refund: r.id, receipt: r.receipt, amount: v.amount, method: v.method, reference: v.reference, reason: v.note, status: r.status});
    return {id: r.id, receiptNo: r.receipt, status: r.status};
  }
  const t = await db.prepare('SELECT t.paid,t.refunded FROM invoice_totals t WHERE t.invoice_id=?').bind(invoiceId).first<any>();
  if (v.amount > num(t?.paid) - num(t?.refunded)) throw new Denied(409, `You can refund at most ₹${Math.max(0, num(t?.paid) - num(t?.refunded)).toLocaleString('en-IN')} (received minus already refunded).`);
  if (await db.prepare("SELECT 1 AS ok FROM invoice_refund_requests WHERE invoice_id=? AND status='pending'").bind(invoiceId).first()) throw new Denied(409, 'A refund for this invoice is already waiting for approval.');
  const id = crypto.randomUUID();
  await db.prepare("INSERT INTO invoice_refund_requests(id,invoice_id,amount,method,reference,note,received_on,status,requested_by,created) VALUES(?,?,?,?,?,?,?,'pending',?,?)").bind(id, invoiceId, v.amount, v.method, v.reference, v.note, v.receivedOn, actor!.id, now).run();
  await audit(db, actor!, 'refund-request', invoiceId, {request: id, amount: v.amount, reason: v.note});
  await notify(db, await recipientsWith(db, 'fees.approve', {exclude: [actor!.id]}), {kind: 'fees.refund', title: `A refund of ₹${v.amount.toLocaleString('en-IN')} needs your approval`, link: '/admin/invoices', dedupeKey: `refund:${id}`}, now);
  return {id, status: 'pending' as const};
}

/** A different Finance approver approves (the refund is posted now) or rejects a pending refund. */
export async function decideRefund(db: Db, actor: Actor | null, requestId: string, approve: boolean, now = Date.now()) {
  await requirePermission(db, actor, 'fees.approve');
  const q = await db.prepare('SELECT * FROM invoice_refund_requests WHERE id=?').bind(requestId).first<any>();
  if (!q) throw new Denied(404, 'Refund request not found.');
  if (q.status !== 'pending') throw new Denied(409, 'This refund has already been decided.');
  if (q.requested_by === actor!.id) throw new Denied(403, 'You cannot decide a refund you asked for.');
  let receipt = '';
  if (approve) {
    const r = await postRefund(db, q.requested_by, q.invoice_id, {amount: num(q.amount), method: q.method, reference: q.reference, note: q.note, receivedOn: num(q.received_on)}, now);
    receipt = r.receipt;
  }
  await db.prepare("UPDATE invoice_refund_requests SET status=?,decided_by=?,decided_at=? WHERE id=? AND status='pending'").bind(approve ? 'approved' : 'rejected', actor!.id, now, requestId).run();
  await audit(db, actor!, approve ? 'refund-approve' : 'refund-reject', q.invoice_id, {request: requestId, amount: num(q.amount), receipt});
  await notify(db, [q.requested_by], {kind: 'fees.refund', title: `Your refund of ₹${num(q.amount).toLocaleString('en-IN')} was ${approve ? 'approved and recorded' : 'rejected'}`, link: '/admin/invoices', dedupeKey: `refund-decided:${requestId}`}, now);
  return {ok: true, receiptNo: receipt || undefined};
}

export async function pendingRefunds(db: Db, actor: Actor | null) {
  await requirePermission(db, actor, 'fees.approve');
  return (await db.prepare("SELECT q.id,q.invoice_id,i.invoice_no,q.amount,q.note,q.created,r.name AS requested_by,q.requested_by AS requested_by_id,s.name AS learner,c.title AS course FROM invoice_refund_requests q JOIN invoices i ON i.id=q.invoice_id JOIN students r ON r.id=q.requested_by JOIN students s ON s.id=i.student_id JOIN courses c ON c.id=i.course_id WHERE q.status='pending' ORDER BY q.created").all<any>()).results
    .map(x => ({...x, amount: num(x.amount), created: num(x.created)}));
}

/** Cancels an unpaid invoice (a wrong amount, a duplicate, a withdrawn learner). Refuses while money is held: refund first. */
export async function voidInvoice(db: Db, actor: Actor | null, invoiceId: string, reason: unknown, now = Date.now()) {
  await requirePermission(db, actor, 'invoices.write');
  const why = typeof reason === 'string' ? reason.trim().slice(0, 300) : '';
  if (why.length < 10) throw new Denied(400, 'Give a reason (at least 10 characters).');
  const inv = await db.prepare('SELECT status FROM invoices WHERE id=?').bind(invoiceId).first<any>();
  if (!inv) throw new Denied(404, 'Invoice not found.');
  if (inv.status === 'cancelled') throw new Denied(409, 'This invoice is already cancelled.');
  const r = await db.prepare("UPDATE invoices SET status='cancelled',void_reason=?,voided_by=?,voided_at=? WHERE id=? AND status='due' AND (SELECT paid - refunded FROM invoice_totals WHERE invoice_id=?) = 0").bind(why, actor!.id, now, invoiceId, invoiceId).run();
  if (!r.meta.changes) throw new Denied(409, inv.status === 'paid' ? 'A paid invoice cannot be cancelled. Refund the full amount instead and it is cancelled automatically.' : 'Money has been received on this invoice. Refund it first, then cancel.');
  await audit(db, actor!, 'invoice-void', invoiceId, {reason: why});
  return {ok: true};
}


// ---- instalments, dues and concessions ---------------------------------------------------------------------------------
const DAY = 86_400_000, IST = 19_800_000;
const todayStart = (now: number) => Math.floor((now + IST) / DAY) * DAY - IST;
/** Concessions up to this many rupees are applied by the person who raises them; anything above needs a different approver (also enforced by the database). */
export const CONCESSION_LIMIT = 5000;
const dbError = (e: unknown): never => {
  const m = e instanceof Error ? e.message : '';
  const map: Record<string, string> = {invoice_missing: 'Invoice not found.', invoice_not_open: 'Only an unpaid invoice can be changed.', schedule_total: 'The instalments must add up to the rest of the amount to be collected.',
    concession_missing: 'Concession not found.', concession_decided: 'This concession has already been decided.', concession_too_large: 'A concession cannot take the amount below what has already been received.'};
  const key = Object.keys(map).find(k => m.includes(k));
  if (key) throw new Denied(key === 'invoice_missing' || key === 'concession_missing' ? 404 : 409, map[key]);
  if (m.includes('concession_limit_check') || m.includes('concession_rejection_check')) throw new Denied(409, 'A different person must decide this concession.');
  throw e;
};

/** Changes the unpaid part of an invoice's schedule (new dates or amounts). Fully paid instalments are kept as they are. A reason is required and kept in the history. */
export async function replanInvoice(db: Db, actor: Actor | null, invoiceId: string, items: unknown, reason: unknown) {
  await requirePermission(db, actor, 'invoices.write');
  const why = typeof reason === 'string' ? reason.trim().slice(0, 300) : '';
  if (why.length < 10) throw new Denied(400, 'Give a reason (at least 10 characters).');
  const inv = await db.prepare('SELECT amount,status FROM invoices WHERE id=?').bind(invoiceId).first<any>();
  if (!inv) throw new Denied(404, 'Invoice not found.');
  const before = (await scheduleOf(db, [invoiceId])).get(invoiceId) ?? [];
  const lockedTotal = before.filter(x => x.balance === 0).reduce((a, x) => a + x.amount, 0);
  let list: Instalment[];
  try { list = checkSchedule(num(inv.amount) - lockedTotal, items); } catch (e) { if (e instanceof RangeError) throw new Denied(400, e.message); throw e; }
  try { await db.prepare('SELECT invoice_replan(?,?::jsonb) AS ok').bind(invoiceId, JSON.stringify(list)).first(); } catch (e) { dbError(e); }
  await audit(db, actor!, 'invoice-replan', invoiceId, {reason: why, before, after: list});
  return {ok: true};
}

/** Instalments still to collect, with who owes them. filter: overdue | today | week | all. Staff with invoice access only. */
export async function instalmentDues(db: Db, actor: Actor | null, filter: string = 'all', now = Date.now()) {
  await requirePermission(db, actor, 'invoices.read_all');
  const t = todayStart(now), where = filter === 'overdue' ? 'x.due_on < ?' : filter === 'today' ? 'x.due_on >= ? AND x.due_on < ?' : filter === 'week' ? 'x.due_on < ?' : 'x.due_on < ?';
  const args = filter === 'today' ? [t, t + DAY] : filter === 'week' ? [t + 8 * DAY] : filter === 'overdue' ? [t] : [t + 3650 * DAY];
  const rows = (await db.prepare(`SELECT x.invoice_id,x.seq,x.due_on,x.amount,x.paid_amount,s.name AS learner,s.email AS learner_email,c.title AS course
    FROM invoice_instalment_status x JOIN invoices i ON i.id=x.invoice_id AND i.status='due' JOIN students s ON s.id=i.student_id JOIN courses c ON c.id=i.course_id
    WHERE x.paid_amount < x.amount AND ${where} ORDER BY x.due_on,s.name LIMIT 500`).bind(...args).all<any>()).results;
  const list = rows.map(r => ({invoice_id: r.invoice_id, seq: Number(r.seq), due_on: num(r.due_on), amount: num(r.amount), paid: num(r.paid_amount), balance: num(r.amount) - num(r.paid_amount), learner: r.learner, learner_email: r.learner_email, course: r.course, days_overdue: Math.max(0, Math.floor((t - num(r.due_on)) / DAY))}));
  await audit(db, actor!, 'dues-read', filter);
  return {filter, total: list.reduce((a, r) => a + r.balance, 0), overdue: list.filter(r => r.days_overdue > 0).reduce((a, r) => a + r.balance, 0), rows: list};
}

/**
 * Asks for a reduction on an unpaid invoice, from an approved offer or by hand with a reason. Up to the limit it is applied at once; above it, a different Finance approver must approve.
 */
export async function requestConcession(db: Db, actor: Actor | null, invoiceId: string, input: {amount?: unknown; reason?: unknown; offerId?: unknown}, now = Date.now()) {
  await requirePermission(db, actor, 'invoices.write');
  const inv = await db.prepare('SELECT status,course_id,amount FROM invoices WHERE id=?').bind(invoiceId).first<any>();
  if (!inv) throw new Denied(404, 'Invoice not found.');
  if (inv.status !== 'due') throw new Denied(409, 'Only an unpaid invoice can take a concession.');
  const reason = typeof input.reason === 'string' ? input.reason.trim().slice(0, 300) : '';
  let amount = input.amount, kind: 'offer' | 'manual' = 'manual', offerId: string | null = null;
  if (typeof input.offerId === 'string' && input.offerId) {
    const o = await db.prepare("SELECT id,discount_amount,course_ids,valid_from,valid_to,status,stackable,quantity FROM offers WHERE id=?").bind(input.offerId).first<any>();
    if (!o || o.status !== 'approved' || o.discount_amount == null) throw new Denied(409, 'Choose an approved offer that gives a discount amount.');
    if ((o.valid_from != null && now < Number(o.valid_from)) || (o.valid_to != null && now > Number(o.valid_to))) throw new Denied(409, 'This offer is not valid today.');
    if (String(o.course_ids || '').trim() && !String(o.course_ids).split(',').map((x: string) => x.trim()).includes(inv.course_id)) throw new Denied(409, 'This offer does not apply to this course.');
    if (!o.stackable && await db.prepare("SELECT 1 AS ok FROM invoice_concessions WHERE invoice_id=? AND status<>'rejected'").bind(invoiceId).first()) throw new Denied(409, 'This offer cannot be combined with another concession.');
    if (o.quantity != null && Number((await db.prepare("SELECT count(*)::int AS n FROM invoice_concessions WHERE offer_id=? AND status<>'rejected'").bind(o.id).first<any>()).n) >= Number(o.quantity)) throw new Denied(409, 'This offer has been used the full number of times.');
    amount = Number(o.discount_amount); kind = 'offer'; offerId = o.id;
  }
  if (typeof amount !== 'number' || !Number.isInteger(amount) || amount <= 0 || amount > MAX_FEE) throw new Denied(400, 'Enter a whole-rupee concession greater than zero.');
  if (kind === 'manual' && reason.length < 10) throw new Denied(400, 'Give a reason (at least 10 characters).');
  // Checked when it is asked for (the database repeats it when it is applied), so a request that could never be applied is refused at once instead of waiting for an approver.
  const received = num((await db.prepare('SELECT t.paid,t.refunded FROM invoice_totals t WHERE t.invoice_id=?').bind(invoiceId).first<any>())?.paid);
  if (num(inv.amount) - amount < received) throw new Denied(409, 'A concession cannot take the amount below what has already been received.');
  const id = crypto.randomUUID();
  await db.prepare("INSERT INTO invoice_concessions(id,invoice_id,kind,offer_id,amount,reason,status,requested_by,created) VALUES(?,?,?,?,?,?,'pending',?,?)").bind(id, invoiceId, kind, offerId, amount, reason || 'Approved offer', actor!.id, now).run();
  // Likewise for concessions: the limit applies to everything already given or waiting on this invoice plus this one.
  const givenSoFar = num((await db.prepare("SELECT coalesce(sum(amount),0) AS n FROM invoice_concessions WHERE invoice_id=? AND status<>'rejected' AND id<>?").bind(invoiceId, id).first<any>())?.n);
  if (givenSoFar + amount <= CONCESSION_LIMIT) {
    try { await db.prepare('SELECT invoice_apply_concession(?,?) AS ok').bind(id, actor!.id).first(); }
    catch (e) { await db.prepare("DELETE FROM invoice_concessions WHERE id=? AND status='pending'").bind(id).run(); dbError(e); }
    await audit(db, actor!, 'concession-apply', invoiceId, {concession: id, amount, kind, reason});
    return {id, status: 'applied' as const};
  }
  await audit(db, actor!, 'concession-request', invoiceId, {concession: id, amount, kind, reason});
  await notify(db, await recipientsWith(db, 'fees.approve', {exclude: [actor!.id]}), {kind: 'fees.concession', title: `A concession of ₹${amount.toLocaleString('en-IN')} needs your approval`, link: '/admin/invoices', dedupeKey: `concession:${id}`}, now);
  return {id, status: 'pending' as const};
}

/** A different Finance approver approves or rejects a pending concession (maker-checker; the database repeats the rule). */
export async function decideConcession(db: Db, actor: Actor | null, concessionId: string, approve: boolean, now = Date.now()) {
  await requirePermission(db, actor, 'fees.approve');
  const c = await db.prepare('SELECT id,invoice_id,amount,status,requested_by FROM invoice_concessions WHERE id=?').bind(concessionId).first<any>();
  if (!c) throw new Denied(404, 'Concession not found.');
  if (c.status !== 'pending') throw new Denied(409, 'This concession has already been decided.');
  if (c.requested_by === actor!.id) throw new Denied(403, 'You cannot decide a concession you asked for.');
  try {
    if (approve) await db.prepare('SELECT invoice_apply_concession(?,?) AS ok').bind(concessionId, actor!.id).first();
    else await db.prepare("UPDATE invoice_concessions SET status='rejected',decided_by=?,decided_at=? WHERE id=? AND status='pending'").bind(actor!.id, now, concessionId).run();
  } catch (e) { dbError(e); }
  await audit(db, actor!, approve ? 'concession-approve' : 'concession-reject', c.invoice_id, {concession: concessionId, amount: num(c.amount)});
  await notify(db, [c.requested_by], {kind: 'fees.concession', title: `Your concession of ₹${num(c.amount).toLocaleString('en-IN')} was ${approve ? 'approved' : 'rejected'}`, link: '/admin/invoices', dedupeKey: `concession-decided:${concessionId}`}, now);
  return {ok: true};
}

/** Concessions waiting for a decision, for the Finance approvers. */
export async function pendingConcessions(db: Db, actor: Actor | null) {
  await requirePermission(db, actor, 'fees.approve');
  return (await db.prepare("SELECT c.id,c.invoice_id,c.kind,c.amount,c.reason,c.created,r.name AS requested_by,r.id AS requested_by_id,s.name AS learner,co.title AS course FROM invoice_concessions c JOIN students r ON r.id=c.requested_by JOIN invoices i ON i.id=c.invoice_id JOIN students s ON s.id=i.student_id JOIN courses co ON co.id=i.course_id WHERE c.status='pending' ORDER BY c.created").all<any>()).results
    .map(c => ({...c, amount: num(c.amount), created: num(c.created)}));
}

/**
 * Reminders for instalments that are due soon or late: 3 days before, on the day, and weekly (up to 4 times) once late.
 * Each reminder is raised once per instalment and stage, so running this every day never repeats one. Sent to the learner (in the app and by email).
 */
export async function notifyInstalmentsDue(db: Db, now = Date.now()) {
  const t = todayStart(now);
  const rows = (await db.prepare(`SELECT x.invoice_id,x.seq,x.due_on,x.amount,x.paid_amount,i.student_id,c.title FROM invoice_instalment_status x JOIN invoices i ON i.id=x.invoice_id AND i.status='due' JOIN courses c ON c.id=i.course_id
    WHERE x.paid_amount < x.amount AND x.due_on < ?`).bind(t + 4 * DAY).all<any>()).results;
  let sent = 0;
  for (const r of rows) {
    const late = Math.floor((t - num(r.due_on)) / DAY), owe = num(r.amount) - num(r.paid_amount);
    const stage = late < 0 ? (late >= -3 ? 'before' : '') : late === 0 ? 'due' : late % 7 === 0 && late / 7 <= 4 ? 'late' + late / 7 : '';
    if (!stage) continue;
    const when = stage === 'before' ? `is due on ${new Date(num(r.due_on) + IST).toISOString().slice(0, 10).split('-').reverse().join('/')}` : stage === 'due' ? 'is due today' : `is ${late} days overdue`;
    sent += await notify(db, [r.student_id], {kind: 'fees.instalment', title: `Fee instalment ${when}`, body: `${r.title}: instalment ${r.seq}, ₹${owe.toLocaleString('en-IN')} to pay. Contact the office if you have already paid.`, link: '/learn', dedupeKey: `instalment:${r.invoice_id}:${r.seq}:${stage}`}, now);
  }
  return {instalments: rows.length, sent};
}

/** Approved instalment plans and offers that can be used on an invoice for this course (for the invoice screens). */
export async function invoiceChoices(db: Db, actor: Actor | null, courseId: string, now = Date.now()) {
  await requirePermission(db, actor, 'invoices.write');
  const live = '(valid_from IS NULL OR valid_from <= ?) AND (valid_to IS NULL OR valid_to >= ?)';
  const plans = (await db.prepare(`SELECT id,name,instalments,down_payment_percent,interval_days FROM instalment_plans WHERE status='approved' AND (course_id IS NULL OR course_id=?) AND ${live} ORDER BY name`).bind(courseId, now, now).all<any>()).results;
  const offers = (await db.prepare(`SELECT id,title,discount_amount,course_ids,stackable FROM offers WHERE status='approved' AND discount_amount IS NOT NULL AND ${live} ORDER BY title`).bind(now, now).all<any>()).results
    .filter(o => !String(o.course_ids || '').trim() || String(o.course_ids).split(',').map((x: string) => x.trim()).includes(courseId));
  return {plans: plans.map(p => ({...p, instalments: num(p.instalments), down_payment_percent: num(p.down_payment_percent), interval_days: num(p.interval_days)})), offers: offers.map(o => ({...o, discount_amount: num(o.discount_amount)})), limit: CONCESSION_LIMIT};
}


/**
 * Corrects the amount of an invoice raised for the wrong amount (for example only the first instalment instead of the full fee). A reason is required.
 * With no money recorded, the amount is replaced and the schedule becomes one payment on the first due date.
 * With money already recorded, the amount can only go up: what was paid stays as it is, the extra becomes a new instalment due on dueOn, and a paid invoice is open again.
 */
export async function reviseInvoiceAmount(db: Db, actor: Actor | null, invoiceId: string, amount: unknown, reason: unknown, dueOn?: unknown) {
  await requirePermission(db, actor, 'invoices.write');
  const why = typeof reason === 'string' ? reason.trim().slice(0, 300) : '';
  if (why.length < 10) throw new Denied(400, 'Give a reason (at least 10 characters).');
  if (typeof amount !== 'number' || !Number.isInteger(amount) || amount <= 0 || amount > MAX_FEE) throw new Denied(400, 'Enter a valid amount (a whole number up to 10,000,000).');
  const inv = await db.prepare('SELECT i.status,i.amount,i.gst_percent,i.tax_mode,t.paid,t.refunded FROM invoices i JOIN invoice_totals t ON t.invoice_id=i.id WHERE i.id=?').bind(invoiceId).first<any>();
  if (!inv) throw new Denied(404, 'Invoice not found.');
  if (inv.status === 'cancelled' || num(inv.refunded) > 0) throw new Denied(409, 'A cancelled invoice, or one with a refund, cannot be corrected. Raise a new invoice instead.');
  if (await db.prepare("SELECT 1 AS ok FROM invoice_concessions WHERE invoice_id=? AND status<>'rejected'").bind(invoiceId).first()) throw new Denied(409, 'This invoice has a concession. Cancel it and raise a new one.');
  const pct = num(inv.gst_percent), tax = taxSplit(amount, pct, inv.tax_mode === 'exclusive' ? 'exclusive' : pct > 0 ? 'inclusive' : 'none');
  if (tax.total > MAX_FEE) throw new Denied(400, 'The total with GST is above the largest invoice allowed.');
  const paid = num(inv.paid);
  if (paid === 0) {
    if (inv.status !== 'due') throw new Denied(409, 'Only an unpaid invoice can be corrected this way.');
    // Lowering an invoice is a discount: a small correction is allowed, anything above the concession limit goes through a concession so a second Finance person approves it.
    if (num(inv.amount) - tax.total > CONCESSION_LIMIT) throw new Denied(409, `To lower an unpaid invoice by more than ₹${CONCESSION_LIMIT.toLocaleString('en-IN')}, record a concession: a second Finance person approves it.`);
    const first = await db.prepare('SELECT due_on FROM invoice_instalments WHERE invoice_id=? ORDER BY seq LIMIT 1').bind(invoiceId).first<any>();
    await db.batch([
      db.prepare("UPDATE invoices SET amount=?,list_amount=?,base_amount=?,gst_amount=? WHERE id=? AND status='due'").bind(tax.total, tax.total, tax.base, tax.gst, invoiceId),
      db.prepare('DELETE FROM invoice_instalments WHERE invoice_id=?').bind(invoiceId),
      db.prepare('INSERT INTO invoice_instalments(id,invoice_id,seq,due_on,amount) VALUES(?,?,1,?,?)').bind(crypto.randomUUID(), invoiceId, first ? num(first.due_on) : todayStart(Date.now()), tax.total),
    ]);
  } else {
    if (tax.total <= num(inv.amount)) throw new Denied(409, `Money has been received on this invoice (₹${paid.toLocaleString('en-IN')}), so the amount can only be increased. To reduce it, give a concession.`);
    const due = dayStart(dueOn ?? Date.now() + 30 * DAY);
    if (due === null) throw new Denied(400, 'Enter the date the rest is due.');
    const extra = tax.total - num(inv.amount), last = await db.prepare('SELECT coalesce(max(seq),0) AS n FROM invoice_instalments WHERE invoice_id=?').bind(invoiceId).first<any>();
    await db.batch([
      db.prepare("UPDATE invoices SET amount=?,list_amount=?,base_amount=?,gst_amount=?,status='due',void_reason=NULL WHERE id=? AND status IN ('due','paid')").bind(tax.total, tax.total, tax.base, tax.gst, invoiceId),
      db.prepare('INSERT INTO invoice_instalments(id,invoice_id,seq,due_on,amount) VALUES(?,?,?,?,?)').bind(crypto.randomUUID(), invoiceId, num(last?.n) + 1, due, extra),
    ]);
  }
  await audit(db, actor!, 'invoice-revise', invoiceId, {from: num(inv.amount), to: tax.total, paid, reason: why});
  return {ok: true, amount: tax.total};
}

/** The fee agreed with the learner at admission, for the invoice form: matched by the learner's e-mail and the course. */
export async function agreedFee(db: Db, actor: Actor | null, email: string, courseId: string) {
  await requirePermission(db, actor, 'invoices.write');
  const row = await db.prepare(`SELECT a.fee_amount,a.fee_confirmed,cf.amount AS course_fee FROM applications a LEFT JOIN students s ON s.id=a.student_id LEFT JOIN leads l ON l.id=a.lead_id LEFT JOIN course_fees cf ON cf.course_id=a.course_id
    WHERE a.course_id=? AND a.status IN ('approved','enrolled') AND lower(coalesce(s.email,l.email))=lower(?) ORDER BY a.decided_at DESC NULLS LAST LIMIT 1`).bind(courseId, email).first<any>();
  return {agreed: row?.fee_amount == null ? null : num(row.fee_amount), confirmed: !!row && num(row.fee_confirmed) > 0, courseFee: row?.course_fee == null ? null : num(row.course_fee)};
}


// ---- cheque clearance, learner fee pages, bulk invoicing, collection report, daily digest -----------------------------------
/** What a learner (or their parent) may see about their own fees: invoices, schedule, receipts and refunds. Names of staff are left out. */
export async function feesOf(db: Db, studentId: string) {
  const invs = (await db.prepare(`SELECT ${INVOICE_COLS} ${INVOICE_FROM} WHERE i.student_id=? ORDER BY i.created DESC`).bind(studentId).all()).results.map(withTotals) as any[];
  const ids = invs.map(i => i.id), sched = await scheduleOf(db, ids);
  const pays = ids.length ? (await db.prepare('SELECT p.invoice_id,p.kind,p.amount,p.method,p.received_on,p.receipt_no,c.status AS clearance FROM invoice_payments p LEFT JOIN payment_clearances c ON c.payment_id=p.id WHERE p.invoice_id = ANY(?::text[]) ORDER BY p.received_on').bind(ids).all<any>()).results : [];
  const out = invs.map(i => ({id: i.id, invoice_no: i.invoice_no, course: i.title, status: i.status, created: i.created, amount: i.amount, list_amount: num(i.list_amount ?? i.amount), base_amount: num(i.base_amount ?? i.amount), gst_percent: num(i.gst_percent), gst_amount: num(i.gst_amount), paid: i.paid, refunded: i.refunded, balance: i.balance, instalments: sched.get(i.id) ?? [],
    payments: pays.filter(p => p.invoice_id === i.id).map(p => ({kind: p.kind, amount: num(p.amount), method: p.method, received_on: num(p.received_on), receipt_no: p.receipt_no, clearance: p.clearance ?? null}))}));
  return {invoices: out, totals: {billed: out.filter(i => i.status !== 'cancelled').reduce((a, i) => a + i.amount, 0), paid: out.reduce((a, i) => a + i.paid - i.refunded, 0), balance: out.reduce((a, i) => a + i.balance, 0)}};
}
export async function myFees(db: Db, actor: Actor | null) {
  if (!actor || actor.role !== 'learner') throw new Denied(403, 'This page is for learners.');
  return feesOf(db, actor.id);
}

/** Cheques waiting for the bank to clear them. */
export async function pendingClearances(db: Db, actor: Actor | null) {
  await requirePermission(db, actor, 'invoices.write');
  return (await db.prepare(`SELECT p.id,p.amount,p.reference,p.received_on,p.receipt_no,i.invoice_no,s.name AS learner,co.title AS course,c.created FROM payment_clearances c JOIN invoice_payments p ON p.id=c.payment_id JOIN invoices i ON i.id=p.invoice_id JOIN students s ON s.id=i.student_id JOIN courses co ON co.id=i.course_id WHERE c.status='pending' ORDER BY p.received_on`).all<any>()).results
    .map(r => ({...r, amount: num(r.amount), received_on: num(r.received_on), created: num(r.created)}));
}
export async function decideClearance(db: Db, actor: Actor | null, paymentId: string, verdict: unknown, note: unknown) {
  await requirePermission(db, actor, 'invoices.write');
  if (verdict !== 'cleared' && verdict !== 'bounced') throw new Denied(400, 'Choose cleared or bounced.');
  const why = typeof note === 'string' ? note.trim().slice(0, 300) : '';
  if (verdict === 'bounced' && why.length < 5) throw new Denied(400, 'Say why it bounced (at least 5 characters).');
  const p = await db.prepare('SELECT i.student_id,p.amount,p.receipt_no,p.invoice_id FROM invoice_payments p JOIN invoices i ON i.id=p.invoice_id WHERE p.id=?').bind(paymentId).first<any>();
  if (!p) throw new Denied(404, 'Payment not found.');
  try { await db.prepare('SELECT payment_clearance_decide(?,?,?,?) AS ok').bind(paymentId, verdict, actor!.id, why).first(); }
  catch (e) {
    const m = e instanceof Error ? e.message : '';
    if (m.includes('clearance_missing')) throw new Denied(409, 'This payment is not waiting for clearance.');
    if (m.includes('clearance_decided')) throw new Denied(409, 'This cheque has already been decided.');
    if (m.includes('clearance_refunded')) throw new Denied(409, 'Money from this invoice has already been refunded, so the cheque cannot be marked bounced here.');
    throw e;
  }
  await audit(db, actor!, verdict === 'cleared' ? 'cheque-cleared' : 'cheque-bounced', p.invoice_id, {payment: paymentId, receipt: p.receipt_no, amount: num(p.amount), note: why});
  if (verdict === 'bounced') await notify(db, [p.student_id], {kind: 'fees.bounced', title: `A cheque of ₹${num(p.amount).toLocaleString('en-IN')} was returned by the bank`, body: `Receipt ${p.receipt_no}. Please contact the office to pay again.`, link: '/learn/fees', dedupeKey: `bounced:${paymentId}`});
  return {ok: true};
}

/**
 * Raises invoices for everyone in a batch who does not already have an open invoice for its course. The amount is the fee agreed at admission, else the course fee.
 * With dryRun it only lists who would be billed, so it can be checked first. Each learner is handled on their own: one problem never stops the rest.
 */
export async function bulkInvoice(db: Db, actor: Actor | null, input: {batchId?: unknown; planId?: unknown; startOn?: unknown; gstPercent?: unknown; taxMode?: unknown; split?: unknown; dryRun?: unknown}) {
  await requirePermission(db, actor, 'invoices.write');
  const batchId = typeof input.batchId === 'string' ? input.batchId : '';
  const b = await db.prepare('SELECT id,code,course_id FROM batches WHERE id=?').bind(batchId).first<any>();
  if (!b) throw new Denied(404, 'Batch not found.');
  const members = (await db.prepare(`SELECT s.id,s.name,s.email,coalesce(a.fee_amount, cf.amount) AS fee, a.fee_amount AS agreed FROM batch_members m JOIN students s ON s.id=m.student_id AND s.role='learner' AND s.active=1
    LEFT JOIN applications a ON a.id=m.application_id LEFT JOIN course_fees cf ON cf.course_id=?
    WHERE m.batch_id=? AND m.status='active' AND NOT EXISTS (SELECT 1 FROM invoices i WHERE i.student_id=s.id AND i.course_id=? AND i.status<>'cancelled') ORDER BY s.name`).bind(b.course_id, batchId, b.course_id).all<any>()).results;
  const plan = members.map(m => ({id: m.id, name: m.name, email: m.email, amount: m.fee == null ? null : num(m.fee), source: m.agreed != null ? 'agreed fee' : m.fee != null ? 'course fee' : 'no fee set'}));
  if (input.dryRun === true) return {batch: b.code, dryRun: true, learners: plan};
  const created: {name: string; invoiceNo: string; amount: number}[] = [], skipped: {name: string; reason: string}[] = [];
  for (const m of plan) {
    if (m.amount == null) { skipped.push({name: m.name, reason: 'No fee is set for this course or learner.'}); continue; }
    try { const r = await createInvoice(db, actor, m.id, b.course_id, m.amount, '', {planId: typeof input.planId === 'string' && input.planId ? input.planId : undefined, split: input.split, startOn: input.startOn, gstPercent: input.gstPercent, taxMode: input.taxMode}); created.push({name: m.name, invoiceNo: r.invoiceNo, amount: m.amount}); }
    catch (e) { skipped.push({name: m.name, reason: e instanceof Denied ? e.message : 'Could not be raised.'}); }
  }
  await audit(db, actor!, 'invoice-bulk', batchId, {created: created.length, skipped: skipped.length});
  return {batch: b.code, dryRun: false, created, skipped};
}

/** Money received and returned between two days, by day, person and payment method: the cash handed over each day and what to expect in the bank. */
export async function collectionReport(db: Db, actor: Actor | null, from: unknown, to: unknown) {
  await requirePermission(db, actor, 'invoices.read_all');
  const f = dayStart(from), t = dayStart(to);
  if (f === null || t === null || t < f || t - f > 400 * DAY) throw new Denied(400, 'Choose a start and end date (at most 13 months apart).');
  const rows = (await db.prepare(`SELECT to_char(to_timestamp(p.received_on/1000.0) AT TIME ZONE 'Asia/Kolkata','YYYY-MM-DD') AS day, s.name AS person, p.method,
      coalesce(sum(p.amount) FILTER (WHERE p.kind='payment' AND c.status IS DISTINCT FROM 'bounced'),0)::bigint AS received, coalesce(sum(p.amount) FILTER (WHERE p.kind='refund'),0)::bigint AS refunded,
      count(*) FILTER (WHERE p.kind='payment' AND c.status IS DISTINCT FROM 'bounced')::int AS receipts, count(*) FILTER (WHERE c.status='pending')::int AS uncleared
    FROM invoice_payments p JOIN students s ON s.id=p.recorded_by LEFT JOIN payment_clearances c ON c.payment_id=p.id WHERE p.received_on >= ? AND p.received_on < ? GROUP BY 1,2,3 ORDER BY 1 DESC,2,3`).bind(f, t + DAY).all<any>()).results
    .map(r => ({day: r.day, person: r.person, method: r.method, received: num(r.received), refunded: num(r.refunded), receipts: num(r.receipts), uncleared: num(r.uncleared), net: num(r.received) - num(r.refunded)}));
  const byMethod: Record<string, number> = {}; for (const r of rows) byMethod[r.method] = (byMethod[r.method] ?? 0) + r.net;
  await audit(db, actor!, 'collection-report', `${from}:${to}`);
  return {rows, byMethod, total: rows.reduce((a, r) => a + r.net, 0)};
}

/** One message a day to Finance: how much is overdue, how many learners, and cheques waiting more than a week. Sent once per day however often the job runs. */
export async function notifyFinanceDigest(db: Db, now = Date.now()) {
  const t = todayStart(now);
  const o = await db.prepare(`SELECT count(*)::int AS n, count(DISTINCT i.student_id)::int AS learners, coalesce(sum(x.amount - x.paid_amount),0)::bigint AS owed FROM invoice_instalment_status x JOIN invoices i ON i.id=x.invoice_id AND i.status='due' WHERE x.paid_amount < x.amount AND x.due_on < ?`).bind(t).first<any>();
  const ch = await db.prepare("SELECT count(*)::int AS n FROM payment_clearances c WHERE c.status='pending' AND c.created < ?").bind(now - 7 * DAY).first<any>();
  if (!num(o?.n) && !num(ch?.n)) return {sent: 0};
  const day = new Date(t + IST).toISOString().slice(0, 10), parts: string[] = [];
  if (num(o?.n)) parts.push(`${num(o.n)} instalment${num(o.n) === 1 ? ' is' : 's are'} overdue from ${num(o.learners)} learner${num(o.learners) === 1 ? '' : 's'}: ₹${num(o.owed).toLocaleString('en-IN')} to collect`);
  if (num(ch?.n)) parts.push(`${num(ch.n)} cheque${num(ch.n) === 1 ? ' has' : 's have'} waited more than a week for clearance`);
  const sent = await notify(db, await recipientsWith(db, 'invoices.write'), {kind: 'fees.digest', title: 'Fees: ' + parts[0], body: parts.join('. ') + '.', link: '/admin/invoices', dedupeKey: `fees-digest:${day}`}, now);
  return {sent};
}

/** Batches that can be billed in one go, with how many members have no open invoice yet. */
export async function batchChoices(db: Db, actor: Actor | null) {
  await requirePermission(db, actor, 'invoices.write');
  return (await db.prepare(`SELECT b.id,b.code,b.course_id,c.title AS course,b.status,
      (SELECT count(*)::int FROM batch_members m JOIN students s ON s.id=m.student_id AND s.role='learner' AND s.active=1 WHERE m.batch_id=b.id AND m.status='active' AND NOT EXISTS (SELECT 1 FROM invoices i WHERE i.student_id=s.id AND i.course_id=b.course_id AND i.status<>'cancelled')) AS unbilled
    FROM batches b JOIN courses c ON c.id=b.course_id WHERE b.status IN ('planned','open','running') ORDER BY b.starts_on DESC LIMIT 60`).all<any>()).results.map(b => ({...b, unbilled: num(b.unbilled)}));
}


/**
 * Everything the printed invoice or receipt shows, in the layout of the institute's invoice template. Shown to Finance staff, to the learner it is billed to, and to a linked parent
 * (the verified link is the authorisation). Anyone else gets the same "not found" as for an invoice that does not exist.
 */
export async function invoiceDocument(db: Db, actor: Actor | null, invoiceId: string, childId = '') {
  if (!actor) throw new Denied(403, 'Sign in to continue.');
  const row = await db.prepare(`SELECT ${INVOICE_COLS},s.name AS learner,s.email AS learner_email,s.phone AS learner_phone,s.place AS learner_place ${INVOICE_FROM} JOIN students s ON s.id=i.student_id WHERE i.id=?`).bind(invoiceId).first<any>();
  let allowed = !!row && (row.student_id === actor.id || await can(db, actor, 'invoices.read_all'));
  if (row && !allowed && actor.role === 'parent' && childId === row.student_id) allowed = !!(await db.prepare('SELECT 1 AS ok FROM guardianships WHERE guardian_id=? AND student_id=? AND revoked_at IS NULL').bind(actor.id, row.student_id).first());
  if (!row || !allowed) throw new Denied(404, 'Invoice not found.');
  const base = withTotals(row), sched = (await scheduleOf(db, [invoiceId])).get(invoiceId) ?? [];
  const payments = (await db.prepare('SELECT p.kind,p.amount,p.method,p.reference,p.received_on,p.receipt_no,c.status AS clearance FROM invoice_payments p LEFT JOIN payment_clearances c ON c.payment_id=p.id WHERE p.invoice_id=? ORDER BY p.received_on,p.created').bind(invoiceId).all<any>()).results
    .map(p => ({kind: p.kind as string, amount: num(p.amount), method: p.method as string, reference: (p.reference || '') as string, received_on: num(p.received_on), receipt_no: p.receipt_no as string, clearance: (p.clearance ?? null) as string | null}));
  const app = await db.prepare('SELECT reference FROM applications WHERE student_id=? AND course_id=? ORDER BY created DESC LIMIT 1').bind(row.student_id, row.course_id).first<any>();
  const batch = await db.prepare("SELECT b.code FROM batch_members m JOIN batches b ON b.id=m.batch_id WHERE m.student_id=? AND b.course_id=? AND m.status='active' ORDER BY m.joined DESC LIMIT 1").bind(row.student_id, row.course_id).first<any>();
  const pct = num(row.gst_percent), list = num(row.list_amount ?? row.amount), total = num(row.amount);
  const listBase = pct > 0 ? Math.round(list * 100 / (100 + pct)) : list, nowBase = num(row.base_amount ?? row.amount), discount = Math.max(0, listBase - nowBase), tax = num(row.gst_amount);
  const next = sched.find(x => x.balance > 0) ?? sched.at(-1), received = base.paid - base.refunded;
  return {
    id: invoiceId, invoice_no: row.invoice_no as string, status: row.status as string, issued_on: num(row.created), due_on: next ? next.due_on : null,
    learner: {name: row.learner as string, email: row.learner_email as string, phone: (row.learner_phone || '') as string, place: (row.learner_place || '') as string},
    admission_ref: (app?.reference || 'ADV-' + String(row.student_id).replace(/-/g, '').slice(0, 8).toUpperCase()) as string, course: row.title as string, batch: (batch?.code || '') as string,
    fee_period: sched.length ? {from: sched[0].due_on, to: sched[sched.length - 1].due_on} : null,
    lines: [{particular: `${row.title} · course fee`, qty: 1, rate: listBase, amount: listBase}],
    subtotal: listBase, discount, gst_percent: pct, tax, total, received, balance: base.balance, words: rupeesInWords(total),
    instalments: sched, payments, voided: row.void_reason ? String(row.void_reason) : '',
    policy: await acknowledgementFor(db, row.student_id, row.course_id, invoiceId).then(a => a ? {version: a.policy_version} : null).catch(() => null),
    institute: {...institute, gstin: instituteGstin()},
  };
}
