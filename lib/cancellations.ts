import type {Db} from '@tech-adivas-tass/platform-kit/lib/db-types';
import {Denied, audit, requirePermission, type Actor} from '@tech-adivas-tass/platform-kit/lib/rbac';
import {notify, recipientsWith} from './notifications';
import {recordRefund} from './fees';
import {publishedPolicyFor} from './policy';

/**
 * Cancellation, withdrawal and batch-transfer requests. The 48-hour test is computed here, on the server, from the batch's commencement and the server clock.
 * A request is never rejected automatically and no refund is made without a person's decision against verified payments.
 */
const num = (v: unknown) => Number(v ?? 0);
const HOUR = 3_600_000, NOTICE_HOURS = 48;
const clean = (v: unknown, n: number) => (typeof v === 'string' ? v.trim().slice(0, n) : '');
const IST_OFFSET = 330 * 60_000;
export const STATUSES = ['submitted', 'under_review', 'info_required', 'approved', 'partially_approved', 'rejected', 'refund_initiated', 'refund_completed', 'closed'] as const;

/** Pure rule: true when the request was received at least 48 hours before the first session. Exactly 48 hours counts. null = commencement unknown, a person decides. */
export function noticeGiven(commencementAt: number | null, submittedAt: number) {
  if (commencementAt == null) return {hoursBefore: null as number | null, ok: null as boolean | null};
  const h = (commencementAt - submittedAt) / HOUR;
  return {hoursBefore: Math.round(h * 100) / 100, ok: commencementAt - submittedAt >= NOTICE_HOURS * HOUR};
}

/** First session time: the exact time when recorded on the batch, otherwise the start of the start day in Asia/Kolkata (flagged so the reviewer confirms it). */
export function commencementOf(b: {first_session_at: unknown; starts_on: unknown} | null) {
  if (!b) return {at: null as number | null, basis: 'unknown' as const};
  if (b.first_session_at != null) return {at: num(b.first_session_at), basis: 'first_session' as const};
  if (b.starts_on != null) { const s = num(b.starts_on); return {at: Math.floor((s + IST_OFFSET) / 86_400_000) * 86_400_000 - IST_OFFSET, basis: 'start_day' as const}; }
  return {at: null, basis: 'unknown' as const};
}

async function invoiceFor(db: Db, studentId: string, invoiceId: string) {
  const inv = await db.prepare(`SELECT i.id,i.student_id,i.course_id,i.invoice_no,i.status,t.paid,t.refunded,(SELECT m.batch_id FROM batch_members m JOIN batches b ON b.id=m.batch_id WHERE m.student_id=i.student_id AND b.course_id=i.course_id AND m.status='active' LIMIT 1) AS batch_id
    FROM invoices i JOIN invoice_totals t ON t.invoice_id=i.id WHERE i.id=?`).bind(invoiceId).first<any>();
  if (!inv || inv.student_id !== studentId) throw new Denied(404, 'Invoice not found.');
  return inv;
}

/** A learner (or their linked guardian, via the same learner id the portal supplies) asks to cancel, withdraw or move batch. */
export async function submitRequest(db: Db, actor: Actor | null, input: Record<string, unknown>, now = Date.now()) {
  if (!actor) throw new Denied(403, 'Please sign in.');
  const kind = clean(input.kind, 20) as 'cancellation' | 'withdrawal' | 'batch_transfer';
  if (!['cancellation', 'withdrawal', 'batch_transfer'].includes(kind)) throw new Denied(400, 'Choose what you would like to request.');
  const reason = clean(input.reason, 2000);
  if (reason.length < 10) throw new Denied(400, 'Please tell us the reason in a few words.');
  const inv = await invoiceFor(db, actor.id, clean(input.invoiceId, 100));
  if (inv.status === 'cancelled') throw new Denied(409, 'This invoice is already cancelled.');
  const b = inv.batch_id ? await db.prepare('SELECT id,starts_on,first_session_at,status FROM batches WHERE id=?').bind(inv.batch_id).first<any>() : null;
  const c = commencementOf(b), n = noticeGiven(c.at, now);
  let target: string | null = null;
  if (kind === 'batch_transfer') {
    target = clean(input.targetBatchId, 100) || null;
    if (!target || !await db.prepare("SELECT 1 AS ok FROM batches WHERE id=? AND course_id=? AND status IN ('planned','open')").bind(target, inv.course_id).first()) throw new Denied(400, 'Choose an open batch of the same programme.');
  }
  const pol = await publishedPolicyFor(db, inv.course_id), id = crypto.randomUUID();
  try {
    await db.prepare(`INSERT INTO cancellation_requests(id,kind,student_id,invoice_id,course_id,batch_id,target_batch_id,policy_id,policy_version,commencement_at,commencement_basis,submitted_at,hours_before,within_48h_notice,reason,status,created_by,updated)
      VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,'submitted',?,?)`).bind(id, kind, actor.id, inv.id, inv.course_id, inv.batch_id, target, pol?.id ?? null, pol?.version ?? null, c.at, c.basis, now, n.hoursBefore, n.ok, reason, actor.id, now).run();
  } catch (e: any) { if (e?.code === '23505') throw new Denied(409, 'You already have a request open for this invoice.'); throw e; }
  await audit(db, actor, 'cancellation-submit', id, {kind, invoice: inv.id, hoursBefore: n.hoursBefore, notice48: n.ok, basis: c.basis});
  await notify(db, await recipientsWith(db, 'fees.approve'), {kind: 'cancellation', title: 'A cancellation or transfer request was submitted', link: '/admin/cancellations', dedupeKey: `cancel:${id}`}, now);
  return {id, status: 'submitted', noticeGiven: n.ok};
}

export async function myRequests(db: Db, actor: Actor | null) {
  if (!actor) throw new Denied(403, 'Please sign in.');
  const rows = (await db.prepare(`SELECT r.id,r.kind,r.status,r.submitted_at,r.reason,r.approved_amount,r.decision_reason,r.refund_reference,c.title AS course,i.invoice_no FROM cancellation_requests r JOIN courses c ON c.id=r.course_id JOIN invoices i ON i.id=r.invoice_id WHERE r.student_id=? ORDER BY r.submitted_at DESC`).bind(actor.id).all<any>()).results;
  const out = [];
  for (const r of rows) {
    const msgs = (await db.prepare('SELECT m.body,m.created,s.name AS author FROM cancellation_messages m JOIN students s ON s.id=m.author WHERE m.request_id=? AND m.visible_to_student ORDER BY m.created').bind(r.id).all<any>()).results;
    out.push({...r, submitted_at: num(r.submitted_at), approved_amount: r.approved_amount == null ? null : num(r.approved_amount), messages: msgs.map(m => ({...m, created: num(m.created)}))});
  }
  return {requests: out};
}

export async function listRequests(db: Db, actor: Actor | null, status = '') {
  await requirePermission(db, actor, 'fees.approve');
  const rows = (await db.prepare(`SELECT r.*,s.name AS learner,c.title AS course,i.invoice_no,t.paid,t.refunded,rv.name AS reviewer_name FROM cancellation_requests r JOIN students s ON s.id=r.student_id JOIN courses c ON c.id=r.course_id JOIN invoices i ON i.id=r.invoice_id JOIN invoice_totals t ON t.invoice_id=i.id LEFT JOIN students rv ON rv.id=r.reviewer
    WHERE (?='' OR r.status=?) ORDER BY (r.status IN ('closed','rejected','refund_completed')), r.submitted_at DESC LIMIT 300`).bind(status, status).all<any>()).results;
  return {requests: rows.map(r => ({...r, submitted_at: num(r.submitted_at), commencement_at: r.commencement_at == null ? null : num(r.commencement_at), hours_before: r.hours_before == null ? null : Number(r.hours_before), paid: num(r.paid), refunded: num(r.refunded), approved_amount: r.approved_amount == null ? null : num(r.approved_amount)})), me: actor!.id};
}

async function load(db: Db, id: string) { const r = await db.prepare('SELECT * FROM cancellation_requests WHERE id=?').bind(id).first<any>(); if (!r) throw new Denied(404, 'Request not found.'); return r; }
const say = async (db: Db, id: string, author: string, body: string, visible: boolean, now: number) => { if (body) await db.prepare('INSERT INTO cancellation_messages(id,request_id,author,visible_to_student,body,created) VALUES(?,?,?,?,?,?)').bind(crypto.randomUUID(), id, author, visible, body, now).run(); };

/** Moves a request through review. Asking for information and starting review need a reason or note; nothing here moves money. */
export async function reviewRequest(db: Db, actor: Actor | null, id: string, step: 'review' | 'info', message: unknown, now = Date.now()) {
  const a = await requirePermission(db, actor, 'fees.approve'), r = await load(db, id);
  if (!['submitted', 'under_review', 'info_required'].includes(r.status)) throw new Denied(409, 'This request has already been decided.');
  const text = clean(message, 2000);
  if (step === 'info' && text.length < 5) throw new Denied(400, 'Say what information you need from the learner.');
  await db.prepare('UPDATE cancellation_requests SET status=?,reviewer=?,updated=? WHERE id=?').bind(step === 'info' ? 'info_required' : 'under_review', a.id, now, id).run();
  await say(db, id, a.id, text, true, now);
  await audit(db, a, 'cancellation-' + step, id, {});
  await notify(db, [r.student_id], {kind: 'cancellation', title: step === 'info' ? 'We need a little more information about your request' : 'Your request is being reviewed', link: '/learn/fees', dedupeKey: `cancel-${step}:${id}:${now}`}, now);
  return {ok: true};
}

/** The learner replies to a request for information. */
export async function replyToRequest(db: Db, actor: Actor | null, id: string, message: unknown, now = Date.now()) {
  if (!actor) throw new Denied(403, 'Please sign in.');
  const r = await load(db, id);
  if (r.student_id !== actor.id) throw new Denied(404, 'Request not found.');
  const text = clean(message, 2000);
  if (text.length < 2) throw new Denied(400, 'Write your reply.');
  if (['rejected', 'closed', 'refund_completed'].includes(r.status)) throw new Denied(409, 'This request is closed.');
  await say(db, id, actor.id, text, true, now);
  if (r.status === 'info_required') await db.prepare("UPDATE cancellation_requests SET status='under_review',updated=? WHERE id=?").bind(now, id).run();
  return {ok: true};
}

/** The decision. A refund amount is capped at what was settled and not yet refunded on the invoice; approving is not paying. */
export async function decideRequest(db: Db, actor: Actor | null, id: string, input: {decision: unknown; amount?: unknown; reason: unknown}, now = Date.now()) {
  const a = await requirePermission(db, actor, 'fees.approve'), r = await load(db, id);
  if (!['submitted', 'under_review', 'info_required'].includes(r.status)) throw new Denied(409, 'This request has already been decided.');
  if (r.student_id === a.id) throw new Denied(403, 'You cannot decide your own request.');
  const d = clean(input.decision, 20), reason = clean(input.reason, 2000);
  if (!['approve', 'partial', 'reject'].includes(d)) throw new Denied(400, 'Choose approve, partly approve or reject.');
  if (reason.length < 10) throw new Denied(400, 'Record the reasons for the decision.');
  let amount: number | null = null;
  if (r.kind === 'batch_transfer') { if (d === 'partial') throw new Denied(400, 'A transfer is approved or rejected.'); }
  else if (d !== 'reject') {
    const t = await db.prepare('SELECT paid,refunded FROM invoice_totals WHERE invoice_id=?').bind(r.invoice_id).first<any>(), room = num(t?.paid) - num(t?.refunded);
    amount = Number(input.amount);
    if (!Number.isInteger(amount) || amount <= 0) throw new Denied(400, 'Enter the refund amount in whole rupees.');
    if (amount > room) throw new Denied(409, `The refund cannot be more than what was received and not yet refunded: ₹${Math.max(0, room).toLocaleString('en-IN')}.`);
  }
  const status = d === 'reject' ? 'rejected' : d === 'partial' ? 'partially_approved' : 'approved';
  await db.prepare('UPDATE cancellation_requests SET status=?,approved_amount=?,reviewer=?,decision_reason=?,decided_at=?,updated=? WHERE id=?').bind(status, amount, a.id, reason, now, now, id).run();
  await say(db, id, a.id, `Decision: ${status.replace('_', ' ')}${amount ? `, refund of ₹${amount.toLocaleString('en-IN')}` : ''}. ${reason}`, true, now);
  await audit(db, a, 'cancellation-decide', id, {status, amount, notice48: r.within_48h_notice, policy: r.policy_version});
  await notify(db, [r.student_id], {kind: 'cancellation', title: `Decision on your request: ${status.replace('_', ' ')}`, link: '/learn/fees', dedupeKey: `cancel-decided:${id}`}, now);
  return {ok: true, status};
}

/** Starts the approved refund through the existing refund route (so the ₹5,000 second-approver rule still applies), then records its reference. */
export async function startRefund(db: Db, actor: Actor | null, id: string, input: {method: unknown; reference: unknown}, now = Date.now()) {
  const a = await requirePermission(db, actor, 'invoices.write'), r = await load(db, id);
  if (!['approved', 'partially_approved'].includes(r.status) || !r.approved_amount) throw new Denied(409, 'Only an approved request with a refund amount can start a refund.');
  const out = await recordRefund(db, a, r.invoice_id, {amount: num(r.approved_amount), method: input.method, reference: input.reference, note: `Cancellation request ${id.slice(0, 8)}: ${r.decision_reason}`.slice(0, 500)} as any, now);
  await db.prepare("UPDATE cancellation_requests SET status='refund_initiated',refund_request_id=?,refund_reference=?,updated=? WHERE id=? AND status IN ('approved','partially_approved')").bind(out.id, clean(input.reference, 120), now, id).run();
  await audit(db, a, 'cancellation-refund-start', id, {refund: out.id, status: out.status});
  if (out.status !== 'pending') await db.prepare("UPDATE cancellation_requests SET status='refund_completed',updated=? WHERE id=?").bind(now, id).run();
  return {ok: true, refundStatus: out.status};
}

/** Marks the refund done once the money has gone out and the second approval (if one was needed) has been posted. */
export async function completeRefund(db: Db, actor: Actor | null, id: string, now = Date.now()) {
  const a = await requirePermission(db, actor, 'invoices.write'), r = await load(db, id);
  if (r.status !== 'refund_initiated') throw new Denied(409, 'No refund is in progress for this request.');
  const q = await db.prepare('SELECT status FROM invoice_refund_requests WHERE id=?').bind(r.refund_request_id).first<any>();
  if (q && q.status !== 'approved') throw new Denied(409, q.status === 'pending' ? 'The refund is still waiting for its second approver.' : 'The refund was rejected.');
  await db.prepare("UPDATE cancellation_requests SET status='refund_completed',updated=? WHERE id=?").bind(now, id).run();
  await audit(db, a, 'cancellation-refund-complete', id, {});
  await notify(db, [r.student_id], {kind: 'cancellation', title: 'Your refund has been processed', link: '/learn/fees', dedupeKey: `cancel-refunded:${id}`}, now);
  return {ok: true};
}

export async function closeRequest(db: Db, actor: Actor | null, id: string, now = Date.now()) {
  const a = await requirePermission(db, actor, 'fees.approve'), r = await load(db, id);
  if (!['rejected', 'refund_completed', 'approved', 'partially_approved'].includes(r.status)) throw new Denied(409, 'Decide the request before closing it.');
  await db.prepare("UPDATE cancellation_requests SET status='closed',updated=? WHERE id=?").bind(now, id).run();
  await audit(db, a, 'cancellation-close', id, {});
  return {ok: true};
}

/** When Adivas cancels a batch, every active learner gets a request recorded for them (full refund or transfer is their choice), without moving any money. */
export async function cancelBatchByAdivas(db: Db, actor: Actor | null, batchId: string, reason: unknown, now = Date.now()) {
  const a = await requirePermission(db, actor, 'fees.approve');
  const why = clean(reason, 1000);
  if (why.length < 10) throw new Denied(400, 'Record why the programme is being cancelled.');
  const b = await db.prepare('SELECT id,course_id,starts_on,first_session_at FROM batches WHERE id=?').bind(batchId).first<any>();
  if (!b) throw new Denied(404, 'Batch not found.');
  const c = commencementOf(b), pol = await publishedPolicyFor(db, b.course_id);
  const members = (await db.prepare(`SELECT m.student_id,(SELECT i.id FROM invoices i WHERE i.student_id=m.student_id AND i.course_id=? AND i.status<>'cancelled' ORDER BY i.created DESC LIMIT 1) AS invoice_id FROM batch_members m WHERE m.batch_id=? AND m.status='active'`).bind(b.course_id, batchId).all<any>()).results;
  let made = 0;
  for (const m of members) {
    if (!m.invoice_id) continue;
    const r = await db.prepare(`INSERT INTO cancellation_requests(id,kind,student_id,invoice_id,course_id,batch_id,policy_id,policy_version,commencement_at,commencement_basis,submitted_at,reason,status,created_by,updated)
      VALUES(?,?,?,?,?,?,?,?,?,?,?,?,'submitted',?,?) ON CONFLICT DO NOTHING`).bind(crypto.randomUUID(), 'cancelled_by_adivas', m.student_id, m.invoice_id, b.course_id, batchId, pol?.id ?? null, pol?.version ?? null, c.at, c.basis, now, why, a.id, now).run();
    made += r.meta.changes ? 1 : 0;
  }
  await audit(db, a, 'batch-cancelled-by-adivas', batchId, {requests: made, reason: why});
  return {created: made};
}
