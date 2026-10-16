import {database, sessionActor} from '@/lib/security';
import {applicantsFor, myOpenings, setStatus} from '@/lib/recruiter';
import {fail, json, readJson} from '../_http';
export const dynamic = 'force-dynamic';

const s = (v: unknown, n = 100) => (typeof v === 'string' ? v.trim().slice(0, n) : '');

// Employer accounts only. Every call re-checks the employer link; nothing here accepts an employer id from the browser.
export async function GET(request: Request) {
  try {
    if (process.env.APP_SURFACE === 'engineering') return json({error: 'Not found.'}, 404);
    const p = new URL(request.url).searchParams, db = database(), actor = await sessionActor();
    if (p.get('op') === 'applicants') return json(await applicantsFor(db, actor, s(p.get('id'))));
    return json(await myOpenings(db, actor));
  } catch (e) { return fail(e); }
}

export async function POST(request: Request) {
  try {
    if (process.env.APP_SURFACE === 'engineering') return json({error: 'Not found.'}, 404);
    const b = await readJson(request), db = database(), actor = await sessionActor();
    if (s(b.action, 20) === 'status') return json(await setStatus(db, actor, s(b.id), b.status));
    return json({error: 'Unknown operation.'}, 400);
  } catch (e) { return fail(e); }
}
