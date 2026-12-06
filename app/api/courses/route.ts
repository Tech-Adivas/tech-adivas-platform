import {database, sessionActor, limited} from '@tech-adivas-tass/platform-kit/lib/security';
import {listCourses, createCourse, updateCourse, deactivateCourse, reactivateCourse, deleteCourse} from '@/lib/courses';
import {Denied} from '@tech-adivas-tass/platform-kit/lib/rbac';
import {fail, json, readJson} from '../_http';
export const dynamic = 'force-dynamic';

// The course registry (operational courses table). Every operation re-checks permission on the server; nothing here is cached or public.
export async function GET(request: Request) {
  try {
    if (process.env.APP_SURFACE === 'engineering') return json({error: 'Not found.'}, 404);
    const op = new URL(request.url).searchParams.get('op'), db = database(), actor = await sessionActor();
    if (actor && await limited('courses:' + actor.id, 120, 60_000)) throw new Denied(429, 'Too many requests. Please wait a minute and try again.');
    if (op === 'list' || !op) return json(await listCourses(db, actor));
    return json({error: 'Unknown operation.'}, 400);
  } catch (e) { return fail(e); }
}

export async function POST(request: Request) {
  try {
    if (process.env.APP_SURFACE === 'engineering') return json({error: 'Not found.'}, 404);
    const b = await readJson(request), db = database(), actor = await sessionActor(), s = (v: unknown, n = 100) => (typeof v === 'string' ? v.trim().slice(0, n) : '');
    if (actor && await limited('courses-write:' + actor.id, 60, 60_000)) throw new Denied(429, 'Too many requests. Please wait a minute and try again.');
    switch (s(b.op ?? b.action, 30)) {
      case 'create': return json(await createCourse(db, actor, b));
      case 'update': return json(await updateCourse(db, actor, s(b.id, 60), b));
      case 'deactivate': return json(await deactivateCourse(db, actor, s(b.id, 60), b));
      case 'reactivate': return json(await reactivateCourse(db, actor, s(b.id, 60), b));
      case 'delete': return json(await deleteCourse(db, actor, s(b.id, 60), b.confirm));
      default: return json({error: 'Unknown operation.'}, 400);
    }
  } catch (e) { return fail(e); }
}
