import type {Db} from './db-types';
import {Denied, audit, type Actor} from './rbac';
import {next} from './placement';
import {notify} from './notifications';

/**
 * A recruiter is an employer's own sign-in. It can see the employer's openings (staff create them) and the people who APPLIED to them, nothing else:
 * no learner directory, no search, no other employer. What an applicant shows is limited to what they chose to send, plus facts the institute holds.
 *   - School-pathway learners are never shown (staff handle those applications).
 *   - Email and phone appear only if the learner ticked "share" on that application.
 *   - A recruiter can move an application to shortlisted, interview, offered or rejected. "Joined" is recorded by staff, who verify placements.
 */
const RECRUITER_MOVES = ['shortlisted', 'interview', 'offered', 'rejected'];

async function employerOf(db: Db, actor: Actor | null) {
  if (!actor) throw new Denied(403, 'Sign in to continue.');
  if (actor.role !== 'recruiter') throw new Denied(403, 'This area is for employer accounts.');
  const e = await db.prepare("SELECT e.id,e.name,e.status FROM employer_users u JOIN employers e ON e.id=u.employer_id JOIN students s ON s.id=u.user_id WHERE u.user_id=? AND s.active=1").bind(actor.id).first<{id: string; name: string; status: string}>();
  if (!e) throw new Denied(403, 'This account is not linked to an employer. Please contact the institute.');
  return e;
}

export async function myOpenings(db: Db, actor: Actor | null) {
  const e = await employerOf(db, actor);
  const rows = (await db.prepare(`SELECT o.id,o.title,o.kind,o.mode,o.location,o.status,o.apply_by,
      (SELECT count(*)::int FROM job_applications x JOIN students s ON s.id=x.user_id WHERE x.opportunity_id=o.id AND x.status<>'withdrawn' AND s.audience<>'school' AND s.active=1) AS applicants
      FROM opportunities o WHERE o.employer_id=? ORDER BY CASE o.status WHEN 'published' THEN 0 WHEN 'draft' THEN 1 ELSE 2 END, o.apply_by DESC`).bind(e.id).all<any>()).results;
  return {employer: {name: e.name, active: e.status === 'active'}, openings: rows.map(r => ({...r, applicants: Number(r.applicants), apply_by: Number(r.apply_by)}))};
}

export async function applicantsFor(db: Db, actor: Actor | null, opportunityId: string) {
  const e = await employerOf(db, actor);
  const o = await db.prepare('SELECT id,title FROM opportunities WHERE id=? AND employer_id=?').bind(opportunityId, e.id).first<{id: string; title: string}>();
  if (!o) throw new Denied(404, 'Opening not found.');   // same answer for "missing" and "someone else's"
  const rows = (await db.prepare(`SELECT x.id,x.status,x.note,x.share_contact,x.created,u.id AS uid,u.name,u.email,u.phone,u.place,p.headline,
      (SELECT string_agg(c.title, ', ') FROM enrolments en JOIN courses c ON c.id=en.course_id WHERE en.student_id=u.id AND en.active=1) AS courses
      FROM job_applications x JOIN students u ON u.id=x.user_id LEFT JOIN placement_profiles p ON p.user_id=u.id
      WHERE x.opportunity_id=? AND x.status<>'withdrawn' AND u.audience<>'school' AND u.active=1 ORDER BY x.created`).bind(opportunityId).all<any>()).results;
  const ids = [...new Set(rows.map((r: any) => r.uid as string))];
  const certsBy = new Map<string, {course: string; code: string; issued: number}[]>(), compsBy = new Map<string, {competency: string; course: string}[]>();
  if (ids.length) {
    const ph = ids.map(() => '?').join(',');
    // Two grouped queries for the whole page instead of two per applicant.
    for (const c of (await db.prepare(`SELECT x.student_id AS uid,c.title AS course,x.verify_code AS code,x.issued_at AS issued FROM certificates x JOIN courses c ON c.id=x.course_id WHERE x.student_id IN (${ph}) AND x.revoked_at IS NULL ORDER BY x.issued_at DESC`).bind(...ids).all<any>()).results)
      certsBy.set(c.uid, [...(certsBy.get(c.uid) ?? []), {course: c.course, code: c.code, issued: Number(c.issued)}]);
    for (const c of (await db.prepare(`SELECT uid,competency,course FROM (SELECT k.student_id AS uid,k.competency,c.title AS course,row_number() OVER (PARTITION BY k.student_id ORDER BY k.verified_at DESC) AS rn FROM competency_records k JOIN courses c ON c.id=k.course_id WHERE k.student_id IN (${ph})) q WHERE rn<=12 ORDER BY uid,rn`).bind(...ids).all<any>()).results)
      compsBy.set(c.uid, [...(compsBy.get(c.uid) ?? []), {competency: c.competency, course: c.course}]);
  }
  const applicants = [];
  for (const r of rows) {
    const certificates = certsBy.get(r.uid) ?? [], competencies = compsBy.get(r.uid) ?? [];
    const share = Number(r.share_contact) === 1;
    applicants.push({id: r.id, status: r.status, note: r.note, applied: Number(r.created), name: r.name, place: r.place, headline: r.headline || '', courses: r.courses || '', certificates, competencies,
      contact: share ? {email: r.email, phone: r.phone} : null, moves: (next[r.status] ?? []).filter(m => RECRUITER_MOVES.includes(m))});
  }
  await audit(db, actor!, 'recruiter-view', opportunityId);
  return {opening: o.title, applicants};
}

export async function setStatus(db: Db, actor: Actor | null, applicationId: string, status: unknown, now = Date.now()) {
  const e = await employerOf(db, actor);
  const x = await db.prepare(`SELECT x.status,x.user_id,o.title FROM job_applications x JOIN opportunities o ON o.id=x.opportunity_id JOIN students u ON u.id=x.user_id
      WHERE x.id=? AND o.employer_id=? AND u.audience<>'school' AND u.active=1`).bind(applicationId, e.id).first<{status: string; user_id: string; title: string}>();
  if (!x) throw new Denied(404, 'Application not found.');
  if (typeof status !== 'string' || !RECRUITER_MOVES.includes(status)) throw new Denied(400, 'Choose shortlisted, interview, offered or rejected.');
  if (!(next[x.status] ?? []).includes(status)) throw new Denied(409, `An application that is "${x.status}" cannot move to "${status}".`);
  const r = await db.prepare('UPDATE job_applications SET status=?,updated=? WHERE id=? AND status=?').bind(status, now, applicationId, x.status).run();
  if (!r.meta.changes) throw new Denied(409, 'This application was just changed by someone else.');
  await audit(db, actor!, 'recruiter-status', `${applicationId}:${status}`);
  await notify(db, [x.user_id], {kind: 'placement.status', title: `Your application status changed: ${x.title}`, body: `Now: ${status}`, link: '/learn/placements', dedupeKey: `app-status:${applicationId}:${status}`}, now);
  return {ok: true};
}
