import {database, sessionActor, limited} from '@tech-adivas-tass/platform-kit/lib/security';
import {Denied} from '@tech-adivas-tass/platform-kit/lib/rbac';
import {publicBaseUrl} from '@tech-adivas-tass/platform-kit/lib/origin';
import {publishApplication} from '@/lib/crm-link';
import {createApplication, listApplications, getApplication, decideApplication, enrolApplication, withdrawApplication} from '@/lib/admissions';
import {fail, json, readJson} from '../_http';
export const dynamic = 'force-dynamic';

// Admissions pipeline for staff. Every operation re-checks permission in lib/admissions.ts; signed-out requests are refused there.
export async function GET(request: Request) {
  try {
    if (process.env.APP_SURFACE === 'engineering') return json({error: 'Not found.'}, 404);
    const db = database(), actor = await sessionActor(), q = new URL(request.url).searchParams;
    if (actor && await limited('admissions-read:' + actor.id, 120, 60_000)) throw new Denied(429, 'Too many requests. Please wait a minute and try again.');
    if (q.get('op') === 'one') return json({application: await getApplication(db, actor, (q.get('id') || '').slice(0, 100))});
    return json(await listApplications(db, actor, {status: q.get('status') || undefined, q: q.get('q') || undefined, offset: Number(q.get('offset')) || 0}));
  } catch (e) { return fail(e); }
}

export async function POST(request: Request) {
  try {
    if (process.env.APP_SURFACE === 'engineering') return json({error: 'Not found.'}, 404);
    const b = await readJson(request), db = database(), actor = await sessionActor(), s = (v: unknown, n = 100) => (typeof v === 'string' ? v.trim().slice(0, n) : '');
    if (actor && await limited('admissions-write:' + actor.id, 60, 60_000)) throw new Denied(429, 'Too many requests. Please wait a minute and try again.');
    switch (s(b.action, 20)) {
      case 'create': return json(await createApplication(db, actor, b));
      case 'approve': { const r = await decideApplication(db, actor, s(b.id), true, b); await publishApplication(db, s(b.id), 'approved').catch(() => {}); return json(r); }
      case 'reject': { const r = await decideApplication(db, actor, s(b.id), false, b); await publishApplication(db, s(b.id), 'rejected').catch(() => {}); return json(r); }
      case 'enrol': { const r = await enrolApplication(db, actor, s(b.id), b, publicBaseUrl(request)); await publishApplication(db, s(b.id), 'enrolled').catch(() => {}); return json(r); }
      case 'withdraw': { const r = await withdrawApplication(db, actor, s(b.id), b.reason); await publishApplication(db, s(b.id), 'withdrawn').catch(() => {}); return json(r); }
      default: return json({error: 'Unknown operation.'}, 400);
    }
  } catch (e) { return fail(e); }
}
