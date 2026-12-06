import {feesOf} from './fees';
import * as V from '@tech-adivas-tass/platform-kit/lib/validate';
import type {Db} from '@tech-adivas-tass/platform-kit/lib/db-types';
import {PASSWORD_ITERATIONS, passwordHash, randomToken} from '@tech-adivas-tass/platform-kit/lib/passwords';
import {Denied, audit, requirePermission, type Actor} from '@tech-adivas-tass/platform-kit/lib/rbac';
import {ATTENDANCE_MINIMUM, attendanceSummary, listHolidays, studentSchedule} from './ops';
import {availableAssignments, courseProgress, myCertificates, studentFeedback} from './learning';
import {myAttempts} from './quiz';

/**
 * Parent / guardian access.
 *  - A guardian is a `parent` account linked to a learner by a record that staff verified (identity checked offline at admission).
 *  - Adult learners (anyone not on the school pathway) must consent first; the learner can withdraw that consent later.
 *  - Everything a parent can read is derived from the verified links. The browser never supplies a trusted student id.
 *  - Data minimisation: progress, attendance, released results and trainer feedback only. Never submitted work, files, answer keys,
 *    other learners, contact details, fees, or anything unpublished.
 */
export const relationships = ['mother', 'father', 'guardian', 'other'];
export const LOW_ATTENDANCE = ATTENDANCE_MINIMUM;

// ---- staff: creating and ending links -----------------------------------------------------------------------------------------
export type GuardianInput = {studentId: unknown; name: unknown; email: unknown; phone: unknown; place?: unknown; relationship: unknown; learnerConsent?: unknown; consentNote?: unknown};

export async function createGuardianship(db: Db, actor: Actor | null, i: GuardianInput) {
  await requirePermission(db, actor, 'guardians.manage');
  const learner = await db.prepare("SELECT id,audience FROM students WHERE id=? AND role='learner' AND active=1").bind(String(i.studentId)).first<any>();
  if (!learner) throw new Denied(404, 'Learner not found.');
  if (!relationships.includes(String(i.relationship))) throw new Denied(400, 'Choose the relationship: mother, father, guardian or other.');
  const emailCheck = V.email(i.email); if (!emailCheck.ok) throw new Denied(400, emailCheck.error);
  const email = emailCheck.value;
  const adult = learner.audience !== 'school';
  if (adult && i.learnerConsent !== true) throw new Denied(409, 'This learner is not a school student. Their own consent to share progress with a guardian must be recorded first.');
  const noteCheck = i.consentNote === undefined || i.consentNote === null || i.consentNote === '' ? ({ok: true as const, value: ''}) : V.paragraph(i.consentNote, 1, 300, 'The consent note'); if (!noteCheck.ok) throw new Denied(400, noteCheck.error);
  const note = noteCheck.value;

  let g = await db.prepare('SELECT id,role FROM students WHERE email=?').bind(email).first<any>();
  let tempPassword: string | null = null;
  if (g && g.role !== 'parent') throw new Denied(409, 'This email already belongs to a different kind of account.');
  if (!g) {
    const nameC = V.name(i.name, "The guardian's name"), phoneC = V.phone(i.phone), placeC = i.place === undefined || i.place === null || i.place === '' ? ({ok: true as const, value: 'Not stated'}) : V.placeName(i.place, 'Place');
    for (const c of [nameC, phoneC, placeC]) if (!c.ok) throw new Denied(400, c.error);
    const name = (nameC as {value: string}).value, phone = (phoneC as {value: string}).value, place = (placeC as {value: string}).value, salt = randomToken(16);
    tempPassword = randomToken(10);
    g = {id: crypto.randomUUID(), role: 'parent'};
    await db.prepare("INSERT INTO students(id,name,email,phone,place,password_hash,salt,role,audience,hash_iterations,created) VALUES(?,?,?,?,?,?,?,'parent','college',?,?)")
      .bind(g.id, name, email, phone, place, await passwordHash(tempPassword, salt), salt, PASSWORD_ITERATIONS, Date.now()).run();
  }
  const id = crypto.randomUUID(), now = Date.now();
  try {
    await db.prepare('INSERT INTO guardianships(id,guardian_id,student_id,relationship,learner_consent,consent_note,verified_by,verified_at,created) VALUES(?,?,?,?,?,?,?,?,?)').bind(id, g.id, learner.id, i.relationship, adult ? 1 : 0, note, actor!.id, now, now).run();
  } catch (e: any) { if (/duplicate key|one_active_guardianship/i.test(String(e?.message))) throw new Denied(409, 'This guardian is already linked to this learner.'); throw e; }
  await audit(db, actor!, 'guardian-link', `${id}:${learner.id}`);
  return {id, guardianId: g.id, tempPassword};          // the temporary password is shown to staff once, to hand over; it must be changed at first sign-in
}

export async function revokeGuardianship(db: Db, actor: Actor | null, id: string, reason: unknown) {
  await requirePermission(db, actor, 'guardians.manage');
  const why = V.paragraph(reason, 5, 300, 'The reason'); if (!why.ok) throw new Denied(400, why.error);
  const r = await db.prepare('UPDATE guardianships SET revoked_at=?,revoked_by=?,revoke_reason=? WHERE id=? AND revoked_at IS NULL').bind(Date.now(), actor!.id, why.value, id).run();
  if (!r.meta.changes) throw new Denied(404, 'Link not found or already ended.');
  await audit(db, actor!, 'guardian-revoke', id);
  return {ok: true};
}

/**
 * Corrects a live link's relationship and the guardian's phone and email. Phone and email belong to the parent account, so a change
 * shows for every learner that guardian is linked to. Ended links stay as they were.
 */
export async function updateGuardianship(db: Db, actor: Actor | null, id: string, i: {relationship: unknown; phone: unknown; email: unknown}) {
  await requirePermission(db, actor, 'guardians.manage');
  const g = await db.prepare("SELECT x.guardian_id,u.email FROM guardianships x JOIN students u ON u.id=x.guardian_id WHERE x.id=? AND x.revoked_at IS NULL AND u.role='parent'").bind(id).first<any>();
  if (!g) throw new Denied(404, 'Link not found or already ended.');
  if (!relationships.includes(String(i.relationship))) throw new Denied(400, 'Choose the relationship: mother, father, guardian or other.');
  const emailC = V.email(i.email), phoneC = V.phone(i.phone);
  for (const c of [emailC, phoneC]) if (!c.ok) throw new Denied(400, c.error);
  const email = (emailC as {value: string}).value, phone = (phoneC as {value: string}).value;
  if (email !== g.email && await db.prepare('SELECT 1 AS ok FROM students WHERE email=? AND id<>?').bind(email, g.guardian_id).first()) throw new Denied(409, 'This email already belongs to another account.');
  try {
    await db.batch([
      db.prepare('UPDATE guardianships SET relationship=? WHERE id=? AND revoked_at IS NULL').bind(i.relationship, id),
      db.prepare("UPDATE students SET phone=?,email=? WHERE id=? AND role='parent'").bind(phone, email, g.guardian_id),
    ]);
  } catch (e: any) { if (/duplicate key/i.test(String(e?.message))) throw new Denied(409, 'This email already belongs to another account.'); throw e; }
  await audit(db, actor!, 'guardian-update', id);
  return {ok: true};
}

export async function guardiansOfLearner(db: Db, actor: Actor | null, studentId: string) {
  await requirePermission(db, actor, 'guardians.manage');
  return (await db.prepare('SELECT g.id,u.name,u.email,u.phone,g.relationship,g.learner_consent,g.verified_at FROM guardianships g JOIN students u ON u.id=g.guardian_id WHERE g.student_id=? AND g.revoked_at IS NULL ORDER BY g.created').bind(studentId).all()).results;
}

// ---- the learner's own view of who can see their progress ---------------------------------------------------------------------
export async function myGuardians(db: Db, actor: Actor | null) {
  if (!actor || actor.role !== 'learner') throw new Denied(403, 'This is a learner view.');
  return (await db.prepare('SELECT g.id,u.name,g.relationship FROM guardianships g JOIN students u ON u.id=g.guardian_id WHERE g.student_id=? AND g.revoked_at IS NULL ORDER BY g.created').bind(actor.id).all()).results;
}
export async function myGuardiansView(db: Db, actor: Actor | null) {
  const guardians = await myGuardians(db, actor);
  const me = await db.prepare('SELECT audience FROM students WHERE id=?').bind(actor!.id).first<any>();
  return {guardians, canWithdraw: me?.audience !== 'school'};
}
/** Adult learners may withdraw their consent; school students cannot (their guardian's access is managed by the institute). */
export async function withdrawGuardianConsent(db: Db, actor: Actor | null, linkId: string) {
  if (!actor || actor.role !== 'learner') throw new Denied(403, 'This is a learner view.');
  const me = await db.prepare('SELECT audience FROM students WHERE id=?').bind(actor.id).first<any>();
  if (me?.audience === 'school') throw new Denied(403, 'Please ask the institute to change guardian access.');
  const r = await db.prepare("UPDATE guardianships SET revoked_at=?,revoked_by=?,revoke_reason='Withdrawn by the learner' WHERE id=? AND student_id=? AND revoked_at IS NULL").bind(Date.now(), actor.id, linkId, actor.id).run();
  if (!r.meta.changes) throw new Denied(404, 'Not found.');
  await audit(db, actor, 'guardian-consent-withdrawn', linkId);
  return {ok: true};
}

// ---- the parent's view ----------------------------------------------------------------------------------------------------------
async function guardian(db: Db, actor: Actor | null): Promise<Actor> {
  if (!actor) throw new Denied(403, 'Sign in to continue.');
  if (actor.role !== 'parent') throw new Denied(403, 'This is a parent view.');
  return actor;
}

export async function children(db: Db, actor: Actor | null) {
  const g = await guardian(db, actor);
  return (await db.prepare("SELECT u.id,u.name,u.audience,x.relationship FROM guardianships x JOIN students u ON u.id=x.student_id WHERE x.guardian_id=? AND x.revoked_at IS NULL AND u.active=1 AND u.role='learner' ORDER BY u.name").bind(g.id).all()).results;
}

const bi = (en: string, ta: string) => ({en, ta});

export async function childOverview(db: Db, actor: Actor | null, childId: string, now = Date.now()) {
  const g = await guardian(db, actor);
  // The link IS the authorisation. A missing link, a revoked link and another family's child all look the same.
  const link = await db.prepare("SELECT u.id,u.name,u.audience,x.relationship FROM guardianships x JOIN students u ON u.id=x.student_id WHERE x.guardian_id=? AND x.student_id=? AND x.revoked_at IS NULL AND u.active=1 AND u.role='learner'").bind(g.id, childId).first<any>();
  if (!link) throw new Denied(404, 'Not found.');
  const kid: Actor = {id: link.id, role: 'learner'};

  const courseIds = (await db.prepare('SELECT e.course_id FROM enrolments e JOIN courses c ON c.id=e.course_id WHERE e.student_id=? AND e.active=1 AND c.active=1 ORDER BY e.starts DESC').bind(kid.id).all<{course_id: string}>()).results.map(r => r.course_id);
  const courses = (await Promise.all(courseIds.map(id => courseProgress(db, kid.id, id, now)))).filter(Boolean) as NonNullable<Awaited<ReturnType<typeof courseProgress>>>[];
  const sched = await studentSchedule(db, kid, now);
  const attendance = await attendanceSummary(db, kid.id);
  const recentClasses = (await db.prepare("SELECT s.starts,s.topic,a.status,c.title AS course_title FROM attendance a JOIN batch_sessions s ON s.id=a.session_id JOIN batches b ON b.id=s.batch_id JOIN courses c ON c.id=b.course_id WHERE a.student_id=? AND s.status='held' ORDER BY s.starts DESC LIMIT 10").bind(kid.id).all()).results;
  const assignments: Awaited<ReturnType<typeof availableAssignments>> = [];
  const results = (await myAttempts(db, kid)).filter((a: any) => a.status === 'submitted').slice(0, 10).map((a: any) => ({title: a.title, submittedAt: a.submittedAt, released: a.resultsAvailable, score: a.resultsAvailable ? a.score : null, maxScore: a.resultsAvailable ? a.maxScore : null, percent: a.resultsAvailable && a.maxScore ? Math.round(100 * a.score / a.maxScore) : null}));
  const feedback: any[] = [];
  const certificates = (await myCertificates(db, kid)).filter((c: any) => !c.revoked_at).map((c: any) => ({course: c.course_title, issuedAt: c.issued_at, verifyCode: c.verify_code}));
  const holidays = (await listHolidays(db)).filter((h: any) => h.day >= new Date(now + 19_800_000).toISOString().slice(0, 10)).slice(0, 5);

  // Notices state the facts they rest on, in English and Tamil. They are prompts for a conversation, not judgements.
  const notices: {en: string; ta: string}[] = [];
  if (attendance.percent !== null && attendance.percent < LOW_ATTENDANCE) notices.push(bi(`Attendance is ${attendance.percent}% (the institute expects at least ${LOW_ATTENDANCE}%).`, `வருகைப் பதிவு ${attendance.percent}% (நிறுவனம் குறைந்தது ${LOW_ATTENDANCE}% எதிர்பார்க்கிறது).`));
  for (const c of courses) if (c.behind >= 2) notices.push(bi(`${c.title}: ${c.behind} weeks behind the course schedule (week ${c.currentWeek} is open, ${c.weeksDone} completed).`, `${c.title}: பாடத்திட்டத்தை விட ${c.behind} வாரங்கள் பின்தங்கியுள்ளது (வாரம் ${c.currentWeek} திறந்துள்ளது, ${c.weeksDone} முடிந்தன).`));
  for (const a of assignments) if (a.overdue) notices.push(bi(`The assignment "${a.title}" is past its due date.`, `"${a.title}" பணியின் கடைசி நாள் கடந்துவிட்டது.`));
  for (const a of assignments) if (a.state === 'needs_resubmission') notices.push(bi(`The trainer has asked for "${a.title}" to be revised and resubmitted.`, `"${a.title}" பணியைத் திருத்திச் சமர்ப்பிக்குமாறு பயிற்றுநர் கேட்டுள்ளார்.`));

  await audit(db, g, 'guardian-view', childId);
  const parts = String(link.name).trim().split(/\s+/);
  return {
    child: {id: link.id, name: link.name, firstName: parts[0], relationship: link.relationship, school: link.audience === 'school'},
    summary: {attendancePercent: attendance.percent, classesHeld: attendance.held, courses: courses.map(c => ({id: c.courseId, title: c.title, weeks: c.weeks, weeksDone: c.weeksDone, percent: c.percent, currentWeek: c.currentWeek, behind: c.behind}))},
    upcomingClasses: sched.upcoming.slice(0, 5).map((u: any) => ({starts: u.starts, ends: u.ends, topic: u.topic, courseTitle: u.course_title, mode: u.mode, room: u.room, trainer: u.trainer})),
    recentClasses, notices,
    assignments: assignments.map(a => ({title: a.title, courseTitle: a.courseTitle, week: a.week, due: a.due, state: a.state, overdue: a.overdue, score: a.latest?.score ?? null})),
    results, feedback, certificates, holidays,
  };
}

/** The fees of one linked child (invoices, schedule, receipts). The verified link is the authorisation, as for every other parent view. */
export async function childFees(db: Db, actor: Actor | null, childId: string) {
  const g = await guardian(db, actor);
  const link = await db.prepare("SELECT x.student_id FROM guardianships x JOIN students u ON u.id=x.student_id WHERE x.guardian_id=? AND x.student_id=? AND x.revoked_at IS NULL AND u.active=1 AND u.role='learner'").bind(g.id, childId).first<any>();
  if (!link) throw new Denied(404, 'Not found.');
  return feesOf(db, link.student_id);
}
