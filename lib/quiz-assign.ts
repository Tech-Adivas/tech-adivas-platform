import type {Db} from './db-types';
import {Denied, audit, can, requirePermission, type Actor} from './rbac';
import {notify} from './notifications';
import * as V from './validate';
import {assertValid} from './invalid';

/**
 * Giving a quiz to a batch. The academic team authors and publishes quizzes (questions, pass mark, attempts, time limit). The batch's own trainer
 * decides when a published quiz opens and closes for that batch, and may hold it back until learners have completed a given week.
 * A trainer cannot change anything about the quiz itself and can only assign to batches they teach.
 */
const DAY = 86_400_000, MAX_WINDOW_MS = 90 * DAY;
const ACTIVE_BATCH = "b.status IN ('planned','open','running')";

async function mayHandle(db: Db, actor: Actor | null, batch: {trainer_id: string | null}) {
  await requirePermission(db, actor, 'quizzes.assign');
  if (await can(db, actor, 'quizzes.manage')) return;                       // academic head and administrators work across batches
  if (batch.trainer_id !== actor!.id) throw new Denied(403, 'You can assign quizzes only to batches you teach.');
}

/** Batches the person may assign for, with what is already assigned and the published quizzes available for each batch's course. */
export async function assignmentOverview(db: Db, actor: Actor | null) {
  await requirePermission(db, actor, 'quizzes.assign');
  const all = await can(db, actor, 'quizzes.manage');
  const batches = (await db.prepare(`SELECT b.id,b.code,b.course_id,c.title AS course_title,c.weeks,b.status,
        (SELECT count(*)::int FROM batch_members m WHERE m.batch_id=b.id AND m.status='active') AS members
      FROM batches b JOIN courses c ON c.id=b.course_id WHERE ${ACTIVE_BATCH} ${all ? '' : 'AND b.trainer_id=?'} ORDER BY b.code`).bind(...(all ? [] : [actor!.id])).all<any>()).results;
  const ids = batches.map(b => b.id), courseIds = [...new Set(batches.map(b => b.course_id))];
  const assignments = ids.length ? (await db.prepare(`SELECT a.id,a.batch_id,a.quiz_id,q.title,q.kind,q.week,a.opens,a.closes,a.after_week,a.status,a.created,
        (SELECT count(*)::int FROM quiz_attempts t WHERE t.assignment_id=a.id AND t.status='submitted') AS submitted,
        (SELECT count(*)::int FROM quiz_attempts t WHERE t.assignment_id=a.id AND t.status='submitted' AND t.released=0) AS unreleased
      FROM quiz_assignments a JOIN quizzes q ON q.id=a.quiz_id WHERE a.batch_id = ANY(?) ORDER BY a.created DESC`).bind(ids).all<any>()).results : [];
  const quizzes = courseIds.length ? (await db.prepare(`SELECT q.id,q.course_id,q.title,q.kind,q.week,q.tier,q.duration_minutes,q.pool_size,q.max_attempts,q.pass_percent,q.results_release,q.opens,q.closes
      FROM quizzes q WHERE q.state='published' AND q.course_id = ANY(?) ORDER BY q.week,q.title`).bind(courseIds).all<any>()).results : [];
  return {batches: batches.map(b => ({...b, assignments: assignments.filter(a => a.batch_id === b.id), availableQuizIds: quizzes.filter(q => q.course_id === b.course_id && !assignments.some(a => a.batch_id === b.id && a.quiz_id === q.id && a.status === 'active')).map(q => q.id)})), quizzes, canAuthor: all};
}

export type AssignInput = {quizId: unknown; batchId: unknown; opens?: unknown; closes?: unknown; afterWeek?: unknown};
export async function assignQuiz(db: Db, actor: Actor | null, i: AssignInput, now = Date.now()) {
  const quiz = typeof i.quizId === 'string' ? await db.prepare('SELECT * FROM quizzes WHERE id=?').bind(i.quizId).first<any>() : null;
  const batch = typeof i.batchId === 'string' ? await db.prepare('SELECT b.*,c.weeks FROM batches b JOIN courses c ON c.id=b.course_id WHERE b.id=?').bind(i.batchId).first<any>() : null;
  if (!quiz || !batch) throw new Denied(404, 'Quiz or batch not found.');
  await mayHandle(db, actor, batch);
  if (quiz.state !== 'published') throw new Denied(409, 'Only a published quiz can be assigned.');
  if (batch.course_id !== quiz.course_id) throw new Denied(400, 'This quiz belongs to a different course from the batch.');
  if (!['planned', 'open', 'running'].includes(batch.status)) throw new Denied(409, 'This batch is not active.');
  const times = assertValid(V.check({opens: V.moment(i.opens ?? 0, 'The opening time'), closes: V.moment(i.closes ?? 0, 'The closing time', {future: true, now})})).values;
  const opens = times.opens, closes = times.closes;
  const afterWeek = i.afterWeek === undefined || i.afterWeek === null || i.afterWeek === '' ? 0 : i.afterWeek;
  if (typeof afterWeek !== 'number' || !Number.isInteger(afterWeek) || afterWeek < 0 || afterWeek > batch.weeks) throw new Denied(400, `The week must be from 1 to ${batch.weeks}, or left empty.`);
  if (closes && closes <= now) throw new Denied(400, 'The closing time must be in the future.');
  if (opens && closes && closes <= opens) throw new Denied(400, 'The closing time must be after the opening time.');
  if (closes && (closes - (opens || now)) > MAX_WINDOW_MS) throw new Denied(400, 'A quiz can stay open for at most 90 days.');
  if (quiz.results_release === 'after_close' && !closes && !quiz.closes) throw new Denied(400, 'This quiz shows results after it closes, so it needs a closing time.');
  if (quiz.opens && opens && opens < quiz.opens) throw new Denied(400, 'You cannot open the quiz before its own opening date.');
  if (quiz.closes && closes > quiz.closes) throw new Denied(400, 'You cannot keep the quiz open past its own closing date.');
  const id = crypto.randomUUID();
  try {
    await db.prepare('INSERT INTO quiz_assignments(id,quiz_id,batch_id,opens,closes,after_week,assigned_by,created) VALUES(?,?,?,?,?,?,?,?)').bind(id, quiz.id, batch.id, opens, closes, afterWeek, actor!.id, now).run();
  } catch (e: any) {
    if (e?.code === '23505' || /one_active_assignment|duplicate key/i.test(String(e?.message))) throw new Denied(409, 'This quiz is already assigned to this batch. Cancel that assignment first to change its dates.');
    throw e;
  }
  const members = (await db.prepare("SELECT student_id FROM batch_members WHERE batch_id=? AND status='active'").bind(batch.id).all<{student_id: string}>()).results.map(r => r.student_id);
  const when = closes ? ` Open until ${new Date(closes).toLocaleDateString('en-IN')}.` : '';
  await notify(db, members, {kind: 'quiz.assigned', title: `New quiz: ${quiz.title}`, body: afterWeek ? `It opens once you have completed week ${afterWeek}.${when}` : `Your trainer has assigned it to your batch.${when}`, link: '/learn/quiz', dedupeKey: `quiz-assigned:${id}`}, now);
  await audit(db, actor!, 'quiz-assign', `${id}:${quiz.id}:${batch.id}`);
  return {id, notified: members.length};
}

export async function cancelAssignment(db: Db, actor: Actor | null, assignmentId: string, now = Date.now()) {
  const a = typeof assignmentId === 'string' ? await db.prepare('SELECT a.id,a.status,b.trainer_id FROM quiz_assignments a JOIN batches b ON b.id=a.batch_id WHERE a.id=?').bind(assignmentId).first<any>() : null;
  if (!a) throw new Denied(404, 'Assignment not found.');
  await mayHandle(db, actor, a);
  if (a.status !== 'active') throw new Denied(409, 'This assignment is already cancelled.');
  await db.prepare("UPDATE quiz_assignments SET status='cancelled',cancelled_at=? WHERE id=?").bind(now, assignmentId).run();   // attempts already made keep their results
  await audit(db, actor!, 'quiz-assign-cancel', assignmentId);
  return {ok: true};
}
