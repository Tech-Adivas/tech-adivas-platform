import {database, sessionActor, limited} from '@tech-adivas-tass/platform-kit/lib/security';
import {counsellorDesk, financeDesk, listInvoicesPage} from '@/lib/desk';
import {Denied} from '@tech-adivas-tass/platform-kit/lib/rbac';
import {fail, json} from '../_http';
export const dynamic = 'force-dynamic';

/** Read-only data for the Counsellor "My day" and Finance "Collections" pages. Each function checks permissions itself. */
export async function GET(request: Request) {
  try {
    if (process.env.APP_SURFACE === 'engineering') return json({error: 'Not found.'}, 404);
    const db = database(), actor = await sessionActor(), q = new URL(request.url).searchParams, op = q.get('op');
    if (actor && await limited('desk:' + actor.id, 120, 60_000)) throw new Denied(429, 'Too many requests. Please wait a minute and try again.');
    if (op === 'counsellor') return json(await counsellorDesk(db, actor));
    if (op === 'finance') return json(await financeDesk(db, actor));
    if (op === 'invoices') return json(await listInvoicesPage(db, actor, q.get('status') || undefined, q.get('before') || undefined));
    return json({error: 'Unknown view.'}, 400);
  } catch (e) { return fail(e); }
}
