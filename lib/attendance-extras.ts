import {randomInt} from 'node:crypto';
import type {Db} from '@tech-adivas-tass/platform-kit/lib/db-types';
import {Denied, audit, can, requirePermission, type Actor} from '@tech-adivas-tass/platform-kit/lib/rbac';
import {notify} from './notifications';
import {ATTENDANCE_MINIMUM, ALERT_MIN_CLASSES} from './ops';

/**
 * Attendance extras:
 *   - Leave requests: a learner asks to be excused from one class (from now until a day after it ends). The batch trainer, or staff who manage batches, approves or
 *     rejects. Approval records the class as "excused" for that learner (it leaves the percentage, as excused classes always do).
 *   - Check-in codes: during a class the trainer shows a six-digit code; a learner types it to record their own arrival (present, or late after 10 minutes).
 *     Codes last until 30 minutes after the class, are tried five times per learner per class, and never replace a mark the trainer has already made.
 *   - Analytics for the institute: each batch and trainer side by side, learners below the minimum, a weekly trend, and a compliance CSV.
 */
const MIN = 60_000, DAY = 86400_000;
export const LEAVE_LATE_MS = DAY;
export const CHECKIN_OPEN_BEFORE_MS = 15 * MIN;
export const CHECKIN_LATE_AFTER_MS = 10 * MIN;
export const CHECKIN_CLOSE_AFTER_MS = 30 * MIN;
export const CHECKIN_MAX_WRONG = 5;

const clip = (v: unknown, n: number) => (typeof v === 'string' ? v.trim().slice(0, n) : '');

async function loadSession(db: Db, sessionId: string) {
  const s = await db.prepare('SELECT s.id,s.batch_id,s.starts,s.ends,s.status,s.topic,b.trainer_id,b.code FROM batch_sessions s JOIN batches b ON b.id=s.batch_id WHERE s.id=?').bind(sessionId).first<any>();
  if (!s) throw new Denied(404, 'Class not found.');
  return {...s, starts: Number(s.starts), ends: Number(s.ends)} as {id: string; batch_id: string; starts: number; ends: number; status: string; topic: string | null; trainer_id: string | null; code: string};
}
async function activeMember(db: Db, batchId: string, studentId: string) {
  return !!await db.prepare("SELECT 1 AS ok FROM batch_members WHERE batch_id=? AND student_id=? AND status='active'").bind(batchId, studentId).first();
}
const learnerOnly = (actor: Actor | null) => { if (!actor || actor.role !== 'learner') throw new Denied(403, 'Sign in as a learner.'); return actor; };

// ---- leave requests ---------------------------------------------------------------------------------------------------------------
export async function requestLeave(db: Db, actor: Actor | null, sessionId: string, reason: unknown, now = Date.now()) {
  learnerOnly(actor);
  const s = await loadSession(db, sessionId);
  if (!await activeMember(db, s.batch_id, actor!.id)) throw new Denied(404, 'Class not found.');
  if (s.status === 'cancelled') throw new Denied(409, 'This class was cancelled, so no leave is needed.');
  if (now > s.ends + LEAVE_LATE_MS) throw new Denied(409, 'Leave can be requested until a day after the class. Please speak to your trainer.');
  const why = clip(reason, 300);
  if (why.length < 10) throw new Denied(400, 'Tell your trainer why you need leave (at least 10 characters).');
  const id = crypto.randomUUID();
  try { await db.prepare('INSERT INTO attendance_leave_requests(id,session_id,student_id,reason,created) VALUES(?,?,?,?,?)').bind(id, sessionId, actor!.id, why, now).run(); }
  catch (e) { if (/attendance_leave_one_pending/.test(String((e as Error).message))) throw new Denied(409, 'You already have a leave request waiting for this class.'); throw e; }
  await audit(db, actor!, 'leave-request', sessionId, {request: id});
  const who = (await db.prepare('SELECT name FROM students WHERE id=?').bind(actor!.id).first<{name: string}>())?.name ?? 'A learner';
  if (s.trainer_id) await notify(db, [s.trainer_id], {kind: 'attendance.leave_request', title: 'A learner has asked for leave from a class', body: `${who}, ${s.code}${s.topic ? ' · ' + s.topic : ''}: ${why}`, link: `/trainer/batch/${s.batch_id}?session=${sessionId}`, dedupeKey: `leave-request:${id}`}, now);
  return {ok: true, id};
}

export async function withdrawLeave(db: Db, actor: Actor | null, id: string) {
  learnerOnly(actor);
  const r = await db.prepare("UPDATE attendance_leave_requests SET status='withdrawn' WHERE id=? AND student_id=? AND status='pending'").bind(id, actor!.id).run();
  if (!r.meta.changes) throw new Denied(404, 'Request not found.');
  return {ok: true};
}

/** A learner sees their own requests; a trainer the requests for their batches; staff who manage batches see all. */
export async function listLeave(db: Db, actor: Actor | null, opts: {sessionId?: string; pendingOnly?: boolean} = {}) {
  if (!actor) throw new Denied(403, 'Sign in to continue.');
  const learner = actor.role === 'learner', trainer = actor.role === 'trainer';
  if (!learner) await requirePermission(db, actor, 'attendance.mark');
  const rows = (await db.prepare(`SELECT r.id,r.session_id,r.reason,r.status,r.decision_note,r.decided_at,r.created,u.name AS learner,s.starts,s.topic,b.code AS batch,d.name AS decided_by_name
      FROM attendance_leave_requests r JOIN batch_sessions s ON s.id=r.session_id JOIN batches b ON b.id=s.batch_id JOIN students u ON u.id=r.student_id LEFT JOIN students d ON d.id=r.decided_by
      WHERE (? OR r.student_id=?) AND (? OR b.trainer_id=?) AND (?='' OR r.session_id=?) AND (? OR r.status='pending') ORDER BY CASE r.status WHEN 'pending' THEN 0 ELSE 1 END, r.created DESC LIMIT 80`)
    .bind(!learner ? 1 : 0, actor.id, !trainer ? 1 : 0, actor.id, opts.sessionId ?? '', opts.sessionId ?? '', opts.pendingOnly ? 0 : 1).all<any>()).results;
  return {requests: rows.map(r => ({id: r.id, sessionId: r.session_id, learner: r.learner, batch: r.batch, topic: r.topic, starts: Number(r.starts), reason: r.reason, status: r.status, decisionNote: r.decision_note, decidedBy: r.decided_by_name, decidedAt: r.decided_at == null ? null : Number(r.decided_at), created: Number(r.created)}))};
}

export async function decideLeave(db: Db, actor: Actor | null, id: string, decision: unknown, note: unknown, now = Date.now()) {
  await requirePermission(db, actor, 'attendance.mark');
  const r = await db.prepare("SELECT r.*,s.batch_id,s.topic,s.ends,b.trainer_id,b.code FROM attendance_leave_requests r JOIN batch_sessions s ON s.id=r.session_id JOIN batches b ON b.id=s.batch_id WHERE r.id=?").bind(id).first<any>();
  if (!r || (actor!.role === 'trainer' && r.trainer_id !== actor!.id)) throw new Denied(404, 'Request not found.');
  if (r.status !== 'pending') throw new Denied(409, 'This request has already been decided.');
  if (actor!.role === 'trainer' && now > Number(r.ends) + 7 * DAY) throw new Denied(409, 'This class ended more than a week ago. Ask the academic head or an administrator to decide the request.');
  if (decision !== 'approve' && decision !== 'reject') throw new Denied(400, 'Choose approve or reject.');
  const why = clip(note, 300);
  if (decision === 'reject' && why.length < 5) throw new Denied(400, 'Say why the leave is not approved, so the learner knows what to do.');
  // Leave excuses an absence or a class not yet marked. It never overwrites a present or late mark (the learner was there), and it records what the mark was before.
  const existing = await db.prepare('SELECT status FROM attendance WHERE session_id=? AND student_id=?').bind(r.session_id, r.student_id).first<{status: string}>();
  const keeps = !!existing && (existing.status === 'present' || existing.status === 'late');
  const stmts = [db.prepare('UPDATE attendance_leave_requests SET status=?,decided_by=?,decided_at=?,decision_note=? WHERE id=? AND status=?').bind(decision === 'approve' ? 'approved' : 'rejected', actor!.id, now, why, id, 'pending')];
  if (decision === 'approve' && !keeps) stmts.push(db.prepare("INSERT INTO attendance(session_id,student_id,status,marked_by,marked_at,source) VALUES(?,?,'excused',?,?,'leave') ON CONFLICT(session_id,student_id) DO UPDATE SET status='excused',marked_by=EXCLUDED.marked_by,marked_at=EXCLUDED.marked_at,time_in=NULL,time_out=NULL").bind(r.session_id, r.student_id, actor!.id, now));
  await db.batch(stmts);
  await audit(db, actor!, 'leave-' + decision, r.session_id, {request: id, learner: r.student_id, ...(existing ? {previousMark: existing.status, ...(keeps ? {kept: true} : {})} : {}), ...(why ? {note: why} : {})});
  await notify(db, [r.student_id], {kind: 'attendance.leave_decision', title: decision === 'approve' ? 'Your leave was approved' : 'Your leave was not approved', body: `${r.code}${r.topic ? ' · ' + r.topic : ''}${why ? ': ' + why : ''}`, link: '/learn/attendance', dedupeKey: `leave-decision:${id}`}, now);
  return {ok: true, status: decision === 'approve' ? 'approved' : 'rejected'};
}

// ---- check-in codes ---------------------------------------------------------------------------------------------------------------
export async function makeCheckinCode(db: Db, actor: Actor | null, sessionId: string, now = Date.now()) {
  await requirePermission(db, actor, 'attendance.mark');
  const s = await loadSession(db, sessionId);
  if (actor!.role === 'trainer' && s.trainer_id !== actor!.id) throw new Denied(404, 'Class not found.');
  if (s.status === 'cancelled') throw new Denied(409, 'This class was cancelled.');
  if (now < s.starts - CHECKIN_OPEN_BEFORE_MS || now > s.ends + CHECKIN_CLOSE_AFTER_MS) throw new Denied(409, 'A check-in code can be made from 15 minutes before the class until 30 minutes after it ends.');
  const code = String(randomInt(0, 1_000_000)).padStart(6, '0'), expires = s.ends + CHECKIN_CLOSE_AFTER_MS;
  await db.prepare('INSERT INTO session_checkin_codes(session_id,code,created_by,created,expires) VALUES(?,?,?,?,?) ON CONFLICT(session_id) DO UPDATE SET code=EXCLUDED.code,created_by=EXCLUDED.created_by,created=EXCLUDED.created,expires=EXCLUDED.expires').bind(sessionId, code, actor!.id, now, expires).run();
  await db.prepare('DELETE FROM session_checkin_attempts WHERE session_id=?').bind(sessionId).run();
  await audit(db, actor!, 'checkin-code', sessionId, {});
  return {code, expires};
}

export async function currentCheckinCode(db: Db, actor: Actor | null, sessionId: string, now = Date.now()) {
  await requirePermission(db, actor, 'attendance.mark');
  const s = await loadSession(db, sessionId);
  if (actor!.role === 'trainer' && s.trainer_id !== actor!.id) throw new Denied(404, 'Class not found.');
  const c = await db.prepare('SELECT code,expires FROM session_checkin_codes WHERE session_id=?').bind(sessionId).first<any>();
  const checked = Number((await db.prepare("SELECT count(*)::int AS n FROM attendance WHERE session_id=? AND source='checkin'").bind(sessionId).first<{n: number}>())?.n ?? 0);
  return {code: c && Number(c.expires) > now ? c.code as string : null, expires: c ? Number(c.expires) : null, checkedIn: checked};
}

export async function checkIn(db: Db, actor: Actor | null, sessionId: string, code: unknown, now = Date.now()) {
  learnerOnly(actor);
  const s = await loadSession(db, sessionId);
  if (!await activeMember(db, s.batch_id, actor!.id)) throw new Denied(404, 'Class not found.');
  if (s.status === 'cancelled') throw new Denied(409, 'This class was cancelled.');
  if (now < s.starts - CHECKIN_OPEN_BEFORE_MS || now > s.ends + CHECKIN_CLOSE_AFTER_MS) throw new Denied(409, 'Check-in is open from 15 minutes before the class until 30 minutes after it ends.');
  const tries = Number((await db.prepare('SELECT wrong FROM session_checkin_attempts WHERE session_id=? AND student_id=?').bind(sessionId, actor!.id).first<{wrong: number}>())?.wrong ?? 0);
  if (tries >= CHECKIN_MAX_WRONG) throw new Denied(429, 'Too many wrong codes for this class. Ask your trainer to mark you present.');
  const c = await db.prepare('SELECT code,expires FROM session_checkin_codes WHERE session_id=?').bind(sessionId).first<any>();
  const given = clip(code, 12);
  if (!c || Number(c.expires) <= now || given !== c.code) {
    await db.prepare('INSERT INTO session_checkin_attempts(session_id,student_id,wrong,last_attempt) VALUES(?,?,1,?) ON CONFLICT(session_id,student_id) DO UPDATE SET wrong=session_checkin_attempts.wrong+1,last_attempt=EXCLUDED.last_attempt').bind(sessionId, actor!.id, now).run();
    throw new Denied(400, 'That code is not right. Check the code your trainer is showing.');
  }
  const status = now > s.starts + CHECKIN_LATE_AFTER_MS ? 'late' : 'present';
  await db.prepare("INSERT INTO attendance(session_id,student_id,status,marked_by,marked_at,source,time_in) VALUES(?,?,?,?,?,'checkin',?) ON CONFLICT(session_id,student_id) DO UPDATE SET time_in=COALESCE(attendance.time_in,EXCLUDED.time_in) WHERE attendance.status IN ('present','late')").bind(sessionId, actor!.id, status, actor!.id, now, now).run();
  const row = await db.prepare('SELECT status FROM attendance WHERE session_id=? AND student_id=?').bind(sessionId, actor!.id).first<{status: string}>();
  return {ok: true, status: row?.status ?? status};
}

// ---- institute analytics and compliance export --------------------------------------------------------------------------------------
async function oversight(db: Db, actor: Actor | null) {
  // Institution-wide figures: staff who manage batches and the management roles. A trainer holds analytics.read for their own courses, which must not open every batch.
  if (!actor || !(await can(db, actor, 'batches.manage') || ['md', 'director', 'manager'].includes(actor.role))) throw new Denied(403);
}
const pct = (a: number, n: number) => (n ? Math.round(100 * a / n) : null);

export async function attendanceAnalytics(db: Db, actor: Actor | null, now = Date.now(), days = 60) {
  await oversight(db, actor);
  const since = now - Math.min(365, Math.max(7, days)) * DAY;
  const batches = (await db.prepare(`SELECT b.id,b.code,c.title AS course,u.name AS trainer,b.trainer_id,
      count(*) FILTER (WHERE a.status='present')::int AS present, count(*) FILTER (WHERE a.status='late')::int AS late, count(*) FILTER (WHERE a.status='absent')::int AS absent, count(*) FILTER (WHERE a.status='excused')::int AS excused,
      count(DISTINCT s.id) FILTER (WHERE s.id IS NOT NULL)::int AS held
    FROM batches b JOIN courses c ON c.id=b.course_id LEFT JOIN students u ON u.id=b.trainer_id
    LEFT JOIN batch_sessions s ON s.batch_id=b.id AND s.status='held' AND s.starts>=? LEFT JOIN attendance a ON a.session_id=s.id
    WHERE b.status IN ('planned','open','running') GROUP BY b.id,c.title,u.name ORDER BY b.code`).bind(since).all<any>()).results;
  const perLearner = (await db.prepare(`SELECT s.batch_id,a.student_id,u.name,
      count(*) FILTER (WHERE a.status IN ('present','late'))::int AS att, count(*) FILTER (WHERE a.status IN ('present','late','absent'))::int AS counted
    FROM attendance a JOIN batch_sessions s ON s.id=a.session_id AND s.status='held' AND s.starts>=? JOIN students u ON u.id=a.student_id
    JOIN batch_members m ON m.batch_id=s.batch_id AND m.student_id=a.student_id AND m.status='active'
    GROUP BY s.batch_id,a.student_id,u.name`).bind(since).all<any>()).results;
  const low = new Map<string, {id: string; name: string; percent: number}[]>();
  for (const r of perLearner) { const p = pct(Number(r.att), Number(r.counted)); if (p !== null && p < ATTENDANCE_MINIMUM && Number(r.counted) >= ALERT_MIN_CLASSES) low.set(r.batch_id, [...(low.get(r.batch_id) ?? []), {id: r.student_id, name: r.name, percent: p}]); }
  const rows = batches.map(b => ({id: b.id, code: b.code, course: b.course, trainer: b.trainer, held: Number(b.held), percent: pct(Number(b.present) + Number(b.late), Number(b.present) + Number(b.late) + Number(b.absent)), present: Number(b.present), late: Number(b.late), absent: Number(b.absent), excused: Number(b.excused), below: (low.get(b.id) ?? []).sort((x, y) => x.percent - y.percent)}));
  const byTrainer = new Map<string, {trainer: string; att: number; counted: number; batches: number}>();
  for (const b of batches) { const k = b.trainer_id ?? 'none', cur = byTrainer.get(k) ?? {trainer: b.trainer ?? 'Unassigned', att: 0, counted: 0, batches: 0}; cur.att += Number(b.present) + Number(b.late); cur.counted += Number(b.present) + Number(b.late) + Number(b.absent); cur.batches++; byTrainer.set(k, cur); }
  const weeks = (await db.prepare(`SELECT floor((?::bigint - s.starts)/${7 * DAY})::int AS ago, count(*) FILTER (WHERE a.status IN ('present','late'))::int AS att, count(*) FILTER (WHERE a.status IN ('present','late','absent'))::int AS counted
    FROM attendance a JOIN batch_sessions s ON s.id=a.session_id AND s.status='held' WHERE s.starts>=? AND s.starts<=? GROUP BY 1 ORDER BY 1 DESC`).bind(now, now - 8 * 7 * DAY, now).all<any>()).results;
  const all = rows.reduce((x, r) => ({att: x.att + r.present + r.late, counted: x.counted + r.present + r.late + r.absent}), {att: 0, counted: 0});
  const unmarked = Number((await db.prepare("SELECT count(*)::int AS n FROM batch_sessions s JOIN batches b ON b.id=s.batch_id WHERE s.status='scheduled' AND s.ends<? AND s.ends>=? AND b.status IN ('planned','open','running')").bind(now - MARK_GRACE_MS, since).first<{n: number}>())?.n ?? 0);
  return {minimum: ATTENDANCE_MINIMUM, days: Math.round((now - since) / DAY), overall: pct(all.att, all.counted), batches: rows, trainers: [...byTrainer.values()].map(t => ({trainer: t.trainer, batches: t.batches, percent: pct(t.att, t.counted)})).sort((a, b) => (a.percent ?? 101) - (b.percent ?? 101)),
    trend: weeks.map(w => ({weeksAgo: Number(w.ago), percent: pct(Number(w.att), Number(w.counted))})), unmarkedClasses: unmarked, belowTotal: rows.reduce((n, r) => n + r.below.length, 0)};
}
const MARK_GRACE_MS = 12 * 3600_000;

/** One row per learner and batch for the whole record: the file an auditor or a funding body asks for. */
export async function attendanceComplianceRows(db: Db, actor: Actor | null) {
  await oversight(db, actor);
  await audit(db, actor!, 'export-attendance-compliance', 'all', {});
  const rows = (await db.prepare(`SELECT b.code,c.title AS course,u.name,u.email,
      count(*) FILTER (WHERE a.status='present')::int AS present, count(*) FILTER (WHERE a.status='late')::int AS late, count(*) FILTER (WHERE a.status='absent')::int AS absent, count(*) FILTER (WHERE a.status='excused')::int AS excused
    FROM batch_members m JOIN batches b ON b.id=m.batch_id JOIN courses c ON c.id=b.course_id JOIN students u ON u.id=m.student_id
    LEFT JOIN batch_sessions s ON s.batch_id=b.id AND s.status='held' LEFT JOIN attendance a ON a.session_id=s.id AND a.student_id=m.student_id
    WHERE m.status IN ('active','completed') GROUP BY b.code,c.title,u.name,u.email ORDER BY b.code,u.name LIMIT 20000`).all<any>()).results;
  return rows.map(r => { const counted = Number(r.present) + Number(r.late) + Number(r.absent), p = pct(Number(r.present) + Number(r.late), counted); return [r.code, r.course, r.name, r.email, Number(r.present), Number(r.late), Number(r.absent), Number(r.excused), p === null ? '' : p, p !== null && p < ATTENDANCE_MINIMUM ? 'below minimum' : p === null ? 'no classes held' : 'meets minimum']; });
}
export const COMPLIANCE_HEADER = ['Batch', 'Course', 'Learner', 'Email', 'Present', 'Late', 'Absent', 'Excused', 'Attendance %', 'Status'];
