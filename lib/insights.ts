import type {Db} from '@tech-adivas-tass/platform-kit/lib/db-types';
import {requirePermission, type Actor} from '@tech-adivas-tass/platform-kit/lib/rbac';
import {funnel} from './events';

const n = (v: unknown) => Number(v) || 0;
const DAY = 86_400_000;

/** Institute-wide figures for the administrator and academic head (the people who manage batches). Trainers are excluded: their analytics are limited to their own courses. Counts only: no personal details leave this function. */
export async function instituteInsights(db: Db, actor: Actor | null, now = Date.now()) {
  await requirePermission(db, actor, 'batches.manage');
  const one = async (sql: string, ...b: unknown[]) => n(Object.values((await db.prepare(sql).bind(...b).first<Record<string, unknown>>()) || {})[0]);
  const rows = async (sql: string, ...b: unknown[]) => (await db.prepare(sql).bind(...b).all<Record<string, unknown>>()).results;

  const learners = await one("SELECT COUNT(*) FROM students WHERE role='learner' AND active=1");
  const activeBatches = await one("SELECT COUNT(*) FROM batches WHERE status IN ('open','running','planned')");
  const enrolments = await one('SELECT COUNT(*) FROM enrolments WHERE active=1');
  const toReview = await one("SELECT (SELECT COUNT(*) FROM questions WHERE review_status='under_review') + (SELECT COUNT(*) FROM quizzes WHERE state='under_review')");
  const since = now - 30 * DAY;
  const att = await rows("SELECT a.status, COUNT(*) AS c FROM attendance a JOIN batch_sessions s ON s.id=a.session_id WHERE a.marked_at>=? AND s.status='held' AND a.status<>'excused' GROUP BY a.status", since);
  const attTotal = att.reduce((x, r) => x + n(r.c), 0), attPresent = att.filter(r => r.status === 'present' || r.status === 'late').reduce((x, r) => x + n(r.c), 0);
  const quiz = (await db.prepare("SELECT COALESCE(SUM(score),0) AS s, COALESCE(SUM(max_score),0) AS m, COUNT(*) AS c FROM quiz_attempts WHERE status='submitted' AND submitted_at>=?").bind(since).first<Record<string, unknown>>()) || {};
  const byCourse = (await rows("SELECT c.title AS label, COUNT(*) AS value FROM enrolments e JOIN courses c ON c.id=e.course_id WHERE e.active=1 GROUP BY c.title ORDER BY value DESC, c.title LIMIT 6")).map(r => ({label: String(r.label), value: n(r.value)}));
  const leads = (await rows('SELECT status, COUNT(*) AS c FROM leads GROUP BY status')).map(r => ({status: String(r.status), count: n(r.c)}));
  const questions = (await rows('SELECT review_status AS status, COUNT(*) AS c FROM questions GROUP BY review_status')).map(r => ({status: String(r.status), count: n(r.c)}));
  // Work handed in or marked, by week, for the last eight weeks (oldest first).
  const weeks: number[] = Array(8).fill(0), start = now - 8 * 7 * DAY;
  for (const r of await rows('SELECT created AS t FROM assignment_submissions WHERE created>=?', start)) weeks[Math.min(7, Math.floor((n(r.t) - start) / (7 * DAY)))]++;
  for (const r of await rows("SELECT submitted_at AS t FROM quiz_attempts WHERE status='submitted' AND submitted_at>=?", start)) weeks[Math.min(7, Math.floor((n(r.t) - start) / (7 * DAY)))]++;
  return {learners, activeBatches, enrolments, toReview, attendance: {total: attTotal, rate: attTotal ? Math.round(100 * attPresent / attTotal) : null},
    quiz: {attempts: n(quiz.c), average: n(quiz.m) ? Math.round(100 * n(quiz.s) / n(quiz.m)) : null}, byCourse, leads, questions, weeks, funnel: await funnel(db, actor, 30, now)};
}
