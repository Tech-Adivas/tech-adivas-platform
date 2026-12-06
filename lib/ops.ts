import type {Db} from '@tech-adivas-tass/platform-kit/lib/db-types';
import {joinState} from './online';
import {ACADEMIC_APPROVERS, Denied, audit, can, requireAcademicApprover, requirePermission, type Actor} from '@tech-adivas-tass/platform-kit/lib/rbac';
import * as V from '@tech-adivas-tass/platform-kit/lib/validate';
import {withVersion, checkVersion, BATCH_FIELDS} from '@tech-adivas-tass/platform-kit/lib/concurrency';
import {notify, recipientsWith} from './notifications';
import {publicCourses} from './taxonomy';

/**
 * Institute operations: rooms, batches, holidays, timetable, membership and attendance.
 * Clashes are refused by the database itself (exclusion constraints on trainer and room); this layer turns them into clear messages.
 */
export const IST_MS = 19_800_000;
export const istDay = (ms: number) => new Date(ms + IST_MS).toISOString().slice(0, 10);

const attendanceStatuses = ['present', 'absent', 'late', 'excused'];
/** The institute expects at least this much attendance in every batch. An alert goes out the moment a learner falls below it, once enough classes have been held to mean something. */
export const ATTENDANCE_MINIMUM = 75;
/** A trainer marks a class directly from this long before it starts until this long after it ends; outside that, the academic head approves a request. */
export const MARK_EARLY_MS = 6 * 3600_000;
export const MARK_LATE_MS = 12 * 3600_000;
export const ALERT_MIN_CLASSES = 3;
/** A learner who leaves more than this long before the class ends is shown as having left early. */
export const LEFT_EARLY_MS = 10 * 60_000;
/** Minutes of the scheduled class the learner was there for, or null when the arrival or the departure was not recorded. */
export function minutesAttended(starts: number, ends: number, timeIn: number | null, timeOut: number | null): number | null {
  if (timeIn == null || timeOut == null) return null;
  return Math.max(0, Math.round((Math.min(timeOut, ends) - Math.max(timeIn, starts)) / 60_000));
}

const text = (v: unknown, min: number, max: number, what: string) => {
  if (typeof v !== 'string' || v.trim().length < min || v.trim().length > max) throw new Denied(400, `${what} must be ${min}-${max} characters.`);
  const r = V.line(v, min, max, what); if (!r.ok) throw new Denied(400, r.error);   // no control or invisible characters
  return r.value;
};
/** A real calendar day written YYYY-MM-DD (not 31 February), in a sensible range. */
const realDay = (s: unknown): s is string => { if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false; const d = new Date(s + 'T00:00:00Z'); return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s && d.getUTCFullYear() >= 2000 && d.getUTCFullYear() <= 2100; };
const MIN_CLASS_TIME = 1_577_836_800_000, MAX_CLASS_TIME = 4_102_444_800_000;   // classes fall between 2020 and 2100
const whole = (v: unknown, min: number, max: number, what: string) => {
  if (typeof v !== 'number' || !Number.isInteger(v) || v < min || v > max) throw new Denied(400, `${what} must be a whole number from ${min} to ${max}.`);
  return v;
};

// ---- rooms and holidays --------------------------------------------------------------------------------------------------
export async function createRoom(db: Db, actor: Actor | null, i: {name: unknown; kind: unknown; capacity: unknown}) {
  await requirePermission(db, actor, 'batches.manage');
  const name = text(i.name, 2, 60, 'Room name');
  if (await db.prepare('SELECT 1 AS ok FROM rooms WHERE lower(name)=lower(?)').bind(name).first()) throw new Denied(409, 'A room with this name already exists.');
  if (!ROOM_KINDS.includes(String(i.kind))) throw new Denied(400, 'Room type must be classroom, lab or both.');
  const capacity = whole(i.capacity, 1, 500, 'Capacity'), id = crypto.randomUUID();
  try { await db.prepare('INSERT INTO rooms(id,name,kind,capacity) VALUES(?,?,?,?)').bind(id, name, i.kind, capacity).run(); }
  catch (e: any) { if (/duplicate key|rooms_name_key/i.test(String(e?.message))) throw new Denied(409, 'A room with this name already exists.'); throw e; }
  await audit(db, actor!, 'room-create', id);
  return {id};
}
/** Rename a room, change its type or seats, or take it out of use. Seats cannot drop below a batch already booked into it. */
export async function updateRoom(db: Db, actor: Actor | null, i: {id: unknown; name: unknown; kind: unknown; capacity: unknown; active: unknown}) {
  await requirePermission(db, actor, 'batches.manage');
  const id = String(i.id || ''), room = await db.prepare('SELECT id FROM rooms WHERE id=?').bind(id).first();
  if (!room) throw new Denied(404, 'Room not found.');
  const name = text(i.name, 2, 60, 'Room name');
  if (await db.prepare('SELECT 1 AS ok FROM rooms WHERE lower(name)=lower(?) AND id<>?').bind(name, id).first()) throw new Denied(409, 'A room with this name already exists.');
  if (!ROOM_KINDS.includes(String(i.kind))) throw new Denied(400, 'Room type must be classroom, lab or both.');
  const capacity = whole(i.capacity, 1, 500, 'Capacity'), active = i.active === false ? 0 : 1;
  const big = await db.prepare("SELECT max(b.capacity)::int AS n FROM batch_sessions s JOIN batches b ON b.id=s.batch_id WHERE s.room_id=? AND s.status='scheduled'").bind(id).first<{n: number | null}>();
  if (big?.n && capacity < big.n) throw new Denied(409, `A batch of ${big.n} has classes booked in this room. Keep at least ${big.n} seats or move those classes first.`);
  if (!active && await db.prepare("SELECT 1 AS ok FROM batch_sessions WHERE room_id=? AND status='scheduled' AND starts>=?").bind(id, Date.now()).first()) throw new Denied(409, 'Upcoming classes are booked in this room. Move or cancel them before taking it out of use.');
  await db.prepare('UPDATE rooms SET name=?,kind=?,capacity=?,active=? WHERE id=?').bind(name, i.kind, capacity, active, id).run();
  await audit(db, actor!, 'room-update', id);
  return {ok: true};
}
/** Delete a room that was added by mistake. A room that was ever used by a class or a timetable rule is kept (take it out of use instead) so the records stay intact. */
export async function deleteRoom(db: Db, actor: Actor | null, i: {id: unknown}) {
  await requirePermission(db, actor, 'batches.manage');
  const id = String(i.id || ''), room = await db.prepare('SELECT id FROM rooms WHERE id=?').bind(id).first();
  if (!room) throw new Denied(404, 'Room not found.');
  if (await db.prepare('SELECT 1 AS ok FROM batch_sessions WHERE room_id=? LIMIT 1').bind(id).first() || await db.prepare('SELECT 1 AS ok FROM timetable_rules WHERE room_id=? LIMIT 1').bind(id).first()) throw new Denied(409, 'This room has been used by classes or a timetable, so it is kept for the records. Take it out of use instead.');
  await db.prepare('DELETE FROM rooms WHERE id=?').bind(id).run();
  await audit(db, actor!, 'room-delete', id);
  return {ok: true};
}
export async function listRooms(db: Db, actor: Actor | null) {
  await requirePermission(db, actor, 'batches.manage');
  return (await db.prepare('SELECT id,name,kind,capacity,active FROM rooms ORDER BY name').all()).results;
}

export async function setHoliday(db: Db, actor: Actor | null, day: unknown, name: unknown) {
  await requirePermission(db, actor, 'batches.manage');
  if (!realDay(day)) throw new Denied(400, 'Use a real date in the form YYYY-MM-DD.');
  const n = text(name, 2, 100, 'Holiday name');
  await db.prepare('INSERT INTO holidays(day,name,created) VALUES(?,?,?) ON CONFLICT(day) DO UPDATE SET name=EXCLUDED.name').bind(day, n, Date.now()).run();
  await audit(db, actor!, 'holiday-set', day);
  return {ok: true};
}
export async function removeHoliday(db: Db, actor: Actor | null, day: string) {
  await requirePermission(db, actor, 'batches.manage');
  if (!realDay(day)) throw new Denied(400, 'Use a real date in the form YYYY-MM-DD.');
  // Archive, then remove: the holiday stays on record (who removed it, when, and what it was) even though classes can now be scheduled that day.
  const h = await db.prepare('SELECT day,name,created FROM holidays WHERE day=?').bind(day).first<any>();
  if (!h) throw new Denied(404, 'That day is not a holiday.');
  await db.batch([
    db.prepare('INSERT INTO archived_records(id,kind,record_id,snapshot,archived_by,archived_at) VALUES(?,?,?,?::jsonb,?,?)').bind(crypto.randomUUID(), 'holiday', day, JSON.stringify(h), actor!.id, Date.now()),
    db.prepare('DELETE FROM holidays WHERE day=?').bind(day),
  ]);
  await audit(db, actor!, 'holiday-remove', day, {name: h.name});
  return {ok: true};
}
export const listHolidays = async (db: Db) => (await db.prepare('SELECT day,name FROM holidays ORDER BY day').all()).results;

// ---- batches --------------------------------------------------------------------------------------------------------------
export type BatchInput = {code: unknown; courseId: unknown; mode: unknown; trainerId: unknown; capacity: unknown; startsOn: unknown};
export const ROOM_KINDS = ['classroom', 'lab', 'both'];
export const BATCH_MODES = ['offline', 'online', 'hybrid'];
const ADMIN_ROLES = ['super_admin', 'institute_admin', 'admin'];

/** Shared checks for creating and editing a batch. `selfId` is the batch being edited, so its own code is not a duplicate. */
async function cleanBatch(db: Db, i: BatchInput, selfId = '') {
  const codeCheck = V.code(i.code, 2, 40, 'Batch code'); if (!codeCheck.ok) throw new Denied(400, codeCheck.error);
  const code = codeCheck.value, capacity = whole(i.capacity, 1, 500, 'Capacity');
  if (await db.prepare('SELECT 1 AS ok FROM batches WHERE lower(code)=lower(?) AND id<>?').bind(code, selfId).first()) throw new Denied(409, 'A batch with this code already exists.');
  if (!BATCH_MODES.includes(String(i.mode))) throw new Denied(400, 'Mode must be classroom (offline), online or hybrid.');
  if (!await db.prepare('SELECT id FROM courses WHERE id=? AND active=1').bind(String(i.courseId)).first()) throw new Denied(404, 'Course not found.');
  const trainerId = typeof i.trainerId === 'string' && i.trainerId ? i.trainerId : null;
  if (trainerId && !await db.prepare("SELECT id FROM students WHERE id=? AND role='trainer' AND active=1").bind(trainerId).first()) throw new Denied(400, 'Choose an active trainer.');
  const startsOn = whole(i.startsOn, MIN_CLASS_TIME, MAX_CLASS_TIME, 'Start date');   // a start of 0 would open the whole course to every learner at once
  return {code, capacity, mode: String(i.mode), courseId: String(i.courseId), trainerId, startsOn};
}

export async function createBatch(db: Db, actor: Actor | null, i: BatchInput) {
  await requirePermission(db, actor, 'batches.manage');
  const {code, capacity, trainerId, startsOn} = await cleanBatch(db, i), id = crypto.randomUUID();
  const stmts = [db.prepare('INSERT INTO batches(id,code,course_id,mode,trainer_id,capacity,starts_on,created) VALUES(?,?,?,?,?,?,?,?)').bind(id, code, i.courseId, i.mode, trainerId, capacity, startsOn, Date.now())];
  if (trainerId) stmts.push(db.prepare('INSERT INTO teaching(staff_id,course_id) VALUES(?,?) ON CONFLICT DO NOTHING').bind(trainerId, i.courseId));   // the trainer may now author content and review work for this course
  try { await db.batch(stmts); }
  catch (e: any) { if (/duplicate key|batches_code_key/i.test(String(e?.message))) throw new Denied(409, 'A batch with this code already exists.'); throw e; }
  await audit(db, actor!, 'batch-create', id);
  return {id};
}

/**
 * Edit a batch. The course can change only while the batch has no learners and no classes; capacity cannot drop below the
 * learners already in it; a new trainer takes over the upcoming classes (clashes are refused); offline needs every upcoming class in a room.
 */
export async function updateBatch(db: Db, actor: Actor | null, batchId: string, i: BatchInput) {
  await requirePermission(db, actor, 'batches.manage');
  const b = await loadBatch(db, batchId);
  checkVersion((i as any).base, b, BATCH_FIELDS, 'This batch');
  if (['completed', 'cancelled'].includes(b.status)) throw new Denied(409, 'A closed batch cannot be edited.');
  const c = await cleanBatch(db, i, batchId);
  const {n: members} = (await db.prepare("SELECT count(*)::int AS n FROM batch_members WHERE batch_id=? AND status='active'").bind(batchId).first<{n: number}>())!;
  if (c.capacity < members) throw new Denied(409, `${members} learners are in this batch. Capacity cannot be lower than that.`);
  if (c.courseId !== b.course_id) {
    const used = await db.prepare("SELECT (SELECT count(*)::int FROM batch_members WHERE batch_id=?) + (SELECT count(*)::int FROM batch_sessions WHERE batch_id=? AND status<>'cancelled') AS n").bind(batchId, batchId).first<{n: number}>();
    if (used?.n) throw new Denied(409, 'The course cannot change once a batch has learners or classes. Create a new batch instead.');
  }
  const now = Date.now();
  if (c.mode === 'offline' && await db.prepare("SELECT 1 AS ok FROM batch_sessions WHERE batch_id=? AND status='scheduled' AND starts>=? AND room_id IS NULL").bind(batchId, now).first()) throw new Denied(409, 'Some upcoming classes have no room. Give them a room, or choose Hybrid, before switching to Classroom.');
  if (c.trainerId !== b.trainer_id && !c.trainerId && await db.prepare("SELECT 1 AS ok FROM batch_sessions WHERE batch_id=? AND status='scheduled' AND starts>=?").bind(batchId, now).first()) throw new Denied(409, 'Upcoming classes need a trainer. Choose another trainer instead of removing one.');
  // A bigger batch must still fit the rooms booked for its upcoming classes.
  if (c.capacity > Number(b.capacity)) {
    const small = await db.prepare("SELECT min(r.capacity)::int AS seats FROM batch_sessions s JOIN rooms r ON r.id=s.room_id WHERE s.batch_id=? AND s.status='scheduled' AND s.starts>=?").bind(batchId, now).first<{seats: number | null}>();
    if (small?.seats != null && small.seats < c.capacity) throw new Denied(409, `An upcoming class is booked in a room that seats ${small.seats}. Move those classes to a bigger room before raising the capacity to ${c.capacity}.`);
  }
  const stmts = [db.prepare('UPDATE batches SET code=?,course_id=?,mode=?,trainer_id=?,capacity=?,starts_on=? WHERE id=?').bind(c.code, c.courseId, c.mode, c.trainerId, c.capacity, c.startsOn, batchId)];
  // Postponing (or bringing forward) a batch moves its learners' week schedule with it: course weeks, lessons and quiz gating all read enrolments.starts.
  if (c.startsOn !== Number(b.starts_on)) stmts.push(db.prepare("UPDATE enrolments SET starts=? WHERE course_id=? AND active=1 AND student_id IN (SELECT student_id FROM batch_members WHERE batch_id=? AND status='active')").bind(c.startsOn, c.courseId, batchId));
  if (c.trainerId && c.trainerId !== b.trainer_id) {
    stmts.push(db.prepare("UPDATE batch_sessions SET trainer_id=? WHERE batch_id=? AND status='scheduled' AND starts>=?").bind(c.trainerId, batchId, now));
    stmts.push(db.prepare('INSERT INTO teaching(staff_id,course_id) VALUES(?,?) ON CONFLICT DO NOTHING').bind(c.trainerId, c.courseId));
  }
  try { await db.batch(stmts); }
  catch (e: any) { if (/duplicate key|batches_code_key/i.test(String(e?.message))) throw new Denied(409, 'A batch with this code already exists.'); clash(e); }
  await audit(db, actor!, 'batch-update', batchId);
  if (c.trainerId && c.trainerId !== b.trainer_id) await tellClass(db, batchId, [c.trainerId, b.trainer_id], {kind: 'batch.trainer_changed', title: `Trainer changed for ${c.code}. Upcoming classes now have a new trainer.`, key: `batch-trainer:${batchId}:${c.trainerId}`}, now);
  return {ok: true};
}

/** What stops a batch from being deleted; empty when it is safe. Batches with history are cancelled instead, so records survive. */
export async function batchDeleteBlockers(db: Db, batchId: string) {
  const q = async (sql: string) => Number((await db.prepare(sql).bind(batchId).first<{n: number}>())?.n || 0);
  const out: string[] = [];
  const m = await q('SELECT count(*)::int AS n FROM batch_members WHERE batch_id=?'); if (m) out.push(`${m} learner record(s)`);
  const a = await q('SELECT count(*)::int AS n FROM attendance a JOIN batch_sessions s ON s.id=a.session_id WHERE s.batch_id=?'); if (a) out.push(`${a} attendance mark(s)`);
  const h = await q("SELECT count(*)::int AS n FROM batch_sessions WHERE batch_id=? AND status='held'"); if (h) out.push(`${h} held class(es)`);
  const z = await q('SELECT count(*)::int AS n FROM quiz_assignments WHERE batch_id=?'); if (z) out.push(`${z} quiz assignment(s)`);
  const w = await q('SELECT count(*)::int AS n FROM assignment_batches WHERE batch_id=?'); if (w) out.push(`${w} written assignment(s)`);
  const n = await q('SELECT count(*)::int AS n FROM announcements WHERE batch_id=?'); if (n) out.push(`${n} announcement(s)`);
  return out;
}

/** Administrators only. Removes an unused batch with its unheld classes and timetable patterns. */
export async function deleteBatch(db: Db, actor: Actor | null, batchId: string) {
  await requirePermission(db, actor, 'batches.manage');
  if (!ADMIN_ROLES.includes(actor!.role)) throw new Denied(403, 'Only an administrator can delete a batch.');
  const b = await loadBatch(db, batchId), blockers = await batchDeleteBlockers(db, batchId);
  if (blockers.length) throw new Denied(409, `${b.code} has ${blockers.join(', ')}. Set its status to Cancelled instead, so these records are kept.`);
  // Archive first: the batch, its unheld classes and its timetable are kept as a snapshot, so a deletion can always be traced and recreated.
  const sessions = (await db.prepare('SELECT * FROM batch_sessions WHERE batch_id=?').bind(batchId).all()).results, rules = (await db.prepare('SELECT * FROM timetable_rules WHERE batch_id=?').bind(batchId).all()).results;
  await db.batch([
    db.prepare('INSERT INTO archived_records(id,kind,record_id,snapshot,archived_by,archived_at) VALUES(?,?,?,?::jsonb,?,?)').bind(crypto.randomUUID(), 'batch', batchId, JSON.stringify({batch: b, sessions, rules}), actor!.id, Date.now()),
    db.prepare('DELETE FROM batch_sessions WHERE batch_id=?').bind(batchId),
    db.prepare('DELETE FROM timetable_rules WHERE batch_id=?').bind(batchId),
    db.prepare('DELETE FROM batches WHERE id=?').bind(batchId),
  ]);
  await audit(db, actor!, 'batch-delete', `${batchId}:${b.code}`, {code: b.code, course: b.course_id, sessions: sessions.length, archived: true});
  return {ok: true};
}

export async function setBatchStatus(db: Db, actor: Actor | null, batchId: string, status: string) {
  await requirePermission(db, actor, 'batches.manage');
  if (!['planned', 'open', 'running', 'completed', 'cancelled'].includes(status)) throw new Denied(400, 'Unknown status.');
  const cur = await db.prepare('SELECT status FROM batches WHERE id=?').bind(batchId).first<{status: string}>();
  if (!cur) throw new Denied(404, 'Batch not found.');
  const allowed: Record<string, string[]> = {planned: ['open', 'running', 'cancelled'], open: ['planned', 'running', 'cancelled'], running: ['completed', 'cancelled'], completed: [], cancelled: []};
  if (cur.status !== status && !allowed[cur.status].includes(status)) throw new Denied(409, `A ${cur.status} batch cannot become ${status}.`);
  const now = Date.now();
  let cancelledClasses = 0;
  if (status === 'cancelled' && cur.status !== 'cancelled') {
    // Cancelling a batch also cancels its future scheduled classes, in one transaction. Held classes and attendance are never touched.
    const res: any[] = await db.batch([
      db.prepare('UPDATE batches SET status=? WHERE id=?').bind(status, batchId),
      db.prepare("UPDATE batch_sessions SET status='cancelled',modified=1,cancel_reason='Batch cancelled',cancelled_by=? WHERE batch_id=? AND status='scheduled' AND starts>=?").bind(actor!.id, batchId, now),
    ]);
    if (!res[0].meta.changes) throw new Denied(404, 'Batch not found.');
    cancelledClasses = Number(res[1].meta.changes || 0);
  } else {
    const r = await db.prepare('UPDATE batches SET status=? WHERE id=?').bind(status, batchId).run();
    if (!r.meta.changes) throw new Denied(404, 'Batch not found.');
  }
  await audit(db, actor!, 'batch-status', `${batchId}:${status}`, {from: cur.status, to: status, cancelledClasses});
  return {ok: true, cancelledClasses};
}

async function loadBatch(db: Db, id: string) {
  const b = await db.prepare('SELECT b.*,c.title AS course_title FROM batches b JOIN courses c ON c.id=b.course_id WHERE b.id=?').bind(id).first<any>();
  if (!b) throw new Denied(404, 'Batch not found.');
  return b;
}
/** Trainers act only on their own batches; roles with batches.manage act on any. */
export async function batchAccess(db: Db, actor: Actor | null, permission: 'attendance.mark' | 'progress.read', batchId: string) {
  await requirePermission(db, actor, permission);
  const b = await loadBatch(db, batchId);
  if (actor!.role === 'trainer' && b.trainer_id !== actor!.id) throw new Denied(404, 'Batch not found.');
  return b;
}

export async function trainerBatches(db: Db, actor: Actor | null) {
  await requirePermission(db, actor, 'attendance.mark');
  const mine = actor!.role === 'trainer';
  const rows = (await db.prepare(`SELECT b.id,b.code,b.course_id,c.title AS course_title,b.mode,b.capacity,b.starts_on,b.status,b.trainer_id,t.name AS trainer_name,
      (SELECT count(*)::int FROM batch_members m WHERE m.batch_id=b.id AND m.status='active') AS members,
      (SELECT count(*)::int FROM batch_sessions s WHERE s.batch_id=b.id AND s.status<>'cancelled') AS classes,
      CASE WHEN b.status IN ('planned','open','running') THEN (SELECT min(s.starts) FROM batch_sessions s WHERE s.batch_id=b.id AND s.status='scheduled' AND s.starts>=?) END AS next_session
    FROM batches b JOIN courses c ON c.id=b.course_id LEFT JOIN students t ON t.id=b.trainer_id ${mine ? 'WHERE b.trainer_id=?' : ''} ORDER BY CASE b.status WHEN 'running' THEN 0 WHEN 'open' THEN 1 WHEN 'planned' THEN 2 WHEN 'completed' THEN 3 ELSE 4 END,b.code`).bind(...(mine ? [Date.now(), actor!.id] : [Date.now()])).all()).results;
  return withVersion(rows as any[], BATCH_FIELDS);
}

// ---- membership ------------------------------------------------------------------------------------------------------------
export async function addMember(db: Db, actor: Actor | null, batchId: string, studentId: string) {
  await requirePermission(db, actor, 'batches.manage');
  const b = await loadBatch(db, batchId);
  if (['completed', 'cancelled'].includes(b.status)) throw new Denied(409, 'This batch is closed.');
  if (!await db.prepare("SELECT id FROM students WHERE id=? AND role='learner' AND active=1").bind(studentId).first()) throw new Denied(404, 'Learner not found.');
  if (await db.prepare("SELECT 1 AS ok FROM batch_members m JOIN batches x ON x.id=m.batch_id WHERE m.student_id=? AND m.status='active' AND x.course_id=?").bind(studentId, b.course_id).first()) throw new Denied(409, 'This learner is already in a batch for this course. Use a transfer.');
  let r;
  try {
    r = await db.prepare("INSERT INTO batch_members(batch_id,student_id,status,joined) SELECT ?,?,'active',? WHERE (SELECT count(*) FROM batch_members WHERE batch_id=? AND status='active') < (SELECT capacity FROM batches WHERE id=?)")
      .bind(batchId, studentId, Date.now(), batchId, batchId).run();
  } catch (e: any) {
    if (/duplicate key|batch_members_pkey/i.test(String(e?.message))) {          // re-joining a batch they left or were transferred out of
      r = await db.prepare("UPDATE batch_members SET status='active',joined=? WHERE batch_id=? AND student_id=? AND status<>'active' AND (SELECT count(*) FROM batch_members WHERE batch_id=? AND status='active') < (SELECT capacity FROM batches WHERE id=?)").bind(Date.now(), batchId, studentId, batchId, batchId).run();
    } else throw e;
  }
  if (!r.meta.changes) throw new Denied(409, 'This batch is full.');
  // Learning access follows batch membership: the course unlocks week by week from the batch start date.
  await db.prepare('INSERT INTO enrolments(student_id,course_id,starts,active) VALUES(?,?,?,1) ON CONFLICT(student_id,course_id) DO UPDATE SET starts=EXCLUDED.starts,active=1').bind(studentId, b.course_id, b.starts_on).run();
  await audit(db, actor!, 'batch-add-member', `${batchId}:${studentId}`);
  return {ok: true};
}

export async function removeMember(db: Db, actor: Actor | null, batchId: string, studentId: string, status: 'withdrawn' | 'completed' = 'withdrawn') {
  await requirePermission(db, actor, 'batches.manage');
  const b = await loadBatch(db, batchId);
  const r = await db.prepare("UPDATE batch_members SET status=? WHERE batch_id=? AND student_id=? AND status='active'").bind(status, batchId, studentId).run();
  if (!r.meta.changes) throw new Denied(404, 'This learner is not an active member.');
  if (status === 'withdrawn') await db.prepare('UPDATE enrolments SET active=0 WHERE student_id=? AND course_id=?').bind(studentId, b.course_id).run();
  await audit(db, actor!, 'batch-' + status, `${batchId}:${studentId}`);
  return {ok: true};
}

/** Moves a learner to another batch of the same course. Attendance history stays with the original batch. */
export async function transferMember(db: Db, actor: Actor | null, studentId: string, fromBatch: string, toBatch: string) {
  await requirePermission(db, actor, 'batches.manage');
  const a = await loadBatch(db, fromBatch), b = await loadBatch(db, toBatch);
  if (a.course_id !== b.course_id) throw new Denied(400, 'A transfer must stay within the same course.');
  if (fromBatch === toBatch) throw new Denied(400, 'Choose a different batch.');
  if (['completed', 'cancelled'].includes(b.status)) throw new Denied(409, 'The destination batch is closed.');
  if (!await db.prepare("SELECT 1 AS ok FROM batch_members WHERE batch_id=? AND student_id=? AND status='active'").bind(fromBatch, studentId).first()) throw new Denied(404, 'This learner is not an active member of the first batch.');
  const [{n}, cap] = [(await db.prepare("SELECT count(*)::int AS n FROM batch_members WHERE batch_id=? AND status='active'").bind(toBatch).first<{n: number}>())!, b.capacity];
  if (n >= cap) throw new Denied(409, 'The destination batch is full.');
  await db.batch([
    db.prepare("UPDATE batch_members SET status='transferred' WHERE batch_id=? AND student_id=?").bind(fromBatch, studentId),
    db.prepare("INSERT INTO batch_members(batch_id,student_id,status,joined) VALUES(?,?,'active',?) ON CONFLICT(batch_id,student_id) DO UPDATE SET status='active',joined=EXCLUDED.joined").bind(toBatch, studentId, Date.now()),
    db.prepare('UPDATE enrolments SET starts=? WHERE student_id=? AND course_id=?').bind(b.starts_on, studentId, b.course_id),
  ]);
  await audit(db, actor!, 'batch-transfer', `${studentId}:${fromBatch}>${toBatch}`);
  return {ok: true};
}

// ---- timetable ---------------------------------------------------------------------------------------------------------------
const clash = (e: any): never => {
  const m = String(e?.message || '');
  if (/trainer_no_overlap/.test(m)) throw new Denied(409, 'The trainer already has a class at that time.');
  if (/room_no_overlap/.test(m)) throw new Denied(409, 'That room or lab is already booked at that time.');
  if (/session_time_check/.test(m)) throw new Denied(400, 'A class must end after it starts.');
  throw e;
};

/** Tells a batch's active learners and its trainer about a change to one class. Never blocks the change itself (notify swallows its own errors). */
async function tellClass(db: Db, batchId: string, extra: string[], n: {kind: string; title: string; key: string}, now = Date.now()) {
  try {
    const ids = (await db.prepare("SELECT student_id FROM batch_members WHERE batch_id=? AND status='active'").bind(batchId).all<{student_id: string}>()).results.map(r => r.student_id);
    await notify(db, [...ids, ...extra.filter(Boolean)], {kind: n.kind, title: n.title, link: '/learn/attendance', dedupeKey: n.key}, now);
  } catch { /* the class change is already saved */ }
}
const when = (ms: number) => new Date(ms + IST_MS).toISOString().slice(0, 16).replace('T', ' ') + ' IST';

export type SessionInput = {batchId: unknown; starts: unknown; ends: unknown; topic?: unknown; roomId?: unknown; allowHoliday?: unknown};

export async function scheduleSession(db: Db, actor: Actor | null, i: SessionInput) {
  await requirePermission(db, actor, 'batches.manage');
  const b = await loadBatch(db, String(i.batchId));
  if (['completed', 'cancelled'].includes(b.status)) throw new Denied(409, 'This batch is closed.');
  if (!b.trainer_id) throw new Denied(409, 'Assign a trainer to the batch before scheduling classes.');
  const starts = whole(i.starts, MIN_CLASS_TIME, MAX_CLASS_TIME, 'Start time'), ends = whole(i.ends, MIN_CLASS_TIME, MAX_CLASS_TIME + 43_200_000, 'End time');
  if (ends <= starts || ends - starts > 12 * 3600_000) throw new Denied(400, 'A class must end after it starts and last at most 12 hours.');
  const day = istDay(starts), hol = await db.prepare('SELECT name FROM holidays WHERE day=?').bind(day).first<{name: string}>();
  if (hol && i.allowHoliday !== true) throw new Denied(409, `${day} is a holiday (${hol.name}). Confirm to schedule a make-up class on a holiday.`);
  let roomId: string | null = null;
  if (b.mode !== 'online') {   // hybrid: a room is optional (no room = an online class); offline: a room is required
    roomId = typeof i.roomId === 'string' && i.roomId ? i.roomId : null;
    const room = roomId ? await db.prepare('SELECT capacity,active FROM rooms WHERE id=?').bind(roomId).first<any>() : null;
    if (b.mode === 'offline' || roomId) { if (!room || !room.active) throw new Denied(400, 'Choose a room or lab for a classroom class.'); }
    if (room && room.capacity < b.capacity) throw new Denied(409, `This room seats ${room.capacity}; the batch has a capacity of ${b.capacity}.`);
  }
  const topicCheck = i.topic === undefined || i.topic === null || i.topic === '' ? ({ok: true as const, value: ''}) : V.line(i.topic, 0, 200, 'The topic'); if (!topicCheck.ok) throw new Denied(400, topicCheck.error);
  const topic = topicCheck.value, id = crypto.randomUUID();
  try { await db.prepare('INSERT INTO batch_sessions(id,batch_id,trainer_id,room_id,starts,ends,topic) VALUES(?,?,?,?,?,?,?)').bind(id, b.id, b.trainer_id, roomId, starts, ends, topic).run(); }
  catch (e) { clash(e); }
  await audit(db, actor!, 'session-schedule', id);
  await tellClass(db, b.id, [b.trainer_id], {kind: 'class.new', title: `New class for ${b.code}: ${when(starts)}`, key: `class-new:${id}`});
  return {id};
}

export async function cancelSession(db: Db, actor: Actor | null, sessionId: string, reason: unknown) {
  await requirePermission(db, actor, 'batches.manage');
  const why = text(reason, 5, 200, 'Reason');
  const s = await db.prepare('SELECT s.starts,s.batch_id,s.trainer_id,b.code FROM batch_sessions s JOIN batches b ON b.id=s.batch_id WHERE s.id=?').bind(sessionId).first<any>();
  const r = await db.prepare("UPDATE batch_sessions SET status='cancelled',modified=1,cancel_reason=?,cancelled_by=? WHERE id=? AND status='scheduled'").bind(why, actor!.id, sessionId).run();
  if (!r.meta.changes || !s) throw new Denied(404, 'Only a scheduled class can be cancelled.');
  await audit(db, actor!, 'session-cancel', `${sessionId}:${why}`);
  await tellClass(db, s.batch_id, [s.trainer_id], {kind: 'class.cancelled', title: `Class cancelled for ${s.code}: ${when(Number(s.starts))}. ${why}`, key: `class-cancel:${sessionId}`});
  return {ok: true};
}

export async function rescheduleSession(db: Db, actor: Actor | null, sessionId: string, starts: unknown, ends: unknown, allowHoliday: unknown = false, now = Date.now()) {
  await requirePermission(db, actor, 'batches.manage');
  const s = whole(starts, MIN_CLASS_TIME, MAX_CLASS_TIME, 'Start time'), e = whole(ends, MIN_CLASS_TIME, MAX_CLASS_TIME + 43_200_000, 'End time');
  if (e <= s || e - s > 12 * 3600_000) throw new Denied(400, 'A class must end after it starts and last at most 12 hours.');
  if (s < now) throw new Denied(400, 'A class cannot be moved into the past.');
  const cur = await db.prepare('SELECT s.id,s.batch_id,s.starts,s.room_id,s.trainer_id,s.status,b.code,b.status AS batch_status,b.capacity FROM batch_sessions s JOIN batches b ON b.id=s.batch_id WHERE s.id=?').bind(sessionId).first<any>();
  if (!cur || cur.status !== 'scheduled') throw new Denied(404, 'Only a scheduled class can be moved.');
  if (!['planned', 'open', 'running'].includes(cur.batch_status)) throw new Denied(409, 'This batch is closed.');
  const day = istDay(s), hol = await db.prepare('SELECT name FROM holidays WHERE day=?').bind(day).first<{name: string}>();
  if (hol && allowHoliday !== true) throw new Denied(409, `${day} is a holiday (${hol.name}). Confirm to move the class onto a holiday as a make-up class.`);
  if (cur.room_id) {
    const room = await db.prepare('SELECT capacity,active FROM rooms WHERE id=?').bind(cur.room_id).first<any>();
    if (room && Number(room.capacity) < Number(cur.capacity)) throw new Denied(409, `This room seats ${room.capacity}; the batch has a capacity of ${cur.capacity}.`);
  }
  const clashes = (await db.prepare("SELECT trainer_id,room_id FROM batch_sessions WHERE id<>? AND status<>'cancelled' AND ends>? AND starts<? AND (trainer_id=? OR (room_id IS NOT NULL AND room_id=?))").bind(sessionId, s, e, cur.trainer_id, cur.room_id).all<any>()).results;
  if (clashes.length) throw new Denied(409, clashes.some(c => c.trainer_id === cur.trainer_id) ? `The trainer already has a class on ${day} at that time.` : `That room or lab is already booked on ${day} at that time.`);
  try {
    const r = await db.prepare("UPDATE batch_sessions SET starts=?,ends=?,modified=1 WHERE id=? AND status='scheduled'").bind(s, e, sessionId).run();
    if (!r.meta.changes) throw new Denied(404, 'Only a scheduled class can be moved.');
  } catch (err) { if (err instanceof Denied) throw err; clash(err); }
  await audit(db, actor!, 'session-reschedule', sessionId, {fromStarts: Number(cur.starts), toStarts: s, holiday: !!hol});
  await tellClass(db, cur.batch_id, [cur.trainer_id], {kind: 'class.rescheduled', title: `Class moved for ${cur.code}: now ${when(s)} (was ${when(Number(cur.starts))})`, key: `class-move:${sessionId}:${s}`}, now);
  return {ok: true};
}

export async function batchSessions(db: Db, actor: Actor | null, batchId: string) {
  await batchAccess(db, actor, 'attendance.mark', batchId);
  return (await db.prepare('SELECT s.id,s.starts,s.ends,s.topic,s.status,s.room_id,s.cancel_reason,s.meeting_url,s.recording_url,s.class_notes,s.module_week,s.meet_code,s.meet_source,(SELECT c.weeks FROM batches b JOIN courses c ON c.id=b.course_id WHERE b.id=s.batch_id) AS weeks,r.name AS room FROM batch_sessions s LEFT JOIN rooms r ON r.id=s.room_id WHERE s.batch_id=? ORDER BY s.starts').bind(batchId).all()).results;
}

// ---- attendance --------------------------------------------------------------------------------------------------------------
export type AttendanceEntry = {studentId: string; status: string; timeIn?: number | null; timeOut?: number | null};

export async function markAttendance(db: Db, actor: Actor | null, sessionId: string, entries: unknown, nowMs = Date.now(), reason: unknown = '', approval?: {requestId: string; approverId: string}) {
  await requirePermission(db, actor, 'attendance.mark');
  const s = await db.prepare('SELECT s.id,s.batch_id,s.starts,s.ends,s.status,b.trainer_id FROM batch_sessions s JOIN batches b ON b.id=s.batch_id WHERE s.id=?').bind(sessionId).first<any>();
  if (!s || (actor!.role === 'trainer' && s.trainer_id !== actor!.id)) throw new Denied(404, 'Class not found.');
  if (s.status === 'cancelled') throw new Denied(409, 'This class was cancelled.');
  if (s.starts > nowMs + MARK_EARLY_MS) throw new Denied(409, 'Attendance can be marked from shortly before the class starts.');
  if (actor!.role === 'trainer' && !approval && nowMs > Number(s.ends) + MARK_LATE_MS) throw new Denied(409, 'This class ended more than 12 hours ago, so attendance can no longer be marked directly. Send a request to the academic head with the reason.');
  if (!Array.isArray(entries) || !entries.length || entries.length > 500) throw new Denied(400, 'Send the attendance list.');
  const members = new Set((await db.prepare("SELECT student_id FROM batch_members WHERE batch_id=? AND status='active'").bind(s.batch_id).all<{student_id: string}>()).results.map(r => r.student_id));
  const now = nowMs, stmts = [];
  // A correction (an existing mark changed) must say why, trainers cannot rewrite classes older than 30 days, and the audit keeps who changed from what to what.
  const prev = new Map((await db.prepare('SELECT student_id,status,time_in,time_out,source FROM attendance WHERE session_id=?').bind(sessionId).all<any>()).results.map(r => [r.student_id, r]));
  // A row made by a learner's own Join, check-in or an approved leave is a hint, not a mark the trainer made: confirming or changing it needs no correction reason until the class has been marked.
  const before = new Map([...prev].filter(([, v]) => v.source === 'trainer' || s.status === 'held').map(([k, v]) => [k, v.status as string]));
  const changes = (entries as AttendanceEntry[]).filter(e => e && before.has(e.studentId) && before.get(e.studentId) !== e.status).map(e => ({studentId: e.studentId, from: before.get(e.studentId), to: e.status}));
  const why = typeof reason === 'string' ? reason.trim().slice(0, 300) : '';
  if (changes.length) {
    if (actor!.role === 'trainer' && !approval && s.starts < nowMs - 30 * 24 * 3600_000) throw new Denied(403, 'Attendance older than 30 days can be corrected only by an administrator.');
    if (why.length < 10) throw new Denied(400, 'Say why attendance is being corrected (at least 10 characters).');
  }
  const starts = Number(s.starts), ends = Number(s.ends), lo = starts - 2 * 3600_000, hi = ends + 3 * 3600_000;
  const stamp = (v: unknown, what: string) => { if (v === null || v === undefined || v === '') return null; const n = Number(v); if (!Number.isFinite(n) || !Number.isInteger(n) || n < lo || n > hi) throw new Denied(400, `${what} must be a time near the class (from 2 hours before it starts to 3 hours after it ends).`); return n; };
  // Learners whose new mark could take them under the minimum: their percentage before this save is compared with the one after it.
  const watch = new Map<string, number | null>();
  for (const e of entries as AttendanceEntry[]) {
    if (!e || typeof e.studentId !== 'string' || !attendanceStatuses.includes(e.status)) throw new Denied(400, 'Each entry needs a learner and a status (present, absent, late or excused).');
    if (!members.has(e.studentId)) throw new Denied(400, 'A listed learner is not in this batch.');
    const old = prev.get(e.studentId), here = e.status === 'present' || e.status === 'late';
    // Times are kept when the entry does not mention them (a Join click may have filled the arrival), and cleared for absent and excused marks.
    const tin = !here ? null : 'timeIn' in e ? stamp(e.timeIn, 'The arrival time') : (old?.time_in == null ? null : Number(old.time_in));
    const tout = !here ? null : 'timeOut' in e ? stamp(e.timeOut, 'The departure time') : (old?.time_out == null ? null : Number(old.time_out));
    if (tin !== null && tout !== null && tout <= tin) throw new Denied(400, 'The departure time must be after the arrival time.');
    if (e.status === 'absent' && before.get(e.studentId) !== 'absent') watch.set(e.studentId, (await attendanceSummary(db, e.studentId, s.batch_id)).percent);
    stmts.push(db.prepare('INSERT INTO attendance(session_id,student_id,status,marked_by,marked_at,time_in,time_out) VALUES(?,?,?,?,?,?,?) ON CONFLICT(session_id,student_id) DO UPDATE SET status=EXCLUDED.status,marked_by=EXCLUDED.marked_by,marked_at=EXCLUDED.marked_at,time_in=EXCLUDED.time_in,time_out=EXCLUDED.time_out').bind(sessionId, e.studentId, e.status, actor!.id, now, tin, tout));
  }
  stmts.push(db.prepare("UPDATE batch_sessions SET status='held' WHERE id=?").bind(sessionId));
  await db.batch(stmts);
  await audit(db, actor!, 'attendance-mark', sessionId, {marked: (entries as unknown[]).length, corrected: changes.length, changes: changes.slice(0, 100), ...(changes.length ? {reason: why} : {}), ...(approval ? {approvedRequest: approval.requestId, approvedBy: approval.approverId} : {})});
  await alertLowAttendance(db, s.batch_id, sessionId, watch, now);
  return {ok: true, marked: (entries as unknown[]).length};
}

// ---- late attendance: requests the academic head approves -------------------------------------------------------------------
type ProposedEntry = {studentId: string; status: string; timeIn?: number | null; timeOut?: number | null};

/** A trainer cannot mark a class that is outside the direct window; they send the marks and a reason instead. */
export async function requestAttendanceApproval(db: Db, actor: Actor | null, sessionId: string, entries: unknown, reason: unknown, nowMs = Date.now()) {
  await requirePermission(db, actor, 'attendance.mark');
  if (actor!.role !== 'trainer') throw new Denied(403, 'Only the batch trainer sends a request. Academic and administrative staff mark attendance directly.');
  const s = await db.prepare('SELECT s.id,s.batch_id,s.starts,s.ends,s.status,s.topic,b.trainer_id,b.code FROM batch_sessions s JOIN batches b ON b.id=s.batch_id WHERE s.id=?').bind(sessionId).first<any>();
  if (!s || s.trainer_id !== actor!.id) throw new Denied(404, 'Class not found.');
  if (s.status === 'cancelled') throw new Denied(409, 'This class was cancelled.');
  if (nowMs <= Number(s.ends) + MARK_LATE_MS) throw new Denied(400, 'This class can still be marked directly. Save the attendance instead of sending a request.');
  const why = typeof reason === 'string' ? reason.trim().slice(0, 300) : '';
  if (why.length < 10) throw new Denied(400, 'Say why the attendance is late or needs changing (at least 10 characters).');
  if (!Array.isArray(entries) || !entries.length || entries.length > 500) throw new Denied(400, 'Send the attendance list.');
  const members = new Set((await db.prepare("SELECT student_id FROM batch_members WHERE batch_id=? AND status='active'").bind(s.batch_id).all<{student_id: string}>()).results.map(r => r.student_id));
  const clean: ProposedEntry[] = (entries as ProposedEntry[]).map(e => {
    if (!e || typeof e.studentId !== 'string' || !attendanceStatuses.includes(e.status)) throw new Denied(400, 'Each entry needs a learner and a status (present, absent, late or excused).');
    if (!members.has(e.studentId)) throw new Denied(400, 'A listed learner is not in this batch.');
    const out: ProposedEntry = {studentId: e.studentId, status: e.status};
    if ('timeIn' in e) out.timeIn = e.timeIn == null ? null : Number(e.timeIn);
    if ('timeOut' in e) out.timeOut = e.timeOut == null ? null : Number(e.timeOut);
    return out;
  });
  const id = crypto.randomUUID();
  try { await db.prepare("INSERT INTO attendance_requests(id,session_id,requested_by,reason,entries,created) VALUES(?,?,?,?,?,?)").bind(id, sessionId, actor!.id, why, JSON.stringify(clean), nowMs).run(); }
  catch (e) { if (/attendance_request_one_pending/.test(String((e as Error).message))) throw new Denied(409, 'A request for this class is already waiting for the academic head.'); throw e; }
  await audit(db, actor!, 'attendance-request', sessionId, {request: id, learners: clean.length, reason: why});
  const approvers = (await db.prepare(`SELECT id FROM students WHERE role IN (${ACADEMIC_APPROVERS.map(() => '?').join(',')}) AND active=1`).bind(...ACADEMIC_APPROVERS).all<{id: string}>()).results.map(r => r.id);
  await notify(db, approvers, {kind: 'attendance.request', title: 'A trainer has asked you to approve late attendance', body: `${s.code}${s.topic ? ' · ' + s.topic : ''}: ${why}`, link: '/admin/attendance', dedupeKey: `attendance-request:${id}`}, nowMs);
  return {ok: true, id};
}

/** Approvers see what is waiting and what was decided lately; a trainer sees their own requests. Pass a class to narrow the list. */
export async function listAttendanceRequests(db: Db, actor: Actor | null, sessionId = '') {
  await requirePermission(db, actor, 'attendance.mark');
  const approver = ACADEMIC_APPROVERS.includes(actor!.role), mine = actor!.role === 'trainer';
  const rows = (await db.prepare(`SELECT r.id,r.session_id,r.reason,r.entries,r.status,r.decision_note,r.decided_at,r.created,u.name AS trainer,d.name AS decided_by_name,s.starts,s.topic,b.code AS batch,c.title AS course_title
      FROM attendance_requests r JOIN batch_sessions s ON s.id=r.session_id JOIN batches b ON b.id=s.batch_id JOIN courses c ON c.id=b.course_id JOIN students u ON u.id=r.requested_by LEFT JOIN students d ON d.id=r.decided_by
      WHERE (? OR r.requested_by=?) AND (?='' OR r.session_id=?) ORDER BY CASE r.status WHEN 'pending' THEN 0 ELSE 1 END, r.created DESC LIMIT 60`).bind(approver || !mine, actor!.id, sessionId, sessionId).all<any>()).results;
  return {canDecide: approver, requests: rows.map(r => {
    const e = JSON.parse(r.entries) as ProposedEntry[], count = (st: string) => e.filter(x => x.status === st).length;
    return {id: r.id, sessionId: r.session_id, batch: r.batch, courseTitle: r.course_title, topic: r.topic, starts: Number(r.starts), trainer: r.trainer, reason: r.reason, status: r.status, decisionNote: r.decision_note, decidedBy: r.decided_by_name, decidedAt: r.decided_at == null ? null : Number(r.decided_at), created: Number(r.created),
      counts: {present: count('present'), late: count('late'), absent: count('absent'), excused: count('excused')}};
  })};
}

export async function decideAttendanceRequest(db: Db, actor: Actor | null, id: string, decision: unknown, note: unknown, nowMs = Date.now()) {
  requireAcademicApprover(actor);
  const r = await db.prepare("SELECT r.*,b.code,s.topic FROM attendance_requests r JOIN batch_sessions s ON s.id=r.session_id JOIN batches b ON b.id=s.batch_id WHERE r.id=?").bind(id).first<any>();
  if (!r) throw new Denied(404, 'Request not found.');
  if (r.status !== 'pending') throw new Denied(409, 'This request has already been decided.');
  if (decision !== 'approve' && decision !== 'reject') throw new Denied(400, 'Choose approve or reject.');
  const why = typeof note === 'string' ? note.trim().slice(0, 300) : '';
  if (decision === 'reject' && why.length < 5) throw new Denied(400, 'Say why the request is rejected, so the trainer knows what to do.');
  // Claim the request first, so two approvers acting at once cannot both apply it (the loser sees "already decided"); put it back if the marks cannot be recorded.
  const claim = await db.prepare('UPDATE attendance_requests SET status=?,decided_by=?,decided_at=?,decision_note=? WHERE id=? AND status=?').bind(decision === 'approve' ? 'approved' : 'rejected', actor!.id, nowMs, why, id, 'pending').run();
  if (!claim.meta.changes) throw new Denied(409, 'This request has already been decided.');
  if (decision === 'approve') {
    try {
      const trainer = await db.prepare("SELECT id,role FROM students WHERE id=? AND active=1").bind(r.requested_by).first<any>();
      if (!trainer) throw new Denied(409, 'The trainer who sent this request is no longer active. Reject it and mark the class directly.');
      // The marks are recorded as the trainer's, with the approval kept in the audit log; the original window does not apply to an approved request.
      await markAttendance(db, {id: trainer.id, role: 'trainer'}, r.session_id, JSON.parse(r.entries), nowMs, r.reason, {requestId: id, approverId: actor!.id});
    } catch (e) { await db.prepare("UPDATE attendance_requests SET status='pending',decided_by=NULL,decided_at=NULL,decision_note='' WHERE id=?").bind(id).run(); throw e; }
  }
  await audit(db, actor!, 'attendance-request-' + decision, r.session_id, {request: id, ...(why ? {note: why} : {})});
  await notify(db, [r.requested_by], {kind: 'attendance.decision', title: decision === 'approve' ? 'Your attendance request was approved' : 'Your attendance request was not approved', body: `${r.code}${r.topic ? ' · ' + r.topic : ''}${why ? ': ' + why : ''}`, link: '/trainer/attendance', dedupeKey: `attendance-decision:${id}`}, nowMs);
  return {ok: true, status: decision === 'approve' ? 'approved' : 'rejected'};
}

/**
 * Tells the learner, their linked parent or guardian, the batch trainer and the staff who manage batches the moment a learner's attendance in a batch drops under
 * the minimum. Only the drop is announced (it was at or above the minimum, or not yet measurable, and now is below), and only once at least ALERT_MIN_CLASSES counted
 * classes have been held; a learner who stays low is not told again for every absence. E-mail carries a generic title; the name and figure are in-app only.
 */
async function alertLowAttendance(db: Db, batchId: string, sessionId: string, watch: Map<string, number | null>, now: number) {
  let alerted = 0;
  try {
    if (!watch.size) return 0;
    const b = await db.prepare('SELECT b.code,b.trainer_id,b.course_id,c.title FROM batches b JOIN courses c ON c.id=b.course_id WHERE b.id=?').bind(batchId).first<any>();
    if (!b) return 0;
    const staff = [...new Set([...(await recipientsWith(db, 'batches.manage')), ...(b.trainer_id ? [b.trainer_id] : [])])];
    for (const [studentId, was] of watch) {
      const a = await attendanceSummary(db, studentId, batchId);
      if (a.percent === null || a.percent >= ATTENDANCE_MINIMUM || (was !== null && was < ATTENDANCE_MINIMUM) || a.present + a.late + a.absent < ALERT_MIN_CLASSES) continue;
      const who = (await db.prepare('SELECT name FROM students WHERE id=?').bind(studentId).first<{name: string}>())?.name ?? 'A learner';
      const key = `low-attendance:${studentId}:${batchId}:${sessionId}`, detail = `${a.present + a.late} of ${a.present + a.late + a.absent} counted classes attended (${a.percent}%). The institute expects at least ${ATTENDANCE_MINIMUM}%.`;
      const guardians = (await db.prepare('SELECT guardian_id FROM guardianships WHERE student_id=? AND revoked_at IS NULL AND verified_at IS NOT NULL').bind(studentId).all<{guardian_id: string}>()).results.map(g => g.guardian_id);
      alerted += await notify(db, [studentId], {kind: 'attendance.low', title: 'Your attendance has fallen below the minimum', body: `${b.title} (${b.code}): ${detail}`, link: '/learn/attendance', dedupeKey: key + ':learner'}, now);
      if (guardians.length) alerted += await notify(db, guardians, {kind: 'attendance.low', title: "Your child's attendance has fallen below the minimum", body: `${who}, ${b.title} (${b.code}): ${detail}`, link: '/parent', dedupeKey: key + ':guardian'}, now);
      alerted += await notify(db, staff, {kind: 'attendance.low', title: 'A learner\'s attendance has fallen below the minimum', body: `${who}, ${b.title} (${b.code}): ${detail}`, link: '/admin/attendance', dedupeKey: key + ':staff'}, now);
    }
  } catch (e) { console.error('low attendance alert failed', e instanceof Error ? e.message : 'unknown'); }
  return alerted;
}

export async function attendanceSessionSheet(db: Db, actor: Actor | null, sessionId: string, nowMs = Date.now()) {
  await requirePermission(db, actor, 'attendance.mark');
  const s = await db.prepare('SELECT s.id,s.batch_id,s.starts,s.ends,s.status,s.topic,b.trainer_id FROM batch_sessions s JOIN batches b ON b.id=s.batch_id WHERE s.id=?').bind(sessionId).first<any>();
  if (!s || (actor!.role === 'trainer' && s.trainer_id !== actor!.id)) throw new Denied(404, 'Class not found.');
  const rows = (await db.prepare("SELECT m.student_id,u.name,a.status,a.time_in,a.time_out,j.first_joined AS joined_at,j.clicks FROM batch_members m JOIN students u ON u.id=m.student_id LEFT JOIN attendance a ON a.session_id=? AND a.student_id=m.student_id LEFT JOIN session_joins j ON j.session_id=? AND j.student_id=m.student_id WHERE m.batch_id=? AND m.status='active' ORDER BY u.name").bind(sessionId, sessionId, s.batch_id).all<any>()).results.map(r => ({...r, joined_at: r.joined_at == null ? null : Number(r.joined_at), time_in: r.time_in == null ? null : Number(r.time_in), time_out: r.time_out == null ? null : Number(r.time_out), clicks: Number(r.clicks ?? 0)}));
  return {session: {id: s.id, starts: s.starts, ends: Number(s.ends), status: s.status, topic: s.topic}, canMarkDirectly: !(actor!.role === 'trainer' && nowMs > Number(s.ends) + MARK_LATE_MS), learners: rows};
}

/** Percentage = (present + late) / (classes held that count), where excused classes are left out. */
export type AttendanceCounts = {present: number; late: number; absent: number; excused: number; held: number; percent: number | null};
export async function attendanceSummary(db: Db, studentId: string, batchId?: string, courseId?: string): Promise<AttendanceCounts> {
  const rows = (await db.prepare(`SELECT a.status,count(*)::int AS n FROM attendance a JOIN batch_sessions s ON s.id=a.session_id JOIN batches b ON b.id=s.batch_id WHERE a.student_id=? AND s.status='held' ${batchId ? 'AND s.batch_id=?' : ''} ${courseId ? 'AND b.course_id=?' : ''} GROUP BY a.status`).bind(studentId,...(batchId ? [batchId] : []),...(courseId ? [courseId] : [])).all<{status: string; n: number}>()).results;
  const c = {present: 0, late: 0, absent: 0, excused: 0} as Record<string, number>;
  for (const r of rows) c[r.status] = r.n;
  const counted = c.present + c.late + c.absent;
  return {present: c.present, late: c.late, absent: c.absent, excused: c.excused, held: counted + c.excused, percent: counted ? Math.round(100 * (c.present + c.late) / counted) : null};
}

// ---- learner views ------------------------------------------------------------------------------------------------------------
export async function studentSchedule(db: Db, actor: Actor | null, now = Date.now()) {
  if (!actor) throw new Denied(403, 'Sign in to continue.');
  const upcoming = (await db.prepare(`SELECT s.id,s.starts,s.ends,s.topic,b.code AS batch,b.mode,b.course_id,c.title AS course_title,r.name AS room,t.name AS trainer,(coalesce(s.meeting_url,b.default_meeting_url,'')<>'') AS has_link
      FROM batch_members m JOIN batches b ON b.id=m.batch_id JOIN batch_sessions s ON s.batch_id=b.id JOIN courses c ON c.id=b.course_id
      LEFT JOIN rooms r ON r.id=s.room_id LEFT JOIN students t ON t.id=s.trainer_id
      WHERE m.student_id=? AND m.status='active' AND s.status='scheduled' AND s.ends>=? ORDER BY s.starts LIMIT 10`).bind(actor.id, now).all<any>()).results.map(({has_link, ...c}) => ({...c, ...joinState({starts: c.starts, ends: c.ends, mode: c.mode, has_link}, now)}));
  const batches = (await db.prepare("SELECT m.batch_id,b.code,b.course_id,c.title AS course_title FROM batch_members m JOIN batches b ON b.id=m.batch_id JOIN courses c ON c.id=b.course_id WHERE m.student_id=? AND m.status='active'").bind(actor.id).all<any>()).results;
  const attendance = await Promise.all(batches.map(async b => ({...b, ...(await attendanceSummary(db, actor.id, b.batch_id))})));
  const cancelled = (await db.prepare(`SELECT s.id,s.starts,s.topic,s.cancel_reason,b.code AS batch,c.title AS course_title
      FROM batch_members m JOIN batches b ON b.id=m.batch_id JOIN batch_sessions s ON s.batch_id=b.id JOIN courses c ON c.id=b.course_id
      WHERE m.student_id=? AND m.status='active' AND s.status='cancelled' AND s.ends>=? ORDER BY s.starts LIMIT 10`).bind(actor.id, now).all()).results;
  return {upcoming, cancelled, attendance};
}

const emptyCounts = () => ({present: 0, late: 0, absent: 0, excused: 0});
const summarise = (c: Record<string, number>) => { const counted = c.present + c.late + c.absent; return {...c, held: counted + c.excused, percent: counted ? Math.round(100 * (c.present + c.late) / counted) : null}; };

export async function batchRoster(db: Db, actor: Actor | null, batchId: string) {
  const b = await batchAccess(db, actor, 'progress.read', batchId);
  const members = (await db.prepare("SELECT m.student_id AS id,u.name,u.email,m.joined FROM batch_members m JOIN students u ON u.id=m.student_id WHERE m.batch_id=? AND m.status='active' ORDER BY u.name").bind(batchId).all<any>()).results;
  // Two grouped queries for the whole roster instead of two per learner.
  const att = (await db.prepare("SELECT a.student_id,a.status,count(*)::int AS n FROM attendance a JOIN batch_sessions s ON s.id=a.session_id WHERE s.batch_id=? AND s.status='held' GROUP BY a.student_id,a.status").bind(batchId).all<any>()).results;
  const wk = (await db.prepare("SELECT p.student_id,count(*)::int AS n FROM progress p JOIN batch_members m ON m.student_id=p.student_id AND m.batch_id=? AND m.status='active' WHERE p.lesson_id LIKE ? GROUP BY p.student_id").bind(batchId, `wk:${b.course_id}:%`).all<any>()).results;
  const counts = new Map<string, Record<string, number>>(), weeks = new Map(wk.map(r => [r.student_id, Number(r.n)]));
  for (const r of att) { const c: Record<string, number> = counts.get(r.student_id) ?? emptyCounts(); c[r.status] = Number(r.n); counts.set(r.student_id, c); }
  const out = members.map(m => ({...m, attendance: summarise(counts.get(m.id) ?? emptyCounts()), weeksDone: weeks.get(m.id) ?? 0}));
  return {batch: {id: b.id, code: b.code, course_id: b.course_id, course_title: b.course_title, mode: b.mode, capacity: b.capacity, status: b.status, default_meeting_url: b.default_meeting_url ?? null}, learners: out};
}

/** Pick-lists for the batch screens. Only operations staff. */
export async function pickLists(db: Db, actor: Actor | null) {
  await requirePermission(db, actor, 'batches.manage');
  return {
    learners: (await db.prepare("SELECT id,name,email FROM students WHERE role='learner' AND active=1 ORDER BY name LIMIT 1000").all()).results,
    trainers: (await db.prepare("SELECT id,name FROM students WHERE role='trainer' AND active=1 ORDER BY name").all()).results,
    courses: (await db.prepare('SELECT id,title,weeks FROM courses WHERE active=1 ORDER BY title').all()).results,
  };
}

export {can, requirePermission};


/** A learner's own attendance: the percentage for each batch and their recent classes with how each one was marked. */
export async function myAttendanceDetail(db: Db, actor: Actor | null, now = Date.now()) {
  const sched = await studentSchedule(db, actor, now);
  const classes = (await db.prepare(`SELECT s.id,s.starts,s.topic,s.ends,s.status AS class_status,s.cancel_reason,s.recording_url,s.class_notes,b.code AS batch,c.title AS course_title,a.status AS mine,a.time_in,a.time_out
      FROM batch_members m JOIN batches b ON b.id=m.batch_id JOIN batch_sessions s ON s.batch_id=b.id JOIN courses c ON c.id=b.course_id
      LEFT JOIN attendance a ON a.session_id=s.id AND a.student_id=m.student_id
      WHERE m.student_id=? AND m.status IN ('active','completed') AND s.status IN ('held','cancelled') AND s.starts<=? ORDER BY s.starts DESC LIMIT 60`).bind(actor!.id, now).all<any>()).results;
  return {summary: sched.attendance, upcoming: sched.upcoming, minimum: ATTENDANCE_MINIMUM, classes: classes.map(c => { const tin = c.time_in == null ? null : Number(c.time_in), tout = c.time_out == null ? null : Number(c.time_out), starts = Number(c.starts), ends = Number(c.ends); return {...c, time_in: tin, time_out: tout, minutes: minutesAttended(starts, ends, tin, tout), left_early: tout !== null && tout < ends - LEFT_EARLY_MS}; })};
}

/**
 * The attendance board for staff who mark attendance (a trainer sees their own batches; academic and administrative staff see all):
 * classes waiting to be marked, today's and upcoming classes, and for each batch the overall rate and the learners below 75%.
 */
export const BOARD_WINDOW_DAYS = 60;
export async function attendanceBoard(db: Db, actor: Actor | null, now = Date.now(), opts: {includeFinished?: boolean} = {}) {
  await requirePermission(db, actor, 'attendance.mark');
  const mine = actor!.role === 'trainer', own = mine ? 'AND b.trainer_id=?' : '', args = (...a: unknown[]) => (mine ? [...a, actor!.id] : a);
  const active = "b.status IN ('planned','open','running')";
  // "Marked" counts only marks for learners who are active in the batch now, so a class with an unmarked active learner stays waiting.
  const classes = (await db.prepare(`SELECT s.id,s.batch_id,s.starts,s.topic,s.status,b.code AS batch,c.title AS course_title,
      (SELECT count(*)::int FROM batch_members m WHERE m.batch_id=b.id AND m.status='active') AS members,
      (SELECT count(*)::int FROM attendance a JOIN batch_members m ON m.batch_id=s.batch_id AND m.student_id=a.student_id AND m.status='active' WHERE a.session_id=s.id AND (a.source='trainer' OR s.status='held')) AS marked
    FROM batch_sessions s JOIN batches b ON b.id=s.batch_id JOIN courses c ON c.id=b.course_id
    WHERE s.status IN ('scheduled','held') AND ${active} AND s.starts BETWEEN ? AND ? ${own} ORDER BY s.starts`).bind(...args(now - BOARD_WINDOW_DAYS * 86400_000, now + 36 * 3600_000)).all<any>()).results
    .map(c => ({...c, starts: Number(c.starts)}));
  const toMark = classes.filter(c => c.starts <= now && c.marked < c.members), upcoming = classes.filter(c => c.starts > now), recent = classes.filter(c => c.starts <= now && c.marked >= c.members && c.members > 0);
  const older = Number((await db.prepare(`SELECT count(*)::int AS n FROM batch_sessions s JOIN batches b ON b.id=s.batch_id
    WHERE s.status IN ('scheduled','held') AND ${active} AND s.starts<? ${own}
      AND (SELECT count(*) FROM batch_members m WHERE m.batch_id=b.id AND m.status='active') > (SELECT count(*) FROM attendance a JOIN batch_members m ON m.batch_id=s.batch_id AND m.student_id=a.student_id AND m.status='active' WHERE a.session_id=s.id AND (a.source='trainer' OR s.status='held'))`)
    .bind(...args(now - BOARD_WINDOW_DAYS * 86400_000)).first<{n: number}>())?.n ?? 0);
  const batches = (await db.prepare(`SELECT b.id,b.code,b.status,c.title AS course_title FROM batches b JOIN courses c ON c.id=b.course_id WHERE ${opts.includeFinished ? "b.status <> 'cancelled'" : active} ${own} ORDER BY b.code`).bind(...args()).all<any>()).results;
  const ids = batches.map(b => b.id), out: any[] = [];
  if (ids.length) {
    // One grouped query for every active learner's marks across all the listed batches, one for held-class counts.
    const rows = (await db.prepare(`SELECT m.batch_id,m.student_id AS id,u.name,a.status,count(a.session_id)::int AS n
      FROM batch_members m JOIN students u ON u.id=m.student_id LEFT JOIN batch_sessions s ON s.batch_id=m.batch_id AND s.status='held' LEFT JOIN attendance a ON a.session_id=s.id AND a.student_id=m.student_id
      WHERE m.status='active' AND m.batch_id = ANY(?::text[]) GROUP BY m.batch_id,m.student_id,u.name,a.status ORDER BY u.name`).bind(ids).all<any>()).results;
    const heldRows = (await db.prepare("SELECT batch_id,count(*)::int AS n FROM batch_sessions WHERE status='held' AND batch_id = ANY(?::text[]) GROUP BY batch_id").bind(ids).all<any>()).results, held = new Map(heldRows.map(r => [r.batch_id, Number(r.n)]));
    const per = new Map<string, Map<string, {name: string; c: Record<string, number>}>>();
    for (const r of rows) {
      const bm = per.get(r.batch_id) ?? new Map(), m = bm.get(r.id) ?? {name: r.name, c: emptyCounts()};
      if (r.status) m.c[r.status] = Number(r.n);
      bm.set(r.id, m); per.set(r.batch_id, bm);
    }
    for (const b of batches) {
      let counted = 0, attended = 0; const low: {id: string; name: string; percent: number}[] = [], bm = per.get(b.id) ?? new Map();
      for (const [id, m] of bm) { const a = summarise(m.c); counted += m.c.present + m.c.late + m.c.absent; attended += m.c.present + m.c.late; if (a.percent !== null && a.percent < 75) low.push({id, name: m.name, percent: a.percent}); }
      out.push({...b, members: bm.size, held: held.get(b.id) ?? 0, percent: counted ? Math.round(100 * attended / counted) : null, low});
    }
  }
  return {toMark, upcoming, recent: recent.slice(-8).reverse(), batches: out, minimum: 75, olderUnmarked: older, windowDays: BOARD_WINDOW_DAYS};
}

/** Public (school site): up to `limit` batches open for admission that have not started more than a week ago, with seats left, for PUBLIC courses only: a batch of a course the school site does not show is never listed. No names or personal data. */
export async function openBatches(db: Db, limit = 2, now = Date.now()) {
  return (await db.prepare(`SELECT b.code,b.course_id,c.title AS course_title,b.mode,b.starts_on,b.capacity,
      b.capacity - (SELECT count(*)::int FROM batch_members m WHERE m.batch_id=b.id AND m.status='active') AS seats_left
    FROM batches b JOIN courses c ON c.id=b.course_id
    WHERE b.status='open' AND b.starts_on >= ? AND c.active=1 AND b.course_id = ANY(?::text[])
      AND (SELECT count(*)::int FROM batch_members m WHERE m.batch_id=b.id AND m.status='active') < b.capacity
    ORDER BY b.starts_on LIMIT ?`).bind(now - 7 * 86_400_000, publicCourses.map(c => c.id), limit).all<any>()).results;
}

/** Upcoming batches with free seats for the given programmes (route and course pages). Counts only; nothing about learners. */
export async function openBatchesFor(db: Db, courseIds: string[], now = Date.now()) {
  if (!courseIds.length) return [];
  return (await db.prepare(`SELECT b.code,b.course_id,c.title AS course_title,b.mode,b.starts_on,
      b.capacity - (SELECT count(*)::int FROM batch_members m WHERE m.batch_id=b.id AND m.status='active') AS seats_left
    FROM batches b JOIN courses c ON c.id=b.course_id
    WHERE b.status IN ('planned','open') AND b.starts_on >= ? AND b.course_id = ANY(?::text[])
    ORDER BY b.starts_on LIMIT 12`).bind(now - 7 * 86_400_000, courseIds).all<any>()).results
    .map(b => ({...b, starts_on: Number(b.starts_on), seats_left: Math.max(0, Number(b.seats_left))}));
}
