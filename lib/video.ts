import * as V from '@tech-adivas-tass/platform-kit/lib/validate';
import type {Db} from '@tech-adivas-tass/platform-kit/lib/db-types';
import {Denied, audit, requirePermission, type Actor, type Permission} from '@tech-adivas-tass/platform-kit/lib/rbac';
import {assertValid, Invalid} from '@tech-adivas-tass/platform-kit/lib/invalid';
import {reachedWeek} from './learning';

/**
 * Module videos, phase 0: videos on the institute's own YouTube channel (unlisted), shown inside the signed-in learner portal.
 * - `source` ('youtube' | 'hosted' | 'external') and `source_ref` keep the learner screens independent of the host; only YouTube is implemented now.
 * - Staff paste a link or id. It is reduced to the 11-character id, and checked with YouTube's public oEmbed endpoint (the video exists, can be embedded, and
 *   belongs to the configured channel). The pasted link itself is never stored, and learners never receive a link, only the id the player needs.
 * - Lifecycle: draft -> in_review -> published -> retired. Publishing needs the academic head or super administrator and a person other than the creator
 *   (also a database constraint). Editing a published video takes it back to draft.
 * - Learners see only published videos of a week that has opened for them (the same rule as the weekly plan: lib/learning.ts reachedWeek), for a course they are enrolled in.
 * - Watch progress is clamped, never goes backwards at its furthest point, is rate limited, and counts a video complete at 90 percent of its length.
 */
export const COMPLETE_AT = 0.9;
export const MAX_SECONDS = 86_400;
export const PROGRESS_LIMIT = {max: 40, windowMs: 60_000};
export const STATUSES = ['draft', 'in_review', 'published', 'retired'] as const;
export type VideoStatus = typeof STATUSES[number];
export const SOURCES = ['youtube', 'hosted', 'external'] as const;
export type Fetch = (url: string, init?: {signal?: AbortSignal; redirect?: 'follow' | 'error' | 'manual'; headers?: Record<string, string>}) => Promise<{ok: boolean; status: number; json(): Promise<any>; text(): Promise<string>}>;

// ---- link parsing --------------------------------------------------------------------------------------------------------------
const ID = /^[A-Za-z0-9_-]{11}$/;
const HOSTS = new Set(['youtube.com', 'www.youtube.com', 'm.youtube.com', 'youtu.be', 'www.youtube-nocookie.com', 'youtube-nocookie.com']);
// eslint-disable-next-line no-control-regex
const BAD = /[\u0000-\u001F\u007F\s\\<>"'`]/;

/** Reduces a pasted YouTube link (watch, youtu.be, embed, shorts, live) or a bare id to the 11-character id, or null. Anything odd is refused rather than guessed at. */
export function parseYouTubeId(input: unknown): string | null {
  if (typeof input !== 'string') return null;
  const s = input.replace(/^ +| +$/g, '');
  if (!s || s.length > 300) return null;
  if (ID.test(s)) return s;
  if (BAD.test(s)) return null;
  let u: URL;
  try { u = new URL(/^[a-z][a-z0-9+.-]*:/i.test(s) ? s : 'https://' + s); } catch { return null; }
  if (u.protocol !== 'https:' && u.protocol !== 'http:') return null;
  if (u.username || u.password || (u.port && u.port !== '443' && u.port !== '80')) return null;
  const host = u.hostname.toLowerCase();
  if (!HOSTS.has(host)) return null;
  let id: string | null = null;
  const parts = u.pathname.split('/').filter(Boolean);
  if (host === 'youtu.be') id = parts.length === 1 ? parts[0] : null;
  else if (parts[0] === 'watch' && parts.length === 1) id = u.searchParams.get('v');
  else if (['embed', 'shorts', 'live', 'v'].includes(parts[0]) && parts.length === 2) id = parts[1];
  return id && ID.test(id) ? id : null;
}
/** The link built only from a validated id; the only address the server ever asks YouTube about. */
export const watchUrl = (id: string) => 'https://www.youtube.com/watch?v=' + id;

// ---- channel check (oEmbed) ----------------------------------------------------------------------------------------------------
export type Config = {channelId: string; handle: string; channelName: string; stub: string};
export const DEFAULT_CHANNEL_ID = 'UC9SuuFH44KEA_O69dwAQggQ';
export function config(env: Record<string, string | undefined> = process.env): Config {
  const id = (env.YOUTUBE_CHANNEL_ID || '').trim();
  return {channelId: /^UC[A-Za-z0-9_-]{22}$/.test(id) ? id : DEFAULT_CHANNEL_ID, handle: (env.YOUTUBE_CHANNEL_HANDLE || '').trim().replace(/^@/, '').toLowerCase(), channelName: (env.YOUTUBE_CHANNEL_NAME || '').trim().toLowerCase(),
    stub: env.NODE_ENV === 'production' ? '' : (env.VIDEO_OEMBED_STUB || '').trim()};   // the test hook is ignored in production
}
export type OEmbed = {status: 'ok'; title: string; authorName: string; authorUrl: string; thumbnail: string} | {status: 'not_found' | 'not_embeddable' | 'unreachable'};
const clip = (v: unknown, n: number) => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, n) : '');
async function timed<T>(f: (signal: AbortSignal) => Promise<T>, ms = 5000): Promise<T> {
  const c = new AbortController(), t = setTimeout(() => c.abort(), ms);
  try { return await f(c.signal); } finally { clearTimeout(t); }
}
export async function fetchOEmbed(id: string, f: Fetch = fetch as unknown as Fetch, cfg: Config = config()): Promise<OEmbed> {
  if (!ID.test(id)) return {status: 'not_found'};
  if (cfg.stub) {
    if (cfg.stub === 'unreachable') return {status: 'unreachable'};
    if (cfg.stub === 'notfound') return {status: 'not_found'};
    if (cfg.stub === 'noembed') return {status: 'not_embeddable'};
    return {status: 'ok', title: 'Pilot video ' + id, authorName: 'ADIVAS', authorUrl: 'https://www.youtube.com/channel/' + (cfg.stub === 'foreign' ? 'UCzzzzzzzzzzzzzzzzzzzzzz' : cfg.channelId), thumbnail: `https://i.ytimg.com/vi/${id}/hqdefault.jpg`};
  }
  try {
    const r = await timed(signal => f('https://www.youtube.com/oembed?format=json&url=' + encodeURIComponent(watchUrl(id)), {signal, redirect: 'follow'}));
    if (r.status === 404 || r.status === 400) return {status: 'not_found'};
    if (r.status === 401 || r.status === 403) return {status: 'not_embeddable'};
    if (!r.ok) return {status: 'unreachable'};
    const j = await r.json();
    if (!j || typeof j !== 'object') return {status: 'unreachable'};
    const thumb = clip(j.thumbnail_url, 300);
    return {status: 'ok', title: clip(j.title, 200), authorName: clip(j.author_name, 120), authorUrl: clip(j.author_url, 300), thumbnail: /^https:\/\/i\.ytimg\.com\//.test(thumb) ? thumb : ''};
  } catch { return {status: 'unreachable'}; }
}

/** The channel id behind an author address: read straight from /channel/UC..., or (for a @handle address) from the channel page's own canonical link. Best effort; null when unknown. */
async function channelIdOf(authorUrl: string, f: Fetch): Promise<{id: string | null; handle: string | null}> {
  let u: URL;
  try { u = new URL(authorUrl); } catch { return {id: null, handle: null}; }
  if (u.protocol !== 'https:' || !['www.youtube.com', 'youtube.com'].includes(u.hostname.toLowerCase())) return {id: null, handle: null};
  const parts = u.pathname.split('/').filter(Boolean);
  if (parts[0] === 'channel' && /^UC[A-Za-z0-9_-]{22}$/.test(parts[1] || '')) return {id: parts[1], handle: null};
  const handle = parts[0]?.startsWith('@') ? decodeURIComponent(parts[0].slice(1)).toLowerCase() : null;
  if (!handle && !['c', 'user'].includes(parts[0] || '')) return {id: null, handle: null};
  try {
    const r = await timed(signal => f(u.toString(), {signal, redirect: 'follow', headers: {'Accept-Language': 'en'}}), 4000);
    if (!r.ok) return {id: null, handle};
    const html = (await r.text()).slice(0, 600_000);
    const m = /rel="canonical"\s+href="https:\/\/www\.youtube\.com\/channel\/(UC[A-Za-z0-9_-]{22})"/.exec(html) || /itemprop="(?:identifier|channelId)"\s+content="(UC[A-Za-z0-9_-]{22})"/.exec(html);
    return {id: m ? m[1] : null, handle};
  } catch { return {id: null, handle}; }
}
/** matched: the video is on the configured channel. mismatch: it is on another channel. unconfirmed: the video exists but the channel could not be established. */
export async function channelCheck(o: Extract<OEmbed, {status: 'ok'}>, f: Fetch = fetch as unknown as Fetch, cfg: Config = config()): Promise<'matched' | 'mismatch' | 'unconfirmed'> {
  const {id, handle} = await channelIdOf(o.authorUrl, f);
  if (id) return id === cfg.channelId ? 'matched' : 'mismatch';
  if (handle && cfg.handle) return handle === cfg.handle ? 'matched' : 'mismatch';
  if (cfg.channelName && o.authorName.toLowerCase() === cfg.channelName) return 'matched';
  return 'unconfirmed';
}

export type Preview = {id: string; title: string; thumbnail: string; authorName: string; check: 'matched' | 'unconfirmed' | 'unreachable'};
/** What staff see before attaching: the title and thumbnail YouTube reports and what could be established about the channel. Refuses links that cannot be used. */
export async function previewLink(db: Db, actor: Actor | null, link: unknown, f: Fetch = fetch as unknown as Fetch, cfg: Config = config()): Promise<Preview> {
  await requirePermission(db, actor, 'videos.write');
  const id = parseYouTubeId(link);
  if (!id) throw new Invalid({link: 'Paste a YouTube link (watch, youtu.be, embed or shorts) or the 11-character video id.'});
  const o = await fetchOEmbed(id, f, cfg);
  if (o.status === 'not_found') throw new Invalid({link: 'YouTube has no video with this link. Check it, and that the video is not private or deleted.'});
  if (o.status === 'not_embeddable') throw new Invalid({link: 'This video cannot be embedded (it is private, or embedding is switched off). Set it to Unlisted and allow embedding in YouTube Studio.'});
  if (o.status !== 'ok') return {id, title: '', thumbnail: '', authorName: '', check: 'unreachable'};
  const c = await channelCheck(o, f, cfg);
  if (c === 'mismatch') throw new Invalid({link: 'This video is not on the ADIVAS YouTube channel. Upload it to the ADIVAS channel first.'});
  return {id, title: o.title, thumbnail: o.thumbnail, authorName: o.authorName, check: c === 'matched' ? 'matched' : 'unconfirmed'};
}

// ---- helpers -------------------------------------------------------------------------------------------------------------------
async function scoped(db: Db, actor: Actor | null, permission: Permission, courseId: string): Promise<Actor> {
  await requirePermission(db, actor, permission);
  if (actor!.role === 'trainer' && !await db.prepare('SELECT 1 AS ok FROM teaching WHERE staff_id=? AND course_id=?').bind(actor!.id, courseId).first()) throw new Denied(403, 'This course is outside your assignment.');
  return actor!;
}
type Row = {id: string; course_id: string; week: number; module: string; title: string; description: string; source: string; source_ref: string; duration_seconds: number | null; position: number; status: VideoStatus;
  author_name: string; channel_check: string; created_by: string; reviewed_by: string | null; published_at: number | null; created: number; updated: number; transcript: string | null; resources: string | null};
async function getRow(db: Db, id: unknown): Promise<Row> {
  const r = typeof id === 'string' && id.length <= 80 ? await db.prepare('SELECT * FROM module_videos WHERE id=?').bind(id).first<Row>() : null;
  if (!r) throw new Denied(404, 'Video not found.');
  return r;
}
async function courseWeeks(db: Db, courseId: string): Promise<number> {
  const c = await db.prepare('SELECT weeks FROM courses WHERE id=?').bind(courseId).first<{weeks: number}>();
  if (!c) throw new Denied(404, 'Course not found.');
  return c.weeks;
}
const parseResources = (s: string | null): {title: string; url: string}[] => { try { const j = s ? JSON.parse(s) : []; return Array.isArray(j) ? j.filter(x => x && typeof x.title === 'string' && typeof x.url === 'string' && /^https:\/\//.test(x.url)) : []; } catch { return []; } };

/** A list of {title, url} (https only), as stored. Empty input means none. */
export function cleanResources(v: unknown): string | null {
  if (v === undefined || v === null || v === '') return null;
  if (!Array.isArray(v) || v.length > 10) throw new Invalid({resources: 'Add up to 10 resources, each with a title and an https link.'});
  const out = v.map((x: any) => V.check({title: V.line(x?.title, 2, 120, 'A resource title'), url: V.httpsUrl(x?.url, 'A resource link')}));
  const bad = out.find(o => !o.ok);
  if (bad) throw new Invalid((bad as {errors: Record<string, string>}).errors);
  return out.length ? JSON.stringify(out.map(o => ({title: (o as any).values.title, url: (o as any).values.url}))) : null;
}
const cleanDuration = (v: unknown): number | null => {
  if (v === undefined || v === null || v === '') return null;
  return assertValid(V.check({d: V.integer(v, 1, MAX_SECONDS, 'The length (seconds)')})).values.d;
};
const cleanTranscript = (v: unknown): string | null => {
  if (v === undefined || v === null || (typeof v === 'string' && !v.trim())) return null;
  return assertValid(V.check({t: V.paragraph(v, 1, 60_000, 'The transcript')})).values.t;
};
const detail = (r: Row) => ({course: r.course_id, week: r.week, source: r.source, ref: r.source_ref});

// ---- staff: author, review, publish ---------------------------------------------------------------------------------------------
export type AddInput = {courseId: unknown; week: unknown; module?: unknown; link: unknown; title?: unknown; description?: unknown; durationSeconds?: unknown; transcript?: unknown; resources?: unknown; confirmUnverified?: unknown};
export async function addVideo(db: Db, actor: Actor | null, i: AddInput, f: Fetch = fetch as unknown as Fetch, cfg: Config = config(), now = Date.now()) {
  const courseId = typeof i.courseId === 'string' ? i.courseId.slice(0, 100) : '';
  await scoped(db, actor, 'videos.write', courseId);
  const weeks = await courseWeeks(db, courseId);
  const week = assertValid(V.check({w: V.integer(i.week, 1, weeks, 'The week')})).values.w;
  const p = await previewLink(db, actor, i.link, f, cfg);
  if (p.check !== 'matched' && i.confirmUnverified !== true) throw new Invalid({confirm: p.check === 'unreachable'
    ? 'YouTube could not be reached, so the video and its channel were not checked. Confirm that it is on the ADIVAS channel to attach it anyway.'
    : 'The video exists but its channel could not be confirmed. Confirm that it is on the ADIVAS channel to attach it.'});
  const f2 = assertValid(V.check({title: i.title === undefined || i.title === '' ? (p.title ? V.line(p.title, 1, 150, 'The title') : V.line(i.title, 3, 150, 'The title')) : V.line(i.title, 3, 150, 'The title'),
    description: V.paragraph(i.description ?? '', 0, 2000, 'The description'), module: V.line(i.module ?? '', 0, 120, 'The module')})).values;
  const duration = cleanDuration(i.durationSeconds), transcript = cleanTranscript(i.transcript), resources = cleanResources(i.resources);
  if (await db.prepare("SELECT 1 AS ok FROM module_videos WHERE course_id=? AND week=? AND source='youtube' AND source_ref=? AND status<>'retired'").bind(courseId, week, p.id).first()) throw new Denied(409, 'This video is already attached to this week.');
  const pos = ((await db.prepare("SELECT COALESCE(MAX(position),0) AS n FROM module_videos WHERE course_id=? AND week=? AND status<>'retired'").bind(courseId, week).first<{n: number}>())?.n ?? 0) + 1;
  const id = crypto.randomUUID();
  await db.prepare("INSERT INTO module_videos(id,course_id,week,module,title,description,source,source_ref,duration_seconds,position,status,author_name,channel_check,created_by,created,updated,transcript,resources) VALUES(?,?,?,?,?,?,'youtube',?,?,?,'draft',?,?,?,?,?,?,?)")
    .bind(id, courseId, week, f2.module, f2.title, f2.description, p.id, duration, pos, p.authorName, p.check, actor!.id, now, now, transcript, resources).run();
  await audit(db, actor!, 'video-create', id, {course: courseId, week, source: 'youtube', ref: p.id, channel: p.check});
  return {id, check: p.check};
}

export type UpdateInput = {id: unknown; title?: unknown; description?: unknown; module?: unknown; durationSeconds?: unknown; transcript?: unknown; resources?: unknown; confirmUnpublish?: unknown};
export async function updateVideo(db: Db, actor: Actor | null, i: UpdateInput, now = Date.now()) {
  const r = await getRow(db, i.id);
  await scoped(db, actor, 'videos.write', r.course_id);
  if (r.status === 'retired') throw new Denied(409, 'A retired video cannot be edited. Attach it again as a new video.');
  if (r.status === 'published' && i.confirmUnpublish !== true) throw new Denied(409, 'Editing a published video takes it back to draft, and learners stop seeing it until it is reviewed and published again. Confirm to continue.');
  const set: string[] = [], vals: unknown[] = [];
  const f = assertValid(V.check({title: i.title === undefined ? V.line(r.title, 1, 150, 'The title') : V.line(i.title, 3, 150, 'The title'), description: V.paragraph(i.description === undefined ? r.description : i.description, 0, 2000, 'The description'), module: V.line(i.module === undefined ? r.module : i.module, 0, 120, 'The module')})).values;
  set.push('title=?', 'description=?', 'module=?'); vals.push(f.title, f.description, f.module);
  if (i.durationSeconds !== undefined) { set.push('duration_seconds=?'); vals.push(cleanDuration(i.durationSeconds)); }
  if (i.transcript !== undefined) { set.push('transcript=?'); vals.push(cleanTranscript(i.transcript)); }
  if (i.resources !== undefined) { set.push('resources=?'); vals.push(cleanResources(i.resources)); }
  set.push("status='draft'", 'reviewed_by=NULL', 'published_at=NULL', 'updated=?'); vals.push(now);
  await db.prepare(`UPDATE module_videos SET ${set.join(',')} WHERE id=?`).bind(...vals, r.id).run();
  await audit(db, actor!, 'video-update', r.id, {...detail(r), was: r.status, fields: Object.keys(i).filter(k => k !== 'id' && k !== 'confirmUnpublish' && (i as any)[k] !== undefined)});
  return {ok: true};
}

export async function reorderVideos(db: Db, actor: Actor | null, courseId: unknown, week: unknown, ids: unknown, now = Date.now()) {
  const cid = typeof courseId === 'string' ? courseId.slice(0, 100) : '';
  await scoped(db, actor, 'videos.write', cid);
  const w = assertValid(V.check({w: V.integer(week, 1, await courseWeeks(db, cid), 'The week')})).values.w;
  const cur = (await db.prepare("SELECT id FROM module_videos WHERE course_id=? AND week=? AND status<>'retired' ORDER BY position,created").bind(cid, w).all<{id: string}>()).results.map(x => x.id);
  if (!Array.isArray(ids) || ids.length !== cur.length || new Set(ids).size !== ids.length || !ids.every(x => typeof x === 'string' && cur.includes(x))) throw new Denied(400, 'List every video of this week exactly once.');
  for (let n = 0; n < ids.length; n++) await db.prepare('UPDATE module_videos SET position=?,updated=? WHERE id=?').bind(n + 1, now, ids[n]).run();
  await audit(db, actor!, 'video-reorder', cid + ':' + w, {course: cid, week: w, order: ids});
  return {ok: true};
}

export async function submitForReview(db: Db, actor: Actor | null, id: unknown, now = Date.now()) {
  const r = await getRow(db, id);
  await scoped(db, actor, 'videos.write', r.course_id);
  if (r.status !== 'draft') throw new Denied(409, 'Only a draft can be sent for review.');
  await db.prepare("UPDATE module_videos SET status='in_review',updated=? WHERE id=?").bind(now, r.id).run();
  await audit(db, actor!, 'video-submit', r.id, detail(r));
  return {ok: true};
}

/** The reviewer must be the academic head or super administrator and a different person from the one who attached the video. */
export async function publishVideo(db: Db, actor: Actor | null, id: unknown, now = Date.now()) {
  const r = await getRow(db, id);
  await requirePermission(db, actor, 'videos.publish');
  if (r.status !== 'in_review') throw new Denied(409, 'Only a video waiting for review can be published.');
  if (r.created_by === actor!.id) throw new Denied(403, 'A different person must review and publish this video; you attached it.');
  await db.prepare("UPDATE module_videos SET status='published',reviewed_by=?,published_at=?,updated=? WHERE id=?").bind(actor!.id, now, now, r.id).run();
  await audit(db, actor!, 'video-publish', r.id, {...detail(r), channel: r.channel_check});
  return {ok: true};
}
export async function rejectVideo(db: Db, actor: Actor | null, id: unknown, now = Date.now()) {
  const r = await getRow(db, id);
  await requirePermission(db, actor, 'videos.publish');
  if (r.status !== 'in_review') throw new Denied(409, 'Only a video waiting for review can be sent back.');
  await db.prepare("UPDATE module_videos SET status='draft',updated=? WHERE id=?").bind(now, r.id).run();
  await audit(db, actor!, 'video-reject', r.id, detail(r));
  return {ok: true};
}
export async function retireVideo(db: Db, actor: Actor | null, id: unknown, now = Date.now()) {
  const r = await getRow(db, id);
  await scoped(db, actor, 'videos.write', r.course_id);
  if (r.status === 'retired') throw new Denied(409, 'This video is already retired.');
  await db.prepare("UPDATE module_videos SET status='retired',updated=? WHERE id=?").bind(now, r.id).run();
  await audit(db, actor!, 'video-retire', r.id, {...detail(r), was: r.status});
  return {ok: true};
}

/** Courses a person can attach videos to: trainers see their own; academic roles see every active course. */
export async function staffCourses(db: Db, actor: Actor | null) {
  await requirePermission(db, actor, 'videos.read');
  const rows = (actor!.role === 'trainer'
    ? await db.prepare('SELECT c.id,c.title,c.weeks FROM courses c JOIN teaching t ON t.course_id=c.id WHERE t.staff_id=? AND c.active=1 ORDER BY c.title').bind(actor!.id).all<{id: string; title: string; weeks: number}>()
    : await db.prepare('SELECT id,title,weeks FROM courses WHERE active=1 ORDER BY title').all<{id: string; title: string; weeks: number}>()).results;
  const counts = (await db.prepare("SELECT course_id,COUNT(*) AS n,SUM(CASE WHEN status='published' THEN 1 ELSE 0 END) AS pub,SUM(CASE WHEN status='in_review' THEN 1 ELSE 0 END) AS review FROM module_videos WHERE status<>'retired' GROUP BY course_id").all<{course_id: string; n: number; pub: number; review: number}>()).results;
  return rows.map(c => { const k = counts.find(x => x.course_id === c.id); return {...c, videos: Number(k?.n ?? 0), published: Number(k?.pub ?? 0), inReview: Number(k?.review ?? 0)}; });
}
export async function listForStaff(db: Db, actor: Actor | null, courseId: unknown) {
  const cid = typeof courseId === 'string' ? courseId.slice(0, 100) : '';
  await scoped(db, actor, 'videos.read', cid);
  const rows = (await db.prepare("SELECT v.*,cu.name AS creator,ru.name AS reviewer FROM module_videos v JOIN students cu ON cu.id=v.created_by LEFT JOIN students ru ON ru.id=v.reviewed_by WHERE v.course_id=? ORDER BY v.week,CASE WHEN v.status='retired' THEN 1 ELSE 0 END,v.position,v.created").bind(cid).all<Row & {creator: string; reviewer: string | null}>()).results;
  const watched = (await db.prepare('SELECT p.video_id,COUNT(*) AS n,SUM(CASE WHEN p.completed_at IS NOT NULL THEN 1 ELSE 0 END) AS done FROM video_progress p JOIN module_videos v ON v.id=p.video_id WHERE v.course_id=? GROUP BY p.video_id').bind(cid).all<{video_id: string; n: number; done: number}>()).results;
  return {videos: rows.map(r => { const w = watched.find(x => x.video_id === r.id); return {id: r.id, week: r.week, module: r.module, title: r.title, description: r.description, source: r.source, ref: r.source_ref, thumbnail: r.source === 'youtube' ? `https://i.ytimg.com/vi/${r.source_ref}/mqdefault.jpg` : '',
    durationSeconds: r.duration_seconds, position: r.position, status: r.status, channelCheck: r.channel_check, authorName: r.author_name, creator: r.creator, reviewer: r.reviewer, createdBy: r.created_by, publishedAt: r.published_at, updated: r.updated,
    transcript: r.transcript ?? '', resources: parseResources(r.resources), learners: Number(w?.n ?? 0), completed: Number(w?.done ?? 0)}; }), me: actor!.id, canPublish: actor!.role === 'academic_head' || actor!.role === 'super_admin'};
}

// ---- learners ------------------------------------------------------------------------------------------------------------------
async function learnerOf(db: Db, actor: Actor | null): Promise<Actor> {
  if (!actor) throw new Denied(403, 'Sign in to continue.');
  if (actor.role !== 'learner') throw new Denied(403, 'This is a learner view.');
  return actor;
}
const enrolment = (db: Db, studentId: string, courseId: string) => db.prepare('SELECT e.starts,c.weeks FROM enrolments e JOIN courses c ON c.id=e.course_id WHERE e.student_id=? AND e.course_id=? AND e.active=1 AND c.active=1').bind(studentId, courseId).first<{starts: number; weeks: number}>();
const pct = (max: number, dur: number | null) => (dur ? Math.min(100, Math.round(100 * max / dur)) : 0);

/** Published videos of the weeks that have opened for this learner, grouped by week, with their own progress. A week that has not opened shows nothing, not even a count. */
export async function listForModule(db: Db, actor: Actor | null, courseId: unknown, now = Date.now()) {
  const a = await learnerOf(db, actor);
  const cid = typeof courseId === 'string' ? courseId.slice(0, 100) : '';
  const en = await enrolment(db, a.id, cid);
  if (!en) throw new Denied(404, 'Course not found.');
  const reached = reachedWeek(en.starts, en.weeks, now);
  const rows = reached < 1 ? [] : (await db.prepare("SELECT v.id,v.week,v.module,v.title,v.description,v.source,v.source_ref,v.duration_seconds,v.transcript,v.resources,p.last_position_seconds AS last,p.max_position_seconds AS max,p.reported_duration AS rep,p.completed_at FROM module_videos v LEFT JOIN video_progress p ON p.video_id=v.id AND p.student_id=? WHERE v.course_id=? AND v.status='published' AND v.week<=? ORDER BY v.week,v.position,v.created")
    .bind(a.id, cid, reached).all<any>()).results;
  const me = await db.prepare('SELECT name FROM students WHERE id=?').bind(a.id).first<{name: string}>();
  const weeks: {week: number; total: number; done: number; percent: number; videos: any[]}[] = [];
  for (const r of rows) {
    let w = weeks.find(x => x.week === r.week); if (!w) { w = {week: r.week, total: 0, done: 0, percent: 0, videos: []}; weeks.push(w); }
    const dur = r.duration_seconds ?? r.rep ?? null, max = Number(r.max ?? 0);
    w.videos.push({id: r.id, week: r.week, module: r.module, title: r.title, description: r.description, source: r.source, ref: r.source_ref, durationSeconds: dur, transcript: r.transcript ?? '', resources: parseResources(r.resources),
      lastPosition: Number(r.last ?? 0), maxPosition: max, percent: r.completed_at ? 100 : pct(max, dur), completed: !!r.completed_at});
    w.total++; if (r.completed_at) w.done++;
  }
  for (const w of weeks) w.percent = w.total ? Math.round(100 * w.done / w.total) : 0;
  const all = weeks.flatMap(w => w.videos);
  return {courseId: cid, watermark: {name: me?.name ?? '', tag: a.id.slice(-4).toUpperCase()}, weeks, total: all.length, done: all.filter(v => v.completed).length, next: all.find(v => !v.completed)?.id ?? null};
}
/** Completion percent of videos per week (data only; checkpoints do not use it yet). */
export async function weekVideoCompletion(db: Db, actor: Actor | null, courseId: string, now = Date.now()) {
  const d = await listForModule(db, actor, courseId, now);
  return d.weeks.map(w => ({week: w.week, total: w.total, done: w.done, percent: w.percent}));
}

/** Videos opened for the learner in one course and how many they finished (a number for the dashboard; nothing else reads it yet). */
export async function videoSummary(db: Db, studentId: string, courseId: string, now = Date.now()) {
  const en = await enrolment(db, studentId, courseId);
  if (!en) return {total: 0, done: 0, percent: 0};
  const r = await db.prepare("SELECT COUNT(*) AS total,SUM(CASE WHEN p.completed_at IS NOT NULL THEN 1 ELSE 0 END) AS done FROM module_videos v LEFT JOIN video_progress p ON p.video_id=v.id AND p.student_id=? WHERE v.course_id=? AND v.status='published' AND v.week<=?")
    .bind(studentId, courseId, reachedWeek(en.starts, en.weeks, now)).first<{total: number; done: number | null}>();
  const total = Number(r?.total ?? 0), done = Number(r?.done ?? 0);
  return {total, done, percent: total ? Math.round(100 * done / total) : 0};
}

export type ProgressInput = {videoId: unknown; position: unknown; duration?: unknown; event?: unknown};
/** Saves where the learner is. Only for a published video of a week that has opened for them; the furthest point never goes back; the first update after a long gap cannot add more watched time than the gap allows. */
export async function recordProgress(db: Db, actor: Actor | null, i: ProgressInput, now = Date.now(), ipHash: string | null = null) {
  const a = await learnerOf(db, actor);
  const key = 'video:' + a.id, until = now + PROGRESS_LIMIT.windowMs;
  await db.prepare('INSERT INTO limits(key,count,until) VALUES(?,1,?) ON CONFLICT(key) DO UPDATE SET count=CASE WHEN limits.until<? THEN 1 ELSE limits.count+1 END,until=CASE WHEN limits.until<? THEN ? ELSE limits.until END').bind(key, until, now, now, until).run();
  const lim = await db.prepare('SELECT count FROM limits WHERE key=?').bind(key).first<{count: number}>();
  if (lim && Number(lim.count) > PROGRESS_LIMIT.max) throw new Denied(429, 'Too many updates. Please wait a moment.');
  const vid = typeof i.videoId === 'string' && i.videoId.length <= 80 ? i.videoId : '';
  const v = vid ? await db.prepare("SELECT id,course_id,week,duration_seconds FROM module_videos WHERE id=? AND status='published'").bind(vid).first<{id: string; course_id: string; week: number; duration_seconds: number | null}>() : null;
  const en = v ? await enrolment(db, a.id, v.course_id) : null;
  if (!v || !en || v.week > reachedWeek(en.starts, en.weeks, now)) throw new Denied(404, 'Video not found.');
  const ev = i.event === 'start' || i.event === 'end' || i.event === 'pause' ? i.event : 'tick';
  if (typeof i.position !== 'number' || !Number.isFinite(i.position)) throw new Denied(400, 'Invalid position.');
  const prev = await db.prepare('SELECT last_position_seconds AS last,max_position_seconds AS max,watched_seconds AS watched,reported_duration AS rep,completed_at,updated FROM video_progress WHERE student_id=? AND video_id=?').bind(a.id, v.id).first<{last: number; max: number; watched: number; rep: number | null; completed_at: number | null; updated: number}>();
  const reported = typeof i.duration === 'number' && Number.isFinite(i.duration) && i.duration >= 1 ? Math.min(MAX_SECONDS, Math.floor(i.duration)) : (prev?.rep ?? null);
  const dur = v.duration_seconds ?? reported;
  const pos = Math.max(0, Math.min(Math.floor(i.position), dur ?? MAX_SECONDS));
  const last = Number(prev?.last ?? 0), credit = prev && pos > last ? Math.min(pos - last, Math.floor(Math.max(0, now - Number(prev.updated)) / 1000) * 2 + 2) : 0;
  const max = Math.max(Number(prev?.max ?? 0), pos), watched = Math.min(MAX_SECONDS, Number(prev?.watched ?? 0) + credit);
  const done = prev?.completed_at ?? (dur && max >= Math.ceil(dur * COMPLETE_AT) ? now : null);
  await db.prepare('INSERT INTO video_progress(student_id,video_id,last_position_seconds,max_position_seconds,watched_seconds,reported_duration,completed_at,updated) VALUES(?,?,?,?,?,?,?,?) ON CONFLICT(student_id,video_id) DO UPDATE SET last_position_seconds=EXCLUDED.last_position_seconds,max_position_seconds=GREATEST(video_progress.max_position_seconds,EXCLUDED.max_position_seconds),watched_seconds=GREATEST(video_progress.watched_seconds,EXCLUDED.watched_seconds),reported_duration=COALESCE(EXCLUDED.reported_duration,video_progress.reported_duration),completed_at=COALESCE(video_progress.completed_at,EXCLUDED.completed_at),updated=EXCLUDED.updated')
    .bind(a.id, v.id, pos, max, watched, reported, done, now).run();
  if (ev === 'start' && !await db.prepare('SELECT 1 AS ok FROM video_views WHERE student_id=? AND video_id=? AND started>?').bind(a.id, v.id, now - 600_000).first())
    await db.prepare('INSERT INTO video_views(id,student_id,video_id,started,ip_hash) VALUES(?,?,?,?,?)').bind(crypto.randomUUID(), a.id, v.id, now, ipHash).run();
  return {lastPosition: pos, maxPosition: max, watchedSeconds: watched, completed: !!done, percent: done ? 100 : pct(max, dur)};
}

/** Plays per video for staff (who started watching, and when), newest first. */
export async function viewAudit(db: Db, actor: Actor | null, videoId: unknown, limit = 100) {
  const r = await getRow(db, videoId);
  await scoped(db, actor, 'videos.read', r.course_id);
  return (await db.prepare('SELECT w.started,s.name FROM video_views w JOIN students s ON s.id=w.student_id WHERE w.video_id=? ORDER BY w.started DESC LIMIT ?').bind(r.id, Math.max(1, Math.min(500, limit))).all<{started: number; name: string}>()).results;
}
