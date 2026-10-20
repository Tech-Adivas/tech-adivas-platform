import {database, sessionActor} from '@/lib/security';
import {verifyAuditChain} from '@/lib/audit-chain';
import {fail, json} from '../_http';
export const dynamic = 'force-dynamic';

/** GET /api/audit?op=verify — administrators check that no audit record has been altered or removed. */
export async function GET(request: Request) {
  try {
    if (process.env.APP_SURFACE === 'engineering') return json({error: 'Not found.'}, 404);
    if (new URL(request.url).searchParams.get('op') !== 'verify') return json({error: 'Unknown view.'}, 400);
    return json(await verifyAuditChain(database(), await sessionActor()));
  } catch (e) { return fail(e); }
}
