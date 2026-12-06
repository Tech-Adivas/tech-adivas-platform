import type {Db} from '@tech-adivas-tass/platform-kit/lib/db-types';
import {Denied, audit, requirePermission, type Actor} from '@tech-adivas-tass/platform-kit/lib/rbac';
import {notify, recipientsWith} from './notifications';
import type {Storage} from './storage';
import * as V from '@tech-adivas-tass/platform-kit/lib/validate';
import {assertValid} from '@tech-adivas-tass/platform-kit/lib/invalid';
import {randomToken} from '@tech-adivas-tass/platform-kit/lib/passwords';
import {normPhone} from './leads';

/**
 * A person's control over their own data: change their contact details, download everything held about them, and ask for erasure.
 * Erasure is reviewed by an administrator and then ANONYMISES the account: contact details, conversations, sign-in material and
 * personal profiles are removed; the records the institute must keep (certificates, invoices, attendance, marks) remain, attached to
 * an account that no longer says who it was. Nothing here accepts another person's id.
 */
const self = (actor: Actor | null) => { if (!actor) throw new Denied(403, 'Sign in to continue.'); return actor; };

export async function updateMyContact(db: Db, actor: Actor | null, i: {phone?: unknown; place?: unknown}) {
  const a = self(actor);
  const v = assertValid(V.check({phone: V.phone(i.phone), place: V.placeName(i.place, 'Place')})).values;
  await db.prepare('UPDATE students SET phone=?,place=? WHERE id=?').bind(v.phone, v.place, a.id).run();
  await audit(db, a, 'profile-update', a.id);
  return {ok: true, phone: v.phone, place: v.place};
}

export async function myProfile(db: Db, actor: Actor | null) {
  const a = self(actor);
  const u = await db.prepare('SELECT id,name,email,phone,place,role,audience,created FROM students WHERE id=?').bind(a.id).first<any>();
  if (!u) throw new Denied(404, 'Account not found.');
  const open = await db.prepare("SELECT id,created,reason FROM data_requests WHERE user_id=? AND kind='erasure' AND status='open'").bind(a.id).first<any>();
  return {profile: u, erasureRequest: open ?? null, canRequestErasure: ['learner', 'parent'].includes(u.role)};
}

/** Everything held about the signed-in person, as one JSON document. Never includes password material or authenticator secrets. */
export async function exportMyData(db: Db, actor: Actor | null, now = Date.now()) {
  const a = self(actor), id = a.id;
  const q = async (sql: string, ...args: unknown[]) => (await db.prepare(sql).bind(...args).all<any>()).results;
  const account = await db.prepare('SELECT id,name,email,phone,place,role,audience,created,activated_at,consent,consent_note FROM students WHERE id=?').bind(id).first<any>();
  if (!account) throw new Denied(404, 'Account not found.');
  const data = {
    exportedAt: new Date(now).toISOString(), account,
    enrolments: await q('SELECT e.course_id,c.title,e.starts,e.active FROM enrolments e JOIN courses c ON c.id=e.course_id WHERE e.student_id=?', id),
    batches: await q('SELECT b.code,c.title AS course,m.status,m.joined FROM batch_members m JOIN batches b ON b.id=m.batch_id JOIN courses c ON c.id=b.course_id WHERE m.student_id=?', id),
    attendance: await q('SELECT s.starts,s.topic,a.status FROM attendance a JOIN batch_sessions s ON s.id=a.session_id WHERE a.student_id=? ORDER BY s.starts', id),
    weeksCompleted: (await q("SELECT lesson_id,completed FROM progress WHERE student_id=? AND lesson_id LIKE 'wk:%'", id)).map(r => ({week: r.lesson_id, completed: r.completed})),
    quizAttempts: await q("SELECT q.title,t.attempt_no,t.started,t.submitted_at,t.score,t.max_score,t.released FROM quiz_attempts t JOIN quizzes q ON q.id=t.quiz_id WHERE t.student_id=? AND t.status='submitted' ORDER BY t.started", id),
    assignments: await q('SELECT a.title,s.attempt,s.status,s.score,s.feedback,s.content,s.created FROM assignment_submissions s JOIN assignments a ON a.id=s.assignment_id WHERE s.student_id=? ORDER BY s.created', id),
    certificates: await q('SELECT c.title AS course,x.verify_code,x.issued_at,x.revoked_at FROM certificates x JOIN courses c ON c.id=x.course_id WHERE x.student_id=?', id),
    invoices: await q('SELECT i.amount,i.status,i.created,c.title AS course FROM invoices i JOIN courses c ON c.id=i.course_id WHERE i.student_id=?', id),
    guardians: await q('SELECT u.name,g.relationship,g.created,g.revoked_at FROM guardianships g JOIN students u ON u.id=g.guardian_id WHERE g.student_id=?', id),
    tutorConversations: await q('SELECT course_id,role,content,created FROM tutor_messages WHERE user_id=? ORDER BY created', id),
    mockInterviews: await Promise.all((await q('SELECT s.id,s.course_id,s.kind,s.status,s.feedback,s.created FROM interview_sessions s WHERE s.user_id=? ORDER BY s.created', id)).map(async x => ({...x, turns: await q('SELECT n,role,content FROM interview_turns WHERE session_id=? ORDER BY n', x.id)}))),
    placementProfile: await db.prepare('SELECT * FROM placement_profiles WHERE user_id=?').bind(id).first<any>(),
    jobApplications: await q('SELECT o.title,a.status,a.note,a.created FROM job_applications a JOIN opportunities o ON o.id=a.opportunity_id WHERE a.user_id=?', id),
    placementOutcomes: await q('SELECT e.name AS employer,p.role_title,p.kind,p.start_date,p.evidence,p.verified_at,p.learner_confirmed_at,p.voided_at,p.created FROM placement_outcomes p JOIN employers e ON e.id=p.employer_id WHERE p.user_id=?', id),
    interactiveResults: await q('SELECT course_id,unit_id,block_id,item_id,correct,first_try,attempts,updated FROM interactive_results WHERE student_id=? ORDER BY course_id,unit_id,block_id,item_id', id),
    resume: await db.prepare('SELECT data,updated FROM resumes WHERE student_id=?').bind(id).first<any>(),
    interests: (await q('SELECT subject FROM student_interests WHERE student_id=?', id)).map(r => r.subject),
    notifications: await q('SELECT kind,title,body,created FROM notifications WHERE user_id=? ORDER BY created DESC LIMIT 200', id),
    announcementsPosted: await q('SELECT title,body,created FROM announcements WHERE author_id=?', id),
  };
  await audit(db, a, 'data-export', id);
  return data;
}

export async function requestErasure(db: Db, actor: Actor | null, reason: unknown, now = Date.now()) {
  const a = self(actor);
  if (!['learner', 'parent'].includes(a.role)) throw new Denied(403, 'Staff accounts are closed by an administrator. Ask your administrator.');
  const why = reason === undefined || reason === null || reason === '' ? ({ok: true as const, value: ''}) : V.paragraph(reason, 1, 500, 'The reason');
  if (!why.ok) throw new Denied(400, why.error);
  const id = crypto.randomUUID();
  try { await db.prepare("INSERT INTO data_requests(id,user_id,kind,reason,created) VALUES(?,?,'erasure',?,?)").bind(id, a.id, why.value, now).run(); }
  catch (e: any) { if (e?.code === '23505' || /one_open_data_request|duplicate key/i.test(String(e?.message))) throw new Denied(409, 'You already have a deletion request waiting for review.'); throw e; }
  await audit(db, a, 'erasure-request', id);
  await notify(db, await recipientsWith(db, 'permissions.grant'), {kind: 'privacy.erasure_requested', title: 'A data deletion request needs review', link: '/admin/data-requests', dedupeKey: `erasure:${id}`}, now);
  return {id};
}

export async function withdrawErasureRequest(db: Db, actor: Actor | null, now = Date.now()) {
  const a = self(actor);
  const r = await db.prepare("UPDATE data_requests SET status='declined',handled_at=?,note='Withdrawn by the person' WHERE user_id=? AND kind='erasure' AND status='open'").bind(now, a.id).run();
  if (!r.meta.changes) throw new Denied(404, 'You have no deletion request waiting.');
  return {ok: true};
}

export async function listDataRequests(db: Db, actor: Actor | null) {
  await requirePermission(db, actor, 'permissions.grant');
  return (await db.prepare(`SELECT r.id,r.kind,r.reason,r.status,r.created,r.handled_at,r.note,u.name,u.email,u.role,u.active,h.name AS handled_by_name
    FROM data_requests r JOIN students u ON u.id=r.user_id LEFT JOIN students h ON h.id=r.handled_by ORDER BY (r.status='open') DESC,r.created DESC LIMIT 100`).all<any>()).results;
}

/** Removes the personal details of one account. Returns what was removed, never the person's data. */
export async function anonymiseAccount(db: Db, userId: string, storage: Storage | null = null, now = Date.now()) {
  const u = await db.prepare('SELECT id,role,email FROM students WHERE id=?').bind(userId).first<any>();
  if (!u) throw new Denied(404, 'Account not found.');
  if (!['learner', 'parent'].includes(u.role)) throw new Denied(409, 'Only learner and parent accounts are erased this way.');
  const files = (await db.prepare('SELECT id,storage_key FROM files WHERE owner_id=? AND deleted_at IS NULL').bind(userId).all<any>()).results;
  const sub = (sql: string, ...args: unknown[]) => db.prepare(sql).bind(...args);
  await db.batch([
    sub("UPDATE students SET name='Former user',email=?,phone='',place='',password_hash=?,salt=?,active=0,consent=0,consent_note='',must_change=1 WHERE id=?", `erased-${userId}@erased.invalid`, randomToken(32), randomToken(16), userId),
    sub('DELETE FROM sessions WHERE student_id=?', userId), sub('DELETE FROM notifications WHERE user_id=?', userId), sub('DELETE FROM notification_prefs WHERE user_id=?', userId),
    sub('DELETE FROM password_resets WHERE user_id=?', userId), sub('DELETE FROM mfa_recovery WHERE user_id=?', userId), sub('DELETE FROM mfa_secrets WHERE user_id=?', userId),
    sub('DELETE FROM interactive_results WHERE student_id=?', userId), sub('DELETE FROM tutor_messages WHERE user_id=?', userId), sub('DELETE FROM interview_sessions WHERE user_id=?', userId), sub('DELETE FROM interview_consents WHERE user_id=?', userId),
    sub('DELETE FROM placement_outcomes WHERE user_id=?', userId), sub('DELETE FROM placement_profiles WHERE user_id=?', userId), sub('DELETE FROM job_applications WHERE user_id=?', userId), sub('DELETE FROM passport_shares WHERE user_id=?', userId), sub('DELETE FROM resumes WHERE student_id=?', userId), sub('DELETE FROM student_interests WHERE student_id=?', userId),
    sub("UPDATE guardianships SET revoked_at=COALESCE(revoked_at,?),revoke_reason=CASE WHEN revoked_at IS NULL THEN 'Account erased' ELSE revoke_reason END WHERE student_id=? OR guardian_id=?", now, userId, userId),
    sub("UPDATE assignment_submissions SET content='[erased]' WHERE student_id=?", userId), sub('UPDATE files SET deleted_at=? WHERE owner_id=? AND deleted_at IS NULL', now, userId),
    sub('DELETE FROM enquiries WHERE lower(email)=lower(?)', u.email),
    sub("UPDATE leads SET name='Former user',email='',phone='',phone_norm='erased-'||id,place='',organisation='',message='',status=CASE WHEN status='enrolled' THEN status ELSE 'lost' END WHERE lower(email)=lower(?)", u.email),
  ]);
  let objectsRemoved = 0, objectsFailed = 0;
  for (const f of files) { if (!storage) { objectsFailed++; continue; } try { await storage.delete(f.storage_key); objectsRemoved++; } catch { objectsFailed++; } }
  return {files: files.length, objectsRemoved, objectsFailed};
}

export async function resolveDataRequest(db: Db, actor: Actor | null, requestId: unknown, decision: unknown, note: unknown, storage: Storage | null = null, now = Date.now()) {
  await requirePermission(db, actor, 'permissions.grant');
  const r = typeof requestId === 'string' ? await db.prepare('SELECT id,user_id,status FROM data_requests WHERE id=?').bind(requestId).first<any>() : null;
  if (!r) throw new Denied(404, 'Request not found.');
  if (r.status !== 'open') throw new Denied(409, 'This request was already handled.');
  const d = V.oneOf(decision, ['complete', 'decline'] as const, 'Decision'); if (!d.ok) throw new Denied(400, d.error);
  const n = V.paragraph(note ?? '', d.value === 'decline' ? 5 : 0, 500, 'The note'); if (!n.ok) throw new Denied(400, n.error);
  if (r.user_id === actor!.id) throw new Denied(403, 'Another administrator must handle your own request.');
  let result: Awaited<ReturnType<typeof anonymiseAccount>> | null = null;
  if (d.value === 'complete') result = await anonymiseAccount(db, r.user_id, storage, now);
  await db.prepare("UPDATE data_requests SET status=?,handled_by=?,handled_at=?,note=? WHERE id=?").bind(d.value === 'complete' ? 'completed' : 'declined', actor!.id, now, n.value, r.id).run();
  await audit(db, actor!, d.value === 'complete' ? 'erasure-complete' : 'erasure-decline', r.id);
  return {ok: true, ...(result ?? {})};
}

/**
 * Erasure for people who only ever sent an enquiry, brochure request or callback request and have no account.
 * An administrator looks the person up by e-mail address or mobile number, sees only HOW MANY records match, and confirms.
 * Enquiry rows and queued or sent e-mails are deleted; leads and their follow-up notes are anonymised (the lead row stays so counts,
 * the audit trail and an enrolment history remain, without the person's details). A person who has an account is refused:
 * their request goes through the normal data request, which covers everything.
 */
function enquiryKey(i: {email?: unknown; phone?: unknown}) {
  const email = typeof i.email === 'string' ? i.email.trim().toLowerCase() : '';
  const phoneRaw = typeof i.phone === 'string' ? i.phone.trim() : '';
  const phone = phoneRaw ? normPhone(phoneRaw) : '';
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Denied(400, 'Enter a valid e-mail address.');
  if (phoneRaw && !phone) throw new Denied(400, 'Enter a valid 10-digit mobile number.');
  if (!email && !phone) throw new Denied(400, 'Enter an e-mail address or a mobile number.');
  return {email, phone};
}

async function enquiryMatches(db: Db, k: {email: string; phone: string}) {
  if (k.email && await db.prepare('SELECT 1 AS ok FROM students WHERE lower(email)=?').bind(k.email).first())
    throw new Denied(409, 'This e-mail address belongs to an account. Use the person\'s data request instead.');
  if (k.phone && await db.prepare("SELECT 1 AS ok FROM students WHERE right(regexp_replace(phone,'\\D','','g'),10)=?").bind(k.phone).first())
    throw new Denied(409, 'This mobile number belongs to an account. Use the person\'s data request instead.');
  const leads = (await db.prepare("SELECT id,enquiry_id FROM leads WHERE (?<>'' AND lower(email)=?) OR (?<>'' AND phone_norm=?)").bind(k.email, k.email, k.phone, k.phone).all<any>()).results;
  const enquiries = (await db.prepare("SELECT id FROM enquiries WHERE (?<>'' AND lower(email)=?) OR (?<>'' AND right(regexp_replace(phone,'\\D','','g'),10)=?)").bind(k.email, k.email, k.phone, k.phone).all<any>()).results;
  const mails = k.email ? (await db.prepare('SELECT id FROM email_outbox WHERE lower(to_email)=?').bind(k.email).all<any>()).results : [];
  return {leads, enquiries, mails};
}

/** Counts only: no name, number or message is returned. */
export async function previewEnquiryErasure(db: Db, actor: Actor | null, input: {email?: unknown; phone?: unknown}) {
  await requirePermission(db, actor, 'permissions.grant');
  const m = await enquiryMatches(db, enquiryKey(input));
  return {leads: m.leads.length, enquiries: m.enquiries.length, emails: m.mails.length};
}

export async function eraseEnquiryData(db: Db, actor: Actor | null, input: {email?: unknown; phone?: unknown}, now = Date.now()) {
  await requirePermission(db, actor, 'permissions.grant');
  const k = enquiryKey(input), m = await enquiryMatches(db, k);
  if (!m.leads.length && !m.enquiries.length && !m.mails.length) throw new Denied(404, 'No enquiry records match.');
  const leadIds = m.leads.map((l: any) => l.id), enquiryIds = [...new Set([...m.enquiries.map((e: any) => e.id), ...m.leads.map((l: any) => l.enquiry_id).filter(Boolean)])];
  const sub = (sql: string, ...args: unknown[]) => db.prepare(sql).bind(...args);
  const stmts = [];
  if (leadIds.length) stmts.push(
    sub("UPDATE lead_followups SET note='[erased]' WHERE lead_id = ANY(?)", leadIds),
    sub("UPDATE leads SET name='Former contact',email='',phone='',phone_norm='erased-'||id,place='',organisation='',message='',source_detail='',enquiry_id=NULL,status=CASE WHEN status='enrolled' THEN status ELSE 'lost' END,updated=? WHERE id = ANY(?)", now, leadIds));
  if (enquiryIds.length) stmts.push(sub('UPDATE leads SET enquiry_id=NULL WHERE enquiry_id = ANY(?)', enquiryIds), sub('DELETE FROM enquiries WHERE id = ANY(?)', enquiryIds));
  if (m.mails.length) stmts.push(sub('DELETE FROM email_outbox WHERE id = ANY(?)', m.mails.map((x: any) => x.id)));
  await db.batch(stmts);
  const ref = (await import('node:crypto')).createHash('sha256').update(k.email || k.phone).digest('hex').slice(0, 12);   // lets an audit reader match a repeat request without storing the contact detail
  await audit(db, actor!, 'enquiry-erasure', ref);
  return {leads: m.leads.length, enquiries: enquiryIds.length, emails: m.mails.length};
}
