import {database, sessionActor, limited} from '@tech-adivas-tass/platform-kit/lib/security';
import {feeSchedule, staffFeeNotes, quoteFee, proposeFee, decideFee, withdrawFeeProposal, grantQuotePermission, revokeQuotePermission, myInvoices, getInvoice, createInvoice, recordPayment, recordRefund, voidInvoice, replanInvoice, instalmentDues, requestConcession, decideConcession, pendingConcessions, invoiceChoices, decideRefund, pendingRefunds, reviseInvoiceAmount, agreedFee, myFees, pendingClearances, decideClearance, bulkInvoice, collectionReport, batchChoices, invoiceDocument} from '@/lib/fees';
import {Denied} from '@tech-adivas-tass/platform-kit/lib/rbac';
import {fail, json, readJson} from '../_http';
export const dynamic = 'force-dynamic';

// Internal fee data. Every operation re-checks permission on the server; nothing here is cached or public.
export async function GET(request: Request) {
  try {
    if (process.env.APP_SURFACE === 'engineering') return json({error: 'Not found.'}, 404);
    const url = new URL(request.url), op = url.searchParams.get('op'), id = (url.searchParams.get('id') || '').slice(0, 100), db = database(), actor = await sessionActor();
    if (actor && await limited('fees:' + actor.id, 120, 60_000)) throw new Denied(429, 'Too many requests. Please wait a minute and try again.');
    if (op === 'schedule') return json(await feeSchedule(db, actor));
    if (op === 'staff-notes') return json(await staffFeeNotes(db, actor));
    if (op === 'quote') return json(await quoteFee(db, actor, id));
    if (op === 'invoices') return json({invoices: await myInvoices(db, actor)});
    if (op === 'invoice') return json({invoice: await getInvoice(db, actor, id)});
    if (op === 'dues') return json(await instalmentDues(db, actor, url.searchParams.get('filter') || 'all'));
    if (op === 'concessions') return json({concessions: await pendingConcessions(db, actor), me: actor?.id});
    if (op === 'batches') return json({batches: await batchChoices(db, actor)});
    if (op === 'document') return json({document: await invoiceDocument(db, actor, id, (url.searchParams.get('child') || '').slice(0, 100))});
    if (op === 'my-fees') return json(await myFees(db, actor));
    if (op === 'clearances') return json({clearances: await pendingClearances(db, actor)});
    if (op === 'collection-report') return json(await collectionReport(db, actor, url.searchParams.get('from'), url.searchParams.get('to')));
    if (op === 'refunds') return json({refunds: await pendingRefunds(db, actor), me: actor?.id});
    if (op === 'agreed-fee') return json(await agreedFee(db, actor, (url.searchParams.get('email') || '').trim().slice(0, 160), id));
    if (op === 'choices') return json(await invoiceChoices(db, actor, id));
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
      case 'create-invoice': return json(await createInvoice(db, actor, s(b.studentId), s(b.courseId), b.amount, s(b.email, 160), {planId: s(b.planId) || undefined, startOn: s(b.startOn, 10) || undefined, instalments: b.instalments, split: b.split, gstPercent: b.gstPercent, taxMode: b.taxMode}));
      case 'record-payment': return json(await recordPayment(db, actor, s(b.invoiceId), b));
      case 'record-refund': return json(await recordRefund(db, actor, s(b.invoiceId), b));
      case 'void-invoice': return json(await voidInvoice(db, actor, s(b.invoiceId), b.reason));
      case 'replan-invoice': return json(await replanInvoice(db, actor, s(b.invoiceId), b.instalments, b.reason));
      case 'request-concession': return json(await requestConcession(db, actor, s(b.invoiceId), {amount: b.amount, reason: b.reason, offerId: b.offerId}));
      case 'decide-clearance': return json(await decideClearance(db, actor, s(b.paymentId), b.verdict, b.note));
      case 'bulk-invoice': return json(await bulkInvoice(db, actor, {batchId: b.batchId, planId: b.planId, split: b.split, startOn: b.startOn, gstPercent: b.gstPercent, taxMode: b.taxMode, dryRun: b.dryRun}));
      case 'decide-refund': return json(await decideRefund(db, actor, s(b.requestId), b.approve === true));
      case 'revise-invoice': return json(await reviseInvoiceAmount(db, actor, s(b.invoiceId), b.amount, b.reason, s(b.dueOn, 10) || undefined));
      case 'decide-concession': return json(await decideConcession(db, actor, s(b.concessionId), b.approve === true));
      default: return json({error: 'Unknown operation.'}, 400);
    }
  } catch (e) { return fail(e); }
}
