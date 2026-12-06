import {assignmentApplies} from './assessment-policy';
import {defaultAssignmentRubric} from './assignment-rubric';
import {randomBytes} from 'node:crypto';
import {notify, recipientsWith} from './notifications';
import type {Db} from '@tech-adivas-tass/platform-kit/lib/db-types';
import {Denied, audit, can, requirePermission, type Actor, type Permission} from '@tech-adivas-tass/platform-kit/lib/rbac';
import {attendanceSummary, studentSchedule} from './ops';
import {availableQuizzes} from './quiz';
import * as V from '@tech-adivas-tass/platform-kit/lib/validate';
import {assertValid, Invalid} from '@tech-adivas-tass/platform-kit/lib/invalid';
import {quizCertificateChecks} from './quiz-certification';
import type {CertificationPolicy} from './course-content';

/**
 * Learning layer for the student and trainer portals: assignments and review, progress, the student dashboard,
 * a trainer's view of one learner, and certificates with public verification.
 */
export const WEEK_MS = 7 * 24 * 3600_000;
export const weekKey = (courseId: string, week: number) => `wk:${courseId}:${week}`;
export const reachedWeek = (starts: number, weeks: number, now: number) => (now < starts ? 0 : Math.min(weeks, Math.floor((now - starts) / WEEK_MS) + 1));

async function scoped(db: Db, actor: Actor | null, permission: Permission, courseId: string): Promise<Actor> {
  await requirePermission(db, actor, permission);
  if (actor!.role === 'trainer' && !await db.prepare('SELECT 1 AS ok FROM teaching WHERE staff_id=? AND course_id=?').bind(actor!.id, courseId).first()) throw new Denied(403, 'This course is outside your assignment.');
  return actor!;
}
async function learner(db: Db, actor: Actor | null): Promise<Actor> {
  if (!actor) throw new Denied(403, 'Sign in to continue.');
  if (actor.role !== 'learner') throw new Denied(403, 'This is a learner view.');
  return actor;
}
const enrolment = (db: Db, studentId: string, courseId: string) => db.prepare('SELECT e.starts,c.weeks,c.title FROM enrolments e JOIN courses c ON c.id=e.course_id WHERE e.student_id=? AND e.course_id=? AND e.active=1 AND c.active=1').bind(studentId, courseId).first<{starts: number; weeks: number; title: string}>();

// ---- assignments: authoring workflow -----------------------------------------------------------------------------------------
export const LAB_AREAS = ['computer', 'tally', 'accounting', 'programming', 'analytics', 'other'] as const;
export type AssignmentInput = {courseId: unknown; week: unknown; title: unknown; brief: unknown; rubric?: unknown; due?: unknown; maxAttempts?: unknown; code?: unknown; component?: unknown;
  deliveryMode?: unknown; kind?: unknown; labArea?: unknown; expectedOutcome?: unknown; competencies?: unknown; exerciseFiles?: unknown};

export async function createAssignment(db: Db, actor: Actor | null, i: AssignmentInput) {
  await scoped(db, actor, 'assignments.manage', String(i.courseId));
  const course = await db.prepare('SELECT weeks FROM courses WHERE id=?').bind(String(i.courseId)).first<{weeks: number}>();
  if (!course) throw new Denied(404, 'Course not found.');
  if (typeof i.week !== 'number' || !Number.isInteger(i.week) || i.week < 1 || i.week > course.weeks) throw new Denied(400, `Week must be from 1 to ${course.weeks}.`);
  const fields = assertValid(V.check({title: V.line(i.title, 3, 150, 'Assignment title'), brief: V.paragraph(i.brief, 20, 5000, 'The brief'), due: V.moment(i.due ?? 0, 'The due date', {future: true})})).values;
  const rubric = (i.rubric == null || (Array.isArray(i.rubric) && !i.rubric.length) ? defaultAssignmentRubric(String(i.courseId)) : i.rubric) as {criterion: string; weight: number}[];
  if (!Array.isArray(rubric) || (rubric.length > 0 && (rubric.length < 2 || rubric.length > 10 || !rubric.every(r => typeof r?.criterion === 'string' && r.criterion.trim().length >= 3 && r.criterion.trim().length <= 150 && Number.isInteger(r.weight) && r.weight >= 1 && r.weight <= 100) || rubric.reduce((a, r) => a + r.weight, 0) !== 100))) throw new Denied(400, 'Provide 2 to 10 criteria whose weights add up to 100.');
  const due = fields.due, max = i.maxAttempts === undefined ? 3 : i.maxAttempts;
  if (typeof max !== 'number' || !Number.isInteger(max) || max < 1 || max > 10) throw new Denied(400, 'Attempts must be from 1 to 10.');
  // A practical lab is an assignment with exercise files, an expected outcome and the competencies a trainer verifies from accepted work.
  const kindCheck: {ok: true; value: 'assignment' | 'lab'} | {ok: false; error: string} = i.kind === undefined || i.kind === '' ? {ok: true, value: 'assignment'} : V.oneOf(i.kind, ['assignment', 'lab'] as const, 'Type');
  if (!kindCheck.ok) throw new Denied(400, kindCheck.error);
  const kind = kindCheck.value;
  let lab = {area: '', outcome: '', competencies: [] as string[], files: [] as string[]};
  if (kind === 'lab') {
    const l = assertValid(V.check({area: V.oneOf(i.labArea, LAB_AREAS, 'Lab area'), outcome: V.paragraph(i.expectedOutcome, 10, 1000, 'The expected outcome')})).values;
    const raw = Array.isArray(i.competencies) ? i.competencies : [];
    const comps = raw.map(c => V.line(c, 3, 120, 'A competency'));
    if (!raw.length || raw.length > 8 || comps.some(c => !c.ok)) throw new Invalid({competencies: 'List 1 to 8 competencies, each 3 to 120 characters, for example "Posts a sales voucher with the correct GST".'});
    const names = comps.map(c => (c as {value: string}).value);
    if (new Set(names.map(n => n.toLowerCase())).size !== names.length) throw new Invalid({competencies: 'Each competency must be different.'});
    const fileIds = i.exerciseFiles === undefined ? [] : i.exerciseFiles;
    if (!Array.isArray(fileIds) || fileIds.length > 5 || !fileIds.every(x => typeof x === 'string' && x.length <= 80)) throw new Invalid({exerciseFiles: 'Attach up to 5 exercise files.'});
    for (const fid of fileIds as string[]) if (!await db.prepare("SELECT 1 AS ok FROM files WHERE id=? AND context='course_asset' AND context_id=? AND deleted_at IS NULL").bind(fid, String(i.courseId)).first()) throw new Invalid({exerciseFiles: 'An exercise file was not found for this course. Upload it again.'});
    lab = {area: l.area, outcome: l.outcome, competencies: names, files: [...new Set(fileIds as string[])]};
  }
  // A stable code (for example DA-L05) identifies the piece of work across versions and imports; a component names the weighted assessment component it counts towards.
  const code = i.code === undefined || i.code === '' ? '' : typeof i.code === 'string' && /^[A-Z][A-Z0-9-]{2,23}$/.test(i.code) ? i.code : null, component = i.component === undefined || i.component === '' ? '' : typeof i.component === 'string' && /^[a-z][a-z0-9_]{1,29}$/.test(i.component) ? i.component : null;
  if (code === null) throw new Invalid({code: 'A code is capital letters, digits and dashes, for example DA-L05.'});
  if (component === null) throw new Invalid({component: 'A component is lower-case letters, digits and underscores, for example dax_dash.'});
  if (code && await db.prepare("SELECT 1 AS ok FROM assignments WHERE course_id=? AND code=? AND state<>'archived'").bind(i.courseId, code).first()) throw new Denied(409, `An assignment with code ${code} already exists for this course.`);
  const deliveryMode = i.deliveryMode ?? 'course';
  if (!['course','batch'].includes(String(deliveryMode))) throw new Denied(400, 'Choose course or batch delivery.');
  const id = crypto.randomUUID();
  await db.prepare('INSERT INTO assignments(id,course_id,week,title,brief,rubric,due,max_attempts,created_by,created,kind,lab_area,expected_outcome,competencies,exercise_files,code,component,delivery_mode) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)')
    .bind(id, i.courseId, i.week, fields.title, fields.brief, JSON.stringify(rubric.map(r => ({criterion: r.criterion.trim(), weight: r.weight}))), due, max, actor!.id, Date.now(), kind, lab.area, lab.outcome, JSON.stringify(lab.competencies), JSON.stringify(lab.files), code, component, deliveryMode).run();
  await audit(db, actor!, 'assignment-create', id);
  return {id};
}

async function assignmentRow(db: Db, id: string) {
  const a = await db.prepare('SELECT * FROM assignments WHERE id=?').bind(id).first<any>();
  if (!a) throw new Denied(404, 'Assignment not found.');
  return a;
}
export async function submitAssignmentForReview(db: Db, actor: Actor | null, id: string) {
  const a = await assignmentRow(db, id);
  await scoped(db, actor, 'assignments.manage', a.course_id);
  if (a.state !== 'draft') throw new Denied(409, 'Only a draft can be sent for review.');
  await db.prepare("UPDATE assignments SET state='under_review' WHERE id=?").bind(id).run();
  await audit(db, actor!, 'assignment-submit-review', id);
  return {ok: true};
}
/** A different person approves (also enforced by a database constraint). */
export async function approveAssignment(db: Db, actor: Actor | null, id: string) {
  const a = await assignmentRow(db, id);
  await scoped(db, actor, 'content.approve', a.course_id);
  if (a.state !== 'under_review') throw new Denied(409, 'This assignment is not awaiting review.');
  if (a.created_by === actor!.id) throw new Denied(403, 'Another reviewer must approve your assignment.');
  await db.prepare("UPDATE assignments SET state='approved',approved_by=? WHERE id=?").bind(actor!.id, id).run();
  await audit(db, actor!, 'assignment-approve', id);
  return {ok: true};
}
export async function publishAssignment(db: Db, actor: Actor | null, id: string) {
  const a = await assignmentRow(db, id);
  await scoped(db, actor, 'assignments.manage', a.course_id);
  if (a.state !== 'approved') throw new Denied(409, 'Approve the assignment before publishing it.');
  await db.prepare("UPDATE assignments SET state='published' WHERE id=?").bind(id).run();
  await audit(db, actor!, 'assignment-publish', id);
  return {ok: true};
}
export async function listAssignmentsForStaff(db: Db, actor: Actor | null, courseId: string) {
  await scoped(db, actor, 'assignments.manage', courseId);
  const canApprove = await can(db, actor, 'content.approve');
  const rows = (await db.prepare("SELECT a.id,a.week,a.title,a.state,a.due,a.max_attempts,a.created_by,a.kind,a.lab_area,a.code,a.component,a.delivery_mode,(SELECT count(*)::int FROM assignment_submissions s WHERE s.assignment_id=a.id AND s.status='submitted') AS waiting FROM assignments a WHERE a.course_id=? ORDER BY a.week,a.title").bind(courseId).all()).results;
  return rows.map((a: any) => ({...a, canApprove: canApprove && a.state === 'under_review' && a.created_by !== actor!.id}));
}

/** The exercise files attached to a lab (metadata only; downloading goes through the access-checked file route). */
async function exerciseFilesFor(db: Db, raw: string) {
  const ids: string[] = (() => { try { const v = JSON.parse(raw); return Array.isArray(v) ? v : []; } catch { return []; } })();
  return ids.length ? (await db.prepare('SELECT id,name,mime,size FROM files WHERE id = ANY(?) AND deleted_at IS NULL ORDER BY name').bind(ids).all<any>()).results : [];
}
/** Attachment metadata for a submission (never the storage key). */
export const filesFor = async (db: Db, context: string, contextId: string) => (await db.prepare('SELECT id,name,mime,size FROM files WHERE context=? AND context_id=? AND deleted_at IS NULL ORDER BY created,name').bind(context, contextId).all()).results;

// ---- assignments: learner side -----------------------------------------------------------------------------------------------
export async function availableAssignments(db: Db, actor: Actor | null, now = Date.now()) {
  const a = await learner(db, actor);
  const rows = (await db.prepare(`SELECT x.id,x.course_id,c.title AS course_title,x.week,x.title,x.brief,x.rubric,x.due,x.max_attempts,x.code,x.component,x.kind,x.lab_area,x.expected_outcome,x.competencies,x.exercise_files,e.starts FROM assignments x
      JOIN enrolments e ON e.course_id=x.course_id AND e.student_id=? AND e.active=1 JOIN courses c ON c.id=x.course_id AND c.active=1 WHERE x.state='published' AND ${assignmentApplies('x','e.student_id')} ORDER BY x.due=0,x.due,x.week`).bind(a.id).all<any>()).results;
  const out = [];
  for (const r of rows) {
    if (now < r.starts + (r.week - 1) * WEEK_MS) continue;                                    // opens with its course week
    const subs = (await db.prepare('SELECT id,attempt,status,score,feedback,reviewed_at,late,created FROM assignment_submissions WHERE assignment_id=? AND student_id=? ORDER BY attempt DESC').bind(r.id, a.id).all<any>()).results;
    const latest = subs[0] || null;
    if (latest) latest.files = await filesFor(db, 'assignment_submission', latest.id);
    const state = !latest ? 'not_started' : latest.status === 'accepted' ? 'accepted' : latest.status === 'submitted' ? 'awaiting_review' : subs.length >= r.max_attempts ? 'closed' : 'needs_resubmission';
    const exercise = r.kind === 'lab' ? await exerciseFilesFor(db, r.exercise_files) : [];
    out.push({code: r.code as string, component: r.component as string, kind: r.kind as 'assignment' | 'lab', labArea: r.lab_area as string, expectedOutcome: r.expected_outcome as string, competencies: JSON.parse(r.competencies) as string[], exerciseFiles: exercise, id: r.id, courseId: r.course_id, courseTitle: r.course_title, week: r.week, title: r.title, brief: r.brief, rubric: JSON.parse(r.rubric), due: r.due, overdue: r.due > 0 && now > r.due && state !== 'accepted' && state !== 'awaiting_review', attemptsUsed: subs.length, maxAttempts: r.max_attempts, state, latest});
  }
  return out;
}

/** Everything that must be true before work can be submitted (enrolled, published, opened, not pending/accepted, attempts left). */
export async function submissionContext(db: Db, actor: Actor | null, assignmentId: string, now = Date.now()) {
  const a = await learner(db, actor);
  const as = await db.prepare(`SELECT a.*,e.starts FROM assignments a JOIN enrolments e ON e.course_id=a.course_id AND e.student_id=? AND e.active=1 WHERE a.id=? AND a.state='published' AND ${assignmentApplies('a','e.student_id')}`).bind(a.id, assignmentId).first<any>();
  if (!as || now < as.starts + (as.week - 1) * WEEK_MS) throw new Denied(404, 'Assignment not found.');
  const subs = (await db.prepare('SELECT attempt,status FROM assignment_submissions WHERE assignment_id=? AND student_id=? ORDER BY attempt DESC').bind(assignmentId, a.id).all<any>()).results;
  if (subs[0]?.status === 'submitted') throw new Denied(409, 'Your last submission is still waiting for your trainer.');
  if (subs[0]?.status === 'accepted') throw new Denied(409, 'This assignment has already been accepted.');
  if (subs.length >= as.max_attempts) throw new Denied(409, 'You have used all your attempts. Ask your trainer.');
  return {actor: a, assignment: as, attempt: subs.length + 1, late: as.due > 0 && now > as.due};
}
export const cleanWork = (content: unknown, allowEmpty: boolean) => {
  if (typeof content !== 'string' || content.length > 10_000 || (!allowEmpty && content.trim().length < 1)) throw new Denied(400, 'Write or paste your work (up to 10,000 characters).');
  return content.trim();
};
export type SubmissionContext = Awaited<ReturnType<typeof submissionContext>>;
export const submissionStatement = (db: Db, c: SubmissionContext, id: string, content: string, now: number) =>
  db.prepare('INSERT INTO assignment_submissions(id,assignment_id,assignment_version,student_id,attempt,content,late,created) VALUES(?,?,?,?,?,?,?,?)').bind(id, c.assignment.id, c.assignment.version, c.actor.id, c.attempt, content, c.late ? 1 : 0, now);
export const isPendingConflict = (e: any) => /duplicate key|one_pending_submission|assignment_submissions/i.test(String(e?.message));

export async function submitWork(db: Db, actor: Actor | null, assignmentId: string, content: unknown, now = Date.now()) {
  const c = await submissionContext(db, actor, assignmentId, now), text = cleanWork(content, false), id = crypto.randomUUID();
  try { await submissionStatement(db, c, id, text, now).run(); }
  catch (e: any) { if (isPendingConflict(e)) throw new Denied(409, 'Your last submission is still waiting for your trainer.'); throw e; }
  await audit(db, actor!, 'assignment-submit', id);
  await notifySubmission(db, c, id, now);
  return {id, attempt: c.attempt, late: c.late};
}

// ---- review ------------------------------------------------------------------------------------------------------------------
export async function reviewQueue(db: Db, actor: Actor | null) {
  await requirePermission(db, actor, 'assignments.review');
  const mine = actor!.role === 'trainer';
  return (await db.prepare(`SELECT s.id,s.attempt,s.late,s.created,u.name AS student,a.title,a.week,a.course_id,c.title AS course_title FROM assignment_submissions s
      JOIN assignments a ON a.id=s.assignment_id JOIN courses c ON c.id=a.course_id JOIN students u ON u.id=s.student_id
      ${mine ? 'JOIN teaching t ON t.course_id=a.course_id AND t.staff_id=?' : ''} WHERE s.status='submitted' ORDER BY s.created LIMIT 200`).bind(...(mine ? [actor!.id] : [])).all()).results;
}
export async function submissionDetail(db: Db, actor: Actor | null, submissionId: string) {
  const s = await db.prepare('SELECT s.*,u.name AS student,a.title,a.brief,a.rubric,a.course_id,a.week,a.kind,a.lab_area,a.expected_outcome,a.competencies FROM assignment_submissions s JOIN assignments a ON a.id=s.assignment_id JOIN students u ON u.id=s.student_id WHERE s.id=?').bind(submissionId).first<any>();
  await requirePermission(db, actor, 'assignments.review');           // no permission at all: a clear refusal
  if (!s) throw new Denied(404, 'Submission not found.');
  try { await scoped(db, actor, 'assignments.review', s.course_id); } catch { throw new Denied(404, 'Submission not found.'); }   // outside your courses: looks like it does not exist
  return {...s, rubric: JSON.parse(s.rubric), competencies: JSON.parse(s.competencies || '[]') as string[], files: await filesFor(db, 'assignment_submission', s.id)};
}
export async function reviewSubmission(db: Db, actor: Actor | null, submissionId: string, r: {status: unknown; score: unknown; feedback: unknown; competencies?: unknown}, now = Date.now()) {
  const s = await db.prepare('SELECT s.id,s.status,s.student_id,s.assignment_id,a.course_id,a.kind,a.competencies FROM assignment_submissions s JOIN assignments a ON a.id=s.assignment_id WHERE s.id=?').bind(submissionId).first<any>();
  await requirePermission(db, actor, 'assignments.review');
  if (!s) throw new Denied(404, 'Submission not found.');
  try { await scoped(db, actor, 'assignments.review', s.course_id); } catch { throw new Denied(404, 'Submission not found.'); }
  if (s.status !== 'submitted') throw new Denied(409, 'This submission has already been reviewed.');
  if (!['accepted', 'needs_resubmission'].includes(String(r.status))) throw new Denied(400, 'Choose accepted or needs resubmission.');
  if (typeof r.score !== 'number' || !Number.isInteger(r.score) || r.score < 0 || r.score > 100) throw new Denied(400, 'The score must be a whole number from 0 to 100.');
  if (typeof r.feedback !== 'string' || r.feedback.trim().length < 10 || r.feedback.length > 3000) throw new Denied(400, 'Write feedback the learner can act on (at least 10 characters).');
  // Competencies are verified only from accepted lab work, and only from the list the lab declares. Who verified and when is always recorded.
  const verified = r.competencies === undefined || r.competencies === null ? [] : r.competencies;
  if (!Array.isArray(verified) || verified.some(c => typeof c !== 'string')) throw new Denied(400, 'Competencies must be a list.');
  if (verified.length) {
    if (s.kind !== 'lab') throw new Denied(400, 'Competencies can be verified only on a practical lab.');
    if (r.status !== 'accepted') throw new Denied(400, 'Competencies can be verified only when the work is accepted.');
    const declared: string[] = JSON.parse(s.competencies || '[]');
    if (verified.some(c => !declared.includes(c))) throw new Denied(400, 'Choose competencies from the lab\'s own list.');
  }
  const res = await db.prepare("UPDATE assignment_submissions SET status=?,score=?,feedback=?,reviewed_by=?,reviewed_at=? WHERE id=? AND status='submitted'").bind(r.status, r.score, r.feedback.trim(), actor!.id, now, submissionId).run();
  if (!res.meta.changes) throw new Denied(409, 'This submission has already been reviewed.');
  for (const c of new Set(verified as string[])) await db.prepare('INSERT INTO competency_records(id,student_id,course_id,assignment_id,submission_id,competency,verified_by,verified_at) VALUES(?,?,?,?,?,?,?,?) ON CONFLICT(student_id,assignment_id,competency) DO UPDATE SET submission_id=EXCLUDED.submission_id,verified_by=EXCLUDED.verified_by,verified_at=EXCLUDED.verified_at')
    .bind(crypto.randomUUID(), s.student_id, s.course_id, s.assignment_id, submissionId, c, actor!.id, now).run();
  await audit(db, actor!, 'assignment-review', `${submissionId}:${r.status}${verified.length ? ':' + verified.length + ' competencies' : ''}`);
  const own = await db.prepare('SELECT s.student_id,a.title FROM assignment_submissions s JOIN assignments a ON a.id=s.assignment_id WHERE s.id=?').bind(submissionId).first<any>();
  if (own) await notify(db, [own.student_id], {kind: 'assignment.reviewed', title: r.status === 'accepted' ? `Your work for "${own.title}" was accepted` : `Your trainer asked for changes to "${own.title}"`, link: '/learn/assignments', dedupeKey: `reviewed:${submissionId}`}, now);
  return {ok: true};
}
export async function studentFeedback(db: Db, actor: Actor | null, limit = 8) {
  const a = await learner(db, actor);
  return (await db.prepare("SELECT s.id,a.title,c.title AS course_title,s.status,s.score,s.feedback,s.reviewed_at,u.name AS reviewer FROM assignment_submissions s JOIN assignments a ON a.id=s.assignment_id JOIN courses c ON c.id=a.course_id LEFT JOIN students u ON u.id=s.reviewed_by WHERE s.student_id=? AND s.reviewed_at IS NOT NULL ORDER BY s.reviewed_at DESC LIMIT ?").bind(a.id, limit).all()).results;
}

// ---- progress ----------------------------------------------------------------------------------------------------------------
/** `weekLessons` are the lessons of that week from the course content, when it has full lessons: a week cannot be marked finished until each is complete. */
export async function markWeekComplete(db: Db, actor: Actor | null, courseId: string, week: unknown, now = Date.now(), weekLessons: {id?: string}[] = []) {
  const a = await learner(db, actor);
  const en = await enrolment(db, a.id, courseId);
  if (!en) throw new Denied(404, 'Course not found.');
  if (typeof week !== 'number' || !Number.isInteger(week) || week < 1 || week > en.weeks) throw new Denied(400, 'Unknown week.');
  if (week > reachedWeek(en.starts, en.weeks, now)) throw new Denied(409, 'This week has not opened yet.');
  const needed = weekLessons.filter(l => l.id);
  if (needed.length) {
    const done = new Set(await lessonsDone(db, a.id, courseId)), left = needed.filter(l => !done.has(l.id!));
    if (left.length) throw new Denied(409, `Finish the ${left.length} remaining lesson${left.length === 1 ? '' : 's'} of week ${week} first, then mark the week complete.`);
  }
  await db.prepare('INSERT INTO progress(student_id,lesson_id,completed) VALUES(?,?,?) ON CONFLICT DO NOTHING').bind(a.id, weekKey(courseId, week), now).run();
  return {ok: true};
}
/** Lesson-level progress. A lesson key is `ls:<course>:<lesson id>`; week keys (`wk:`) stay the unit certificates and the dashboard use. */
export const lessonKey = (courseId: string, lessonId: string) => `ls:${courseId}:${lessonId}`;
export async function lessonsDone(db: Db, studentId: string, courseId: string): Promise<string[]> {
  const pre = `ls:${courseId}:`;
  return (await db.prepare('SELECT lesson_id FROM progress WHERE student_id=? AND lesson_id LIKE ?').bind(studentId, pre + '%').all<{lesson_id: string}>()).results.map(r => r.lesson_id.slice(pre.length));
}
/** `lessons` is the course's lesson list from its content ({id, week}); a lesson can be completed only once its week has opened. */
type SelfCheckLesson = {id?: string; week: number; selfCheck?: {q: string; a?: string}[]};
const MAX_SELFCHECK_ANSWER = 1000;
/** Records the learner's own answers to a lesson's self-check (replacing an earlier attempt). Every question needs a non-empty answer; right or wrong is not judged here. */
export async function submitSelfCheck(db: Db, actor: Actor | null, courseId: string, lessonId: unknown, answers: unknown, lessons: SelfCheckLesson[], now = Date.now()) {
  const a = await learner(db, actor);
  const en = await enrolment(db, a.id, courseId);
  if (!en) throw new Denied(404, 'Course not found.');
  const l = typeof lessonId === 'string' ? lessons.find(x => x.id === lessonId) : undefined;
  if (!l) throw new Denied(400, 'Unknown lesson.');
  if (l.week > reachedWeek(en.starts, en.weeks, now)) throw new Denied(409, 'This lesson has not opened yet.');
  const qs = l.selfCheck || [];
  if (!qs.length) throw new Denied(400, 'This lesson has no self-check.');
  if (!Array.isArray(answers) || answers.length !== qs.length || answers.some(x => typeof x !== 'string' || !x.trim() || x.length > MAX_SELFCHECK_ANSWER)) throw new Denied(400, 'Answer every self-check question in your own words (up to 1000 characters each).');
  await db.prepare('INSERT INTO lesson_selfchecks(student_id,course_id,lesson_id,answers,checked_at) VALUES(?,?,?,?,?) ON CONFLICT(student_id,course_id,lesson_id) DO UPDATE SET answers=EXCLUDED.answers,checked_at=EXCLUDED.checked_at')
    .bind(a.id, courseId, l.id!, JSON.stringify((answers as string[]).map(x => x.trim())), now).run();
  return {ok: true};
}
/** The learner's saved self-check answers for one lesson, or null when none were submitted. */
export async function mySelfCheck(db: Db, studentId: string, courseId: string, lessonId: string): Promise<string[] | null> {
  const r = await db.prepare('SELECT answers FROM lesson_selfchecks WHERE student_id=? AND course_id=? AND lesson_id=?').bind(studentId, courseId, lessonId).first<{answers: string}>();
  try { return r ? JSON.parse(r.answers) : null; } catch { return null; }
}
export async function markLessonComplete(db: Db, actor: Actor | null, courseId: string, lessonId: unknown, lessons: SelfCheckLesson[], now = Date.now()) {
  const a = await learner(db, actor);
  const en = await enrolment(db, a.id, courseId);
  if (!en) throw new Denied(404, 'Course not found.');
  const l = typeof lessonId === 'string' ? lessons.find(x => x.id === lessonId) : undefined;
  if (!l) throw new Denied(400, 'Unknown lesson.');
  if (l.week > reachedWeek(en.starts, en.weeks, now)) throw new Denied(409, 'This lesson has not opened yet.');
  if (l.selfCheck?.length && !await db.prepare('SELECT 1 AS ok FROM lesson_selfchecks WHERE student_id=? AND course_id=? AND lesson_id=?').bind(a.id, courseId, l.id!).first()) throw new Denied(409, 'Answer the "Check yourself" questions first, then mark the lesson complete.');
  await db.prepare('INSERT INTO progress(student_id,lesson_id,completed) VALUES(?,?,?) ON CONFLICT DO NOTHING').bind(a.id, lessonKey(courseId, l.id!), now).run();
  return {ok: true};
}
export async function courseProgress(db: Db, studentId: string, courseId: string, now = Date.now()) {
  const en = await enrolment(db, studentId, courseId);
  if (!en) return null;
  const done = (await db.prepare('SELECT lesson_id FROM progress WHERE student_id=? AND lesson_id LIKE ?').bind(studentId, `wk:${courseId}:%`).all<{lesson_id: string}>()).results.map(r => Number(r.lesson_id.split(':')[2])).filter(n => n >= 1 && n <= en.weeks).sort((x, y) => x - y);
  const current = reachedWeek(en.starts, en.weeks, now);
  const next = Array.from({length: current}, (_, i) => i + 1).find(w => !done.includes(w)) ?? null;
  return {courseId, title: en.title, starts: en.starts, weeks: en.weeks, currentWeek: current, done, weeksDone: done.length, percent: Math.round(100 * done.length / en.weeks), nextWeek: next, behind: Math.max(0, current - done.length)};
}

/** The weekly plan of one course for a learner. A week that has not opened shows only its title; the detail unlocks with the schedule. */
export function buildWeeks(prog: {weeks: number; currentWeek: number; done: number[]}, content: {weeks: any[]} | null | undefined) {
  return Array.from({length: prog.weeks}, (_, i) => {
    const n = i + 1, w = content?.weeks[i], open = n <= prog.currentWeek, done = prog.done.includes(n);
    return {n, title: w?.title ?? `Week ${n}`, open, done, status: done ? 'completed' as const : open ? 'open' as const : 'upcoming' as const, ...(w?.hours ? {hours: w.hours} : {}), ...(open && w ? {theory: w.theory, ...(w.theoryHours ? {theoryHours: w.theoryHours, labHours: w.labHours} : {}), lab: w.lab, homework: w.homework, deliverable: w.deliverable, checkpoint: w.checkpoint} : {})};
  });
}

// ---- dashboard ---------------------------------------------------------------------------------------------------------------
export async function dashboard(db: Db, actor: Actor | null, now = Date.now()) {
  const a = await learner(db, actor);
  const ids = (await db.prepare('SELECT e.course_id FROM enrolments e JOIN courses c ON c.id=e.course_id WHERE e.student_id=? AND e.active=1 AND c.active=1 ORDER BY e.starts DESC').bind(a.id).all<{course_id: string}>()).results.map(r => r.course_id);
  const courses = (await Promise.all(ids.map(id => courseProgress(db, a.id, id, now)))).filter(Boolean) as NonNullable<Awaited<ReturnType<typeof courseProgress>>>[];
  const continueWith = courses.filter(c => c.nextWeek).sort((x, y) => x.nextWeek! - y.nextWeek!)[0] || null;
  const sched = await studentSchedule(db, actor, now);
  const quizzes = await availableQuizzes(db, actor);
  const certificates = (await myCertificates(db, actor)).filter((c: any) => !c.revoked_at);          // a withdrawn certificate is not shown as one of yours (the certificates page does the same)
  return {
    courses,
    continue: continueWith ? {courseId: continueWith.courseId, title: continueWith.title, week: continueWith.nextWeek} : null,
    nextClass: sched.upcoming[0] || null, upcomingClasses: sched.upcoming.slice(0, 3), attendance: sched.attendance,
    quizzes: quizzes.map((q: any) => ({id: q.id, title: q.title, courseTitle: q.course_title, closes: q.closes, open: !!q.open_attempt})),
    certificates,
  };
}

// ---- trainer's view of one learner ----------------------------------------------------------------------------------------------
/** Adds up per-course attendance counts and recomputes the percentage from the totals. */
function sumAttendance(parts: Awaited<ReturnType<typeof attendanceSummary>>[]) {
  const t = {present: 0, late: 0, absent: 0, excused: 0};
  for (const p of parts) { t.present += p.present; t.late += p.late; t.absent += p.absent; t.excused += p.excused; }
  const counted = t.present + t.late + t.absent;
  return {...t, held: counted + t.excused, percent: counted ? Math.round(100 * (t.present + t.late) / counted) : null};
}
export async function learnerProgressForStaff(db: Db, actor: Actor | null, studentId: string, now = Date.now()) {
  await requirePermission(db, actor, 'progress.read');
  const u = await db.prepare("SELECT id,name,email FROM students WHERE id=? AND role='learner'").bind(studentId).first<any>();
  if (!u) throw new Denied(404, 'Learner not found.');
  const mine = actor!.role === 'trainer';
  // A trainer sees the learners in their own batches, and only the courses of those batches. (Scoping by the courses they teach showed every learner in every batch of that course, and attendance from other courses.)
  const courseIds = (await db.prepare(mine
    ? "SELECT DISTINCT e.course_id FROM enrolments e JOIN batches b ON b.course_id=e.course_id AND b.trainer_id=? JOIN batch_members m ON m.batch_id=b.id AND m.student_id=e.student_id AND m.status IN ('active','completed') WHERE e.student_id=? AND e.active=1"
    : 'SELECT e.course_id FROM enrolments e WHERE e.student_id=? AND e.active=1').bind(...(mine ? [actor!.id, studentId] : [studentId])).all<{course_id: string}>()).results.map(r => r.course_id);
  if (!courseIds.length) throw new Denied(404, 'Learner not found.');                          // not one of this trainer's learners
  const courses = (await Promise.all(courseIds.map(id => courseProgress(db, studentId, id, now)))).filter(Boolean) as NonNullable<Awaited<ReturnType<typeof courseProgress>>>[];
  const attendance = mine ? sumAttendance(await Promise.all(courseIds.map(id => attendanceSummary(db, studentId, undefined, id)))) : await attendanceSummary(db, studentId);
  const assignments: any[] = [];
  const quizzes = (await db.prepare(`SELECT q.title,t.attempt_no,t.status,t.score,t.max_score,t.submitted_at FROM quiz_attempts t JOIN quizzes q ON q.id=t.quiz_id WHERE t.student_id=? AND q.course_id IN (${courseIds.map(() => '?').join(',')}) ORDER BY t.started DESC LIMIT 20`).bind(studentId, ...courseIds).all()).results;
  // Explainable flags, not a prediction: each states the fact it is based on.
  const attention: string[] = [];
  if (attendance.percent !== null && attendance.percent < 75) attention.push(`Attendance is ${attendance.percent}% (below 75%).`);
  for (const c of courses) if (c.behind >= 2) attention.push(`${c.title}: ${c.behind} weeks behind the schedule (week ${c.currentWeek} open, ${c.weeksDone} completed).`);
  for (const x of assignments) if (x.due > 0 && now > x.due && x.status !== 'accepted' && x.status !== 'submitted') attention.push(`Assignment "${x.title}" is overdue.`);
  const competencies = (await db.prepare(`SELECT r.competency,r.verified_at,c.title AS course,a.title AS lab,v.name AS verifier FROM competency_records r JOIN courses c ON c.id=r.course_id JOIN assignments a ON a.id=r.assignment_id JOIN students v ON v.id=r.verified_by WHERE r.student_id=? AND r.course_id IN (${courseIds.map(() => '?').join(',')}) ORDER BY r.verified_at DESC`).bind(studentId, ...courseIds).all<any>()).results;
  return {learner: u, courses, attendance, assignments, quizzes, competencies, attention};
}

// ---- certificates -------------------------------------------------------------------------------------------------------------
export const ATTENDANCE_THRESHOLD = 75;
export const CERT_KIND_NOTE = 'ADIVAS course-completion certificate. It is an institute certificate, not an externally accredited or vendor qualification.';

/** Quiz-only certification. Legacy weighted policies block issuance pending independent academic review. */
export async function certificateEligibility(db: Db, studentId: string, courseId: string, now = Date.now(), policy?: CertificationPolicy | null) {
  const progress = await courseProgress(db, studentId, courseId, now);
  const checks: {name: string; ok: boolean; detail: string}[] = [];
  if (!progress) return {eligible: false, checks: [{name: 'Enrolled', ok: false, blocking: true, detail: 'The learner is not enrolled in this course, so no certificate can be issued, even with an override.'}]};
  checks.push({name: 'All course weeks completed', ok: progress.weeksDone === progress.weeks, detail: `${progress.weeksDone} of ${progress.weeks} weeks`});
  checks.push(...await quizCertificateChecks(db,studentId,courseId,now,policy));
  const att = await attendanceSummary(db, studentId, undefined, courseId);
  // A learner who sits in a batch for this course must have attendance on record: "no classes recorded" is not a pass. A self-paced learner with no batch has no classes to attend.
  const inBatch = !!await db.prepare("SELECT 1 AS ok FROM batch_members m JOIN batches b ON b.id=m.batch_id WHERE m.student_id=? AND b.course_id=? AND m.status IN ('active','completed')").bind(studentId, courseId).first();
  checks.push({name: `Attendance at least ${ATTENDANCE_THRESHOLD}%`, ok: att.percent === null ? !inBatch : att.percent >= ATTENDANCE_THRESHOLD, detail: att.percent === null ? (inBatch ? 'No attended classes are recorded yet. Attendance must be marked before a certificate, or issue with a recorded reason.' : 'Not applicable: no batch classes for this course') : `${att.percent}%`});
  return {eligible: checks.every(c => c.ok), checks};
}

const CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';   // no look-alike characters
const newVerifyCode = () => 'ADV-' + Array.from(randomBytes(12), b => CODE_ALPHABET[b % CODE_ALPHABET.length]).join('').replace(/(.{4})/g, '$1-').slice(0, 14);

export async function issueCertificate(db: Db, actor: Actor | null, studentId: string, courseId: string, overrideReason?: unknown, now = Date.now(), policy?: CertificationPolicy | null) {
  await requirePermission(db, actor, 'certificates.issue');
  if (!await db.prepare("SELECT 1 AS ok FROM students WHERE id=? AND role='learner'").bind(studentId).first()) throw new Denied(404, 'Learner not found.');
  if (typeof courseId !== 'string' || !await db.prepare('SELECT 1 AS ok FROM courses WHERE id=?').bind(courseId).first()) throw new Denied(404, 'Course not found.');
  const reasonCheck = typeof overrideReason === 'string' && overrideReason.trim().length >= 10 ? V.paragraph(overrideReason, 10, 500, 'The reason') : null;
  if (reasonCheck && !reasonCheck.ok) throw new Denied(400, reasonCheck.error);
  const reason = reasonCheck?.ok ? reasonCheck.value : '';
  const el = await certificateEligibility(db, studentId, courseId, now, policy);
  // A course's mandatory components and score gates (Portfolio Project, viva, practical examination, weighted pass mark) can never be waived by an override.
  const blocked = el.checks.filter((c: {ok: boolean; blocking?: boolean}) => c.blocking && !c.ok);
  if (blocked.length) throw Object.assign(new Denied(409, 'The learner has not met the course\'s certification requirements, which cannot be waived: ' + blocked.map((c: {name: string; detail: string}) => `${c.name} (${c.detail})`).join('; ')), {checks: el.checks});
  if (!el.eligible && reason.length < 10) throw Object.assign(new Denied(409, 'The learner has not met every completion requirement: ' + el.checks.filter(c => !c.ok).map(c => `${c.name} (${c.detail})`).join('; ')), {checks: el.checks});
  const id = crypto.randomUUID(), code = newVerifyCode();
  try { await db.prepare('INSERT INTO certificates(id,student_id,course_id,verify_code,issued_by,issued_at,override_reason) VALUES(?,?,?,?,?,?,?)').bind(id, studentId, courseId, code, actor!.id, now, el.eligible ? '' : reason).run(); }
  catch (e: any) { if (/duplicate key|certificates_student_id|certificates_one_valid/i.test(String(e?.message))) throw new Denied(409, 'A certificate has already been issued for this learner and course.'); throw e; }
  await audit(db, actor!, el.eligible ? 'certificate-issue' : 'certificate-issue-override', id, {student: studentId, course: courseId, ...(el.eligible ? {} : {overrideReason: reason, unmet: el.checks.filter((c: {ok: boolean}) => !c.ok).map((c: {name: string}) => c.name)})});
  await notify(db, [studentId], {kind: 'certificate.issued', title: 'Your certificate is ready', link: '/learn/certificates', dedupeKey: `cert:${id}`}, now);
  return {id, verifyCode: code};
}
/** Staff list of issued certificates (newest first), so one that was wrongly issued can be withdrawn. */
export async function listIssuedCertificates(db: Db, actor: Actor | null, limit = 50) {
  await requirePermission(db, actor, 'certificates.issue');
  return (await db.prepare('SELECT x.id,x.verify_code,x.issued_at,x.revoked_at,x.override_reason,u.name AS learner,c.title AS course_title FROM certificates x JOIN students u ON u.id=x.student_id JOIN courses c ON c.id=x.course_id ORDER BY x.issued_at DESC LIMIT ?').bind(Math.min(200, Math.max(1, limit))).all()).results;
}
export async function revokeCertificate(db: Db, actor: Actor | null, id: string, reason: unknown) {
  await requirePermission(db, actor, 'certificates.issue');
  const why = V.paragraph(reason, 10, 500, 'The reason'); if (!why.ok) throw new Denied(400, why.error);
  const r = await db.prepare('UPDATE certificates SET revoked_at=? WHERE id=? AND revoked_at IS NULL').bind(Date.now(), id).run();
  if (!r.meta.changes) throw new Denied(404, 'Certificate not found or already revoked.');
  await audit(db, actor!, 'certificate-revoke', `${id}:${why.value.slice(0, 100)}`);
  return {ok: true};
}
export async function myCertificates(db: Db, actor: Actor | null) {
  const a = await learner(db, actor);
  return (await db.prepare('SELECT x.id,c.title AS course_title,x.verify_code,x.issued_at,x.revoked_at FROM certificates x JOIN courses c ON c.id=x.course_id WHERE x.student_id=? ORDER BY x.issued_at DESC').bind(a.id).all()).results;
}

/** What is left before each of a learner's own courses can be certified: the same checks staff use, shown to the learner as a short list. */
export async function myCertificateOutlook(db: Db, actor: Actor | null, now = Date.now(), policyOf: (courseId: string) => Promise<CertificationPolicy | null> = async () => null) {
  const a = await learner(db, actor);
  const have = new Set((await db.prepare('SELECT course_id FROM certificates WHERE student_id=? AND revoked_at IS NULL').bind(a.id).all<{course_id: string}>()).results.map(r => r.course_id));
  const courses = (await db.prepare('SELECT e.course_id,c.title FROM enrolments e JOIN courses c ON c.id=e.course_id WHERE e.student_id=? AND e.active=1 ORDER BY c.title').bind(a.id).all<{course_id: string; title: string}>()).results.filter(c => !have.has(c.course_id));
  return Promise.all(courses.map(async c => { const r = await certificateEligibility(db, a.id, c.course_id, now, await policyOf(c.course_id)); return {courseId: c.course_id, title: c.title, eligible: r.eligible, checks: r.checks, left: r.checks.filter(x => !x.ok).length}; }));
}

/** Public verification: discloses only what is needed. School-age learners appear as first name and last initial. */
export async function verifyCertificate(db: Db, code: unknown) {
  if (typeof code !== 'string' || !/^ADV-[A-Z0-9-]{8,16}$/.test(code.toUpperCase())) return {valid: false};
  const r = await db.prepare('SELECT x.issued_at,x.revoked_at,c.title AS course,s.name,s.audience FROM certificates x JOIN courses c ON c.id=x.course_id JOIN students s ON s.id=x.student_id WHERE x.verify_code=?').bind(code.toUpperCase()).first<any>();
  if (!r) return {valid: false};
  const parts = String(r.name).trim().split(/\s+/), shown = r.audience === 'school' && parts.length > 1 ? `${parts[0]} ${parts[parts.length - 1][0]}.` : r.name;
  return {valid: !r.revoked_at, revoked: !!r.revoked_at, name: shown, course: r.course, issuedAt: r.issued_at, note: CERT_KIND_NOTE, issuer: 'ADIVAS School of Future Technologies'};
}

export {can};

/** Tells the trainers of this course that work is waiting (one notice per submission; no learner details in the title). */
export async function notifySubmission(db: Db, c: {assignment: {id: string; course_id: string; title: string}}, submissionId: string, now = Date.now()) {
  await notify(db, await recipientsWith(db, 'assignments.review', {courseId: c.assignment.course_id}), {kind: 'assignment.submitted', title: `New work to review: ${c.assignment.title}`, link: '/trainer/assignments', dedupeKey: `submitted:${submissionId}`}, now);
}
