import {database, sessionActor} from '@tech-adivas-tass/platform-kit/lib/security';
import {children, childOverview, childFees} from '@/lib/guardians';
import {fail, json} from '../_http';
export const dynamic = 'force-dynamic';

// Read-only. The parent's identity comes from the session; the child id in the URL is only checked against that parent's verified links.
export async function GET(request: Request) {
  try {
    if (process.env.APP_SURFACE === 'engineering') return json({error: 'Not found.'}, 404);
    const p = new URL(request.url).searchParams, db = database(), actor = await sessionActor();
    if (p.get('op') === 'children') return json({children: await children(db, actor)});
    if (p.get('op') === 'child') return json(await childOverview(db, actor, String(p.get('id') || '').slice(0, 100)));
    if (p.get('op') === 'fees') return json(await childFees(db, actor, String(p.get('id') || '').slice(0, 100)));
    return json({error: 'Unknown operation.'}, 400);
  } catch (e) { return fail(e); }
}
