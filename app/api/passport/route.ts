import {database, sessionActor} from '@/lib/security';
import {myPassport, createShare, myShares, revokeShare} from '@/lib/passport';
import {getContent} from '@/lib/content-store';
import {fail, json, readJson} from '../_http';
export const dynamic = 'force-dynamic';

const s = (v: unknown, n = 100) => (typeof v === 'string' ? v.trim().slice(0, n) : '');

// A learner's own passport and share links. The public view of a shared link is the /passport/[token] page, not this API.
export async function GET(request: Request) {
  try {
    if (process.env.APP_SURFACE === 'engineering') return json({error: 'Not found.'}, 404);
    const op = new URL(request.url).searchParams.get('op'), db = database(), actor = await sessionActor();
    if (op === 'shares') return json({shares: await myShares(db, actor)});
    return json(await myPassport(db, actor, getContent));
  } catch (e) { return fail(e); }
}

export async function POST(request: Request) {
  try {
    if (process.env.APP_SURFACE === 'engineering') return json({error: 'Not found.'}, 404);
    const b = await readJson(request), db = database(), actor = await sessionActor();
    switch (s(b.action, 20)) {
      case 'share': return json(await createShare(db, actor, b.courseIds, b.showName, b.days));
      case 'revoke': return json(await revokeShare(db, actor, s(b.id)));
      default: return json({error: 'Unknown operation.'}, 400);
    }
  } catch (e) { return fail(e); }
}
