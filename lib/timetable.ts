import type {Db} from '@tech-adivas-tass/platform-kit/lib/db-types';
import {Denied, audit, requirePermission, type Actor} from '@tech-adivas-tass/platform-kit/lib/rbac';
import {IST_MS, istDay} from './ops';
import {notify} from './notifications';

/**
 * Recurring weekly timetables. A rule (weekdays, start time, length, room, date range) is expanded into ordinary classes (batch_sessions).
 *  - Dates are India time; weekday 1 = Monday ... 7 = Sunday.
 *  - Holidays are skipped. Trainer and room clashes are checked up front and reported by date; nothing is created if any date clashes
 *    unless the caller explicitly chooses to skip the clashing dates.
 *  - Changing or ending a pattern from a date affects only FUTURE classes that are still scheduled, untouched and without attendance.
 *    Held classes, attendance, and single classes staff moved or cancelled are never overwritten.
 */
export const MAX_OCCURRENCES = 400;
export const MAX_SPAN_DAYS = 366;
type Pattern = {weekdays: unknown; startMinute: unknown; durationMinutes: unknown; roomId?: unknown; topic?: unknown; from: unknown; to: unknown};
export type Occurrence = {date: string; starts: number; ends: number};
export type Conflict = {date: string; kind: 'trainer' | 'room'};

const DAY = 86400_000;
const dayMs = (d: string) => Date.UTC(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8, 10));
const addDays = (d: string, n: number) => new Date(dayMs(d) + n * DAY).toISOString().slice(0, 10);
const isoWeekday = (d: string) => { const w = new Date(dayMs(d)).getUTCDay(); return w === 0 ? 7 : w; };
const validDate = (v: unknown): v is string => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) && new Date(dayMs(v)).toISOString().slice(0, 10) === v;

type Clean = {weekdays: number[]; startMinute: number; durationMinutes: number; roomId: string | null; topic: string; from: string; to: string};
function clean(p: Pattern, today: string): Clean {
  const w = p.weekdays;
  if (!Array.isArray(w) || !w.length || !w.every(x => Number.isInteger(x) && x >= 1 && x <= 7)) throw new Denied(400, 'Choose at least one weekday.');
  if (!Number.isInteger(p.startMinute) || (p.startMinute as number) < 0 || (p.startMinute as number) > 1439) throw new Denied(400, 'Enter a valid start time.');
  if (!Number.isInteger(p.durationMinutes) || (p.durationMinutes as number) < 15 || (p.durationMinutes as number) > 720) throw new Denied(400, 'A class must last 15 minutes to 12 hours.');
  if (!validDate(p.from) || !validDate(p.to)) throw new Denied(400, 'Enter the first and last dates as YYYY-MM-DD.');
  if (p.from < today) throw new Denied(400, 'A timetable cannot start in the past.');
  if (p.to < p.from) throw new Denied(400, 'The last date must not be before the first date.');
  if ((dayMs(p.to) - dayMs(p.from)) / DAY > MAX_SPAN_DAYS) throw new Denied(400, `A timetable can cover at most ${MAX_SPAN_DAYS} days at a time.`);
  const topic = typeof p.topic === 'string' ? p.topic.trim().slice(0, 200) : '';
  return {weekdays: [...new Set(w as number[])].sort(), startMinute: p.startMinute as number, durationMinutes: p.durationMinutes as number, roomId: typeof p.roomId === 'string' && p.roomId ? p.roomId : null, topic, from: p.from, to: p.to};
}

/** Pure: every matching date in the range, with its start and end instants. */
export function expand(c: Pick<Clean, 'weekdays' | 'startMinute' | 'durationMinutes' | 'from' | 'to'>): Occurrence[] {
  const out: Occurrence[] = [];
  for (let d = c.from; d <= c.to; d = addDays(d, 1)) {
    if (!c.weekdays.includes(isoWeekday(d))) continue;
    const starts = dayMs(d) + c.startMinute * 60_000 - IST_MS;
    out.push({date: d, starts, ends: starts + c.durationMinutes * 60_000});
  }
  return out;
}

async function loadBatch(db: Db, id: string) {
  const b = await db.prepare('SELECT b.id,b.code,b.mode,b.trainer_id,b.capacity,b.status FROM batches b WHERE b.id=?').bind(id).first<any>();
  if (!b) throw new Denied(404, 'Batch not found.');
  if (['completed', 'cancelled'].includes(b.status)) throw new Denied(409, 'This batch is closed.');
  if (!b.trainer_id) throw new Denied(409, 'Assign a trainer to the batch before building a timetable.');
  return b;
}
async function checkRoom(db: Db, b: any, roomId: string | null) {
  if (b.mode === 'online' || (b.mode === 'hybrid' && !roomId)) return null;   // a hybrid pattern without a room runs online
  const room = roomId ? await db.prepare('SELECT capacity,active FROM rooms WHERE id=?').bind(roomId).first<any>() : null;
  if (!room || !room.active) throw new Denied(400, 'Choose a room or lab for a classroom batch.');
  if (Number(room.capacity) < Number(b.capacity)) throw new Denied(409, `This room seats ${room.capacity}; the batch has a capacity of ${b.capacity}.`);
  return roomId;
}

type Plan = {usable: Occurrence[]; holidays: string[]; conflicts: Conflict[]};
async function plan(db: Db, c: Clean, trainerId: string, roomId: string | null, ignore: string[], skipDates: string[] = []): Promise<Plan> {
  const all = expand(c);
  if (!all.length) throw new Denied(400, 'No class falls on those weekdays in that date range.');
  if (all.length > MAX_OCCURRENCES) throw new Denied(400, `That would create ${all.length} classes; the limit is ${MAX_OCCURRENCES} at a time.`);
  const hol = new Set((await db.prepare('SELECT day FROM holidays WHERE day>=? AND day<=?').bind(c.from, c.to).all<{day: string}>()).results.map(r => r.day));
  const holidays = all.filter(o => hol.has(o.date)).map(o => o.date);
  const live = all.filter(o => !hol.has(o.date) && !skipDates.includes(o.date));
  const busy = live.length ? (await db.prepare("SELECT id,trainer_id,room_id,starts,ends FROM batch_sessions WHERE status<>'cancelled' AND ends>? AND starts<? AND (trainer_id=? OR (room_id IS NOT NULL AND room_id=?))")
    .bind(live[0].starts, live[live.length - 1].ends, trainerId, roomId).all<any>()).results.filter(r => !ignore.includes(r.id)) : [];
  const conflicts: Conflict[] = [];
  for (const o of live) for (const r of busy) if (r.starts < o.ends && r.ends > o.starts) conflicts.push({date: o.date, kind: r.trainer_id === trainerId ? 'trainer' : 'room'});
  const bad = new Set(conflicts.map(x => x.date));
  return {usable: live.filter(o => !bad.has(o.date)), holidays, conflicts};
}

const clashError = (e: any): never => {
  const m = String(e?.message || '');
  if (/trainer_no_overlap|room_no_overlap|one_class_per_rule_date/.test(m)) throw new Denied(409, 'A class was booked by someone else while this was being created. Please preview again.');
  throw e;
};

async function tellBatch(db: Db, b: any, ruleId: string, what: string, now: number) {
  const ids = (await db.prepare("SELECT student_id FROM batch_members WHERE batch_id=? AND status='active'").bind(b.id).all<{student_id: string}>()).results.map(r => r.student_id);
  await notify(db, [...ids, b.trainer_id], {kind: 'timetable.changed', title: `Class timetable ${what} for ${b.code}`, link: '/learn/home', dedupeKey: `timetable:${ruleId}:${what}`}, now);
}

const insertRule = (db: Db, id: string, batchId: string, c: Clean, roomId: string | null, actor: string, now: number) =>
  db.prepare('INSERT INTO timetable_rules(id,batch_id,weekdays,start_minute,duration_minutes,room_id,topic,effective_from,effective_to,created_by,created) VALUES(?,?,?,?,?,?,?,?,?,?,?)')
    .bind(id, batchId, JSON.stringify(c.weekdays), c.startMinute, c.durationMinutes, roomId, c.topic, c.from, c.to, actor, now);
const insertClass = (db: Db, ruleId: string, b: any, roomId: string | null, topic: string, o: Occurrence) =>
  db.prepare('INSERT INTO batch_sessions(id,batch_id,trainer_id,room_id,starts,ends,topic,rule_id,series_date) VALUES(?,?,?,?,?,?,?,?,?)').bind(crypto.randomUUID(), b.id, b.trainer_id, roomId, o.starts, o.ends, topic, ruleId, o.date);

/** Shows what would be created, skipped for holidays, and blocked by clashes. Writes nothing. */
export async function previewTimetable(db: Db, actor: Actor | null, batchId: string, p: Pattern, now = Date.now()) {
  await requirePermission(db, actor, 'batches.manage');
  const b = await loadBatch(db, batchId), c = clean(p, istDay(now)), roomId = await checkRoom(db, b, c.roomId);
  const r = await plan(db, c, b.trainer_id, roomId, []);
  return {classes: r.usable, skippedHolidays: r.holidays, conflicts: r.conflicts};
}

export async function createTimetable(db: Db, actor: Actor | null, batchId: string, p: Pattern, opts: {skipConflicts?: boolean} = {}, now = Date.now()) {
  await requirePermission(db, actor, 'batches.manage');
  const b = await loadBatch(db, batchId), c = clean(p, istDay(now)), roomId = await checkRoom(db, b, c.roomId);
  const r = await plan(db, c, b.trainer_id, roomId, []);
  if (r.conflicts.length && !opts.skipConflicts) throw Object.assign(new Denied(409, `${new Set(r.conflicts.map(x => x.date)).size} date(s) clash with existing classes. Nothing was created. Fix the clashes or choose to skip those dates.`), {conflicts: r.conflicts});
  if (!r.usable.length) throw new Denied(409, 'Every date was a holiday or clashed, so no class could be created.');
  const id = crypto.randomUUID();
  try { await db.batch([insertRule(db, id, b.id, c, roomId, actor!.id, now), ...r.usable.map(o => insertClass(db, id, b, roomId, c.topic, o))]); } catch (e) { clashError(e); }
  await audit(db, actor!, 'timetable-create', `${id}:${r.usable.length}`);
  await tellBatch(db, b, id, 'added', now);
  return {ruleId: id, created: r.usable.length, skippedHolidays: r.holidays, skippedConflicts: [...new Set(r.conflicts.map(x => x.date))]};
}

/** Future classes of a rule that may be replaced: still scheduled, never edited by hand, no attendance, from the given date on. */
async function replaceable(db: Db, ruleId: string, fromDate: string, now: number) {
  const rows = (await db.prepare(`SELECT s.id,s.series_date,s.status,s.modified,s.starts,(SELECT count(*)::int FROM attendance a WHERE a.session_id=s.id) AS marked
      FROM batch_sessions s WHERE s.rule_id=? AND s.series_date>=?`).bind(ruleId, fromDate).all<any>()).results;
  const ok = (r: any) => r.status === 'scheduled' && Number(r.modified) === 0 && Number(r.marked) === 0 && Number(r.starts) > now;
  return {remove: rows.filter(ok).map(r => r.id as string), keptDates: rows.filter(r => !ok(r)).map(r => r.series_date as string)};
}
async function loadRule(db: Db, id: string) {
  const r = await db.prepare("SELECT * FROM timetable_rules WHERE id=? AND status='active'").bind(id).first<any>();
  if (!r) throw new Denied(404, 'Timetable not found.');
  return r;
}
const delClasses = (db: Db, ids: string[]) => ids.map(id => db.prepare("DELETE FROM batch_sessions WHERE id=? AND status='scheduled'").bind(id));

/** "This and following": from fromDate on, replace the pattern. Earlier classes and any hand-edited or held class stay as they are. */
export async function changeTimetable(db: Db, actor: Actor | null, ruleId: string, fromDate: unknown, p: Omit<Pattern, 'from'> & {to?: unknown}, opts: {skipConflicts?: boolean} = {}, now = Date.now()) {
  await requirePermission(db, actor, 'batches.manage');
  const old = await loadRule(db, ruleId), b = await loadBatch(db, old.batch_id);
  if (!validDate(fromDate)) throw new Denied(400, 'Enter the date the change starts as YYYY-MM-DD.');
  const today = istDay(now);
  if (fromDate < today) throw new Denied(400, 'A change cannot start in the past.');
  if (fromDate < old.effective_from) throw new Denied(400, 'The change cannot start before the timetable does.');
  const c = clean({...p, from: fromDate, to: p.to ?? old.effective_to}, today), roomId = await checkRoom(db, b, c.roomId);
  const {remove, keptDates} = await replaceable(db, old.id, fromDate, now);
  const r = await plan(db, c, b.trainer_id, roomId, remove, keptDates);
  if (r.conflicts.length && !opts.skipConflicts) throw Object.assign(new Denied(409, `${new Set(r.conflicts.map(x => x.date)).size} date(s) clash with existing classes. Nothing was changed.`), {conflicts: r.conflicts});
  if (!r.usable.length) throw new Denied(409, 'Every date was a holiday or clashed, so the change would remove classes without replacing them.');
  const id = crypto.randomUUID();
  try {
    await db.batch([
      db.prepare("UPDATE timetable_rules SET status='superseded',effective_to=? WHERE id=? AND status='active'").bind(addDays(fromDate, -1), old.id),
      ...delClasses(db, remove), insertRule(db, id, b.id, c, roomId, actor!.id, now), ...r.usable.map(o => insertClass(db, id, b, roomId, c.topic, o)),
    ]);
  } catch (e) { clashError(e); }
  await audit(db, actor!, 'timetable-change', `${old.id}>${id}:${remove.length}->${r.usable.length}`);
  await tellBatch(db, b, id, 'updated', now);
  return {ruleId: id, removed: remove.length, created: r.usable.length, keptEditedClasses: keptDates, skippedHolidays: r.holidays, skippedConflicts: [...new Set(r.conflicts.map(x => x.date))]};
}

export async function endTimetable(db: Db, actor: Actor | null, ruleId: string, fromDate: unknown, now = Date.now()) {
  await requirePermission(db, actor, 'batches.manage');
  const old = await loadRule(db, ruleId), b = await loadBatch(db, old.batch_id);
  if (!validDate(fromDate) || fromDate < istDay(now)) throw new Denied(400, 'Enter a date from today onwards as YYYY-MM-DD.');
  if (fromDate < old.effective_from) throw new Denied(400, 'The timetable cannot end before it starts.');
  if (old.effective_to && fromDate > old.effective_to) throw new Denied(400, 'That date is after the timetable already ends.');
  const {remove, keptDates} = await replaceable(db, old.id, fromDate, now);
  await db.batch([db.prepare("UPDATE timetable_rules SET status='ended',effective_to=? WHERE id=? AND status='active'").bind(addDays(fromDate, -1), old.id), ...delClasses(db, remove)]);
  await audit(db, actor!, 'timetable-end', `${old.id}:${remove.length}`);
  await tellBatch(db, b, old.id, 'ended', now);
  return {removed: remove.length, keptEditedClasses: keptDates};
}

export async function listTimetables(db: Db, actor: Actor | null, batchId: string) {
  await requirePermission(db, actor, 'batches.manage');
  const rows = (await db.prepare(`SELECT r.*,(SELECT count(*)::int FROM batch_sessions s WHERE s.rule_id=r.id AND s.status<>'cancelled') AS classes,
      (SELECT name FROM rooms WHERE id=r.room_id) AS room FROM timetable_rules r WHERE r.batch_id=? ORDER BY r.effective_from DESC,r.created DESC`).bind(batchId).all<any>()).results;
  return rows.map(r => ({id: r.id, weekdays: JSON.parse(r.weekdays) as number[], startMinute: Number(r.start_minute), durationMinutes: Number(r.duration_minutes), room: r.room, topic: r.topic, from: r.effective_from, to: r.effective_to, status: r.status, classes: Number(r.classes)}));
}

/** Upcoming scheduled classes that now fall on a holiday (for example because a holiday was added later), for staff to move or cancel. */
export async function holidayConflicts(db: Db, actor: Actor | null, now = Date.now()) {
  await requirePermission(db, actor, 'batches.manage');
  const hol = new Set((await db.prepare('SELECT day FROM holidays').all<{day: string}>()).results.map(r => r.day));
  const rows = (await db.prepare("SELECT s.id,s.starts,b.code FROM batch_sessions s JOIN batches b ON b.id=s.batch_id WHERE s.status='scheduled' AND b.status IN ('planned','open','running') AND s.starts>? ORDER BY s.starts").bind(now).all<any>()).results;
  return rows.filter(r => hol.has(istDay(Number(r.starts)))).map(r => ({id: r.id, batch: r.code, starts: Number(r.starts), day: istDay(Number(r.starts))}));
}
