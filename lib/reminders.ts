import type {Db} from '@tech-adivas-tass/platform-kit/lib/db-types';
import {notify} from './notifications';
import {log} from './log';
import {queueMessages} from './messaging';

/**
 * Reminders, raised by the hourly notification job (app/api/notifications/deliver). Every reminder carries a dedupe key, so the job can run as often as
 * it likes and nobody is told twice. Windows are wider than the job's period so a late run still catches everything. In-app, plus e-mail when the person
 * has e-mail alerts on (the e-mail carries only the title and a sign-in link).
 *   - A class within the next 24 hours: once ("Class today / tomorrow at 6:00 PM").
 *   - A class within the next 90 minutes: once more ("Starting soon").
 *   - A quiz that closes within 24 hours, for batch members who have not submitted it.
 *   - Student work due within 24 hours, for learners who have not submitted it (or whose last attempt was returned).
 */
const HOUR = 3600_000, IST = 19_800_000;
const num = (v: unknown) => Number(v ?? 0);
const time = (ms: number) => new Date(ms).toLocaleTimeString('en-IN', {timeZone: 'Asia/Kolkata', hour: 'numeric', minute: '2-digit'});
const dayWord = (ms: number, now: number) => { const d = (t: number) => Math.floor((t + IST) / 86400_000); return d(ms) === d(now) ? 'today' : d(ms) === d(now) + 1 ? 'tomorrow' : new Date(ms).toLocaleDateString('en-IN', {timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short'}); };

export async function sendReminders(db: Db, now = Date.now()) {
  const out = {classes: 0, classesSoon: 0, quizzes: 0, work: 0, messages: 0};
  try {
    const sessions = (await db.prepare(`SELECT s.id,s.starts,s.topic,s.trainer_id,b.id AS batch_id,b.mode,b.code,c.title,r.name AS room FROM batch_sessions s JOIN batches b ON b.id=s.batch_id JOIN courses c ON c.id=b.course_id LEFT JOIN rooms r ON r.id=s.room_id
        WHERE s.status='scheduled' AND s.starts>? AND s.starts<=? AND b.status IN ('planned','open','running') ORDER BY s.starts`).bind(now, now + 24 * HOUR).all<any>()).results;
    for (const s of sessions) {
      const members = (await db.prepare("SELECT m.student_id AS id FROM batch_members m JOIN students u ON u.id=m.student_id WHERE m.batch_id=? AND m.status='active' AND u.active=1").bind(s.batch_id).all<{id: string}>()).results.map(r => r.id);
      const who = [...new Set([...members, s.trainer_id])], what = s.topic ? `${s.title}: ${s.topic}` : s.title, where = s.mode === 'online' ? 'online' : s.room || 'in class';
      out.messages += await queueMessages(db, members, 'class', [`${dayWord(num(s.starts), now)} at ${time(num(s.starts))}`, what], `class-upcoming:${s.id}`, now, num(s.starts));
      out.classes += await notify(db, who, {kind: 'class.upcoming', title: `Class ${dayWord(num(s.starts), now)} at ${time(num(s.starts))}: ${what} (${where})`, link: '/learn/attendance', dedupeKey: `class-upcoming:${s.id}`}, now);
      if (num(s.starts) <= now + 90 * 60_000) out.messages += await queueMessages(db, members, 'class', [`starting soon at ${time(num(s.starts))}`, what], `class-soon:${s.id}`, now, num(s.starts));
      if (num(s.starts) <= now + 90 * 60_000) out.classesSoon += await notify(db, who, {kind: 'class.soon', title: `Starting soon at ${time(num(s.starts))}: ${what} (${where})`, link: '/learn/attendance', dedupeKey: `class-soon:${s.id}`}, now);
    }

    const quizzes = (await db.prepare(`SELECT a.id,a.quiz_id,a.batch_id,a.closes,q.title FROM quiz_assignments a JOIN quizzes q ON q.id=a.quiz_id JOIN batches b ON b.id=a.batch_id WHERE a.status='active' AND a.closes>? AND a.closes<=? AND b.status IN ('planned','open','running')`).bind(now, now + 24 * HOUR).all<any>()).results;
    for (const a of quizzes) {
      const todo = (await db.prepare("SELECT m.student_id AS id FROM batch_members m JOIN students u ON u.id=m.student_id WHERE m.batch_id=? AND m.status='active' AND u.active=1 AND NOT EXISTS (SELECT 1 FROM quiz_attempts t WHERE t.quiz_id=? AND t.student_id=m.student_id AND t.status='submitted')").bind(a.batch_id, a.quiz_id).all<{id: string}>()).results.map(r => r.id);
      out.messages += await queueMessages(db, todo, 'quiz', [`${dayWord(num(a.closes), now)} at ${time(num(a.closes))}`, a.title], `quiz-closing:${a.id}`, now, num(a.closes));
      out.quizzes += await notify(db, todo, {kind: 'quiz.closing', title: `Quiz closes ${dayWord(num(a.closes), now)} at ${time(num(a.closes))}: ${a.title}`, link: '/learn/quiz', dedupeKey: `quiz-closing:${a.id}`}, now);
    }

    const work = (await db.prepare("SELECT i.id,i.title,i.due,i.course_id,i.batch_id FROM work_items i WHERE i.status='open' AND i.due>? AND i.due<=?").bind(now, now + 24 * HOUR).all<any>()).results;
    for (const w of work) {
      const pool = w.batch_id
        ? (await db.prepare("SELECT m.student_id AS id FROM batch_members m JOIN students u ON u.id=m.student_id WHERE m.batch_id=? AND m.status='active' AND u.active=1").bind(w.batch_id).all<{id: string}>()).results
        : (await db.prepare('SELECT e.student_id AS id FROM enrolments e JOIN students u ON u.id=e.student_id WHERE e.course_id=? AND e.active=1 AND u.active=1').bind(w.course_id).all<{id: string}>()).results;
      const done = new Set((await db.prepare("SELECT DISTINCT student_id AS id FROM work_submissions WHERE item_id=? AND status IN ('submitted','reviewed')").bind(w.id).all<{id: string}>()).results.map(r => r.id));
      out.messages += await queueMessages(db, pool.map(r => r.id).filter(id => !done.has(id)), 'work', [dayWord(num(w.due), now), w.title], `work-due-soon:${w.id}:${num(w.due)}`, now, num(w.due));
      out.work += await notify(db, pool.map(r => r.id).filter(id => !done.has(id)), {kind: 'work.due_soon', title: `Work due ${dayWord(num(w.due), now)}: ${w.title}`, link: '/learn/work?id=' + w.id, dedupeKey: `work-due-soon:${w.id}:${num(w.due)}`}, now);
    }
  } catch (e) { log('ERROR', 'reminders-failed', {error: e instanceof Error ? e.message : 'unknown'}); }
  return out;
}

/** Records that a scheduled job ran, so a stopped job shows up on the health check. Best effort: never breaks the job. */
export async function heartbeat(db: Db, name: string, ok: boolean, detail = '', now = Date.now()) {
  try { await db.prepare('INSERT INTO job_heartbeats(name,last_run,ok,detail) VALUES(?,?,?,?) ON CONFLICT(name) DO UPDATE SET last_run=EXCLUDED.last_run,ok=EXCLUDED.ok,detail=EXCLUDED.detail').bind(name, now, ok ? 1 : 0, detail.slice(0, 300)).run(); }
  catch (e) { log('WARNING', 'heartbeat-failed', {job: name, error: e instanceof Error ? e.message : 'unknown'}); }
}
