import {database, sessionActor} from '@tech-adivas-tass/platform-kit/lib/security';
import {createGuardianship, revokeGuardianship, guardiansOfLearner, updateGuardianship} from '@/lib/guardians';
import {fail, json, readJson} from '../_http';
export const dynamic = 'force-dynamic';

const s = (v: unknown, n = 200) => (typeof v === 'string' ? v.trim().slice(0, n) : '');

// Staff only (guardians.manage). The temporary password for a NEW guardian account is returned once, to be handed over in person.
export async function GET(request: Request) {
  try {
    if (process.env.APP_SURFACE === 'engineering') return json({error: 'Not found.'}, 404);
    return json({guardians: await guardiansOfLearner(database(), await sessionActor(), s(new URL(request.url).searchParams.get('student'), 100))});
  } catch (e) { return fail(e); }
}
export async function POST(request: Request) {
  try {
    if (process.env.APP_SURFACE === 'engineering') return json({error: 'Not found.'}, 404);
    const b = await readJson(request), db = database(), actor = await sessionActor();
    if (s(b.action, 20) === 'link') return json(await createGuardianship(db, actor, b as any));
    if (s(b.action, 20) === 'update') return json(await updateGuardianship(db, actor, s(b.id, 100), {relationship: b.relationship, phone: b.phone, email: b.email}));
    if (s(b.action, 20) === 'revoke') return json(await revokeGuardianship(db, actor, s(b.id, 100), b.reason));
    return json({error: 'Unknown operation.'}, 400);
  } catch (e) { return fail(e); }
}
