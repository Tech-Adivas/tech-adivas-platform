import {database, sessionActor} from '@/lib/security';
import {counsellorDesk, financeDesk, listInvoices} from '@/lib/desk';
import {fail, json} from '../_http';
export const dynamic = 'force-dynamic';

/** Read-only data for the Counsellor "My day" and Finance "Collections" pages. Each function checks permissions itself. */
export async function GET(request: Request) {
  try {
    if (process.env.APP_SURFACE === 'engineering') return json({error: 'Not found.'}, 404);
    const db = database(), actor = await sessionActor(), q = new URL(request.url).searchParams, op = q.get('op');
    if (op === 'counsellor') return json(await counsellorDesk(db, actor));
    if (op === 'finance') return json(await financeDesk(db, actor));
    if (op === 'invoices') return json({invoices: await listInvoices(db, actor, q.get('status') || undefined)});
    return json({error: 'Unknown view.'}, 400);
  } catch (e) { return fail(e); }
}
