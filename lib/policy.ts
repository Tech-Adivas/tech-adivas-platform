import {createHash} from 'node:crypto';
import type {Db} from '@tech-adivas-tass/platform-kit/lib/db-types';
import {Denied, audit, requirePermission, type Actor} from '@tech-adivas-tass/platform-kit/lib/rbac';
import {notify, recipientsWith} from './notifications';
import {ACK_STATEMENT, LEGAL_GATE, POLICY_TITLE, POLICY_V1_BODY} from './policy-content';

/**
 * Enrolment policy: versions (draft, pending approval, approved, published, archived), programme assignment, and acknowledgement records.
 * Enforcement is OFF unless POLICY_ENFORCE=on and a policy is published, so nothing changes for live enrolments until management activates it.
 */
const num = (v: unknown) => Number(v ?? 0);
export const hashOf = (body: string) => createHash('sha256').update(body, 'utf8').digest('hex');
export const enforcementOn = () => process.env.POLICY_ENFORCE === 'on';
export const legalGate = () => LEGAL_GATE;
const clean = (v: unknown, n: number) => (typeof v === 'string' ? v.trim().slice(0, n) : '');

/** The published policy that applies to a programme: a programme-specific one if assigned, else the general one. */
export async function publishedPolicyFor(db: Db, courseId: string | null) {
  const p = await db.prepare(`SELECT p.id,p.version,p.title,p.body,p.content_hash,p.effective_from FROM policies p WHERE p.status='published' AND (p.effective_from IS NULL OR p.effective_from <= ?)
    AND (NOT EXISTS(SELECT 1 FROM policy_courses c WHERE c.policy_id=p.id) OR EXISTS(SELECT 1 FROM policy_courses c WHERE c.policy_id=p.id AND c.course_id=?))
    ORDER BY (CASE WHEN EXISTS(SELECT 1 FROM policy_courses c WHERE c.policy_id=p.id) THEN 0 ELSE 1 END), p.version DESC LIMIT 1`).bind(Date.now(), courseId).first<any>();
  if (!p) return null;
  return {id: p.id as string, version: num(p.version), title: p.title as string, body: p.body as string, contentHash: p.content_hash as string, effectiveFrom: p.effective_from == null ? null : num(p.effective_from)};
}

/** Whether new payments must be preceded by an acknowledgement for this programme. Off until management activates it. */
export async function policyRequired(db: Db, courseId: string | null) {
  if (!enforcementOn()) return null;
  return publishedPolicyFor(db, courseId);
}

// ---- administration -------------------------------------------------------------------------------------------------------------
export async function listPolicies(db: Db, actor: Actor | null) {
  await requirePermission(db, actor, 'invoices.read_all');
  const rows = (await db.prepare(`SELECT p.id,p.version,p.title,p.status,p.content_hash,p.effective_from,p.created,p.approved_at,p.published_at,p.legal_review_note,c.name AS created_by,a.name AS approved_by,
    (SELECT count(*)::int FROM policy_acceptances x WHERE x.policy_id=p.id) AS acceptances,(SELECT string_agg(course_id,',') FROM policy_courses pc WHERE pc.policy_id=p.id) AS courses
    FROM policies p JOIN students c ON c.id=p.created_by LEFT JOIN students a ON a.id=p.approved_by ORDER BY p.version DESC`).all<any>()).results;
  return {policies: rows.map(r => ({...r, version: num(r.version), created: num(r.created), acceptances: num(r.acceptances), courses: r.courses ? String(r.courses).split(',') : []})), enforcement: enforcementOn(), legalGate: LEGAL_GATE, draftText: POLICY_V1_BODY.length};
}

export async function getPolicy(db: Db, actor: Actor | null, id: string) {
  await requirePermission(db, actor, 'invoices.read_all');
  const p = await db.prepare('SELECT * FROM policies WHERE id=?').bind(id).first<any>();
  if (!p) throw new Denied(404, 'Policy not found.');
  return p;
}

/** A new draft. With no body it starts from the proposed Version 1.0 text; with a body it is a new version of the wording (an edit of a published policy always comes here). */
export async function createDraft(db: Db, actor: Actor | null, input: {body?: unknown; title?: unknown; fromProposed?: unknown}, now = Date.now()) {
  const a = await requirePermission(db, actor, 'fees.propose');
  const body = input.fromProposed === true ? POLICY_V1_BODY : clean(input.body, 60000);
  if (body.length < 200) throw new Denied(400, 'The policy text is too short.');
  const title = clean(input.title, 160) || POLICY_TITLE, id = crypto.randomUUID();
  const next = num((await db.prepare('SELECT coalesce(max(version),0)+1 AS v FROM policies').first<any>())?.v);
  if (await db.prepare("SELECT 1 AS ok FROM policies WHERE status IN ('draft','pending_approval','approved')").first()) throw new Denied(409, 'Finish or discard the version that is already in progress first.');
  await db.prepare('INSERT INTO policies(id,version,title,body,content_hash,status,created_by,created) VALUES(?,?,?,?,?,?,?,?)').bind(id, next, title, body, hashOf(body), 'draft', a.id, now).run();
  await audit(db, a, 'policy-draft', id, {version: next, hash: hashOf(body)});
  return {id, version: next};
}

export async function editDraft(db: Db, actor: Actor | null, id: string, input: {body?: unknown; title?: unknown}) {
  const a = await requirePermission(db, actor, 'fees.propose');
  const body = clean(input.body, 60000), title = clean(input.title, 160);
  if (body.length < 200) throw new Denied(400, 'The policy text is too short.');
  const r = await db.prepare("UPDATE policies SET body=?,content_hash=?,title=coalesce(nullif(?,''),title) WHERE id=? AND status='draft'").bind(body, hashOf(body), title, id).run();
  if (!r.meta.changes) throw new Denied(409, 'Only a draft can be edited. Create a new version instead.');
  await audit(db, a, 'policy-edit', id, {hash: hashOf(body)});
  return {ok: true};
}

export async function discardDraft(db: Db, actor: Actor | null, id: string) {
  const a = await requirePermission(db, actor, 'fees.propose');
  await db.prepare('DELETE FROM policy_courses WHERE policy_id=?').bind(id).run();
  const r = await db.prepare("DELETE FROM policies WHERE id=? AND status='draft'").bind(id).run();
  if (!r.meta.changes) throw new Denied(409, 'Only a draft can be discarded.');
  await audit(db, a, 'policy-discard', id, {});
  return {ok: true};
}

export async function assignCourses(db: Db, actor: Actor | null, id: string, courseIds: unknown) {
  const a = await requirePermission(db, actor, 'fees.propose');
  const ids = Array.isArray(courseIds) ? [...new Set(courseIds.map(x => clean(x, 100)).filter(Boolean))].slice(0, 200) : [];
  const p = await db.prepare('SELECT status FROM policies WHERE id=?').bind(id).first<any>();
  if (!p) throw new Denied(404, 'Policy not found.');
  if (p.status !== 'draft') throw new Denied(409, 'Programmes can only be assigned while the policy is a draft.');
  await db.prepare('DELETE FROM policy_courses WHERE policy_id=?').bind(id).run();
  for (const c of ids) {
    if (!await db.prepare('SELECT 1 AS ok FROM courses WHERE id=?').bind(c).first()) throw new Denied(400, 'One of the programmes was not found.');
    await db.prepare('INSERT INTO policy_courses(policy_id,course_id) VALUES(?,?)').bind(id, c).run();
  }
  await audit(db, a, 'policy-assign', id, {courses: ids});
  return {ok: true};
}

/** Sends a draft to management with the legal review note (what was checked and any conflicts found). */
export async function submitForApproval(db: Db, actor: Actor | null, id: string, legalNote: unknown, now = Date.now()) {
  const a = await requirePermission(db, actor, 'fees.propose');
  const note = clean(legalNote, 4000);
  if (note.length < 20) throw new Denied(400, 'Record what the legal review covered and any conflicts found before sending it for approval.');
  const r = await db.prepare("UPDATE policies SET status='pending_approval',legal_review_note=?,submitted_by=?,submitted_at=? WHERE id=? AND status='draft'").bind(note, a.id, now, id).run();
  if (!r.meta.changes) throw new Denied(409, 'Only a draft can be sent for approval.');
  await audit(db, a, 'policy-submit', id, {});
  await notify(db, await recipientsWith(db, 'fees.approve', {exclude: [a.id]}), {kind: 'policy.approval', title: 'An enrolment policy is waiting for your approval', link: '/admin/policies', dedupeKey: `policy-approval:${id}`}, now);
  return {ok: true};
}

/** Management approval, by someone other than the author. Approval alone does not make it live. */
export async function approvePolicy(db: Db, actor: Actor | null, id: string, approve: boolean, now = Date.now()) {
  const a = await requirePermission(db, actor, 'fees.approve');
  const p = await db.prepare('SELECT status,created_by,submitted_by FROM policies WHERE id=?').bind(id).first<any>();
  if (!p) throw new Denied(404, 'Policy not found.');
  if (p.status !== 'pending_approval') throw new Denied(409, 'This policy is not waiting for approval.');
  if (p.created_by === a.id || p.submitted_by === a.id) throw new Denied(403, 'Someone other than the author must approve the policy.');
  if (!approve) {
    // rejected: this version is archived (its wording stays on record); management starts a new version
    await db.prepare("UPDATE policies SET status='archived',archived_at=? WHERE id=? AND status='pending_approval'").bind(now, id).run();
    await audit(db, a, 'policy-reject', id, {});
    return {ok: true, status: 'archived'};
  }
  await db.prepare("UPDATE policies SET status='approved',approved_by=?,approved_at=? WHERE id=? AND status='pending_approval'").bind(a.id, now, id).run();
  await audit(db, a, 'policy-approve', id, {});
  return {ok: true, status: 'approved'};
}

/** Publishes an approved policy from an effective date and archives the one it replaces. Its snapshot never changes afterwards. Enforcement is still the separate POLICY_ENFORCE switch. */
export async function publishPolicy(db: Db, actor: Actor | null, id: string, effectiveFrom: unknown, now = Date.now()) {
  const a = await requirePermission(db, actor, 'fees.approve');
  const when = effectiveFrom == null || effectiveFrom === '' ? now : Number(effectiveFrom);
  if (!Number.isFinite(when) || when < now - 86_400_000) throw new Denied(400, 'Choose an effective date from today onwards.');
  const p = await db.prepare('SELECT status FROM policies WHERE id=?').bind(id).first<any>();
  if (!p) throw new Denied(404, 'Policy not found.');
  if (p.status !== 'approved') throw new Denied(409, 'Only an approved policy can be published.');
  await db.batch([
    // a newer policy replaces the published one with the same scope: the general policy replaces the general one; a programme policy replaces others for the programmes it covers
    db.prepare(`UPDATE policies SET status='archived',archived_at=? WHERE status='published' AND id<>? AND (
      (NOT EXISTS(SELECT 1 FROM policy_courses x WHERE x.policy_id=policies.id) AND NOT EXISTS(SELECT 1 FROM policy_courses y WHERE y.policy_id=?))
      OR EXISTS(SELECT 1 FROM policy_courses x JOIN policy_courses y ON y.course_id=x.course_id WHERE x.policy_id=policies.id AND y.policy_id=?))`).bind(now, id, id, id),
    db.prepare("UPDATE policies SET status='published',effective_from=?,published_by=?,published_at=? WHERE id=? AND status='approved'").bind(when, a.id, now, id),
  ]);
  await audit(db, a, 'policy-publish', id, {effectiveFrom: when, enforcement: enforcementOn()});
  return {ok: true, enforcement: enforcementOn()};
}

// ---- acknowledgements -----------------------------------------------------------------------------------------------------------
export type AckInput = {capacity: 'self' | 'parent' | 'guardian' | 'employer' | 'staff_on_behalf'; channel: 'online_enrolment' | 'student_portal' | 'front_desk' | 'phone_recorded'; name: string; email?: string; acceptedByUser?: string | null; recordedBy?: string | null;
  studentId?: string | null; applicationId?: string | null; invoiceId?: string | null; orderId?: string | null; courseId: string | null; batchId?: string | null; confirmed: unknown};

/** Stores the acknowledgement with the exact wording and hash that was shown. The time is the server's. A ticked box is required; it is never preselected. */
export async function recordAcknowledgement(db: Db, i: AckInput, now = Date.now()) {
  if (i.confirmed !== true) throw new Denied(400, 'Please read the policy and tick the confirmation to continue.');
  const p = await publishedPolicyFor(db, i.courseId);
  if (!p) throw new Denied(409, 'No policy is published for this programme.');
  if (i.capacity === 'staff_on_behalf' && !i.recordedBy) throw new Denied(400, 'Record which staff member took the acknowledgement.');
  const id = crypto.randomUUID();
  await db.prepare(`INSERT INTO policy_acceptances(id,policy_id,policy_version,content_hash,snapshot,statement,student_id,application_id,invoice_id,order_id,course_id,batch_id,accepted_by_name,accepted_by_email,accepted_by_user,capacity,channel,recorded_by,accepted_at)
    VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`).bind(id, p.id, p.version, p.contentHash, p.body, ACK_STATEMENT, i.studentId ?? null, i.applicationId ?? null, i.invoiceId ?? null, i.orderId ?? null, i.courseId, i.batchId ?? null,
    clean(i.name, 120) || 'Unknown', clean(i.email, 160), i.acceptedByUser ?? null, i.capacity, i.channel, i.recordedBy ?? null, now).run();
  await audit(db, {id: i.recordedBy || i.acceptedByUser || 'visitor', role: i.recordedBy ? 'staff' : 'learner'}, 'policy-accept', id, {policy: p.version, hash: p.contentHash, course: i.courseId, capacity: i.capacity, channel: i.channel});
  return {id, version: p.version};
}

/** Staff records an acknowledgement taken in person or by phone, before an offline collection. */
export async function recordStaffAcknowledgement(db: Db, actor: Actor | null, invoiceId: string, input: Record<string, unknown>, now = Date.now()) {
  const a = await requirePermission(db, actor, 'invoices.write');
  const inv = await db.prepare('SELECT i.id,i.student_id,i.course_id,s.name FROM invoices i JOIN students s ON s.id=i.student_id WHERE i.id=?').bind(invoiceId).first<any>();
  if (!inv) throw new Denied(404, 'Invoice not found.');
  const capacity = clean(input.capacity, 20) as AckInput['capacity'], channel = clean(input.channel, 20) as AckInput['channel'];
  if (!['self', 'parent', 'guardian', 'employer'].includes(capacity)) throw new Denied(400, 'Choose who accepted: the student, a parent, a guardian or an employer.');
  if (!['front_desk', 'phone_recorded'].includes(channel)) throw new Denied(400, 'Choose how it was taken.');
  const who = clean(input.name, 120);
  if (who.length < 2) throw new Denied(400, 'Enter the name of the person who accepted.');
  const r = await recordAcknowledgement(db, {capacity, channel, name: who, email: clean(input.email, 160), recordedBy: a.id, studentId: inv.student_id, invoiceId, courseId: inv.course_id, confirmed: input.confirmed}, now);
  await db.prepare("UPDATE policy_exceptions SET resolved_by=?,resolved_at=?,resolution='Acknowledgement recorded' WHERE invoice_id=? AND resolved_at IS NULL").bind(a.id, now, invoiceId).run();
  return r;
}

/** The acknowledgement that covers an invoice (its own, or the learner's for the same programme). */
export async function acknowledgementFor(db: Db, studentId: string, courseId: string, invoiceId?: string) {
  const r = await db.prepare('SELECT id,policy_version,content_hash,accepted_at,accepted_by_name,capacity,channel FROM policy_acceptances WHERE (invoice_id=? OR (student_id=? AND course_id=?)) ORDER BY accepted_at DESC LIMIT 1').bind(invoiceId ?? '', studentId, courseId).first<any>();
  return r ? {...r, policy_version: num(r.policy_version), accepted_at: num(r.accepted_at)} : null;
}

/**
 * Called after any payment is recorded (any method, any gateway notification). The money is never held back: if enforcement is on and there is no acknowledgement, an exception is opened for follow-up.
 */
export async function flagIfUnacknowledged(db: Db, invoiceId: string, now = Date.now()) {
  if (!enforcementOn()) return false;
  const inv = await db.prepare('SELECT student_id,course_id FROM invoices WHERE id=?').bind(invoiceId).first<any>();
  if (!inv || !await publishedPolicyFor(db, inv.course_id)) return false;
  if (await acknowledgementFor(db, inv.student_id, inv.course_id, invoiceId)) return false;
  await db.prepare("INSERT INTO policy_exceptions(id,kind,invoice_id,student_id,course_id,detail,created) VALUES(?,?,?,?,?,?,?) ON CONFLICT DO NOTHING").bind(crypto.randomUUID(), 'payment_without_acknowledgement', invoiceId, inv.student_id, inv.course_id, 'A payment was received with no policy acknowledgement on record.', now).run();
  return true;
}

export async function openExceptions(db: Db, actor: Actor | null) {
  await requirePermission(db, actor, 'invoices.write');
  return (await db.prepare(`SELECT e.id,e.kind,e.invoice_id,i.invoice_no,s.name AS learner,c.title AS course,e.detail,e.created FROM policy_exceptions e LEFT JOIN invoices i ON i.id=e.invoice_id JOIN students s ON s.id=e.student_id LEFT JOIN courses c ON c.id=e.course_id WHERE e.resolved_at IS NULL ORDER BY e.created`).all<any>()).results.map(x => ({...x, created: num(x.created)}));
}

/** The policy the learner agreed to for a programme: their own acknowledged version (kept forever), plus whether a newer one is now published. */
export async function myPolicy(db: Db, actor: Actor | null, courseId: string) {
  if (!actor) throw new Denied(403, 'Please sign in.');
  const acked = await db.prepare('SELECT id,policy_version,content_hash,snapshot,accepted_at,accepted_by_name,capacity FROM policy_acceptances WHERE student_id=? AND course_id=? ORDER BY accepted_at DESC LIMIT 1').bind(actor.id, courseId).first<any>();
  const current = await publishedPolicyFor(db, courseId);
  return {acknowledged: acked ? {id: acked.id, version: num(acked.policy_version), hash: acked.content_hash, body: acked.snapshot, at: num(acked.accepted_at), by: acked.accepted_by_name, capacity: acked.capacity} : null,
    current: current ? {version: current.version, title: current.title, body: current.body} : null};
}
