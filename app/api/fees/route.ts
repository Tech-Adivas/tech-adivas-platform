import {database, sessionActor} from '@/lib/security';
import {feeSchedule, staffFeeNotes, quoteFee, proposeFee, decideFee, withdrawFeeProposal, grantQuotePermission, revokeQuotePermission, myInvoices, getInvoice, createInvoice} from '@/lib/fees';
import {fail, json, readJson} from '../_http';
export const dynamic = 'force-dynamic';

// Internal fee data. Every operation re-checks permission on the server; nothing here is cached or public.
export async function GET(request: Request) {
  try {
    if (process.env.APP_SURFACE === 'engineering') return json({error: 'Not found.'}, 404);
    const url = new URL(request.url), op = url.searchParams.get('op'), id = (url.searchParams.get('id') || '').slice(0, 100), db = database(), actor = await sessionActor();
    if (op === 'schedule') return json(await feeSchedule(db, actor));
    if (op === 'staff-notes') return json(await staffFeeNotes(db, actor));
    if (op === 'quote') return json(await quoteFee(db, actor, id));
    if (op === 'invoices') return json({invoices: await myInvoices(db, actor)});
    if (op === 'invoice') return json({invoice: await getInvoice(db, actor, id)});
    return json({error: 'Unknown operation.'}, 400);
  } catch (e) { return fail(e); }
}

export async function POST(request: Request) {
  try {
    if (process.env.APP_SURFACE === 'engineering') return json({error: 'Not found.'}, 404);
    const b = await readJson(request), db = database(), actor = await sessionActor(), s = (v: unknown, n = 100) => (typeof v === 'string' ? v.trim().slice(0, n) : '');
    switch (s(b.action, 30)) {
      case 'propose': return json(await proposeFee(db, actor, s(b.courseId), b.amount, b.reason));
      case 'decide': return json(await decideFee(db, actor, s(b.proposalId), b.approve === true));
      case 'withdraw': return json(await withdrawFeeProposal(db, actor, s(b.proposalId)));
      case 'grant-quote': return json(await grantQuotePermission(db, actor, s(b.userId)));
      case 'revoke-quote': return json(await revokeQuotePermission(db, actor, s(b.userId)));
      case 'create-invoice': return json(await createInvoice(db, actor, s(b.studentId), s(b.courseId), b.amount));
      default: return json({error: 'Unknown operation.'}, 400);
    }
  } catch (e) { return fail(e); }
}
