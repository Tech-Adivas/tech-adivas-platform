import type {Db} from '@tech-adivas-tass/platform-kit/lib/db-types';
import {Denied, requirePermission, type Actor} from '@tech-adivas-tass/platform-kit/lib/rbac';
import {LANDING_REF} from './landing';
import {splitRef, UTM_EVENTS} from './cro-events';

/**
 * Anonymous first-party counters. A visit is counted as (India calendar day, event, course) plus one; nothing identifies anyone.
 * The browser does not even send the event when it signals Do Not Track or Global Privacy Control (checked again on the server).
 */
export const EVENTS = ['course_view', 'path_done', 'path_start', 'rec_view', 'goal', 'route_view', 'cta_finder', 'cta_sample', 'challenge_start', 'challenge_done', 'trial_done', 'enquiry_start', 'whatsapp_click', 'phone_click', 'visit_click', 'landing'] as const;
/** Events that carry a course id; events that carry a short code (goal slug, route id, form entry point); the rest carry nothing. Never names, numbers, emails or typed text. */
const COURSE_REF = new Set(['course_view', 'rec_view', 'trial_done']);
const CODE_REF = new Set(['goal', 'route_view', 'enquiry_start', 'challenge_start', 'challenge_done']);
/** A WhatsApp click carries where it came from: the hero, the sticky bar, Find my course, the counselling call-to-action or a course page. */
const WA_REF = /^(|hero|sticky|path|fee|workshop|counselling|course:[a-z0-9-]{2,100})$/;
/** A landing event carries exactly "source:page" from a fixed list (lib/landing.ts). */
export type EventName = (typeof EVENTS)[number];
const IST = 19_800_000, DAY = 86_400_000;
export const istDay = (t: number) => new Date(t + IST).toISOString().slice(0, 10);

export async function recordEvent(db: Db, name: unknown, ref: unknown, now = Date.now()) {
  if (!(EVENTS as readonly string[]).includes(name as string)) throw new Denied(400, 'Unknown event.');
  const full = typeof ref === 'string' ? ref : '';
  // Campaign codes (utm source, medium, campaign) may follow the code after "~", for the click and finder events only; each is re-validated here.
  const parts = splitRef(full);
  if (!parts || (parts.utm.length && !UTM_EVENTS.has(name as string))) throw new Denied(400, 'Bad reference.');
  const r = parts.base;
  if (COURSE_REF.has(name as string)) { if (!/^[a-z0-9-]{2,100}$/.test(r) || !await db.prepare('SELECT 1 AS ok FROM courses WHERE id=?').bind(r).first()) throw new Denied(400, 'Unknown course.'); }
  else if (name === 'landing') { if (!LANDING_REF.test(r)) throw new Denied(400, 'Bad reference.'); }
  else if (name === 'whatsapp_click') { if (!WA_REF.test(r)) throw new Denied(400, 'Bad reference.'); }
  else if (CODE_REF.has(name as string)) { if (!/^[a-z0-9:-]{1,60}$/.test(r)) throw new Denied(400, 'Bad reference.'); }
  else if (r !== '') throw new Denied(400, 'This event takes no reference.');
  await db.prepare('INSERT INTO site_events(day,name,ref,hits) VALUES(?,?,?,1) ON CONFLICT(day,name,ref) DO UPDATE SET hits=site_events.hits+1').bind(istDay(now), name, full).run();
  return {ok: true};
}

/** The website-to-admission funnel for the last `days` days: front-of-funnel counters plus the real records further down. Counts only. */
export async function funnel(db: Db, actor: Actor | null, days = 30, now = Date.now()) {
  await requirePermission(db, actor, 'batches.manage');
  const since = now - days * DAY, day = istDay(since), n = (v: unknown) => Number(v) || 0;
  const one = async (sql: string, ...b: unknown[]) => n(Object.values((await db.prepare(sql).bind(...b).first<Record<string, unknown>>()) || {})[0]);
  const topCourses = (await db.prepare("SELECT e.ref AS id, c.title, SUM(e.hits)::int AS views FROM site_events e JOIN courses c ON c.id=e.ref WHERE e.name='course_view' AND e.day>=? GROUP BY e.ref,c.title ORDER BY views DESC, c.title LIMIT 5").bind(day).all<{id: string; title: string; views: number}>()).results;
  return {
    days, topCourses,
    courseViews: await one("SELECT COALESCE(SUM(hits),0) FROM site_events WHERE name='course_view' AND day>=?", day),
    pathDone: await one("SELECT COALESCE(SUM(hits),0) FROM site_events WHERE name='path_done' AND day>=?", day),
    // Intent events (counted clicks and views, not people). Leads, applications and enrolments below are real records.
    intent: Object.fromEntries((await db.prepare("SELECT name,COALESCE(SUM(hits),0)::int AS n FROM site_events WHERE day>=? AND name NOT IN ('course_view','landing') GROUP BY name").bind(day).all<{name: string; n: number}>()).results.map(r => [r.name, n(r.n)])),
    enquiriesByEntry: (await db.prepare("SELECT split_part(source_detail,' | ',1) AS entry,COUNT(*)::int AS n FROM leads WHERE created>=? GROUP BY 1 ORDER BY 2 DESC LIMIT 12").bind(since).all<{entry: string; n: number}>()).results,
    // Where visits came from and which page they started on ("landing" = the first page of a browser session), as fixed source and page codes.
    landings: (await db.prepare("SELECT split_part(ref,':',1) AS source,split_part(ref,':',2) AS page,SUM(hits)::int AS n FROM site_events WHERE name='landing' AND day>=? GROUP BY 1,2 ORDER BY n DESC,source,page LIMIT 60").bind(day).all<{source: string; page: string; n: number}>()).results.map(r => ({source: r.source, page: r.page, n: n(r.n)})),
    landingByDay: (await db.prepare("SELECT day,split_part(ref,':',1) AS source,SUM(hits)::int AS n FROM site_events WHERE name='landing' AND day>=? GROUP BY day,source ORDER BY day").bind(day).all<{day: string; source: string; n: number}>()).results.map(r => ({day: r.day, source: r.source, n: n(r.n)})),
    enquiries: await one('SELECT COUNT(*) FROM leads WHERE created>=?', since),
    counselling: await one("SELECT COUNT(*) FROM leads WHERE created>=? AND request_type IN ('counselling','callback')", since),
    applications: await one('SELECT COUNT(*) FROM applications WHERE created>=?', since),
    approved: await one("SELECT COUNT(*) FROM applications WHERE created>=? AND status IN ('approved','enrolled')", since),
    enrolments: await one('SELECT COUNT(*) FROM enrolments WHERE starts>=?', since),
  };
}
