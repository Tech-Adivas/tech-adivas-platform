import {database, sessionActor, limited} from '@tech-adivas-tass/platform-kit/lib/security';
import {storageFromEnv} from '@/lib/storage';
import {Denied} from '@tech-adivas-tass/platform-kit/lib/rbac';
import {myWork, getWork, staffWork, createWork, updateWork, submitWork, reviewWork, fileSubmissionsEnabled, WORK_LIMITS} from '@/lib/work';
import {fail, json, readJson} from '../_http';
export const dynamic = 'force-dynamic';

// Student work. Every operation re-checks who may do it in lib/work.ts. Submissions with a file go through /api/files (multipart); everything else is JSON here.
export async function GET(request: Request) {
  try {
    if (process.env.APP_SURFACE === 'engineering') return json({error: 'Not found.'}, 404);
    const db = database(), actor = await sessionActor(), q = new URL(request.url).searchParams, op = q.get('op'), id = (q.get('id') || '').slice(0, 100);
    if (actor && await limited('work-read:' + actor.id, 120, 60_000)) throw new Denied(429, 'Too many requests. Please wait a minute and try again.');
    if (op === 'mine') return json({work: await myWork(db, actor), filesEnabled: fileSubmissionsEnabled(storageFromEnv()), limits: WORK_LIMITS});
    if (op === 'staff') return json(await staffWork(db, actor));
    if (op === 'one') return json({work: await getWork(db, actor, id, storageFromEnv())});
    return json({error: 'Unknown operation.'}, 400);
  } catch (e) { return fail(e); }
}

export async function POST(request: Request) {
  try {
    if (process.env.APP_SURFACE === 'engineering') return json({error: 'Not found.'}, 404);
    const b = await readJson(request), db = database(), actor = await sessionActor(), s = (v: unknown, n = 100) => (typeof v === 'string' ? v.trim().slice(0, n) : '');
    if (actor && await limited('work-write:' + actor.id, 60, 60_000)) throw new Denied(429, 'Too many requests. Please wait a minute and try again.');
    switch (s(b.action, 20)) {
      case 'create': return json(await createWork(db, actor, b));
      case 'update': return json(await updateWork(db, actor, s(b.id), b));
      case 'submit': return json(await submitWork(db, storageFromEnv(), actor, s(b.id), b));
      case 'review': return json(await reviewWork(db, actor, s(b.id), b));
      default: return json({error: 'Unknown operation.'}, 400);
    }
  } catch (e) { return fail(e); }
}
