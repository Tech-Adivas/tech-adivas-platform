import {database, sessionActor, limited} from '@tech-adivas-tass/platform-kit/lib/security';
import {verifyAuditChain, listAudit, exportAudit} from '@tech-adivas-tass/platform-kit/lib/audit-chain';
import {Denied} from '@tech-adivas-tass/platform-kit/lib/rbac';
import {fail, json} from '../_http';
export const dynamic = 'force-dynamic';

/**
 * GET /api/audit?op=list   filters: actor, action, resource, from, to (YYYY-MM-DD, India time); before = last seq shown. 50 rows per page.
 * GET /api/audit?op=export same filters, CSV of up to 5000 rows (X-Truncated: 1 when more matched).
 * GET /api/audit?op=verify administrators check that no audit record has been altered or removed.
 */
export async function GET(request: Request) {
  try {
    if (process.env.APP_SURFACE === 'engineering') return json({error: 'Not found.'}, 404);
    const q = new URL(request.url).searchParams, op = q.get('op'), db = database(), actor = await sessionActor();
    if (!['list', 'export', 'verify'].includes(op || '')) return json({error: 'Unknown view.'}, 400);
    if (actor && await limited('audit:' + actor.id, op === 'list' ? 120 : 10, 60_000)) throw new Denied(429, 'Too many requests. Please wait a minute and try again.');
    if (op === 'verify') return json(await verifyAuditChain(db, actor));
    const f = {actor: q.get('actor'), action: q.get('action'), resource: q.get('resource'), from: q.get('from'), to: q.get('to')};
    if (op === 'list') return json(await listAudit(db, actor, {...f, before: q.get('before')}));
    const r = await exportAudit(db, actor, f);
    return new Response(r.csv, {headers: {'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': 'attachment; filename="audit-log.csv"', 'Cache-Control': 'no-store', 'X-Truncated': r.truncated ? '1' : '0'}});
  } catch (e) { return fail(e); }
}
