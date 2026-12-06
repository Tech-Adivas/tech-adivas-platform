import type {Db} from '@tech-adivas-tass/platform-kit/lib/db-types';
import {Denied, audit, can, requirePermission, type Actor} from '@tech-adivas-tass/platform-kit/lib/rbac';

/**
 * Online classes with paste-in meeting links. A trainer sets a default link for the batch (used by every class) and may override it per class; after class
 * the trainer adds a recording link and notes. A learner reaches the link only through "Join", which opens 15 minutes before the class and stays open until
 * 30 minutes after it ends, and records that they clicked. A Join click is a hint for the trainer when marking attendance, not proof that anyone attended.
 */
export const JOIN_EARLY_MS = 15 * 60_000, JOIN_LATE_MS = 30 * 60_000;
const num = (v: unknown) => Number(v ?? 0);

/** An https link without embedded credentials. Any meeting tool is allowed (Meet, Zoom, Teams...); learners are shown the host before they click. */
export function cleanUrl(v: unknown, what: string): string | null {
  const raw = typeof v === 'string' ? v.trim() : '';
  if (!raw) return null;
  if (raw.length > 500) throw new Denied(400, `The ${what} link is too long.`);
  let u: URL; try { u = new URL(raw); } catch { throw new Denied(400, `Enter the ${what} as a full link starting with https://`); }
  if (u.protocol !== 'https:' || u.username || u.password) throw new Denied(400, `The ${what} link must start with https:// and contain no sign-in details.`);
  return u.toString();
}
export const hostOf = (url: string | null | undefined) => { try { return url ? new URL(url).host : ''; } catch { return ''; } };

/** What a learner is told about joining a class, without ever exposing the link itself. */
export function joinState(s: {starts: unknown; ends: unknown; mode?: unknown; has_link?: unknown}, now = Date.now()) {
  const starts = num(s.starts), ends = num(s.ends), has = !!(s.has_link === true || num(s.has_link) > 0 || s.has_link === 't');
  return {online: s.mode === 'online' || has, has_link: has, join_open: has && now >= starts - JOIN_EARLY_MS && now <= ends + JOIN_LATE_MS, join_opens_at: has ? starts - JOIN_EARLY_MS : null};
}

async function ownSession(db: Db, actor: Actor | null, sessionId: string) {
  await requirePermission(db, actor, 'attendance.mark');
  const s = await db.prepare('SELECT s.id,s.batch_id,s.status,b.trainer_id FROM batch_sessions s JOIN batches b ON b.id=s.batch_id WHERE s.id=?').bind(sessionId).first<any>();
  if (!s || (actor!.role === 'trainer' && s.trainer_id !== actor!.id)) throw new Denied(404, 'Class not found.');
  return s;
}

/** Sets one class's own link, recording link and notes (an empty field clears it). Only the batch's trainer, the academic head and administrators. */
export async function setSessionOnline(db: Db, actor: Actor | null, sessionId: string, input: {meetingUrl?: unknown; recordingUrl?: unknown; notes?: unknown}) {
  const s = await ownSession(db, actor, sessionId);
  const sets: string[] = [], vals: unknown[] = [];
  if (input.meetingUrl !== undefined) { sets.push('meeting_url=?'); vals.push(cleanUrl(input.meetingUrl, 'meeting')); }
  if (input.recordingUrl !== undefined) { sets.push('recording_url=?'); vals.push(cleanUrl(input.recordingUrl, 'recording')); }
  if (input.notes !== undefined) { const n = typeof input.notes === 'string' ? input.notes.trim() : ''; if (n.length > 3000) throw new Denied(400, 'Class notes can be up to 3000 characters.'); sets.push('class_notes=?'); vals.push(n || null); }
  if (!sets.length) throw new Denied(400, 'Nothing to change.');
  if (s.status === 'cancelled') throw new Denied(409, 'This class was cancelled.');
  await db.prepare(`UPDATE batch_sessions SET ${sets.join(',')} WHERE id=?`).bind(...vals, sessionId).run();
  await audit(db, actor!, 'class-online-update', sessionId, {fields: sets.map(x => x.split('=')[0])});
  return {ok: true};
}

/** The link every class of the batch uses unless it has its own. */
export async function setBatchMeeting(db: Db, actor: Actor | null, batchId: string, url: unknown) {
  await requirePermission(db, actor, 'attendance.mark');
  const b = await db.prepare('SELECT id,trainer_id,status FROM batches WHERE id=?').bind(batchId).first<any>();
  if (!b || (actor!.role === 'trainer' && b.trainer_id !== actor!.id)) throw new Denied(404, 'Batch not found.');
  if (['completed', 'cancelled'].includes(b.status)) throw new Denied(409, 'This batch is closed.');
  await db.prepare('UPDATE batches SET default_meeting_url=? WHERE id=?').bind(cleanUrl(url, 'meeting'), batchId).run();
  await audit(db, actor!, 'batch-meeting-update', batchId);
  return {ok: true};
}

/**
 * "Join": returns the link when the window is open and the caller belongs to the class. A learner's click is recorded; a trainer or administrator opening it
 * (to start the class) is not. The link is never part of any list, so it cannot be copied out of a page before the class.
 */
export async function joinSession(db: Db, actor: Actor | null, sessionId: string, now = Date.now()) {
  if (!actor) throw new Denied(403, 'Sign in to continue.');
  const s = await db.prepare(`SELECT s.id,s.batch_id,s.starts,s.ends,s.status,s.trainer_id,s.meet_source,coalesce(s.meeting_url,b.default_meeting_url) AS url FROM batch_sessions s JOIN batches b ON b.id=s.batch_id WHERE s.id=?`).bind(sessionId).first<any>();
  if (!s) throw new Denied(404, 'Class not found.');
  const learner = actor.role === 'learner';
  if (learner) {
    if (!await db.prepare("SELECT 1 AS ok FROM batch_members WHERE batch_id=? AND student_id=? AND status='active'").bind(s.batch_id, actor.id).first()) throw new Denied(404, 'Class not found.');
  } else if (!(await can(db, actor, 'attendance.mark')) || (actor.role === 'trainer' && s.trainer_id !== actor.id)) throw new Denied(404, 'Class not found.');
  if (s.status === 'cancelled') throw new Denied(409, 'This class was cancelled.');
  if (!s.url) throw new Denied(409, 'Your trainer has not added the meeting link yet. Check back shortly or ask your trainer.');
  const starts = num(s.starts), ends = num(s.ends);
  if (learner && now < starts - JOIN_EARLY_MS) throw new Denied(409, `Joining opens 15 minutes before the class (${new Date(starts - JOIN_EARLY_MS).toLocaleTimeString('en-IN', {timeZone: 'Asia/Kolkata', hour: 'numeric', minute: '2-digit'})}).`);
  if (learner && now > ends + JOIN_LATE_MS) throw new Denied(409, 'This class has ended.');
  if (learner) await db.prepare('INSERT INTO session_joins(session_id,student_id,first_joined,last_joined,clicks) VALUES(?,?,?,?,1) ON CONFLICT(session_id,student_id) DO UPDATE SET last_joined=EXCLUDED.last_joined,clicks=session_joins.clicks+1').bind(sessionId, actor.id, now, now).run();
  // Classes made with a Google Meet link (lib/live-meet.ts) also record attendance on the first join: present, or late after the first 10 minutes. A trainer's own mark is never overwritten.
  if (learner && s.meet_source) await db.prepare("INSERT INTO attendance(session_id,student_id,status,marked_by,marked_at,source,time_in) VALUES(?,?,?,?,?,'join',?) ON CONFLICT(session_id,student_id) DO UPDATE SET time_in=COALESCE(attendance.time_in,EXCLUDED.time_in) WHERE attendance.status IN ('present','late')").bind(sessionId, actor.id, now > starts + 600_000 ? 'late' : 'present', actor.id, now, now).run();
  return {url: s.url as string, host: hostOf(s.url)};
}
