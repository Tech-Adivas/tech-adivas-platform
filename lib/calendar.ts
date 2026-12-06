import {createHash} from 'node:crypto';
import type {Db} from '@tech-adivas-tass/platform-kit/lib/db-types';
import {Denied, audit, type Actor} from '@tech-adivas-tass/platform-kit/lib/rbac';

/**
 * A private calendar feed (.ics) for a learner or a trainer: classes, quiz closing times and work due dates. The link contains a secret token that is
 * stored only as a hash; generating a new link replaces (revokes) the old one. Anyone who has the link can read the schedule, so it is shown once and
 * the person is told to keep it private. Cancelled classes stay in the feed as CANCELLED so calendar apps remove them.
 */
const sha = (t: string) => createHash('sha256').update(t).digest('hex');
const num = (v: unknown) => Number(v ?? 0);
const DAY = 86400_000;

export async function rotateCalendarToken(db: Db, actor: Actor | null, now = Date.now()) {
  if (!actor || !['learner', 'trainer'].includes(actor.role)) throw new Denied(403, 'The calendar feed is for learners and trainers.');
  const token = [...crypto.getRandomValues(new Uint8Array(24))].map(b => b.toString(16).padStart(2, '0')).join('');
  await db.prepare('INSERT INTO calendar_tokens(student_id,token_hash,created) VALUES(?,?,?) ON CONFLICT(student_id) DO UPDATE SET token_hash=EXCLUDED.token_hash,created=EXCLUDED.created').bind(actor.id, sha(token), now).run();
  await audit(db, actor, 'calendar-token-rotate', actor.id);
  return {token};
}
export async function revokeCalendarToken(db: Db, actor: Actor | null) {
  if (!actor) throw new Denied(403, 'Sign in to continue.');
  await db.prepare('DELETE FROM calendar_tokens WHERE student_id=?').bind(actor.id).run();
  await audit(db, actor, 'calendar-token-revoke', actor.id);
  return {ok: true};
}
export async function hasCalendarToken(db: Db, actor: Actor | null) {
  return !!actor && !!await db.prepare('SELECT 1 AS ok FROM calendar_tokens WHERE student_id=?').bind(actor.id).first();
}

const esc = (s: string) => s.replace(/\\/g, '\\\\').replace(/;/g, '\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
const utc = (ms: number) => new Date(ms).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
/** RFC 5545 line folding: no line longer than 75 octets; continuation lines start with a space. */
function fold(line: string) {
  const out: string[] = []; let cur = '', bytes = 0;
  for (const ch of line) { const n = Buffer.byteLength(ch); if (bytes + n > (out.length ? 74 : 75)) { out.push(cur); cur = ''; bytes = 0; } cur += ch; bytes += n; }
  out.push(cur); return out.join('\r\n ');
}
type Ev = {uid: string; start: number; end: number; summary: string; location?: string; description?: string; url?: string; cancelled?: boolean};
export function buildIcs(events: Ev[], name: string, now = Date.now()) {
  const L = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//ADIVAS School of Future Technologies//Schedule//EN', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', `X-WR-CALNAME:${esc(name)}`, 'X-WR-TIMEZONE:Asia/Kolkata', 'REFRESH-INTERVAL;VALUE=DURATION:PT1H', 'X-PUBLISHED-TTL:PT1H'];
  for (const e of events) L.push('BEGIN:VEVENT', `UID:${e.uid}@school.techadivas.com`, `DTSTAMP:${utc(now)}`, `DTSTART:${utc(e.start)}`, `DTEND:${utc(e.end)}`, `SUMMARY:${esc(e.summary)}`, ...(e.location ? [`LOCATION:${esc(e.location)}`] : []), ...(e.description ? [`DESCRIPTION:${esc(e.description)}`] : []), ...(e.url ? [`URL:${e.url}`] : []), `STATUS:${e.cancelled ? 'CANCELLED' : 'CONFIRMED'}`, 'END:VEVENT');
  L.push('END:VCALENDAR');
  return L.map(fold).join('\r\n') + '\r\n';
}

/** The feed for a token, or null when the token is unknown (the route answers 404 either way). */
export async function calendarFeed(db: Db, token: string, now = Date.now()) {
  if (!/^[0-9a-f]{48}$/.test(token)) return null;
  const who = await db.prepare("SELECT s.id,s.name,s.role FROM calendar_tokens t JOIN students s ON s.id=t.student_id WHERE t.token_hash=? AND s.active=1").bind(sha(token)).first<{id: string; name: string; role: string}>();
  if (!who) return null;
  const from = now - 7 * DAY, to = now + 120 * DAY, ev: Ev[] = [];
  const sessions = (await db.prepare(`SELECT s.id,s.starts,s.ends,s.topic,s.status,s.cancel_reason,coalesce(s.meeting_url,b.default_meeting_url) AS url,b.code,b.mode,c.title,r.name AS room FROM batch_sessions s JOIN batches b ON b.id=s.batch_id JOIN courses c ON c.id=b.course_id LEFT JOIN rooms r ON r.id=s.room_id
      WHERE s.starts>=? AND s.starts<=? AND ${who.role === 'trainer' ? 's.trainer_id=?' : "EXISTS (SELECT 1 FROM batch_members m WHERE m.batch_id=s.batch_id AND m.student_id=? AND m.status='active')"} ORDER BY s.starts`).bind(from, to, who.id).all<any>()).results;
  for (const s of sessions) ev.push({uid: 'class-' + s.id, start: num(s.starts), end: num(s.ends), summary: `${s.title}${s.topic ? ': ' + s.topic : ''}`, location: s.mode === 'online' ? 'Online' : s.room || 'Class', description: `Batch ${s.code}${s.status === 'cancelled' && s.cancel_reason ? '. Cancelled: ' + s.cancel_reason : ''}`, cancelled: s.status === 'cancelled', ...(s.url && s.status !== 'cancelled' ? {url: String(s.url)} : {})});
  if (who.role === 'learner') {
    const quizzes = (await db.prepare(`SELECT a.id,a.closes,q.title FROM quiz_assignments a JOIN quizzes q ON q.id=a.quiz_id WHERE a.status='active' AND a.closes>? AND a.closes<=? AND EXISTS (SELECT 1 FROM batch_members m WHERE m.batch_id=a.batch_id AND m.student_id=? AND m.status='active')
        AND NOT EXISTS (SELECT 1 FROM quiz_attempts t WHERE t.quiz_id=a.quiz_id AND t.student_id=? AND t.status='submitted')`).bind(from, to, who.id, who.id).all<any>()).results;
    for (const a of quizzes) ev.push({uid: 'quiz-' + a.id, start: num(a.closes) - 30 * 60_000, end: num(a.closes), summary: `Quiz closes: ${a.title}`, description: 'Open the Quizzes page to take it.'});
    const work = (await db.prepare(`SELECT i.id,i.title,i.due FROM work_items i WHERE i.status='open' AND i.due>? AND i.due<=? AND EXISTS (SELECT 1 FROM enrolments e WHERE e.student_id=? AND e.course_id=i.course_id AND e.active=1)
        AND (i.batch_id IS NULL OR EXISTS (SELECT 1 FROM batch_members m WHERE m.batch_id=i.batch_id AND m.student_id=? AND m.status='active')) AND NOT EXISTS (SELECT 1 FROM work_submissions s WHERE s.item_id=i.id AND s.student_id=? AND s.status IN ('submitted','reviewed'))`).bind(from, to, who.id, who.id, who.id).all<any>()).results;
    for (const w of work) ev.push({uid: 'work-' + w.id, start: num(w.due) - 30 * 60_000, end: num(w.due), summary: `Work due: ${w.title}`, description: 'Open My work to submit it.'});
  }
  return {ics: buildIcs(ev, who.role === 'trainer' ? 'ADIVAS: my classes' : 'ADIVAS: my classes and deadlines', now), events: ev.length};
}
