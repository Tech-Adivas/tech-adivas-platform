import {createSign} from 'node:crypto';
import type {Db} from '@tech-adivas-tass/platform-kit/lib/db-types';
import {Denied, audit, can, requirePermission, type Actor} from '@tech-adivas-tass/platform-kit/lib/rbac';
import {Invalid} from '@tech-adivas-tass/platform-kit/lib/invalid';

/**
 * Live sessions, option A: a scheduled class (batch_sessions) gets a Google Meet link created through the Google Calendar API on the institute's Workspace account;
 * learners join through the existing time-windowed Join (lib/online.ts), which also records attendance; afterwards the Drive recording is attached to the class's
 * module as a module video (source 'drive'), and goes through the normal draft -> review -> publish flow of lib/video.ts (enrolment and week release apply).
 * - Credentials come only from the environment (Secret Manager mounts them as env vars): LIVE_GOOGLE_SA_JSON (a service account key, JSON) with domain-wide delegation,
 *   impersonating LIVE_GOOGLE_SUBJECT (default admin@techadivas.com). Nothing is in code. See docs/adivas/50-LIVE-SESSIONS.md.
 * - With no credentials outside production the offline stub is used (fake meet.google.com codes, fake recordings), so tests and local demos need no network.
 *   In production, with no credentials, scheduling is refused with a clear message: a fake link is never handed to learners.
 */
export const DEFAULT_SUBJECT = 'admin@techadivas.com';
export const SCOPES = ['https://www.googleapis.com/auth/calendar.events', 'https://www.googleapis.com/auth/drive.readonly'];
export type Fetch = (url: string, init?: {method?: string; headers?: Record<string, string>; body?: string; signal?: AbortSignal}) => Promise<{ok: boolean; status: number; json(): Promise<any>; text(): Promise<string>}>;
export type Config = {mode: 'live' | 'stub' | 'off'; subject: string; calendarId: string; key: {client_email: string; private_key: string; token_uri: string} | null};

export function config(env: Record<string, string | undefined> = process.env): Config {
  const subject = (env.LIVE_GOOGLE_SUBJECT || DEFAULT_SUBJECT).trim().toLowerCase(), calendarId = (env.LIVE_GOOGLE_CALENDAR_ID || 'primary').trim();
  let key: Config['key'] = null;
  try { const j = env.LIVE_GOOGLE_SA_JSON ? JSON.parse(env.LIVE_GOOGLE_SA_JSON) : null; if (j && typeof j.client_email === 'string' && typeof j.private_key === 'string') key = {client_email: j.client_email, private_key: j.private_key, token_uri: typeof j.token_uri === 'string' && j.token_uri.startsWith('https://') ? j.token_uri : 'https://oauth2.googleapis.com/token'}; } catch { key = null; }
  if (key) return {mode: 'live', subject, calendarId, key};
  return {mode: env.NODE_ENV === 'production' ? 'off' : 'stub', subject, calendarId, key: null};
}

// ---- Google client -------------------------------------------------------------------------------------------------------------
export type Created = {eventId: string; meetUrl: string; code: string};
export type DriveFile = {id: string; name: string; created: number; mimeType: string};
export interface Client {
  createMeeting(i: {summary: string; description: string; start: number; end: number; requestId: string}): Promise<Created>;
  deleteMeeting(eventId: string): Promise<void>;
  findRecordings(i: {namePrefix: string; after: number}): Promise<DriveFile[]>;
  getFile(id: string): Promise<DriveFile | null>;
}
const b64 = (s: string | Buffer) => Buffer.from(s).toString('base64url');
const MEET = /^https:\/\/meet\.google\.com\/([a-z]{3}-[a-z]{4}-[a-z]{3})$/;
const q = (s: string) => s.replace(/\\/g, '\\\\').replace(/'/g, "\\'");

export function liveClient(cfg: Config = config(), f: Fetch = fetch as unknown as Fetch, now = () => Date.now()): Client {
  if (cfg.mode === 'off' || (cfg.mode === 'live' && !cfg.key)) throw new Denied(503, 'Google Meet scheduling is not set up yet. Ask the administrator to finish the setup in docs/adivas/50-LIVE-SESSIONS.md, or paste a meeting link by hand.');
  if (cfg.mode === 'stub') return stubClient();
  const key = cfg.key!; let token: {v: string; exp: number} | null = null;
  const req = async (url: string, init: Parameters<Fetch>[1] = {}) => {
    const c = new AbortController(), t = setTimeout(() => c.abort(), 10_000);
    try { return await f(url, {...init, signal: c.signal}); } catch { throw new Denied(503, 'Google could not be reached. Try again in a minute.'); } finally { clearTimeout(t); }
  };
  async function bearer() {
    if (token && token.exp > now() + 60_000) return token.v;
    const iat = Math.floor(now() / 1000), head = b64(JSON.stringify({alg: 'RS256', typ: 'JWT'})), claim = b64(JSON.stringify({iss: key.client_email, sub: cfg.subject, scope: SCOPES.join(' '), aud: key.token_uri, iat, exp: iat + 3600}));
    const sig = createSign('RSA-SHA256').update(head + '.' + claim).sign(key.private_key, 'base64url');
    const r = await req(key.token_uri, {method: 'POST', headers: {'Content-Type': 'application/x-www-form-urlencoded'}, body: 'grant_type=' + encodeURIComponent('urn:ietf:params:oauth:grant-type:jwt-bearer') + '&assertion=' + head + '.' + claim + '.' + sig});
    const j = r.ok ? await r.json() : null;
    if (!j || typeof j.access_token !== 'string') throw new Denied(503, 'Google refused the institute\'s service account. Check the delegation setup in docs/adivas/50-LIVE-SESSIONS.md.');
    token = {v: j.access_token, exp: now() + Math.max(60, Number(j.expires_in) || 3600) * 1000 - 30_000};
    return token.v;
  }
  const call = async (url: string, init: Parameters<Fetch>[1] = {}) => req(url, {...init, headers: {...init.headers, Authorization: 'Bearer ' + await bearer(), 'Content-Type': 'application/json'}});
  const cal = 'https://www.googleapis.com/calendar/v3/calendars/' + encodeURIComponent(cfg.calendarId) + '/events';
  const file = (x: any): DriveFile => ({id: String(x.id), name: String(x.name ?? ''), created: Date.parse(x.createdTime) || 0, mimeType: String(x.mimeType ?? '')});
  return {
    async createMeeting(i) {
      const tz = {timeZone: 'Asia/Kolkata'};
      const r = await call(cal + '?conferenceDataVersion=1&sendUpdates=none', {method: 'POST', body: JSON.stringify({summary: i.summary, description: i.description, start: {dateTime: new Date(i.start).toISOString(), ...tz}, end: {dateTime: new Date(i.end).toISOString(), ...tz},
        conferenceData: {createRequest: {requestId: i.requestId, conferenceSolutionKey: {type: 'hangoutsMeet'}}}, guestsCanModify: false, reminders: {useDefault: false}})});
      const j = r.ok ? await r.json() : null, url = typeof j?.hangoutLink === 'string' ? j.hangoutLink : '', m = MEET.exec(url);
      if (!j || typeof j.id !== 'string' || !m) throw new Denied(503, r.status === 403 ? 'Google refused to create the meeting. Check that the Calendar API is enabled and delegation covers the calendar scope.' : 'Google did not return a Meet link. Try again, or paste a link by hand.');
      return {eventId: j.id, meetUrl: url, code: m[1]};
    },
    async deleteMeeting(eventId) { const r = await call(cal + '/' + encodeURIComponent(eventId) + '?sendUpdates=none', {method: 'DELETE'}); if (!r.ok && r.status !== 404 && r.status !== 410) throw new Denied(503, 'Google could not remove the calendar event.'); },
    async findRecordings(i) {
      const query = `mimeType contains 'video/' and trashed=false and name contains '${q(i.namePrefix)}' and createdTime > '${new Date(i.after).toISOString()}'`;
      const r = await call('https://www.googleapis.com/drive/v3/files?pageSize=20&orderBy=createdTime&fields=files(id,name,createdTime,mimeType)&q=' + encodeURIComponent(query));
      const j = r.ok ? await r.json() : null;
      if (!j || !Array.isArray(j.files)) throw new Denied(503, 'Google Drive could not be searched. Check that the Drive API is enabled and delegation covers the drive scope.');
      return j.files.map(file);
    },
    async getFile(id) {
      const r = await call('https://www.googleapis.com/drive/v3/files/' + encodeURIComponent(id) + '?fields=id,name,createdTime,mimeType,trashed');
      if (r.status === 404 || r.status === 403) return null;
      const j = r.ok ? await r.json() : null;
      if (!j) throw new Denied(503, 'Google Drive could not be reached.');
      return j.trashed ? null : file(j);
    },
  };
}

/** Offline stand-in: deterministic fake codes and one fake recording per meeting name. Never used in production. */
export function stubClient(): Client & {stub: true} {
  const events = new Map<string, {summary: string; start: number}>();
  const letters = (seed: string, n: number) => { let h = 0; for (const c of seed) h = (h * 31 + c.charCodeAt(0)) >>> 0; let s = ''; for (let k = 0; k < n; k++) { h = (h * 1103515245 + 12345) >>> 0; s += String.fromCharCode(97 + (h >>> 16) % 26); } return s; };
  return {
    stub: true as const,
    async createMeeting(i) { const code = `${letters(i.requestId + 'a', 3)}-${letters(i.requestId + 'b', 4)}-${letters(i.requestId + 'c', 3)}`; const eventId = 'stub' + letters(i.requestId, 12); events.set(eventId, {summary: i.summary, start: i.start}); return {eventId, meetUrl: 'https://meet.google.com/' + code, code}; },
    async deleteMeeting(eventId) { events.delete(eventId); },
    async findRecordings(i) { return [{id: 'stubrec' + letters(i.namePrefix, 20), name: i.namePrefix + ' - Recording', created: i.after + 3_600_000, mimeType: 'video/mp4'}]; },   // stateless, so it works across requests
    async getFile(id) { return /^stubrec[a-z]{20}$/.test(id) ? {id, name: 'Stub recording', created: 0, mimeType: 'video/mp4'} : null; },
  };
}

/** A Drive file id from a pasted Drive link or a bare id; null when it is neither. */
export function parseDriveId(input: unknown): string | null {
  if (typeof input !== 'string') return null;
  const s = input.trim();
  if (/^[A-Za-z0-9_-]{10,100}$/.test(s)) return s;
  let u: URL; try { u = new URL(s); } catch { return null; }
  if (u.protocol !== 'https:' || u.username || u.password || u.hostname !== 'drive.google.com') return null;
  const m = /^\/file\/d\/([A-Za-z0-9_-]{10,100})(?:\/(?:view|preview))?\/?$/.exec(u.pathname) || (u.pathname === '/open' ? [null, u.searchParams.get('id') || ''] : null);
  return m && /^[A-Za-z0-9_-]{10,100}$/.test(m[1] || '') ? m[1]! : null;
}
export const drivePreviewUrl = (id: string) => 'https://drive.google.com/file/d/' + id + '/preview';

// ---- sessions ------------------------------------------------------------------------------------------------------------------
type S = {id: string; batch_id: string; trainer_id: string; starts: number; ends: number; status: string; topic: string; module_week: number | null; meeting_url: string | null; meet_event_id: string | null; code: string; course_id: string; weeks: number; course_title: string};
async function ownSession(db: Db, actor: Actor | null, sessionId: unknown, permission: 'attendance.mark' | 'videos.write'): Promise<S> {
  await requirePermission(db, actor, permission);
  const s = typeof sessionId === 'string' && sessionId.length <= 80 ? await db.prepare('SELECT s.id,s.batch_id,s.trainer_id,s.starts,s.ends,s.status,s.topic,s.module_week,s.meeting_url,s.meet_event_id,b.code,b.course_id,c.weeks,c.title AS course_title FROM batch_sessions s JOIN batches b ON b.id=s.batch_id JOIN courses c ON c.id=b.course_id WHERE s.id=?').bind(sessionId).first<S>() : null;
  if (!s || (actor!.role === 'trainer' && s.trainer_id !== actor!.id)) throw new Denied(404, 'Class not found.');
  return s;
}
const week = (v: unknown, weeks: number) => { const n = Number(v); if (!Number.isInteger(n) || n < 1 || n > weeks) throw new Invalid({week: `Choose a week from 1 to ${weeks}.`}); return n; };
const title = (s: S) => `ADIVAS ${s.code} - ${(s.topic || s.course_title).replace(/\s+/g, ' ').trim().slice(0, 100)}`;

/** Creates the Meet link for one class and stores it as the class's meeting link. Needs the batch's trainer, the academic head or an administrator. */
export async function scheduleMeet(db: Db, actor: Actor | null, i: {sessionId: unknown; week?: unknown; replace?: unknown}, client?: Client, now = Date.now()) {
  const s = await ownSession(db, actor, i.sessionId, 'attendance.mark');
  if (s.status === 'cancelled') throw new Denied(409, 'This class was cancelled.');
  if (s.ends < now) throw new Denied(409, 'This class has already ended.');
  if ((s.meeting_url || s.meet_event_id) && i.replace !== true) throw new Denied(409, 'This class already has a meeting link. Confirm to replace it with a new Google Meet link.');
  const w = i.week === undefined || i.week === null || i.week === '' ? s.module_week : week(i.week, s.weeks);
  const c = client ?? liveClient();
  const made = await c.createMeeting({summary: title(s), description: `ADIVAS live class for ${s.course_title}. Join from your learner portal.`, start: s.starts, end: s.ends, requestId: s.id + ':' + now});
  if (s.meet_event_id) await c.deleteMeeting(s.meet_event_id).catch(() => undefined);
  await db.prepare('UPDATE batch_sessions SET meeting_url=?,meet_event_id=?,meet_code=?,meet_source=?,meet_created_by=?,meet_created=?,module_week=? WHERE id=?')
    .bind(made.meetUrl, made.eventId, made.code, cfgSource(c), actor!.id, now, w, s.id).run();
  await audit(db, actor!, 'live-meet-create', s.id, {batch: s.code, week: w, replaced: !!s.meet_event_id});
  return {ok: true, code: made.code, week: w};
}
const cfgSource = (c: Client) => ((c as any).stub ? 'stub' : 'calendar');

/** Removes the Meet link and its calendar event (for example when a class is cancelled). The class keeps no link, so Join is closed. */
export async function removeMeet(db: Db, actor: Actor | null, sessionId: unknown, client?: Client) {
  const s = await ownSession(db, actor, sessionId, 'attendance.mark');
  if (!s.meet_event_id) throw new Denied(409, 'This class has no Google Meet link made here.');
  await (client ?? liveClient()).deleteMeeting(s.meet_event_id);
  await db.prepare('UPDATE batch_sessions SET meeting_url=NULL,meet_event_id=NULL,meet_code=NULL,meet_source=NULL WHERE id=?').bind(s.id).run();
  await audit(db, actor!, 'live-meet-remove', s.id, {batch: s.code});
  return {ok: true};
}

/** Recordings Google saved for this class (Drive "Meet Recordings"), found by the class's meeting name; staff pick one to attach. */
export async function recordingCandidates(db: Db, actor: Actor | null, sessionId: unknown, client?: Client) {
  const s = await ownSession(db, actor, sessionId, 'videos.write');
  const files = await (client ?? liveClient()).findRecordings({namePrefix: title(s), after: s.starts - 3_600_000});
  return {files: files.map(f => ({id: f.id, name: f.name, created: f.created}))};
}

/** Attaches a recording to the class's module as a draft module video (it still needs review and publishing, like every video). The file is checked through Drive first. */
export async function attachRecording(db: Db, actor: Actor | null, i: {sessionId: unknown; file: unknown; title?: unknown; week?: unknown}, client?: Client, now = Date.now()) {
  const s = await ownSession(db, actor, i.sessionId, 'videos.write');
  if (actor!.role === 'trainer' && !await db.prepare('SELECT 1 AS ok FROM teaching WHERE staff_id=? AND course_id=?').bind(actor!.id, s.course_id).first()) throw new Denied(403, 'This course is outside your assignment.');
  const id = parseDriveId(i.file);
  if (!id) throw new Invalid({file: 'Choose a recording from the list, or paste its Google Drive link.'});
  const w = i.week === undefined || i.week === null || i.week === '' ? s.module_week : week(i.week, s.weeks);
  if (!w) throw new Invalid({week: 'Choose the week (module) this recording belongs to.'});
  const f = await (client ?? liveClient()).getFile(id);
  if (!f) throw new Invalid({file: 'Drive has no such file for the institute account. Check the link, and that the file is in the institute\'s Drive.'});
  if (!f.mimeType.startsWith('video/')) throw new Invalid({file: 'This file is not a video.'});
  if (await db.prepare("SELECT 1 AS ok FROM module_videos WHERE course_id=? AND week=? AND source='drive' AND source_ref=? AND status<>'retired'").bind(s.course_id, w, id).first()) throw new Denied(409, 'This recording is already attached to this week.');
  const name = (typeof i.title === 'string' && i.title.trim() ? i.title.trim() : `Live class: ${s.topic || s.course_title}`).replace(/\s+/g, ' ').slice(0, 150);
  if (name.length < 3) throw new Invalid({title: 'Give the recording a title of at least 3 characters.'});
  const pos = ((await db.prepare("SELECT COALESCE(MAX(position),0) AS n FROM module_videos WHERE course_id=? AND week=? AND status<>'retired'").bind(s.course_id, w).first<{n: number}>())?.n ?? 0) + 1;
  const vid = crypto.randomUUID();
  await db.prepare("INSERT INTO module_videos(id,course_id,week,module,title,description,source,source_ref,position,status,author_name,channel_check,created_by,created,updated,session_id) VALUES(?,?,?,'',?,?,'drive',?,?,'draft','Google Drive','matched',?,?,?,?)")
    .bind(vid, s.course_id, w, name, `Recording of the live class on ${new Date(s.starts).toLocaleDateString('en-IN', {timeZone: 'Asia/Kolkata'})}.`, id, pos, actor!.id, now, now, s.id).run();
  await audit(db, actor!, 'video-create', vid, {course: s.course_id, week: w, source: 'drive', ref: id, session: s.id});
  await audit(db, actor!, 'live-recording-attach', s.id, {video: vid, week: w});
  return {id: vid, week: w};
}

/** Who joined a class and when, for the trainer and academics (the join click itself is the attendance hint; the trainer's mark still wins). */
export async function sessionJoins(db: Db, actor: Actor | null, sessionId: unknown) {
  const s = await ownSession(db, actor, sessionId, 'attendance.mark');
  return {joins: (await db.prepare('SELECT j.first_joined,j.clicks,st.name FROM session_joins j JOIN students st ON st.id=j.student_id WHERE j.session_id=? ORDER BY j.first_joined').bind(s.id).all<{first_joined: number; clicks: number; name: string}>()).results, canRecord: await can(db, actor, 'videos.write')};
}
