import {database, sessionActor, limited} from '@tech-adivas-tass/platform-kit/lib/security';
import {networkKey} from '@tech-adivas-tass/platform-kit/lib/platform';
import {Denied} from '@tech-adivas-tass/platform-kit/lib/rbac';
import {KEY_FOLLOWUP, KEY_STATEMENT, ACK_STATEMENT} from '@/lib/policy-content';
import {publishedPolicyFor, listPolicies, getPolicy, createDraft, editDraft, discardDraft, assignCourses, submitForApproval, approvePolicy, publishPolicy, recordStaffAcknowledgement, openExceptions, myPolicy} from '@/lib/policy';
import {submitRequest, myRequests, listRequests, reviewRequest, replyToRequest, decideRequest, startRefund, completeRefund, closeRequest, cancelBatchByAdivas} from '@/lib/cancellations';
import {fail, json, readJson} from '../_http';
export const dynamic = 'force-dynamic';

// The published policy is public (students must see it before paying). Everything else re-checks the signed-in user's permission on the server.
export async function GET(request: Request) {
  try {
    if (process.env.APP_SURFACE === 'engineering') return json({error: 'Not found.'}, 404);
    const q = new URL(request.url).searchParams, op = q.get('op'), id = (q.get('id') || '').slice(0, 100), db = database();
    if (op === 'current' || op === 'download') {
      if (await limited('policy-read:' + networkKey(request), 120, 60_000)) throw new Denied(429, 'Too many requests. Please wait a minute and try again.');
      const p = await publishedPolicyFor(db, id || null);
      if (!p) return json({policy: null});
      if (op === 'download') return new Response(`${p.title}\nVersion ${p.version}  (reference ${p.contentHash.slice(0, 12)})\nAdivas School of Future Technologies, 231, 1st Floor, Church Road, Anna Nagar, Madurai 625020. Phone 7904490016\n\n${p.body}\n`, {headers: {'content-type': 'text/plain; charset=utf-8', 'content-disposition': `attachment; filename="adivas-enrolment-policy-v${p.version}.txt"`}});
      return json({policy: {version: p.version, title: p.title, body: p.body, hash: p.contentHash}, key: KEY_STATEMENT, followup: KEY_FOLLOWUP, statement: ACK_STATEMENT});
    }
    const actor = await sessionActor();
    if (actor && await limited('policy:' + actor.id, 120, 60_000)) throw new Denied(429, 'Too many requests. Please wait a minute and try again.');
    if (op === 'list') return json(await listPolicies(db, actor));
    if (op === 'get') return json({policy: await getPolicy(db, actor, id)});
    if (op === 'exceptions') return json({exceptions: await openExceptions(db, actor)});
    if (op === 'my') return json(await myPolicy(db, actor, id));
    if (op === 'my-requests') return json(await myRequests(db, actor));
    if (op === 'requests') return json(await listRequests(db, actor, (q.get('status') || '').slice(0, 30)));
    return json({error: 'Unknown operation.'}, 400);
  } catch (e) { return fail(e); }
}

export async function POST(request: Request) {
  try {
    if (process.env.APP_SURFACE === 'engineering') return json({error: 'Not found.'}, 404);
    const b = await readJson(request), db = database(), actor = await sessionActor(), s = (v: unknown, n = 100) => (typeof v === 'string' ? v.trim().slice(0, n) : '');
    if (actor && await limited('policy-w:' + actor.id, 60, 60_000)) throw new Denied(429, 'Too many requests. Please wait a minute and try again.');
    switch (s(b.action, 30)) {
      case 'draft': return json(await createDraft(db, actor, b));
      case 'edit': return json(await editDraft(db, actor, s(b.id), b));
      case 'discard': return json(await discardDraft(db, actor, s(b.id)));
      case 'assign': return json(await assignCourses(db, actor, s(b.id), b.courseIds));
      case 'submit': return json(await submitForApproval(db, actor, s(b.id), b.legalNote));
      case 'approve': return json(await approvePolicy(db, actor, s(b.id), b.approve === true));
      case 'publish': return json(await publishPolicy(db, actor, s(b.id), b.effectiveFrom));
      case 'acknowledge': return json(await recordStaffAcknowledgement(db, actor, s(b.invoiceId), b));
      case 'request': return json(await submitRequest(db, actor, b));
      case 'reply': return json(await replyToRequest(db, actor, s(b.id), b.message));
      case 'review': return json(await reviewRequest(db, actor, s(b.id), b.step === 'info' ? 'info' : 'review', b.message));
      case 'decide': return json(await decideRequest(db, actor, s(b.id), {decision: b.decision, amount: b.amount, reason: b.reason}));
      case 'refund': return json(await startRefund(db, actor, s(b.id), {method: b.method, reference: b.reference}));
      case 'refund-done': return json(await completeRefund(db, actor, s(b.id)));
      case 'close': return json(await closeRequest(db, actor, s(b.id)));
      case 'adivas-cancel': return json(await cancelBatchByAdivas(db, actor, s(b.batchId), b.reason));
      default: return json({error: 'Unknown operation.'}, 400);
    }
  } catch (e) { return fail(e); }
}
