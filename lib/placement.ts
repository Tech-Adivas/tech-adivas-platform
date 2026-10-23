import * as V from './validate';
import type {Db} from './db-types';
import {Denied, audit, requirePermission, type Actor} from './rbac';
import {notify, recipientsWith} from './notifications';

/**
 * Placement hub. Principles (enforced here and by database constraints):
 *  - nothing is invented: employers, openings and placements exist only because staff recorded them;
 *  - an employer is shown publicly only after a SECOND staff member approves it with written evidence;
 *  - a placement counts in public figures only after a second staff member verifies it AND the learner confirms it;
 *  - public figures are totals of verified placements, hidden below a minimum count; no percentages, salaries or employer-level claims;
 *  - learners take part only if they opt in, can withdraw at any time, and employers' contact details are never shown to learners.
 */
export const MIN_PUBLIC_PLACEMENTS = 10;
export const MIN_CELL = 3;
export const kinds = ['job', 'internship', 'apprenticeship'] as const;
export const modes = ['onsite', 'remote', 'hybrid'] as const;
export const appStatuses = ['applied', 'shortlisted', 'interview', 'offered', 'joined', 'rejected', 'withdrawn'] as const;
export const next: Record<string, string[]> = {applied: ['shortlisted', 'rejected'], shortlisted: ['interview', 'rejected'], interview: ['offered', 'rejected'], offered: ['joined', 'rejected'], joined: [], rejected: [], withdrawn: []};
const OPEN = ['applied', 'shortlisted', 'interview', 'offered'];

const str = (v: unknown, min: number, max: number, what: string) => {
  const s = typeof v === 'string' ? v.normalize('NFC').trim() : '';
  if (/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F\u200B\u200E\u200F\u202A-\u202E\u2060\uFEFF]/.test(s)) throw new Denied(400, `${what} has characters that are not allowed.`);
  if (s.length < min || s.length > max) throw new Denied(400, `${what} must be ${min === 0 ? 'at most' : `${min} to`} ${max} characters.`);
  return s;
};
const https = (v: unknown) => { const s = typeof v === 'string' ? v.trim() : ''; if (!s) return ''; const u = V.httpsUrl(s, 'Website'); if (!u.ok || /\/\/[^/]*@/.test(s)) throw new Denied(400, 'Website must be a full https:// link (without a user name or password).'); return s; };
const isDate = (s: string) => { if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false; const d = new Date(s + 'T00:00:00Z'); return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s && d.getUTCFullYear() >= 2000 && d.getUTCFullYear() <= 2100; };   // a real calendar day (not 31 February)
const staff = (db: Db, actor: Actor | null) => requirePermission(db, actor, 'placement.manage');
const learner = (actor: Actor | null) => { if (!actor) throw new Denied(403, 'Sign in to continue.'); if (actor.role !== 'learner') throw new Denied(403, 'The placement hub is for learners.'); return actor; };

// ---- employers (staff) ---------------------------------------------------------------------------------------------------
export async function createEmployer(db: Db, actor: Actor | null, i: {name: unknown; website?: unknown; contactName?: unknown; contactEmail?: unknown; notes?: unknown}, now = Date.now()) {
  await staff(db, actor);
  const name = str(i.name, 2, 120, 'Name'), id = crypto.randomUUID();
  const emailCheck = V.email(i.contactEmail ?? '', {required: false}); if (!emailCheck.ok) throw new Denied(400, emailCheck.error);
  const email = emailCheck.value;
  try { await db.prepare('INSERT INTO employers(id,name,website,contact_name,contact_email,notes,created_by,created,updated) VALUES(?,?,?,?,?,?,?,?,?)').bind(id, name, https(i.website), str(i.contactName ?? '', 0, 120, 'Contact name'), email, str(i.notes ?? '', 0, 1000, 'Notes'), actor!.id, now, now).run(); }
  catch (e: any) { if (/employer_name_unique|duplicate key/i.test(String(e?.message))) throw new Denied(409, 'An employer with this name already exists.'); throw e; }
  await audit(db, actor!, 'employer-create', id);
  return {id};
}
/** Corrects the name, website and contact details. A publicly listed employer's name or website cannot change silently: unlist first. */
export async function updateEmployer(db: Db, actor: Actor | null, id: string, i: {name: unknown; website?: unknown; contactName?: unknown; contactEmail?: unknown; notes?: unknown}, now = Date.now()) {
  await staff(db, actor);
  const e = await db.prepare('SELECT name,website,public_listing FROM employers WHERE id=?').bind(id).first<any>();
  if (!e) throw new Denied(404, 'Employer not found.');
  const name = str(i.name, 2, 120, 'Name'), website = https(i.website);
  const emailCheck = V.email(i.contactEmail ?? '', {required: false}); if (!emailCheck.ok) throw new Denied(400, emailCheck.error);
  if (Number(e.public_listing) === 1 && (name !== e.name || website !== e.website)) throw new Denied(409, 'This employer is listed publicly. Remove the listing before changing its name or website, then ask for approval again.');
  try { await db.prepare('UPDATE employers SET name=?,website=?,contact_name=?,contact_email=?,notes=?,updated=? WHERE id=?').bind(name, website, str(i.contactName ?? '', 0, 120, 'Contact name'), emailCheck.value, str(i.notes ?? '', 0, 1000, 'Notes'), now, id).run(); }
  catch (x: any) { if (/employer_name_unique|duplicate key/i.test(String(x?.message))) throw new Denied(409, 'An employer with this name already exists.'); throw x; }
  await audit(db, actor!, 'employer-update', id);
  return {ok: true};
}
export async function setEmployerStatus(db: Db, actor: Actor | null, id: string, status: unknown, now = Date.now()) {
  await staff(db, actor);
  if (!['prospect', 'active', 'inactive'].includes(String(status))) throw new Denied(400, 'Choose prospect, active or inactive.');
  const sets = status === 'active' ? '' : ",public_listing=0,listing_approved_by=NULL,listing_evidence=''";      // leaving "active" always removes the public listing
  const r = await db.prepare(`UPDATE employers SET status=?,updated=?${sets} WHERE id=?`).bind(status, now, id).run();
  if (!r.meta.changes) throw new Denied(404, 'Employer not found.');
  if (status === 'inactive') await db.prepare("UPDATE opportunities SET status='closed' WHERE employer_id=? AND status IN ('draft','published')").bind(id).run();
  await audit(db, actor!, 'employer-status', `${id}:${status}`);
  return {ok: true};
}
export async function listEmployers(db: Db, actor: Actor | null) {
  await staff(db, actor);
  return (await db.prepare('SELECT e.id,e.name,e.website,e.contact_name,e.contact_email,e.notes,e.status,e.public_listing,e.listing_evidence,e.created_by,c.name AS created_by_name FROM employers e JOIN students c ON c.id=e.created_by ORDER BY e.name').all()).results;
}
/** A different staff member confirms the relationship is real, with written evidence, before the employer is named publicly. */
export async function approveListing(db: Db, actor: Actor | null, id: string, evidence: unknown, now = Date.now()) {
  await staff(db, actor);
  const e = await db.prepare('SELECT created_by,status FROM employers WHERE id=?').bind(id).first<any>();
  if (!e) throw new Denied(404, 'Employer not found.');
  if (e.created_by === actor!.id) throw new Denied(403, 'Another staff member must approve a public listing.');
  if (e.status !== 'active') throw new Denied(409, 'Only an active employer can be listed.');
  const ev = str(evidence, 10, 500, 'Evidence (for example "signed MoU on file, 2026-09-01")');
  await db.prepare('UPDATE employers SET public_listing=1,listing_approved_by=?,listing_evidence=?,updated=? WHERE id=?').bind(actor!.id, ev, now, id).run();
  await audit(db, actor!, 'employer-list', id);
  return {ok: true};
}
export async function unlistEmployer(db: Db, actor: Actor | null, id: string, now = Date.now()) {
  await staff(db, actor);
  const r = await db.prepare("UPDATE employers SET public_listing=0,listing_approved_by=NULL,listing_evidence='',updated=? WHERE id=?").bind(now, id).run();
  if (!r.meta.changes) throw new Denied(404, 'Employer not found.');
  await audit(db, actor!, 'employer-unlist', id);
  return {ok: true};
}

// ---- opportunities (staff) -----------------------------------------------------------------------------------------------
type OpeningInput = {employerId: unknown; title: unknown; kind: unknown; location?: unknown; mode?: unknown; description: unknown; sourceNote: unknown; courseIds?: unknown; applyBy: unknown};
async function cleanOpening(db: Db, i: OpeningInput, now: number) {
  if (!kinds.includes(i.kind as any)) throw new Denied(400, 'Choose job, internship or apprenticeship.');
  const mode = i.mode === undefined ? 'onsite' : String(i.mode); if (!modes.includes(mode as any)) throw new Denied(400, 'Choose onsite, remote or hybrid.');
  const emp = await db.prepare('SELECT status FROM employers WHERE id=?').bind(String(i.employerId)).first<any>();
  if (!emp) throw new Denied(404, 'Employer not found.');
  if (emp.status !== 'active') throw new Denied(409, 'Openings can only be created for an active employer.');
  const applyCheck = V.moment(i.applyBy, 'The apply-by date', {required: true, future: true, now}); if (!applyCheck.ok) throw new Denied(400, applyCheck.error);
  const apply = applyCheck.value;
  const raw = i.courseIds === undefined ? [] : i.courseIds;
  if (!Array.isArray(raw) || raw.length > 30 || !raw.every(c => V.code(c, 1, 120, 'Course').ok)) throw new Denied(400, 'Invalid course list.');
  const ids = [...new Set(raw as string[])];
  for (const c of ids) if (!await db.prepare('SELECT 1 AS ok FROM courses WHERE id=?').bind(c).first()) throw new Denied(400, 'One of the courses was not found.');
  return {employerId: String(i.employerId), title: str(i.title, 3, 140, 'Title'), kind: String(i.kind), location: str(i.location ?? '', 0, 120, 'Location'), mode, description: str(i.description, 20, 3000, 'Description'), sourceNote: str(i.sourceNote, 10, 300, 'Source (how you know this opening is real)'), courseIds: JSON.stringify(ids), applyBy: apply};
}
export async function createOpportunity(db: Db, actor: Actor | null, i: OpeningInput, now = Date.now()) {
  await staff(db, actor);
  const c = await cleanOpening(db, i, now), id = crypto.randomUUID();
  await db.prepare('INSERT INTO opportunities(id,employer_id,title,kind,location,mode,description,source_note,course_ids,apply_by,created_by,created) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)')
    .bind(id, c.employerId, c.title, c.kind, c.location, c.mode, c.description, c.sourceNote, c.courseIds, c.applyBy, actor!.id, now).run();
  await audit(db, actor!, 'opportunity-create', id);
  return {id};
}
const draftOpening = async (db: Db, id: string) => {
  const o = await db.prepare('SELECT status FROM opportunities WHERE id=?').bind(id).first<{status: string}>();
  if (!o) throw new Denied(404, 'Opening not found.');
  if (o.status !== 'draft') throw new Denied(409, 'Only a draft opening can be changed. Close this one and add a new opening instead.');
};
/** Drafts only: learners have never seen a draft, so it can be corrected freely. */
export async function updateOpportunity(db: Db, actor: Actor | null, id: string, i: OpeningInput, now = Date.now()) {
  await staff(db, actor);
  await draftOpening(db, id);
  const c = await cleanOpening(db, i, now);
  const r = await db.prepare("UPDATE opportunities SET employer_id=?,title=?,kind=?,location=?,mode=?,description=?,source_note=?,course_ids=?,apply_by=? WHERE id=? AND status='draft'")
    .bind(c.employerId, c.title, c.kind, c.location, c.mode, c.description, c.sourceNote, c.courseIds, c.applyBy, id).run();
  if (!r.meta.changes) throw new Denied(409, 'This opening was just published or closed by someone else.');
  await audit(db, actor!, 'opportunity-update', id);
  return {ok: true};
}
/** A draft was never published, so nobody could apply to it; it has no history and can be removed. */
export async function deleteDraftOpportunity(db: Db, actor: Actor | null, id: string) {
  await staff(db, actor);
  await draftOpening(db, id);
  if (await db.prepare('SELECT 1 AS ok FROM job_applications WHERE opportunity_id=?').bind(id).first()) throw new Denied(409, 'This opening has applications. Close it instead.');
  const r = await db.prepare("DELETE FROM opportunities WHERE id=? AND status='draft'").bind(id).run();
  if (!r.meta.changes) throw new Denied(409, 'This opening was just published or closed by someone else.');
  await audit(db, actor!, 'opportunity-delete', id);
  return {ok: true};
}
export async function publishOpportunity(db: Db, actor: Actor | null, id: string, now = Date.now()) {
  await staff(db, actor);
  const o = await db.prepare('SELECT o.status,o.apply_by,e.status AS emp FROM opportunities o JOIN employers e ON e.id=o.employer_id WHERE o.id=?').bind(id).first<any>();
  if (!o) throw new Denied(404, 'Opening not found.');
  if (o.status !== 'draft') throw new Denied(409, 'Only a draft can be published.');
  if (o.emp !== 'active') throw new Denied(409, 'The employer is not active.');
  if (Number(o.apply_by) <= now) throw new Denied(409, 'The apply-by date has passed.');
  await db.prepare("UPDATE opportunities SET status='published',published_at=? WHERE id=? AND status='draft'").bind(now, id).run();
  await audit(db, actor!, 'opportunity-publish', id);
  return {ok: true};
}
export async function closeOpportunity(db: Db, actor: Actor | null, id: string) {
  await staff(db, actor);
  const r = await db.prepare("UPDATE opportunities SET status='closed' WHERE id=? AND status<>'closed'").bind(id).run();
  if (!r.meta.changes) throw new Denied(404, 'Opening not found.');
  await audit(db, actor!, 'opportunity-close', id);
  return {ok: true};
}
export async function listOpportunitiesStaff(db: Db, actor: Actor | null) {
  await staff(db, actor);
  return (await db.prepare(`SELECT o.id,o.employer_id,o.title,o.kind,o.location,o.mode,o.description,o.course_ids,o.status,o.apply_by,o.source_note,e.name AS employer,
      (SELECT count(*)::int FROM job_applications a WHERE a.opportunity_id=o.id) AS applications FROM opportunities o JOIN employers e ON e.id=o.employer_id ORDER BY o.created DESC LIMIT 200`).all()).results;
}

// ---- learner side --------------------------------------------------------------------------------------------------------
/** Placement support, openings and applications are for college and professional learners. School-pathway learners are guided by their counsellor instead. */
const SCHOOL_MESSAGE = 'Placement support is for college and professional learners. Your counsellor can guide you on the next step.';
const isSchool = async (db: Db, id: string) => (await db.prepare('SELECT audience FROM students WHERE id=?').bind(id).first<{audience: string}>())?.audience === 'school';
async function adultLearner(db: Db, actor: Actor | null) { const a = learner(actor); if (await isSchool(db, a.id)) throw new Denied(403, SCHOOL_MESSAGE); return a; }
export async function myProfile(db: Db, actor: Actor | null) {
  const a = learner(actor);
  if (await isSchool(db, a.id)) return {optedIn: false, headline: '', preferences: '', consentAt: null, schoolPathway: true, message: SCHOOL_MESSAGE};
  const p = await db.prepare('SELECT opted_in,headline,preferences,consent_at FROM placement_profiles WHERE user_id=?').bind(a.id).first<any>();
  return {optedIn: !!p && Number(p.opted_in) === 1, headline: p?.headline ?? '', preferences: p?.preferences ?? '', consentAt: p?.consent_at ? Number(p.consent_at) : null};
}
/** Opting in is explicit and reversible. Opting out withdraws every application that is still open. */
export async function saveProfile(db: Db, actor: Actor | null, i: {optedIn: unknown; headline?: unknown; preferences?: unknown}, now = Date.now()) {
  const a = await adultLearner(db, actor);
  if (typeof i.optedIn !== 'boolean') throw new Denied(400, 'Choose whether to take part.');
  const headline = str(i.headline ?? '', 0, 140, 'Headline'), prefs = str(i.preferences ?? '', 0, 500, 'Preferences');
  await db.prepare(`INSERT INTO placement_profiles(user_id,opted_in,headline,preferences,consent_at,updated) VALUES(?,?,?,?,?,?)
      ON CONFLICT(user_id) DO UPDATE SET opted_in=EXCLUDED.opted_in,headline=EXCLUDED.headline,preferences=EXCLUDED.preferences,consent_at=CASE WHEN EXCLUDED.opted_in=1 AND placement_profiles.opted_in=0 THEN EXCLUDED.consent_at ELSE placement_profiles.consent_at END,updated=EXCLUDED.updated`)
    .bind(a.id, i.optedIn ? 1 : 0, headline, prefs, i.optedIn ? now : null, now).run();
  if (!i.optedIn) await db.prepare(`UPDATE job_applications SET status='withdrawn',updated=? WHERE user_id=? AND status IN ('applied','shortlisted','interview','offered')`).bind(now, a.id).run();
  return {ok: true};
}
const optedIn = async (db: Db, id: string) => !!await db.prepare('SELECT 1 AS ok FROM placement_profiles WHERE user_id=? AND opted_in=1').bind(id).first();

/** Published, open, eligible openings. Employer contact details are never included. */
export async function browseOpportunities(db: Db, actor: Actor | null, now = Date.now()) {
  const a = await adultLearner(db, actor);
  if (!await optedIn(db, a.id)) throw new Denied(409, 'Turn on placement support to see openings.');
  const mine = (await db.prepare('SELECT course_id FROM enrolments WHERE student_id=?').bind(a.id).all<{course_id: string}>()).results.map(r => r.course_id);
  const rows = (await db.prepare(`SELECT o.id,o.title,o.kind,o.location,o.mode,o.description,o.course_ids,o.apply_by,e.name AS employer,
      (SELECT status FROM job_applications x WHERE x.opportunity_id=o.id AND x.user_id=?) AS my_status
      FROM opportunities o JOIN employers e ON e.id=o.employer_id WHERE o.status='published' AND o.apply_by>? AND e.status='active' ORDER BY o.apply_by`).bind(a.id, now).all<any>()).results;
  return rows.filter(r => { const c: string[] = JSON.parse(r.course_ids); return !c.length || c.some(x => mine.includes(x)); }).map(({course_ids, ...r}) => r);
}
export async function apply(db: Db, actor: Actor | null, opportunityId: string, note: unknown, now = Date.now(), shareContact = false) {
  const a = await adultLearner(db, actor);
  if (!await optedIn(db, a.id)) throw new Denied(409, 'Turn on placement support before applying.');
  const o = await db.prepare("SELECT o.id,o.title,o.employer_id,o.course_ids,o.apply_by,e.status AS emp FROM opportunities o JOIN employers e ON e.id=o.employer_id WHERE o.id=? AND o.status='published'").bind(opportunityId).first<any>();
  if (!o || o.emp !== 'active') throw new Denied(404, 'Opening not found.');
  if (Number(o.apply_by) <= now) throw new Denied(409, 'Applications for this opening have closed.');
  const allowed: string[] = JSON.parse(o.course_ids);
  if (allowed.length && !await db.prepare(`SELECT 1 AS ok FROM enrolments WHERE student_id=? AND course_id IN (${allowed.map(() => '?').join(',')})`).bind(a.id, ...allowed).first()) throw new Denied(404, 'Opening not found.');
  const n = str(note ?? '', 0, 1000, 'Your note'), id = crypto.randomUUID();
  // Contact details can be released only for adult-pathway learners, and only when the learner chose to for this application.
  const share = shareContact && (await db.prepare('SELECT audience FROM students WHERE id=?').bind(a.id).first<{audience: string}>())?.audience !== 'school' ? 1 : 0;
  try { await db.prepare('INSERT INTO job_applications(id,opportunity_id,user_id,note,share_contact,created,updated) VALUES(?,?,?,?,?,?,?)').bind(id, opportunityId, a.id, n, share, now, now).run(); }
  catch (e: any) { if (/duplicate key|applications_opportunity/i.test(String(e?.message))) throw new Denied(409, 'You have already applied to this opening.'); throw e; }
  await notify(db, await recipientsWith(db, 'placement.manage'), {kind: 'placement.application', title: `New application: ${o.title}`, link: '/admin/placements', dedupeKey: `application:${id}`}, now);
  // The employer's own recruiters hear of it too (school-pathway learners never reach this point: adultLearner refuses them).
  const recruiters = (await db.prepare('SELECT u.user_id FROM employer_users u JOIN students s ON s.id=u.user_id WHERE u.employer_id=? AND s.active=1').bind(o.employer_id).all<{user_id: string}>()).results.map(r => r.user_id);
  await notify(db, recruiters, {kind: 'placement.application', title: `New applicant for ${o.title}`, link: '/recruiter', dedupeKey: `application-recruiter:${id}`}, now);
  return {id};
}
export async function myApplications(db: Db, actor: Actor | null) {
  const a = learner(actor);
  return (await db.prepare('SELECT x.id,x.status,x.created,x.updated,o.title,e.name AS employer FROM job_applications x JOIN opportunities o ON o.id=x.opportunity_id JOIN employers e ON e.id=o.employer_id WHERE x.user_id=? ORDER BY x.created DESC LIMIT 100').bind(a.id).all()).results;
}
export async function withdrawApplication(db: Db, actor: Actor | null, id: string, now = Date.now()) {
  const a = learner(actor);
  const r = await db.prepare(`UPDATE job_applications SET status='withdrawn',updated=? WHERE id=? AND user_id=? AND status IN ('applied','shortlisted','interview','offered')`).bind(now, id, a.id).run();
  if (!r.meta.changes) throw new Denied(404, 'Application not found.');
  return {ok: true};
}

// ---- applications and outcomes (staff) -----------------------------------------------------------------------------------
export async function listApplications(db: Db, actor: Actor | null, opportunityId: string) {
  await staff(db, actor);
  return (await db.prepare(`SELECT x.id,x.status,x.note,x.staff_note,x.created,u.name AS learner,u.id AS learner_id,p.headline,
      (SELECT string_agg(c.title, ', ') FROM enrolments en JOIN courses c ON c.id=en.course_id WHERE en.student_id=u.id) AS courses
      FROM job_applications x JOIN students u ON u.id=x.user_id LEFT JOIN placement_profiles p ON p.user_id=u.id WHERE x.opportunity_id=? ORDER BY x.created`).bind(opportunityId).all()).results;
}
export async function setApplicationStatus(db: Db, actor: Actor | null, id: string, status: unknown, staffNote?: unknown, now = Date.now()) {
  await staff(db, actor);
  const x = await db.prepare('SELECT x.status,x.user_id,o.title FROM job_applications x JOIN opportunities o ON o.id=x.opportunity_id WHERE x.id=?').bind(id).first<any>();
  if (!x) throw new Denied(404, 'Application not found.');
  if (status === 'withdrawn') throw new Denied(400, 'Only the learner can withdraw an application.');
  if (!(next[x.status] ?? []).includes(String(status))) throw new Denied(409, `An application that is "${x.status}" cannot move to "${status}".`);
  const sn = str(staffNote ?? '', 0, 500, 'Note');
  const r = await db.prepare('UPDATE job_applications SET status=?,staff_note=?,updated=? WHERE id=? AND status=?').bind(status, sn, now, id, x.status).run();
  if (!r.meta.changes) throw new Denied(409, 'This application was just changed by someone else.');
  await audit(db, actor!, 'application-status', `${id}:${status}`);
  await notify(db, [x.user_id], {kind: 'placement.status', title: `Your application status changed: ${x.title}`, body: `Now: ${status}`, link: '/learn/placements', dedupeKey: `app-status:${id}:${status}`}, now);
  return {ok: true};
}

/** Records that a placement happened (from an application that reached "joined", or arranged outside the hub). Not public until verified and confirmed. */
export async function recordOutcome(db: Db, actor: Actor | null, i: {learnerId: unknown; employerId: unknown; roleTitle: unknown; kind: unknown; startDate: unknown; evidence: unknown; applicationId?: unknown}, now = Date.now()) {
  await staff(db, actor);
  if (!kinds.includes(i.kind as any)) throw new Denied(400, 'Choose job, internship or apprenticeship.');
  const start = typeof i.startDate === 'string' ? i.startDate : ''; if (!isDate(start)) throw new Denied(400, 'Enter the start date as YYYY-MM-DD.');
  if (!await db.prepare("SELECT 1 AS ok FROM students WHERE id=? AND role='learner'").bind(String(i.learnerId)).first()) throw new Denied(404, 'Learner not found.');
  if (!await db.prepare('SELECT 1 AS ok FROM employers WHERE id=?').bind(String(i.employerId)).first()) throw new Denied(404, 'Employer not found.');
  let appId: string | null = null;
  if (i.applicationId) {
    const x = await db.prepare('SELECT status,user_id FROM job_applications WHERE id=?').bind(String(i.applicationId)).first<any>();
    if (!x || x.user_id !== i.learnerId) throw new Denied(404, 'Application not found.');
    if (x.status !== 'joined') throw new Denied(409, 'Mark the application as joined first.');
    appId = String(i.applicationId);
  }
  const id = crypto.randomUUID();
  try { await db.prepare('INSERT INTO placement_outcomes(id,user_id,employer_id,application_id,role_title,kind,start_date,evidence,recorded_by,created) VALUES(?,?,?,?,?,?,?,?,?,?)')
    .bind(id, String(i.learnerId), String(i.employerId), appId, str(i.roleTitle, 3, 140, 'Role'), i.kind, start, str(i.evidence, 10, 500, 'Evidence (what you saw, for example "offer letter, 2026-09-20")'), actor!.id, now).run(); }
  catch (e: any) { if (/duplicate key|placement_outcomes_user_id/i.test(String(e?.message))) throw new Denied(409, 'This placement is already recorded.'); throw e; }
  await audit(db, actor!, 'outcome-record', id);
  await notify(db, [String(i.learnerId)], {kind: 'placement.confirm', title: 'Please confirm your placement record', link: '/learn/placements', dedupeKey: `outcome:${id}`}, now);
  return {id};
}
export async function verifyOutcome(db: Db, actor: Actor | null, id: string, now = Date.now()) {
  await staff(db, actor);
  const o = await db.prepare('SELECT recorded_by,verified_by,voided_at FROM placement_outcomes WHERE id=?').bind(id).first<any>();
  if (!o) throw new Denied(404, 'Placement not found.');
  if (o.voided_at) throw new Denied(409, 'This record was voided.');
  if (o.verified_by) throw new Denied(409, 'Already verified.');
  if (o.recorded_by === actor!.id) throw new Denied(403, 'Another staff member must verify this placement.');
  await db.prepare('UPDATE placement_outcomes SET verified_by=?,verified_at=? WHERE id=? AND verified_by IS NULL AND voided_at IS NULL').bind(actor!.id, now, id).run();
  await audit(db, actor!, 'outcome-verify', id);
  return {ok: true};
}
const unverified = async (db: Db, id: string) => {
  const o = await db.prepare('SELECT user_id,verified_by,voided_at FROM placement_outcomes WHERE id=?').bind(id).first<any>();
  if (!o) throw new Denied(404, 'Placement not found.');
  if (o.voided_at) throw new Denied(409, 'This record was already voided.');
  if (o.verified_by) throw new Denied(409, 'A verified record cannot be changed.');
  return o;
};
/** Corrects an unverified record. The learner's earlier confirmation no longer applies to the changed facts, so they are asked again. */
export async function updateOutcome(db: Db, actor: Actor | null, id: string, i: {roleTitle: unknown; kind: unknown; startDate: unknown; evidence: unknown}, now = Date.now()) {
  await staff(db, actor);
  const o = await unverified(db, id);
  if (!kinds.includes(i.kind as any)) throw new Denied(400, 'Choose job, internship or apprenticeship.');
  const start = typeof i.startDate === 'string' ? i.startDate : ''; if (!isDate(start)) throw new Denied(400, 'Enter the start date as YYYY-MM-DD.');
  let r;
  try { r = await db.prepare('UPDATE placement_outcomes SET role_title=?,kind=?,start_date=?,evidence=?,learner_confirmed_at=NULL WHERE id=? AND verified_by IS NULL AND voided_at IS NULL')
    .bind(str(i.roleTitle, 3, 140, 'Role'), i.kind, start, str(i.evidence, 10, 500, 'Evidence'), id).run(); }
  catch (e: any) { if (/duplicate key|placement_outcome_unique_live/i.test(String(e?.message))) throw new Denied(409, 'This placement is already recorded.'); throw e; }
  if (!r.meta.changes) throw new Denied(409, 'This record was just verified or voided by someone else.');
  await audit(db, actor!, 'outcome-update', id);
  await notify(db, [o.user_id], {kind: 'placement.confirm', title: 'Your placement record was corrected. Please confirm it again', link: '/learn/placements', dedupeKey: `outcome-update:${id}:${now}`}, now);
  return {ok: true};
}
/** Voids an unverified record that was entered in error. The row is kept, with who voided it and why; it never counts anywhere. */
export async function voidOutcome(db: Db, actor: Actor | null, id: string, reason: unknown, now = Date.now()) {
  await staff(db, actor);
  await unverified(db, id);
  const why = str(reason, 5, 300, 'The reason');
  const r = await db.prepare('UPDATE placement_outcomes SET voided_at=?,voided_by=?,void_reason=? WHERE id=? AND verified_by IS NULL AND voided_at IS NULL').bind(now, actor!.id, why, id).run();
  if (!r.meta.changes) throw new Denied(409, 'This record was just verified or voided by someone else.');
  await audit(db, actor!, 'outcome-void', id);
  return {ok: true};
}
export async function listOutcomes(db: Db, actor: Actor | null) {
  await staff(db, actor);
  return (await db.prepare('SELECT o.id,u.name AS learner,e.name AS employer,o.role_title,o.kind,o.start_date,o.evidence,o.recorded_by,o.verified_by,o.learner_confirmed_at,o.voided_at,o.void_reason FROM placement_outcomes o JOIN students u ON u.id=o.user_id JOIN employers e ON e.id=o.employer_id ORDER BY o.created DESC LIMIT 200').all()).results;
}
export async function myOutcomes(db: Db, actor: Actor | null) {
  const a = learner(actor);
  return (await db.prepare('SELECT o.id,e.name AS employer,o.role_title,o.kind,o.start_date,o.learner_confirmed_at FROM placement_outcomes o JOIN employers e ON e.id=o.employer_id WHERE o.user_id=? AND o.voided_at IS NULL ORDER BY o.created DESC').bind(a.id).all()).results;
}
/** The learner confirms the record is true. Until they do, it can never appear in public figures. */
export async function confirmOutcome(db: Db, actor: Actor | null, id: string, now = Date.now()) {
  const a = learner(actor);
  const r = await db.prepare('UPDATE placement_outcomes SET learner_confirmed_at=? WHERE id=? AND user_id=? AND learner_confirmed_at IS NULL AND voided_at IS NULL').bind(now, id, a.id).run();
  if (!r.meta.changes) throw new Denied(404, 'Record not found.');
  return {ok: true};
}
export async function disputeOutcome(db: Db, actor: Actor | null, id: string) {
  const a = learner(actor);
  const r = await db.prepare('DELETE FROM placement_outcomes WHERE id=? AND user_id=? AND learner_confirmed_at IS NULL').bind(id, a.id).run();
  if (!r.meta.changes) throw new Denied(404, 'Record not found.');
  return {ok: true};
}

// ---- public --------------------------------------------------------------------------------------------------------------
/** Everything the public site may say. Only counts of verified AND confirmed placements, hidden until MIN_PUBLIC_PLACEMENTS, and employers who were approved for listing. */
export async function publicSummary(db: Db) {
  const total = Number((await db.prepare('SELECT count(*)::int AS n FROM placement_outcomes WHERE verified_by IS NOT NULL AND learner_confirmed_at IS NOT NULL AND voided_at IS NULL').first<{n: number}>())!.n);
  const employers = (await db.prepare("SELECT name,website FROM employers WHERE public_listing=1 AND status='active' ORDER BY name").all<{name: string; website: string}>()).results;
  if (total < MIN_PUBLIC_PLACEMENTS) return {figuresPublished: false as const, threshold: MIN_PUBLIC_PLACEMENTS, employers};
  const byKind = (await db.prepare('SELECT kind,count(*)::int AS n FROM placement_outcomes WHERE verified_by IS NOT NULL AND learner_confirmed_at IS NOT NULL AND voided_at IS NULL GROUP BY kind').all<{kind: string; n: number}>()).results
    .filter(r => r.n >= MIN_CELL).map(r => ({kind: r.kind, count: Number(r.n)}));
  return {figuresPublished: true as const, threshold: MIN_PUBLIC_PLACEMENTS, total, byKind, employers};
}
