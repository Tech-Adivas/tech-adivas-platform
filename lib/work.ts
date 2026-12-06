import type {Db} from '@tech-adivas-tass/platform-kit/lib/db-types';
import {notify} from './notifications';
import {Denied, audit, can, requirePermission, type Actor} from '@tech-adivas-tass/platform-kit/lib/rbac';
import {prepareFiles, usedBytes, LEARNER_QUOTA_BYTES, MAX_FILE_BYTES, type RawFile} from './uploads';
import type {Storage} from './storage';

/**
 * Student work. A trainer sets a task for a course (or one batch); the learner submits text, a link or one file; the trainer scores it (0 to the task's
 * maximum) with written feedback, or returns it for another attempt. Files are accepted only when virus scanning is configured and the scan is clean.
 */
const num = (v: unknown) => Number(v ?? 0);
const text = (v: unknown, n: number) => (typeof v === 'string' ? v.trim().slice(0, n) : '');
const KINDS = ['project', 'lab', 'assignment'];
const LIVE_BATCH = ['planned', 'open', 'running'];

/** Files from learners need a storage bucket and a working scanner; without both the submit form offers text and link only. */
export const fileSubmissionsEnabled = (storage: Storage | null) => !!storage && !!process.env.CLAMAV_HOST;

const isReviewer = (a: Actor | null) => !!a && a.role !== 'learner';

/** Trainers act on courses they teach, and on learners in their own batches; academic and administrator roles on everything. */
async function teachesCourse(db: Db, actor: Actor, courseId: string) {
  if (actor.role !== 'trainer') return true;
  return !!await db.prepare('SELECT 1 AS ok FROM teaching WHERE staff_id=? AND course_id=?').bind(actor.id, courseId).first();
}
async function reviewsLearner(db: Db, actor: Actor, courseId: string, studentId: string) {
  if (actor.role !== 'trainer') return true;
  return !!await db.prepare("SELECT 1 AS ok FROM batch_members m JOIN batches b ON b.id=m.batch_id WHERE m.student_id=? AND b.course_id=? AND b.trainer_id=? AND m.status IN ('active','completed')").bind(studentId, courseId, actor.id).first();
}

export type WorkInput = {courseId?: unknown; batchId?: unknown; week?: unknown; title?: unknown; brief?: unknown; kind?: unknown; allowText?: unknown; allowLink?: unknown; allowFile?: unknown; due?: unknown; maxAttempts?: unknown; maxScore?: unknown};

function cleanItem(i: WorkInput, now: number, unchangedDue = false) {
  const title = text(i.title, 120), brief = text(i.brief, 4000), kind = text(i.kind, 20) || 'project';
  if (title.length < 3) throw new Denied(400, 'Give the work a title (at least 3 characters).');
  if (brief.length < 20) throw new Denied(400, 'Describe what the learner must do and how it will be marked (at least 20 characters).');
  if (!KINDS.includes(kind)) throw new Denied(400, 'Choose project, lab or assignment.');
  const allowText = i.allowText === false ? 0 : 1, allowLink = i.allowLink === false ? 0 : 1, allowFile = i.allowFile === true ? 1 : 0;
  if (!allowText && !allowLink && !allowFile) throw new Denied(400, 'Allow at least one way to submit: text, a link or a file.');
  const due = i.due === undefined || i.due === null || i.due === '' || i.due === 0 ? 0 : Number(i.due);
  if (!Number.isFinite(due) || due < 0 || (due > 0 && !unchangedDue && due < now - 86400_000) || due > now + 366 * 86400_000) throw new Denied(400, 'Choose a due date within the next year.');
  const maxAttempts = i.maxAttempts === undefined ? 2 : Number(i.maxAttempts), maxScore = i.maxScore === undefined ? 100 : Number(i.maxScore);
  if (!Number.isInteger(maxAttempts) || maxAttempts < 1 || maxAttempts > 5) throw new Denied(400, 'Attempts must be 1 to 5.');
  if (!Number.isInteger(maxScore) || maxScore < 1 || maxScore > 1000) throw new Denied(400, 'Maximum score must be 1 to 1000.');
  const week = i.week === undefined || i.week === null || i.week === '' ? null : Number(i.week);
  if (week !== null && (!Number.isInteger(week) || week < 1 || week > 104)) throw new Denied(400, 'Week must be a whole number from 1 to 104.');
  return {title, brief, kind, allowText, allowLink, allowFile, due, maxAttempts, maxScore, week};
}

/** Who should hear about work for a course or batch: active members (batch) or active enrolments (course). */
async function audience(db: Db, courseId: string, batchId: string | null) {
  const rows = batchId
    ? (await db.prepare("SELECT student_id AS id FROM batch_members WHERE batch_id=? AND status='active'").bind(batchId).all<{id: string}>()).results
    : (await db.prepare('SELECT e.student_id AS id FROM enrolments e JOIN students s ON s.id=e.student_id WHERE e.course_id=? AND e.active=1 AND s.active=1').bind(courseId).all<{id: string}>()).results;
  return rows.map(r => r.id);
}

export async function createWork(db: Db, actor: Actor | null, input: WorkInput, now = Date.now()) {
  await requirePermission(db, actor, 'assignments.manage');
  const courseId = text(input.courseId, 100), batchId = text(input.batchId, 100) || null;
  const course = await db.prepare('SELECT weeks FROM courses WHERE id=?').bind(courseId).first<{weeks: number}>();
  if (!course) throw new Denied(404, 'Course not found.');
  if (!await teachesCourse(db, actor!, courseId)) throw new Denied(403, 'This course is outside your assignment.');
  if (batchId) {
    const b = await db.prepare('SELECT course_id,trainer_id,status FROM batches WHERE id=?').bind(batchId).first<any>();
    if (!b || b.course_id !== courseId) throw new Denied(400, 'That batch does not belong to this course.');
    if (!LIVE_BATCH.includes(b.status)) throw new Denied(409, 'That batch is closed.');
    if (actor!.role === 'trainer' && b.trainer_id !== actor!.id) throw new Denied(403, 'You can set work only for your own batches.');
  }
  const v = cleanItem(input, now), id = crypto.randomUUID();
  if (v.week !== null && v.week > Number(course.weeks)) throw new Denied(400, `This course has ${course.weeks} weeks, so work cannot be set for week ${v.week}.`);
  await db.prepare(`INSERT INTO work_items(id,course_id,batch_id,week,title,brief,kind,allow_text,allow_link,allow_file,due,max_attempts,max_score,status,created_by,created,updated) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,'open',?,?,?)`)
    .bind(id, courseId, batchId, v.week, v.title, v.brief, v.kind, v.allowText, v.allowLink, v.allowFile, v.due, v.maxAttempts, v.maxScore, actor!.id, now, now).run();
  await audit(db, actor!, 'work-create', id, {course: courseId, batch: batchId, title: v.title});
  await notify(db, await audience(db, courseId, batchId), {kind: 'work.new', title: `New ${v.kind}: ${v.title}`, link: '/learn/work?id=' + id, dedupeKey: `work-new:${id}`}, now);
  return {id};
}

export async function updateWork(db: Db, actor: Actor | null, id: string, input: WorkInput & {status?: unknown}, now = Date.now()) {
  await requirePermission(db, actor, 'assignments.manage');
  const w = await db.prepare('SELECT * FROM work_items WHERE id=?').bind(id).first<any>();
  if (!w || !await teachesCourse(db, actor!, w.course_id)) throw new Denied(404, 'Work not found.');
  if (actor!.role === 'trainer' && w.batch_id && !await db.prepare('SELECT 1 AS ok FROM batches WHERE id=? AND trainer_id=?').bind(w.batch_id, actor!.id).first()) throw new Denied(404, 'Work not found.');
  if (input.status !== undefined && input.title === undefined && input.brief === undefined) {                       // open, close or archive
    const st = text(input.status, 20);
    if (!['open', 'closed', 'archived'].includes(st)) throw new Denied(400, 'Unknown status.');
    await db.prepare('UPDATE work_items SET status=?,updated=? WHERE id=?').bind(st, now, id).run();
    await audit(db, actor!, 'work-status', id, {from: w.status, to: st});
    return {ok: true};
  }
  const v = cleanItem({...w, title: input.title ?? w.title, brief: input.brief ?? w.brief, kind: w.kind, allowText: input.allowText ?? (num(w.allow_text) > 0), allowLink: input.allowLink ?? (num(w.allow_link) > 0), allowFile: input.allowFile ?? (num(w.allow_file) > 0), due: input.due === undefined ? num(w.due) : input.due, maxAttempts: input.maxAttempts ?? num(w.max_attempts), maxScore: w.max_score, week: w.week}, now, input.due === undefined || num(input.due) === num(w.due));
  if (input.maxScore !== undefined && num(input.maxScore) !== num(w.max_score)) {
    if (await db.prepare('SELECT 1 AS ok FROM work_submissions WHERE item_id=? AND status<>\'submitted\'').bind(id).first()) throw new Denied(409, 'The maximum score cannot change once work has been marked.');
    v.maxScore = Number(input.maxScore); if (!Number.isInteger(v.maxScore) || v.maxScore < 1 || v.maxScore > 1000) throw new Denied(400, 'Maximum score must be 1 to 1000.');
  }
  await db.prepare('UPDATE work_items SET title=?,brief=?,allow_text=?,allow_link=?,allow_file=?,due=?,max_attempts=?,max_score=?,updated=? WHERE id=?').bind(v.title, v.brief, v.allowText, v.allowLink, v.allowFile, v.due, v.maxAttempts, v.maxScore, now, id).run();
  await audit(db, actor!, 'work-update', id, {title: v.title, due: v.due});
  if (v.due && v.due !== num(w.due)) await notify(db, await audience(db, w.course_id, w.batch_id), {kind: 'work.due', title: `New due date for ${v.title}`, link: '/learn/work?id=' + id, dedupeKey: `work-due:${id}:${v.due}`}, now);
  return {ok: true};
}

const itemRow = (r: any) => ({id: r.id, course_id: r.course_id, course: r.course, batch_id: r.batch_id, batch: r.batch, week: r.week == null ? null : num(r.week), title: r.title, brief: r.brief, kind: r.kind,
  allow_text: num(r.allow_text) > 0, allow_link: num(r.allow_link) > 0, allow_file: num(r.allow_file) > 0, due: num(r.due), max_attempts: num(r.max_attempts), max_score: num(r.max_score), status: r.status, created: num(r.created)});

/** What the learner can see: work for their active enrolments (and their batch, for batch work) with their latest submission state. */
export async function myWork(db: Db, actor: Actor | null) {
  if (!actor || actor.role !== 'learner') throw new Denied(403, 'Sign in as a learner to see your work.');
  const rows = (await db.prepare(`SELECT i.*,c.title AS course,b.code AS batch,
      (SELECT count(*) FROM work_submissions s WHERE s.item_id=i.id AND s.student_id=?)::int AS used,
      (SELECT s.status FROM work_submissions s WHERE s.item_id=i.id AND s.student_id=? ORDER BY s.attempt DESC LIMIT 1) AS last_status,
      (SELECT s.score FROM work_submissions s WHERE s.item_id=i.id AND s.student_id=? ORDER BY s.attempt DESC LIMIT 1) AS last_score
    FROM work_items i JOIN courses c ON c.id=i.course_id LEFT JOIN batches b ON b.id=i.batch_id
    WHERE i.status IN ('open','closed') AND EXISTS (SELECT 1 FROM enrolments e WHERE e.student_id=? AND e.course_id=i.course_id AND e.active=1)
      AND (i.batch_id IS NULL OR EXISTS (SELECT 1 FROM batch_members m WHERE m.batch_id=i.batch_id AND m.student_id=? AND m.status IN ('active','completed')))
    ORDER BY (CASE WHEN i.due>0 THEN 0 ELSE 1 END), i.due, i.created DESC`).bind(actor.id, actor.id, actor.id, actor.id, actor.id).all<any>()).results;
  return rows.map(r => ({...itemRow(r), used: num(r.used), last_status: r.last_status, last_score: r.last_score == null ? null : num(r.last_score)}));
}

/** One piece of work with the caller's own submissions (learner) or every learner's latest submission (staff who may review it). */
export async function getWork(db: Db, actor: Actor | null, id: string, storage: Storage | null = null) {
  if (!actor) throw new Denied(403, 'Sign in to continue.');
  const w = await db.prepare('SELECT i.*,c.title AS course,b.code AS batch FROM work_items i JOIN courses c ON c.id=i.course_id LEFT JOIN batches b ON b.id=i.batch_id WHERE i.id=?').bind(id).first<any>();
  if (!w) throw new Denied(404, 'Work not found.');
  const files = async (ids: string[]) => ids.length ? (await db.prepare(`SELECT id,context_id,name,size FROM files WHERE context='work_submission' AND deleted_at IS NULL AND context_id IN (${ids.map(() => '?').join(',')})`).bind(...ids).all<any>()).results : [];
  const shape = (s: any, fl: any[]) => ({id: s.id, student_id: s.student_id, student: s.student, attempt: num(s.attempt), body: s.body, link: s.link, status: s.status, late: num(s.late) > 0, score: s.score == null ? null : num(s.score), feedback: s.feedback, reviewed_by: s.reviewer, reviewed_at: s.reviewed_at == null ? null : num(s.reviewed_at), created: num(s.created), files: fl.filter(f => f.context_id === s.id).map(f => ({id: f.id, name: f.name, size: num(f.size)}))});
  if (actor.role === 'learner') {
    const enrolled = await db.prepare('SELECT 1 AS ok FROM enrolments WHERE student_id=? AND course_id=? AND active=1').bind(actor.id, w.course_id).first();
    const member = !w.batch_id || await db.prepare("SELECT 1 AS ok FROM batch_members WHERE batch_id=? AND student_id=? AND status IN ('active','completed')").bind(w.batch_id, actor.id).first();
    if (!enrolled || !member || w.status === 'archived') throw new Denied(404, 'Work not found.');
    const subs = (await db.prepare('SELECT s.*,r.name AS reviewer FROM work_submissions s LEFT JOIN students r ON r.id=s.reviewed_by WHERE s.item_id=? AND s.student_id=? ORDER BY s.attempt').bind(id, actor.id).all<any>()).results;
    const fl = await files(subs.map(s => s.id)), last = subs[subs.length - 1];
    // Same membership test as submitWork: a learner whose batch membership is completed can read the work and its feedback but not submit to it.
    const activeMember = !w.batch_id || !!await db.prepare("SELECT 1 AS ok FROM batch_members WHERE batch_id=? AND student_id=? AND status='active'").bind(w.batch_id, actor.id).first();
    const canSubmit = activeMember && w.status === 'open' && num(subs.length) < num(w.max_attempts) && (!last || last.status === 'returned');
    return {...itemRow(w), submissions: subs.map(s => shape(s, fl)), canSubmit, filesEnabled: num(w.allow_file) > 0 && fileSubmissionsEnabled(storage)};
  }
  if (!isReviewer(actor) || !await can(db, actor, 'assignments.review') || !await teachesCourse(db, actor, w.course_id)) throw new Denied(404, 'Work not found.');
  const mine = actor.role === 'trainer' ? ' AND EXISTS (SELECT 1 FROM batch_members m JOIN batches b ON b.id=m.batch_id WHERE m.student_id=s.student_id AND b.course_id=? AND b.trainer_id=? AND m.status IN (\'active\',\'completed\'))' : '';
  const subs = (await db.prepare(`SELECT s.*,r.name AS reviewer,l.name AS student FROM work_submissions s JOIN students l ON l.id=s.student_id LEFT JOIN students r ON r.id=s.reviewed_by WHERE s.item_id=?${mine} ORDER BY (CASE s.status WHEN 'submitted' THEN 0 ELSE 1 END), s.created DESC`).bind(id, ...(mine ? [w.course_id, actor.id] : [])).all<any>()).results;
  const fl = await files(subs.map(s => s.id));
  return {...itemRow(w), submissions: subs.map(s => shape(s, fl)), filesEnabled: fileSubmissionsEnabled(storage)};
}

/** Work a trainer or academic head manages, with how much is waiting. */
export async function staffWork(db: Db, actor: Actor | null) {
  await requirePermission(db, actor, 'assignments.manage');
  const scope = actor!.role === 'trainer' ? 'AND EXISTS (SELECT 1 FROM teaching t WHERE t.staff_id=? AND t.course_id=i.course_id)' : '', bind = actor!.role === 'trainer' ? [actor!.id] : [];
  const items = (await db.prepare(`SELECT i.*,c.title AS course,b.code AS batch,
      (SELECT count(*) FROM work_submissions s WHERE s.item_id=i.id AND s.status='submitted')::int AS waiting,
      (SELECT min(s.created) FROM work_submissions s WHERE s.item_id=i.id AND s.status='submitted') AS oldest_waiting,
      (SELECT count(DISTINCT s.student_id) FROM work_submissions s WHERE s.item_id=i.id)::int AS learners
    FROM work_items i JOIN courses c ON c.id=i.course_id LEFT JOIN batches b ON b.id=i.batch_id WHERE i.status<>'archived' ${scope} ORDER BY i.created DESC LIMIT 300`).bind(...bind).all<any>()).results.map(r => ({...itemRow(r), waiting: num(r.waiting), oldestWaiting: r.oldest_waiting == null ? null : num(r.oldest_waiting), learners: num(r.learners)}));
  const courses = (await db.prepare(`SELECT c.id,c.title FROM courses c WHERE ${actor!.role === 'trainer' ? 'EXISTS (SELECT 1 FROM teaching t WHERE t.staff_id=? AND t.course_id=c.id)' : '1=1'} ORDER BY c.title`).bind(...bind).all<any>()).results;
  const batches = (await db.prepare(`SELECT b.id,b.code,b.course_id FROM batches b WHERE b.status IN ('planned','open','running') ${actor!.role === 'trainer' ? 'AND b.trainer_id=?' : ''} ORDER BY b.code`).bind(...bind).all<any>()).results;
  return {items, courses, batches};
}

/** A learner submits. Attempts are limited, only one submission may wait at a time, and a late submission is allowed but marked late. */
export async function submitWork(db: Db, storage: Storage | null, actor: Actor | null, itemId: string, input: {body?: unknown; link?: unknown}, raw: RawFile[] = [], now = Date.now()) {
  if (!actor || actor.role !== 'learner') throw new Denied(403, 'Sign in as a learner to submit work.');
  const w = await db.prepare('SELECT * FROM work_items WHERE id=?').bind(itemId).first<any>();
  const enrolled = !!w && await db.prepare('SELECT 1 AS ok FROM enrolments WHERE student_id=? AND course_id=? AND active=1').bind(actor.id, w.course_id).first();
  const member = !!w && (!w.batch_id || await db.prepare("SELECT 1 AS ok FROM batch_members WHERE batch_id=? AND student_id=? AND status='active'").bind(w.batch_id, actor.id).first());
  if (!w || !enrolled || !member || w.status === 'archived') throw new Denied(404, 'Work not found.');
  if (w.status !== 'open') throw new Denied(409, 'This work is closed for submissions.');
  const body = text(input.body, 5000), link = text(input.link, 500);
  if (body && !num(w.allow_text)) throw new Denied(400, 'This work does not take written answers. Share a link or a file.');
  if (link) {
    if (!num(w.allow_link)) throw new Denied(400, 'This work does not take a link.');
    let u: URL; try { u = new URL(link); } catch { throw new Denied(400, 'Enter a full link starting with https://'); }
    if (u.protocol !== 'https:') throw new Denied(400, 'Links must start with https://');
  }
  if (raw.length) {
    if (!num(w.allow_file)) throw new Denied(400, 'This work does not take a file.');
    if (!fileSubmissionsEnabled(storage)) throw new Denied(503, 'File uploads are not switched on yet. Submit text or a link instead.');
    if (raw.length > 1) throw new Denied(400, 'Attach one file only.');
  }
  if (!body && !link && !raw.length) throw new Denied(400, 'Write your answer, add a link or attach a file.');
  const last = await db.prepare('SELECT attempt,status FROM work_submissions WHERE item_id=? AND student_id=? ORDER BY attempt DESC LIMIT 1').bind(itemId, actor.id).first<any>();
  if (last?.status === 'submitted') throw new Denied(409, 'Your last submission is still waiting for your trainer.');
  if (last?.status === 'reviewed') throw new Denied(409, 'This work has been marked. Ask your trainer if you may try again.');
  const attempt = num(last?.attempt) + 1;
  if (attempt > num(w.max_attempts)) throw new Denied(409, `You have used all ${num(w.max_attempts)} attempts.`);
  const files = raw.length ? await prepareFiles(raw) : [];
  if (files.some(f => f.scan !== 'clean')) throw new Denied(503, 'The virus scanner is not available right now, so the file was not accepted. Submit text or a link, or try again later.');
  if (files.length && await usedBytes(db, actor.id) + files[0].size > LEARNER_QUOTA_BYTES) throw new Denied(409, 'You have reached your storage limit. Ask your trainer to remove old files.');
  const id = crypto.randomUUID(), late = num(w.due) > 0 && now > num(w.due) ? 1 : 0, key = files.length ? `work/${itemId}/${actor.id}/${files[0].id}` : '';
  if (files.length) { try { await storage!.put(key, files[0].bytes, files[0].mime); } catch { throw new Denied(503, 'We could not store your file. Please try again.'); } }
  try {
    await db.batch([
      db.prepare('INSERT INTO work_submissions(id,item_id,student_id,attempt,body,link,status,late,created) VALUES(?,?,?,?,?,?,\'submitted\',?,?)').bind(id, itemId, actor.id, attempt, body, link, late, now),
      ...files.map(f => db.prepare('INSERT INTO files(id,owner_id,context,context_id,name,mime,size,sha256,storage_key,scan,created) VALUES(?,?,?,?,?,?,?,?,?,?,?)').bind(f.id, actor.id, 'work_submission', id, f.name, f.mime, f.size, f.sha256, key, f.scan, now)),
    ]);
  } catch (e: any) {
    if (key) await storage!.delete(key).catch(() => {});
    if (e?.code === '23505') throw new Denied(409, 'Your last submission is still waiting for your trainer.');
    throw e;
  }
  await audit(db, actor, 'work-submit', id, {item: itemId, attempt, late: late > 0, file: files.length > 0});
  const trainers = (await db.prepare("SELECT DISTINCT b.trainer_id AS id FROM batch_members m JOIN batches b ON b.id=m.batch_id WHERE m.student_id=? AND b.course_id=? AND b.trainer_id IS NOT NULL AND m.status='active'").bind(actor.id, w.course_id).all<{id: string}>()).results.map(r => r.id);
  const who = trainers.length ? trainers : (await db.prepare('SELECT staff_id AS id FROM teaching WHERE course_id=?').bind(w.course_id).all<{id: string}>()).results.map(r => r.id);
  await notify(db, who, {kind: 'work.submitted', title: `New submission: ${w.title}${late ? ' (late)' : ''}`, link: '/trainer/work?id=' + itemId, dedupeKey: `work-submitted:${id}`}, now);
  return {id, attempt, late: late > 0};
}

/** Marks a submission: a score and feedback (final), or feedback only and "returned" so the learner can try again while attempts remain. */
export async function reviewWork(db: Db, actor: Actor | null, submissionId: string, input: {score?: unknown; feedback?: unknown; outcome?: unknown}, now = Date.now()) {
  await requirePermission(db, actor, 'assignments.review');
  const s = await db.prepare('SELECT s.id,s.student_id,s.status,s.attempt,i.id AS item_id,i.title,i.course_id,i.max_score,i.max_attempts FROM work_submissions s JOIN work_items i ON i.id=s.item_id WHERE s.id=?').bind(submissionId).first<any>();
  if (!s || !await teachesCourse(db, actor!, s.course_id) || !await reviewsLearner(db, actor!, s.course_id, s.student_id)) throw new Denied(404, 'Submission not found.');
  if (s.status !== 'submitted') throw new Denied(409, 'This submission has already been reviewed.');
  const outcome = text(input.outcome, 20) || 'reviewed', feedback = text(input.feedback, 2000);
  if (!['reviewed', 'returned'].includes(outcome)) throw new Denied(400, 'Choose mark or return.');
  let score: number | null = null;
  if (outcome === 'reviewed') {
    if (typeof input.score !== 'number' || !Number.isInteger(input.score) || input.score < 0 || input.score > num(s.max_score)) throw new Denied(400, `Enter a whole-number score from 0 to ${num(s.max_score)}.`);
    score = input.score;
  } else {
    if (feedback.length < 10) throw new Denied(400, 'Say what to improve (at least 10 characters) when you return work.');
    if (num(s.attempt) >= num(s.max_attempts)) throw new Denied(409, 'There are no attempts left, so mark this one instead of returning it.');
  }
  const r = await db.prepare("UPDATE work_submissions SET status=?,score=?,feedback=?,reviewed_by=?,reviewed_at=? WHERE id=? AND status='submitted'").bind(outcome, score, feedback, actor!.id, now, submissionId).run();
  if (!r.meta.changes) throw new Denied(409, 'This submission has already been reviewed.');
  await audit(db, actor!, outcome === 'reviewed' ? 'work-review' : 'work-return', submissionId, {score, max: num(s.max_score), feedbackLength: feedback.length});
  await notify(db, [s.student_id], {kind: 'work.reviewed', title: outcome === 'reviewed' ? `Your work was marked: ${s.title}` : `Your work was returned with feedback: ${s.title}`, link: '/learn/work?id=' + s.item_id, dedupeKey: `work-reviewed:${submissionId}`}, now);
  return {ok: true, status: outcome};
}

export const WORK_LIMITS = {maxFileBytes: MAX_FILE_BYTES, text: 5000, link: 500};
