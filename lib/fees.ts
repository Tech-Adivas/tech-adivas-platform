import type {Db} from './db-types';
import {notify, recipientsWith} from './notifications';
import {Denied, audit, can, requirePermission, type Actor} from './rbac';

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
const INVOICE_COLS = 'i.id,i.student_id,i.course_id,c.title,i.amount,i.status,i.created,i.void_reason,t.paid,t.refunded';
const INVOICE_FROM = 'FROM invoices i JOIN courses c ON c.id=i.course_id JOIN invoice_totals t ON t.invoice_id=i.id';

export async function myInvoices(db: Db, actor: Actor | null) {
  if (!actor) throw new Denied(403, 'Sign in to continue.');
  return (await db.prepare(`SELECT ${INVOICE_COLS} ${INVOICE_FROM} WHERE i.student_id=? ORDER BY i.created DESC`).bind(actor.id).all()).results.map(withTotals);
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
  return {...withTotals(row), ...(staff ? {} : {learner: undefined, learner_email: undefined}), payments};
}

export async function createInvoice(db: Db, actor: Actor | null, studentId: string, courseId: string, amount: unknown, email = '') {
  await requirePermission(db, actor, 'invoices.write');
  if (typeof amount !== 'number' || !Number.isInteger(amount) || amount <= 0 || amount > MAX_FEE) throw new Denied(400, 'Enter a valid amount (a whole number up to 10,000,000).');
  const s = studentId
    ? await db.prepare("SELECT id FROM students WHERE id=? AND role='learner' AND active=1").bind(studentId).first<{id: string}>()
    : await db.prepare("SELECT id FROM students WHERE lower(email)=lower(?) AND role='learner' AND active=1").bind(email).first<{id: string}>();
  if (!s || !await db.prepare('SELECT id FROM courses WHERE id=?').bind(courseId).first()) throw new Denied(404, 'Learner or course not found.');
  studentId = s.id;
  const id = crypto.randomUUID();
  // One statement checks for an open invoice and inserts, so two simultaneous requests cannot both pass the check.
  const r = await db.prepare("INSERT INTO invoices(id,student_id,course_id,amount,created_by,created) SELECT ?,?,?,?,?,? WHERE NOT EXISTS (SELECT 1 FROM invoices WHERE student_id=? AND course_id=? AND status='due')")
    .bind(id, studentId, courseId, amount, actor!.id, Date.now(), studentId, courseId).run();
  if (!r.meta.changes) throw new Denied(409, 'This learner already has an unpaid invoice for this course.');
  await audit(db, actor!, 'invoice-create', id, {student: studentId, course: courseId, amount});
  return {id};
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
    ]) as typeof done;
  } catch (e) { if (isDuplicate(e)) throw new Denied(409, 'This reference was already recorded for this invoice.'); throw e; }
  if (done[0]?.meta?.changes === 0) {
    const t = await db.prepare('SELECT i.status,i.amount,t.paid FROM invoices i JOIN invoice_totals t ON t.invoice_id=i.id WHERE i.id=?').bind(invoiceId).first<any>();
    throw new Denied(409, t?.status === 'due' ? `That is more than the balance. Still to collect: ₹${(num(t.amount) - num(t.paid)).toLocaleString('en-IN')}.` : 'This invoice changed while you were recording. Open it again and check.');
  }
  const after = await db.prepare('SELECT i.status,i.amount,t.paid FROM invoices i JOIN invoice_totals t ON t.invoice_id=i.id WHERE i.id=?').bind(invoiceId).first<any>();
  await audit(db, actor!, 'payment-record', invoiceId, {payment: id, receipt, amount: v.amount, method: v.method, reference: v.reference, balanceAfter: Math.max(0, num(after.amount) - num(after.paid)), status: after.status});
  return {id, receiptNo: receipt, status: after.status as string, balance: Math.max(0, num(after.amount) - num(after.paid))};
}

/** Returns money to the learner. Only what was actually received (and not yet returned) can be refunded; a reason is required. A fully refunded paid invoice is cancelled. */
export async function recordRefund(db: Db, actor: Actor | null, invoiceId: string, input: MoneyInput, now = Date.now()) {
  await requirePermission(db, actor, 'invoices.write');
  const v = cleanMoney(input, now, 10);
  if (!await db.prepare('SELECT 1 AS ok FROM invoices WHERE id=?').bind(invoiceId).first()) throw new Denied(404, 'Invoice not found.');
  const id = crypto.randomUUID(), receipt = receiptNo(now).replace('RC-', 'RF-');
  let done: Array<{meta?: {changes?: number}}>;
  try {
    done = await db.batch([
      db.prepare(`INSERT INTO invoice_payments(id,invoice_id,kind,amount,method,reference,note,received_on,receipt_no,recorded_by,created)
        SELECT ?,i.id,'refund',?,?,?,?,?,?,?,? FROM invoices i JOIN invoice_totals t ON t.invoice_id=i.id WHERE i.id=? AND ? <= t.paid - t.refunded`)
        .bind(id, v.amount, v.method, v.reference, v.note, v.receivedOn, receipt, actor!.id, now, invoiceId, v.amount),
      db.prepare("UPDATE invoices SET status='cancelled',void_reason='Fully refunded',voided_by=?,voided_at=? WHERE id=? AND status='paid' AND (SELECT paid FROM invoice_totals WHERE invoice_id=?) <= (SELECT refunded FROM invoice_totals WHERE invoice_id=?)").bind(actor!.id, now, invoiceId, invoiceId, invoiceId),
    ]) as typeof done;
  } catch (e) { if (isDuplicate(e)) throw new Denied(409, 'This reference was already recorded for this invoice.'); throw e; }
  if (done[0]?.meta?.changes === 0) {
    const t = await db.prepare('SELECT t.paid,t.refunded FROM invoice_totals t WHERE t.invoice_id=?').bind(invoiceId).first<any>();
    throw new Denied(409, `You can refund at most ₹${Math.max(0, num(t?.paid) - num(t?.refunded)).toLocaleString('en-IN')} (received minus already refunded).`);
  }
  const after = await db.prepare('SELECT i.status FROM invoices i WHERE i.id=?').bind(invoiceId).first<any>();
  await audit(db, actor!, 'payment-refund', invoiceId, {refund: id, receipt, amount: v.amount, method: v.method, reference: v.reference, reason: v.note, status: after.status});
  return {id, receiptNo: receipt, status: after.status as string};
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
