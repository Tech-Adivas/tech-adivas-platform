import {database, corporateDatabase} from '@tech-adivas-tass/platform-kit/lib/platform';
import {sessionActor} from '@tech-adivas-tass/platform-kit/lib/security';
import {listCorporateQueries, mayViewCorporateQueries} from '@/lib/corporate-queries';
import {fail, json} from '../_http';
export const dynamic = 'force-dynamic';

// Only the school (education) service serves this, and only to the one named account.
export async function GET(request: Request) {
  try {
    if (process.env.APP_SURFACE === 'engineering') return json({error: 'Not found.'}, 404);
    const p = new URL(request.url).searchParams, db = database(), actor = await sessionActor();
    if (p.get('op') === 'can') return json({allowed: await mayViewCorporateQueries(db, actor)});
    const raw = p.get('before'), before = raw ? Number(raw) : undefined;
    if (before !== undefined && !(Number.isInteger(before) && before > 0 && before <= 8_000_000_000_000)) return json({error: 'Use a valid time for the paging cursor.'}, 400);
    return json(await listCorporateQueries(db, corporateDatabase(), actor, before));
  } catch (e) { return fail(e); }
}
