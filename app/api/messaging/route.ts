import {database, sessionActor, limited} from '@tech-adivas-tass/platform-kit/lib/security';
import {Denied} from '@tech-adivas-tass/platform-kit/lib/rbac';
import {getPrefs, savePrefs} from '@/lib/messaging';
import {fail, json, readJson} from '../_http';
export const dynamic = 'force-dynamic';

// A learner's SMS / WhatsApp reminder choices. While messaging is switched off the page reports it and opting in is refused; opting out always works.
export async function GET() {
  try {
    if (process.env.APP_SURFACE === 'engineering') return json({error: 'Not found.'}, 404);
    return json(await getPrefs(database(), await sessionActor()));
  } catch (e) { return fail(e); }
}
export async function POST(request: Request) {
  try {
    if (process.env.APP_SURFACE === 'engineering') return json({error: 'Not found.'}, 404);
    const b = await readJson(request), actor = await sessionActor();
    if (actor && await limited('messaging:' + actor.id, 20, 3600_000)) throw new Denied(429, 'Too many changes. Please try again later.');
    return json(await savePrefs(database(), actor, b));
  } catch (e) { return fail(e); }
}
