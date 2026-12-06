import type {Db} from '@tech-adivas-tass/platform-kit/lib/db-types';
import {notify, recipientsWith} from './notifications';
import {Denied, audit, can, isAdminRole, requirePermission, type Actor} from '@tech-adivas-tass/platform-kit/lib/rbac';
import {MAX_FEE} from './fees';
import {addMember} from './ops';
import {inviteUser, showLink} from '@tech-adivas-tass/platform-kit/lib/invite';

/**
 * Admissions: a lead becomes an application (counsellor or administrator), a different administrator decides it (approve with the agreed fee, or reject
 * with a reason), and an administrator enrols the approved applicant into a batch (creating the learner account when there is none). Finance then raises
 * the invoice: approved and enrolled applicants without an invoice appear in Collections under "Learners to bill".
 */
export const APPLICATION_STATUSES = ['submitted', 'approved', 'enrolled', 'rejected', 'withdrawn'] as const;
const OPEN_BATCH = ['planned', 'open', 'running'];
const REF_CHARS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const num = (v: unknown) => Number(v ?? 0);
const text = (v: unknown, n: number) => (typeof v === 'string' ? v.trim().slice(0, n) : '');
/** Public enquiry names can carry digits or symbols that account names do not allow; keep the letters. */
const cleanName = (v: unknown) => String(v ?? '').replace(/[^\p{L}\p{M} .'-]/gu, ' ').replace(/\s+/g, ' ').trim();
const reference = (now: number) => { const r = crypto.getRandomValues(new Uint8Array(5)); return `AD-${new Date(now + 19_800_000).getUTCFullYear()}-${[...r].map(b => REF_CHARS[b % REF_CHARS.length]).join('')}`; };

async function event(db: Db, applicationId: string, kind: string, actorId: string | null, note = '', now = Date.now()) {
  await db.prepare('INSERT INTO application_events(id,application_id,kind,actor_id,note,created) VALUES(?,?,?,?,?,?)').bind(crypto.randomUUID(), applicationId, kind, actorId, note.slice(0, 300), now).run();
}

/** Counsellors work their own leads; administrators see everything. Same answer for "missing" and "not yours". */
async function leadFor(db: Db, actor: Actor | null, leadId: string) {
  await requirePermission(db, actor, 'leads.write');
  const lead = await db.prepare('SELECT id,name,email,phone,place,status,owner_id,interest_course_id FROM leads WHERE id=?').bind(leadId).first<any>();
  if (!lead || (!await can(db, actor, 'leads.read_all') && lead.owner_id !== actor!.id)) throw new Denied(404, 'Lead not found.');
  return lead;
}

export async function createApplication(db: Db, actor: Actor | null, input: {leadId?: unknown; courseId?: unknown; preferredBatchId?: unknown; audience?: unknown; note?: unknown}, now = Date.now()) {
  const lead = await leadFor(db, actor, text(input.leadId, 100));
  if (lead.status === 'lost') throw new Denied(409, 'This lead is marked lost. Re-open the lead first.');
  if (lead.status === 'enrolled') throw new Denied(409, 'This lead is already enrolled.');
  const courseId = text(input.courseId, 100) || lead.interest_course_id;
  if (!courseId) throw new Denied(400, 'Choose the course the applicant is applying for.');
  const course = await db.prepare('SELECT id,title FROM courses WHERE id=?').bind(courseId).first<{id: string; title: string}>();
  if (!course) throw new Denied(404, 'Course not found.');
  const audience = text(input.audience, 20) || 'college';
  if (!['school', 'college', 'professional'].includes(audience)) throw new Denied(400, 'Choose school, college or professional.');
  const preferred = text(input.preferredBatchId, 100) || null;
  if (preferred && !await db.prepare(`SELECT 1 AS ok FROM batches WHERE id=? AND course_id=? AND status IN ('planned','open','running')`).bind(preferred, courseId).first()) throw new Denied(400, 'That batch is not open for this course.');
  const fee = await db.prepare('SELECT amount FROM course_fees WHERE course_id=?').bind(courseId).first<{amount: unknown}>();
  const id = crypto.randomUUID(), ref = reference(now), note = text(input.note, 500);
  const r = await db.prepare(`INSERT INTO applications(id,lead_id,course_id,status,created,created_by,reference,preferred_batch_id,fee_amount,audience,note,updated)
      SELECT ?,?,?,'submitted',?,?,?,?,?,?,?,? WHERE NOT EXISTS (SELECT 1 FROM applications WHERE lead_id=? AND course_id=? AND status IN ('submitted','approved'))`)
    .bind(id, lead.id, courseId, now, actor!.id, ref, preferred, fee ? num(fee.amount) : null, audience, note, now, lead.id, courseId).run();
  if (!r.meta.changes) throw new Denied(409, 'This applicant already has an open application for this course.');
  await event(db, id, 'submitted', actor!.id, note, now);
  await audit(db, actor!, 'application-create', id, {lead: lead.id, course: courseId, reference: ref});
  await notify(db, await recipientsWith(db, 'leads.assign', {exclude: [actor!.id]}), {kind: 'admissions.submitted', title: `New application for ${course.title}: ${lead.name}`, link: '/admin/admissions', dedupeKey: `application-new:${id}`}, now);
  return {id, reference: ref};
}

export async function listApplications(db: Db, actor: Actor | null, o: {status?: string; q?: string; offset?: number} = {}) {
  const all = await can(db, actor, 'leads.read_all');
  if (!all) await requirePermission(db, actor, 'leads.read_assigned');
  const st = (APPLICATION_STATUSES as readonly string[]).includes(o.status || '') ? o.status : null, q = text(o.q, 80).toLowerCase();
  const where = [st ? 'a.status=?' : '1=1', all ? '1=1' : '(l.owner_id=? OR a.created_by=?)', q ? '(lower(l.name) LIKE ? OR lower(l.email) LIKE ? OR l.phone LIKE ? OR lower(a.reference) LIKE ?)' : '1=1'];
  const bind = [...(st ? [st] : []), ...(all ? [] : [actor!.id, actor!.id]), ...(q ? [`%${q}%`, `%${q}%`, `%${q}%`, `%${q}%`] : [])];
  const offset = Math.max(0, Math.floor(o.offset || 0)), PAGE = 100;
  const rows = (await db.prepare(`SELECT a.id,a.reference,a.status,a.fee_amount,a.fee_confirmed,a.created,a.audience,a.decision_reason,c.title AS course,l.id AS lead_id,l.name,l.email,l.phone,b.code AS batch
      FROM applications a LEFT JOIN leads l ON l.id=a.lead_id JOIN courses c ON c.id=a.course_id LEFT JOIN batches b ON b.id=a.batch_id WHERE ${where.join(' AND ')} ORDER BY a.created DESC LIMIT ${PAGE + 1} OFFSET ${offset}`).bind(...bind).all<any>()).results;
  const counts = (await db.prepare(`SELECT a.status,count(*)::int AS n FROM applications a LEFT JOIN leads l ON l.id=a.lead_id WHERE ${all ? '1=1' : '(l.owner_id=? OR a.created_by=?)'} GROUP BY a.status`).bind(...(all ? [] : [actor!.id, actor!.id])).all<any>()).results;
  return {applications: rows.slice(0, PAGE).map(r => ({...r, created: num(r.created), fee_amount: r.fee_amount == null ? null : num(r.fee_amount), fee_confirmed: num(r.fee_confirmed) > 0})),
    hasMore: rows.length > PAGE, nextOffset: offset + PAGE, counts: Object.fromEntries(counts.map(c => [c.status, num(c.n)])), canDecide: await can(db, actor, 'leads.assign'), canEnrol: isAdminRole(actor?.role)};
}

export async function getApplication(db: Db, actor: Actor | null, id: string) {
  const all = await can(db, actor, 'leads.read_all');
  if (!all) await requirePermission(db, actor, 'leads.read_assigned');
  const a = await db.prepare(`SELECT a.*,c.title AS course,l.name,l.email,l.phone,l.place,l.owner_id,l.status AS lead_status,l.message,cf.amount AS course_fee,cb.name AS created_by_name,db.name AS decided_by_name
      FROM applications a LEFT JOIN leads l ON l.id=a.lead_id JOIN courses c ON c.id=a.course_id LEFT JOIN course_fees cf ON cf.course_id=a.course_id LEFT JOIN students cb ON cb.id=a.created_by LEFT JOIN students db ON db.id=a.decided_by WHERE a.id=?`).bind(id).first<any>();
  if (!a || (!all && a.owner_id !== actor!.id && a.created_by !== actor!.id)) throw new Denied(404, 'Application not found.');
  const events = (await db.prepare('SELECT e.kind,e.note,e.created,s.name AS actor FROM application_events e LEFT JOIN students s ON s.id=e.actor_id WHERE e.application_id=? ORDER BY e.created').bind(id).all<any>()).results.map(e => ({...e, created: num(e.created)}));
  const batches = (await db.prepare(`SELECT b.id,b.code,b.mode,b.starts_on,b.capacity,(SELECT count(*) FROM batch_members m WHERE m.batch_id=b.id AND m.status='active')::int AS used FROM batches b WHERE b.course_id=? AND b.status IN ('planned','open','running') ORDER BY b.starts_on`).bind(a.course_id).all<any>()).results
    .map(b => ({...b, starts_on: num(b.starts_on), capacity: num(b.capacity), used: num(b.used), seats: num(b.capacity) - num(b.used)}));
  const {id: _id, ...rest} = a;
  return {...rest, id: a.id, created: num(a.created), decided_at: a.decided_at == null ? null : num(a.decided_at), enrolled_at: a.enrolled_at == null ? null : num(a.enrolled_at), fee_amount: a.fee_amount == null ? null : num(a.fee_amount), course_fee: a.course_fee == null ? null : num(a.course_fee), fee_confirmed: num(a.fee_confirmed) > 0, events, batches};
}

async function leadStatus(db: Db, leadId: string | null, status: string, from: string[], won?: string) {
  if (!leadId) return;
  await db.prepare(`UPDATE leads SET status=?,updated=?${won ? ',won_course_id=?' : ''} WHERE id=? AND status IN (${from.map(() => '?').join(',')})`).bind(status, Date.now(), ...(won ? [won] : []), leadId, ...from).run();
}
const BEFORE_OFFER = ['new', 'contacted', 'qualified', 'demo_scheduled', 'demo_attended'];

/** Approve (with the agreed fee) or reject (with a reason). Someone other than the person who raised the application decides it. */
export async function decideApplication(db: Db, actor: Actor | null, id: string, approve: boolean, input: {reason?: unknown; feeAmount?: unknown} = {}, now = Date.now()) {
  await requirePermission(db, actor, 'leads.assign');
  const a = await db.prepare('SELECT a.id,a.status,a.created_by,a.lead_id,a.fee_amount,c.title FROM applications a JOIN courses c ON c.id=a.course_id WHERE a.id=?').bind(id).first<any>();
  if (!a) throw new Denied(404, 'Application not found.');
  if (a.status !== 'submitted') throw new Denied(409, `This application is already ${a.status}.`);
  if (a.created_by && a.created_by === actor!.id) throw new Denied(403, 'Another administrator must decide an application you raised.');
  const reason = text(input.reason, 300);
  if (!approve && reason.length < 10) throw new Denied(400, 'Give a reason for rejecting (at least 10 characters).');
  let fee: number | null = a.fee_amount == null ? null : num(a.fee_amount);
  if (approve) {
    if (input.feeAmount !== undefined && input.feeAmount !== '' && input.feeAmount !== null) {
      if (typeof input.feeAmount !== 'number' || !Number.isInteger(input.feeAmount) || input.feeAmount <= 0 || input.feeAmount > MAX_FEE) throw new Denied(400, 'Enter the agreed fee as a whole number of rupees.');
      fee = input.feeAmount;
    }
    if (fee === null) throw new Denied(400, 'Enter the fee agreed with the applicant. No approved fee is on file for this course.');
  }
  const r = await db.prepare("UPDATE applications SET status=?,decided_by=?,decided_at=?,decision_reason=?,fee_amount=?,fee_confirmed=?,updated=? WHERE id=? AND status='submitted'")
    .bind(approve ? 'approved' : 'rejected', actor!.id, now, reason, approve ? fee : a.fee_amount, approve ? 1 : 0, now, id).run();
  if (!r.meta.changes) throw new Denied(409, 'This application was decided by someone else just now.');
  if (approve) await leadStatus(db, a.lead_id, 'admission_offered', BEFORE_OFFER);
  await event(db, id, approve ? 'approved' : 'rejected', actor!.id, approve ? `Fee ₹${fee!.toLocaleString('en-IN')}${reason ? ' · ' + reason : ''}` : reason, now);
  await audit(db, actor!, approve ? 'application-approve' : 'application-reject', id, {fee: approve ? fee : undefined, reason});
  if (a.created_by) await notify(db, [a.created_by], {kind: 'admissions.decided', title: `Application ${approve ? 'approved' : 'rejected'}: ${a.title}`, link: '/admin/admissions', dedupeKey: `application-decided:${id}`}, now);
  return {ok: true, status: approve ? 'approved' : 'rejected'};
}

/**
 * Enrols an approved applicant: finds or creates the learner account (an invitation e-mail is queued for a new one), seats them in the chosen batch
 * (capacity checked atomically), marks the lead enrolled and tells Finance to raise the invoice. Administrators only.
 */
export async function enrolApplication(db: Db, actor: Actor | null, id: string, input: {batchId?: unknown}, baseUrl: string, now = Date.now()) {
  if (!actor || !isAdminRole(actor.role)) throw new Denied(403, 'Enrolment is done by an administrator.');
  const a = await db.prepare('SELECT a.id,a.status,a.student_id,a.lead_id,a.course_id,a.audience,a.fee_amount,l.name,l.email,l.phone,l.place,c.title FROM applications a LEFT JOIN leads l ON l.id=a.lead_id JOIN courses c ON c.id=a.course_id WHERE a.id=?').bind(id).first<any>();
  if (!a) throw new Denied(404, 'Application not found.');
  if (a.status !== 'approved') throw new Denied(409, a.status === 'enrolled' ? 'This applicant is already enrolled.' : 'Only an approved application can be enrolled.');
  const batchId = text(input.batchId, 100);
  const b = await db.prepare('SELECT id,code,course_id,status,capacity,(SELECT count(*) FROM batch_members m WHERE m.batch_id=batches.id AND m.status=\'active\')::int AS used FROM batches WHERE id=?').bind(batchId).first<any>();
  if (!b || b.course_id !== a.course_id || !OPEN_BATCH.includes(b.status)) throw new Denied(400, 'Choose an open batch of this course.');
  if (num(b.used) >= num(b.capacity)) throw new Denied(409, `Batch ${b.code} is full. Choose another batch.`);
  let studentId: string | null = a.student_id, inviteUrl = '', emailQueued = false;
  if (!studentId) {
    const existing = await db.prepare("SELECT id,role,active FROM students WHERE lower(email)=lower(?)").bind(a.email).first<any>();
    if (existing) {
      if (existing.role !== 'learner' || num(existing.active) !== 1) throw new Denied(409, 'This email already belongs to another kind of account. Fix the applicant\'s email first.');
      studentId = existing.id;
    } else {
      const inv = await inviteUser(db, actor, {name: cleanName(a.name), email: a.email, phone: a.phone, place: a.place || 'Not given', role: 'learner', audience: a.audience}, baseUrl, now);
      studentId = inv.id; inviteUrl = showLink(actor.role, 'learner', inv.inviteUrl); emailQueued = inv.emailQueued;
    }
    await db.prepare('UPDATE applications SET student_id=?,updated=? WHERE id=? AND student_id IS NULL').bind(studentId, now, id).run();   // a retry after a full batch finds the account
  }
  await addMember(db, actor, batchId, studentId!);
  await db.prepare('UPDATE batch_members SET application_id=? WHERE batch_id=? AND student_id=?').bind(id, batchId, studentId).run();
  const r = await db.prepare("UPDATE applications SET status='enrolled',batch_id=?,enrolled_by=?,enrolled_at=?,updated=? WHERE id=? AND status='approved'").bind(batchId, actor.id, now, now, id).run();
  if (!r.meta.changes) throw new Denied(409, 'This application changed while enrolling. Open it again and check.');
  await leadStatus(db, a.lead_id, 'enrolled', [...BEFORE_OFFER, 'admission_offered'], a.course_id);
  await event(db, id, 'enrolled', actor.id, `Batch ${b.code}`, now);
  await audit(db, actor, 'application-enrol', id, {student: studentId, batch: batchId});
  await notify(db, await recipientsWith(db, 'invoices.write'), {kind: 'admissions.enrolled', title: `${a.name} is enrolled in ${a.title}: raise the invoice${a.fee_amount ? ` (agreed fee ₹${num(a.fee_amount).toLocaleString('en-IN')})` : ''}`, link: '/admin/invoices', dedupeKey: `application-enrolled:${id}`}, now);
  return {ok: true, studentId, batch: b.code, inviteUrl, emailQueued};
}

export async function withdrawApplication(db: Db, actor: Actor | null, id: string, reason: unknown, now = Date.now()) {
  if (!actor) throw new Denied(403, 'Sign in to continue.');
  const a = await db.prepare('SELECT a.id,a.status,a.created_by,l.owner_id FROM applications a LEFT JOIN leads l ON l.id=a.lead_id WHERE a.id=?').bind(id).first<any>();
  const admin = await can(db, actor, 'leads.assign');
  if (!a || (!admin && a.created_by !== actor.id && a.owner_id !== actor.id)) throw new Denied(404, 'Application not found.');
  const why = text(reason, 300);
  if (why.length < 5) throw new Denied(400, 'Say why the application is being withdrawn.');
  const r = await db.prepare("UPDATE applications SET status='withdrawn',decision_reason=?,updated=? WHERE id=? AND status IN ('submitted','approved')").bind(why, now, id).run();
  if (!r.meta.changes) throw new Denied(409, 'Only an application that is not yet enrolled can be withdrawn.');
  await event(db, id, 'withdrawn', actor.id, why, now);
  await audit(db, actor, 'application-withdraw', id, {reason: why});
  return {ok: true};
}
