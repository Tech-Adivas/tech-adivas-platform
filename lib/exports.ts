import type {Db} from '@tech-adivas-tass/platform-kit/lib/db-types';
import {Denied, audit, can, requirePermission, type Actor} from '@tech-adivas-tass/platform-kit/lib/rbac';
import {batchAccess} from './ops';

/**
 * CSV exports for staff: a batch roster, attendance, results, and leads. Each respects the same access rules as the screens (a trainer can
 * export only their own batches), is audited, and is written so a spreadsheet will not run anything: a cell that starts with = + - or @ is
 * prefixed with an apostrophe, and every cell is quoted when it needs to be.
 */
export function csvCell(v: unknown): string {
  let s = v === null || v === undefined ? '' : String(v);
  if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
  return /[",\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
}
export const toCsv = (header: string[], rows: unknown[][]) => '﻿' + [header, ...rows].map(r => r.map(csvCell).join(',')).join('\r\n') + '\r\n';
const day = (ms: unknown) => (ms ? new Date(Number(ms) + 19_800_000).toISOString().slice(0, 10) : '');
const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'batch';
export type CsvFile = {filename: string; csv: string; truncated?: boolean; count?: number};
export const LEAD_EXPORT_LIMIT = 5000;

export async function exportRoster(db: Db, actor: Actor | null, batchId: string): Promise<CsvFile> {
  const b = await batchAccess(db, actor, 'progress.read', batchId);
  const rows = (await db.prepare(`SELECT u.name,u.email,u.phone,m.status,m.joined,
      (SELECT count(*)::int FROM progress p WHERE p.student_id=u.id AND p.lesson_id LIKE ?) AS weeks_done,
      (SELECT count(*)::int FROM attendance a JOIN batch_sessions s ON s.id=a.session_id WHERE s.batch_id=? AND a.student_id=u.id AND a.status IN ('present','late')) AS attended,
      (SELECT count(*)::int FROM attendance a JOIN batch_sessions s ON s.id=a.session_id WHERE s.batch_id=? AND a.student_id=u.id AND a.status<>'excused') AS counted
    FROM batch_members m JOIN students u ON u.id=m.student_id WHERE m.batch_id=? ORDER BY u.name`).bind(`wk:${b.course_id}:%`, batchId, batchId, batchId).all<any>()).results;
  await audit(db, actor!, 'export-roster', batchId);
  return {filename: `roster-${slug(b.code)}.csv`, csv: toCsv(['Name', 'Email', 'Phone', 'Membership', 'Joined', 'Weeks completed', 'Classes attended', 'Classes counted', 'Attendance %'],
    rows.map(r => [r.name, r.email, r.phone, r.status, day(r.joined), r.weeks_done, r.attended, r.counted, r.counted ? Math.round(100 * r.attended / r.counted) : '']))};
}

export async function exportAttendance(db: Db, actor: Actor | null, batchId: string): Promise<CsvFile> {
  const b = await batchAccess(db, actor, 'progress.read', batchId);
  const rows = (await db.prepare(`SELECT s.starts,s.topic,s.status AS class_status,u.name,u.email,a.status
      FROM batch_sessions s JOIN batch_members m ON m.batch_id=s.batch_id JOIN students u ON u.id=m.student_id
      LEFT JOIN attendance a ON a.session_id=s.id AND a.student_id=u.id
      WHERE s.batch_id=? AND ((s.status='held' AND m.status IN ('active','completed') AND (m.joined IS NULL OR m.joined<=s.ends)) OR a.status IS NOT NULL) ORDER BY s.starts,u.name`).bind(batchId).all<any>()).results;
  await audit(db, actor!, 'export-attendance', batchId);
  return {filename: `attendance-${slug(b.code)}.csv`, csv: toCsv(['Date', 'Topic', 'Class', 'Learner', 'Email', 'Attendance'], rows.map(r => [day(r.starts), r.topic, r.class_status, r.name, r.email, r.status ?? (r.class_status === 'held' ? 'not marked' : '')]))};
}

/** Long format (one row per learner and item) so it opens cleanly and pivots easily: quizzes (best attempt) and assignments (latest). */
export async function exportResults(db: Db, actor: Actor | null, batchId: string): Promise<CsvFile> {
  const b = await batchAccess(db, actor, 'progress.read', batchId);
  const attempts = (await db.prepare(`SELECT u.name,u.email,q.id AS quiz_id,q.title,q.kind,q.pass_percent,q.results_release,q.closes,t.score,t.max_score,t.released,t.window_closes
    FROM quiz_attempts t JOIN quizzes q ON q.id=t.quiz_id JOIN students u ON u.id=t.student_id
    WHERE t.status='submitted' AND q.course_id=? AND t.student_id IN (SELECT student_id FROM batch_members WHERE batch_id=?) ORDER BY u.name,q.title`).bind(b.course_id, batchId).all<any>()).results;
  // Staff see every attempt, with a Released column saying whether the learner can see it. Best attempt by exact ratio; pass uses the exact (unrounded) ratio, as certification does.
  const nowMs = Date.now(), best = new Map<string, any>();
  for (const t of attempts) {
    const key = t.email + '|' + t.quiz_id, ratio = Number(t.max_score) > 0 ? Number(t.score) / Number(t.max_score) : 0, cur = best.get(key);
    const closes = Number(t.window_closes || t.closes || 0), shown = Number(t.released) === 1 || t.results_release === 'immediate' || (t.results_release === 'after_close' && closes > 0 && nowMs >= closes);
    if (!cur) best.set(key, {...t, ratio, attempts: 1, shown}); else { cur.attempts++; if (ratio > cur.ratio) Object.assign(cur, t, {ratio, shown, attempts: cur.attempts}); }
  }
  const quizzes = [...best.values()].map(r => ({...r, best: Math.round(100 * r.ratio), passed: Number(r.max_score) > 0 && 100 * Number(r.score) >= Number(r.pass_percent) * Number(r.max_score)}));
  const work = (await db.prepare(`SELECT u.name,u.email,a.title,a.week,s.status,s.score FROM assignment_submissions s JOIN assignments a ON a.id=s.assignment_id JOIN students u ON u.id=s.student_id
    WHERE a.course_id=? AND s.student_id IN (SELECT student_id FROM batch_members WHERE batch_id=?) AND s.attempt=(SELECT max(attempt) FROM assignment_submissions x WHERE x.assignment_id=s.assignment_id AND x.student_id=s.student_id) ORDER BY u.name,a.week`).bind(b.course_id, batchId).all<any>()).results;
  await audit(db, actor!, 'export-results', batchId);
  return {filename: `results-${slug(b.code)}.csv`, csv: toCsv(['Learner', 'Email', 'Type', 'Item', 'Week or kind', 'Attempts', 'Mark', 'Out of', 'Outcome', 'Released to learner'],
    [...quizzes.map(r => [r.name, r.email, 'Quiz', r.title, String(r.kind).replace('_', ' '), r.attempts, r.best, 100, r.passed ? 'Passed' : 'Not passed', r.shown ? 'Yes' : 'No']),
      ...work.map(r => [r.name, r.email, 'Assignment', r.title, `Week ${r.week}`, '', r.score ?? '', r.score === null ? '' : 100, String(r.status).replace('_', ' '), r.score === null ? '' : 'Yes'])])};
}

export async function exportLeads(db: Db, actor: Actor | null): Promise<CsvFile> {
  if (!actor) throw new Denied(403, 'Sign in to continue.');
  const all = await can(db, actor, 'leads.read_all');
  if (!all) await requirePermission(db, actor, 'leads.read_assigned');
  const fetched = (await db.prepare(`SELECT l.created,l.name,l.phone,l.email,l.organisation,l.place,l.request_type,l.priority,l.status,l.source_detail,l.email_verified,l.phone_verified,o.name AS owner,c.title AS course
      FROM leads l LEFT JOIN students o ON o.id=l.owner_id LEFT JOIN courses c ON c.id=l.interest_course_id ${all ? '' : 'WHERE l.owner_id=?'} ORDER BY l.created DESC LIMIT ${LEAD_EXPORT_LIMIT + 1}`).bind(...(all ? [] : [actor.id])).all<any>()).results;
  const truncated = fetched.length > LEAD_EXPORT_LIMIT, rows = fetched.slice(0, LEAD_EXPORT_LIMIT);
  await audit(db, actor, 'export-leads', String(rows.length), {rows: rows.length, truncated, limit: LEAD_EXPORT_LIMIT});
  return {filename: 'leads.csv', csv: toCsv(['Received', 'Name', 'Phone', 'Email', 'School, college or organisation', 'Place', 'Request', 'Priority', 'Status', 'Source', 'Email verified', 'Phone verified', 'Owner', 'Programme'],
    [...rows.map(r => [day(r.created), r.name, r.phone, r.email, r.organisation, r.place, r.request_type, r.priority, r.status, r.source_detail, Number(r.email_verified) > 0 ? 'Yes' : 'No', Number(r.phone_verified) > 0 ? 'Yes' : 'No', r.owner ?? '', r.course ?? '']), ...(truncated ? [[`NOTE: this export stopped at the newest ${LEAD_EXPORT_LIMIT} leads. Older leads are not included; narrow the list in the leads screen or ask an administrator for a full extract.`]] : [])]), truncated, count: rows.length };
}
