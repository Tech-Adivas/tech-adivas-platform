import type {CourseContent} from './course-content';
import type {Db} from '@tech-adivas-tass/platform-kit/lib/db-types';
import {loadCourseContent} from './course-content-server';
import {courses} from './taxonomy';

/**
 * Where course content comes from at run time:
 *   1. the live (published) version from the content studio, if the course has one;
 *   2. otherwise the baseline JSON file shipped with the app.
 * The studio overlay is cached briefly per server instance; if the database is unreachable the last known overlay keeps being served,
 * so a database blip never changes what learners see.
 */
const TTL_MS = 30_000;
const baselineCache = new Map<string, CourseContent | null>();
export function baselineContent(id: string): CourseContent | null {
  if (!baselineCache.has(id)) baselineCache.set(id, loadCourseContent(id));      // files do not change while the app runs
  return baselineCache.get(id) ?? null;
}

let overlay: {at: number; map: Map<string, CourseContent>} | null = null;
export const clearContentCache = () => { overlay = null; };

export async function liveOverlay(db?: Db, now = Date.now()): Promise<Map<string, CourseContent>> {
  if (overlay && now - overlay.at < TTL_MS) return overlay.map;
  try {
    const conn = db ?? (await import('@tech-adivas-tass/platform-kit/lib/platform')).database() as unknown as Db;
    const rows = (await conn.prepare("SELECT course_id,body FROM course_content_versions WHERE status IN ('published','scheduled_review')").all<{course_id: string; body: string}>()).results;
    overlay = {at: now, map: new Map(rows.map(r => [r.course_id, JSON.parse(r.body) as CourseContent]))};
  } catch {
    overlay = {at: now, map: overlay?.map ?? new Map()};                          // keep serving what we last knew
  }
  return overlay.map;
}

export async function getContent(courseId: string, db?: Db): Promise<CourseContent | null> {
  return (await liveOverlay(db)).get(courseId) ?? baselineContent(courseId);
}

/** A synchronous lookup over every course's current content, for code that scans many courses (for example the Skill Challenge). */
export async function contentProvider(db?: Db): Promise<(id: string) => CourseContent | null> {
  const over = await liveOverlay(db);
  return id => over.get(id) ?? baselineContent(id);
}

export const allCourseIds = () => courses.map(c => c.id);
