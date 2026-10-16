import type {Db} from './db-types';
import {Denied, requirePermission, type Actor} from './rbac';

/**
 * Anonymous first-party counters. A visit is counted as (India calendar day, event, course) plus one; nothing identifies anyone.
 * The browser does not even send the event when it signals Do Not Track or Global Privacy Control (checked again on the server).
 */
export const EVENTS = ['course_view', 'path_done'] as const;
export type EventName = (typeof EVENTS)[number];
const IST = 19_800_000, DAY = 86_400_000;
export const istDay = (t: number) => new Date(t + IST).toISOString().slice(0, 10);

export async function recordEvent(db: Db, name: unknown, ref: unknown, now = Date.now()) {
  if (!(EVENTS as readonly string[]).includes(name as string)) throw new Denied(400, 'Unknown event.');
  const r = typeof ref === 'string' ? ref : '';
  if (name === 'course_view') { if (!/^[a-z0-9-]{2,100}$/.test(r) || !await db.prepare('SELECT 1 AS ok FROM courses WHERE id=?').bind(r).first()) throw new Denied(400, 'Unknown course.'); }
  else if (r !== '') throw new Denied(400, 'This event takes no reference.');
  await db.prepare('INSERT INTO site_events(day,name,ref,hits) VALUES(?,?,?,1) ON CONFLICT(day,name,ref) DO UPDATE SET hits=site_events.hits+1').bind(istDay(now), name, r).run();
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
    enquiries: await one('SELECT COUNT(*) FROM leads WHERE created>=?', since),
    counselling: await one("SELECT COUNT(*) FROM leads WHERE created>=? AND request_type IN ('counselling','callback')", since),
    applications: await one('SELECT COUNT(*) FROM applications WHERE created>=?', since),
    approved: await one("SELECT COUNT(*) FROM applications WHERE created>=? AND status='approved'", since),
    enrolments: await one('SELECT COUNT(*) FROM enrolments WHERE starts>=?', since),
  };
}
