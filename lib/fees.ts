import type {Db} from './db-types';
import {notify, recipientsWith} from './notifications';
import {Denied, audit, can, requirePermission, type Actor} from './rbac';

const money = (n: unknown) => typeof n === 'number' && Number.isInteger(n) && n >= 0 && n <= 1_000_000;

/** Internal fee schedule. Only roles with fees.read. Never reachable by learners, trainers or the public. */
export async function feeSchedule(db: Db, actor: Actor | null) {
  await requirePermission(db, actor, 'fees.read');
  const fees = (await db.prepare('SELECT f.course_id,c.title,f.amount,f.updated FROM course_fees f JOIN courses c ON c.id=f.course_id ORDER BY c.title').all()).results;
  const proposals = (await db.prepare("SELECT p.id,p.course_id,c.title,p.proposed_amount,p.reason,p.proposed_by,p.created FROM fee_proposals p JOIN courses c ON c.id=p.course_id WHERE p.status='pending' ORDER BY p.created").all()).results;
  await audit(db, actor!, 'fees-read', 'schedule');
  return {fees, proposals, me: actor!.id};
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
  if (!actor || !['super_admin', 'institute_admin', 'admin', 'finance_admin'].includes(actor.role) || !await can(db, actor, 'fees.read')) return {fees: [] as {course_id: string; amount: number}[]};
  const fees = (await db.prepare('SELECT course_id,amount FROM course_fees').all()).results as {course_id: string; amount: number}[];
  // One audit row per person per ten minutes: every public page view asks for these notes, and a row each time would bury the log.
  if (!await db.prepare("SELECT 1 AS ok FROM audit WHERE actor=? AND action='fee-notes' AND created>?").bind(actor.id, Date.now() - 600_000).first()) await audit(db, actor, 'fee-notes', 'public-pages');
  return {fees};
}

export async function proposeFee(db: Db, actor: Actor | null, courseId: string, amount: unknown, reason: unknown) {
  await requirePermission(db, actor, 'fees.propose');
  if (!money(amount)) throw new Denied(400, 'Enter a whole-rupee amount between 0 and 1,000,000.');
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
  const statements = [db.prepare('UPDATE fee_proposals SET status=?,decided_by=?,decided_at=? WHERE id=? AND status=?').bind(approve ? 'approved' : 'rejected', actor!.id, now, proposalId, 'pending')];
  if (approve) statements.push(db.prepare('INSERT INTO course_fees(course_id,amount,updated_by,updated) VALUES(?,?,?,?) ON CONFLICT(course_id) DO UPDATE SET amount=EXCLUDED.amount,updated_by=EXCLUDED.updated_by,updated=EXCLUDED.updated').bind(p.course_id, p.proposed_amount, actor!.id, now));
  await db.batch(statements);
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
export async function myInvoices(db: Db, actor: Actor | null) {
  if (!actor) throw new Denied(403, 'Sign in to continue.');
  return (await db.prepare('SELECT i.id,i.course_id,c.title,i.amount,i.status,i.created FROM invoices i JOIN courses c ON c.id=i.course_id WHERE i.student_id=? ORDER BY i.created DESC').bind(actor.id).all()).results;
}

export async function getInvoice(db: Db, actor: Actor | null, id: string) {
  if (!actor) throw new Denied(403, 'Sign in to continue.');
  const row = await db.prepare('SELECT i.id,i.student_id,i.course_id,c.title,i.amount,i.status,i.created FROM invoices i JOIN courses c ON c.id=i.course_id WHERE i.id=?').bind(id).first<any>();
  // Same answer for "missing" and "not yours", so invoice ids cannot be probed.
  if (!row || (row.student_id !== actor.id && !await can(db, actor, 'invoices.read_all'))) throw new Denied(404, 'Invoice not found.');
  if (row.student_id !== actor.id) await audit(db, actor, 'invoice-read', id);
  return row;
}

export async function createInvoice(db: Db, actor: Actor | null, studentId: string, courseId: string, amount: unknown) {
  await requirePermission(db, actor, 'invoices.write');
  if (typeof amount !== 'number' || !Number.isInteger(amount) || amount <= 0 || amount > 1_000_000) throw new Denied(400, 'Enter a valid amount.');
  const s = await db.prepare("SELECT id FROM students WHERE id=? AND role='learner' AND active=1").bind(studentId).first();
  if (!s || !await db.prepare('SELECT id FROM courses WHERE id=?').bind(courseId).first()) throw new Denied(404, 'Learner or course not found.');
  if (await db.prepare("SELECT 1 AS ok FROM invoices WHERE student_id=? AND course_id=? AND status='due'").bind(studentId, courseId).first()) throw new Denied(409, 'This learner already has an unpaid invoice for this course.');
  const id = crypto.randomUUID();
  await db.prepare('INSERT INTO invoices(id,student_id,course_id,amount,created_by,created) VALUES(?,?,?,?,?,?)').bind(id, studentId, courseId, amount, actor!.id, Date.now()).run();
  await audit(db, actor!, 'invoice-create', id);
  return {id};
}
