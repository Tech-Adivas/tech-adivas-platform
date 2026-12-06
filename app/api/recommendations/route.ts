import {database, sessionActor} from '@tech-adivas-tass/platform-kit/lib/security';
import {listRules, updateRule} from '@/lib/recommend';
import {requirePermission} from '@tech-adivas-tass/platform-kit/lib/rbac';
import {fail, json, readJson} from '../_http';
export const dynamic = 'force-dynamic';

// Staff-only: the scoring rules behind "Recommended for you".
export async function GET() {
  try {
    if (process.env.APP_SURFACE === 'engineering') return json({error: 'Not found.'}, 404);
    const db = database(); await requirePermission(db, await sessionActor(), 'recommendations.manage');
    return json({rules: await listRules(db)});
  } catch (e) { return fail(e); }
}
export async function POST(request: Request) {
  try {
    if (process.env.APP_SURFACE === 'engineering') return json({error: 'Not found.'}, 404);
    const b = await readJson(request, 2048);
    return json(await updateRule(database(), await sessionActor(), typeof b.key === 'string' ? b.key.slice(0, 40) : '', b.weight, b.enabled));
  } catch (e) { return fail(e); }
}
