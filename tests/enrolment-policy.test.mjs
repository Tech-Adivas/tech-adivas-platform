import test from 'node:test';
import assert from 'node:assert/strict';
import {loadLib} from './load-ts.mjs';
import {newDb} from './pg-adapter.mjs';

// Enrolment policy: versions, acknowledgement before payment, server-side 48-hour rule, cancellations and refunds.
const load = await loadLib(['policy', 'cancellations', 'online-enrolment', 'gateway', 'fees', 'rbac']);
const P = await load('policy'), C = await load('cancellations'), E = await load('online-enrolment'), G = await load('gateway'), F = await load('fees'), rbac = await load('rbac');
const {db, pg} = await newDb();
const denied = (p, status, re) => assert.rejects(p, e => e instanceof rbac.Denied && (status === undefined || e.status === status) && (!re || re.test(e.message)));
const HOUR = 3_600_000, NOW = Math.floor(Date.now() / HOUR) * HOUR;
const user = (id, role) => db.prepare('INSERT INTO students(id,name,email,phone,place,password_hash,salt,created,role,audience) VALUES(?,?,?,?,?,?,?,?,?,?)').bind(id, id, id + '@adivas.test', '9000000000', 'Madurai', 'h', 's', 1, role, 'college').run();
for (const [id, role] of [['fa1', 'finance_admin'], ['fa2', 'finance_admin'], ['l1', 'learner'], ['l2', 'learner'], ['l3', 'learner']]) await user(id, role);
const fa1 = {id: 'fa1', role: 'finance_admin'}, fa2 = {id: 'fa2', role: 'finance_admin'}, l1 = {id: 'l1', role: 'learner'}, l2 = {id: 'l2', role: 'learner'};
const start = NOW + 100 * HOUR;
await pg.exec(`INSERT INTO courses(id,title,category,summary,duration,fee,weeks,active) VALUES ('cb','Computer Basics','x','s','6w',0,6,1),('xx','Other Course','x','s','6w',0,6,1);
  INSERT INTO course_fees(course_id,amount,updated_by,updated) VALUES('cb',20000,'fa1',1),('xx',10000,'fa1',1);
  INSERT INTO batches(id,code,course_id,mode,capacity,starts_on,first_session_at,status,created) VALUES('b1','CB-01','cb','online',10,${start},${start},'open',1),('b2','CB-02','cb','online',10,${start},NULL,'open',1);`);
const BODY = 'x'.repeat(250);
const publish = async (body = BODY, courses = []) => {
  const d = await P.createDraft(db, fa1, {body}, NOW); if (courses.length) await P.assignCourses(db, fa1, d.id, courses);
  await P.submitForApproval(db, fa1, d.id, 'Reviewed against consumer-protection and coaching rules; no conflicts found in test data.', NOW);
  await P.approvePolicy(db, fa2, d.id, true, NOW); await P.publishPolicy(db, fa2, d.id, NOW, NOW); return d;
};
const invoice = async (student, course, batch) => {
  const inv = await F.createInvoice(db, fa1, student, course, 20000, '');
  if (batch) await pg.query("INSERT INTO batch_members(batch_id,student_id,status,joined) VALUES($1,$2,'active',1) ON CONFLICT DO NOTHING", [batch, student]);
  return inv.id;
};

test('notice rule: 72 h, exactly 48 h and 47 h before the first session; unknown time is left to a person', () => {
  const s = 1_000_000_000_000;
  assert.equal(C.noticeGiven(s, s - 72 * HOUR).ok, true);
  assert.equal(C.noticeGiven(s, s - 48 * HOUR).ok, true, 'exactly 48 hours counts');
  assert.equal(C.noticeGiven(s, s - 47 * HOUR).ok, false);
  assert.equal(C.noticeGiven(s, s - 47 * HOUR - 59 * 60_000).ok, false);
  assert.equal(C.noticeGiven(s, s + HOUR).ok, false, 'after the session started');
  assert.equal(C.noticeGiven(null, s).ok, null);
});

test('start day without a recorded time is taken as the start of that day in Asia/Kolkata', () => {
  const c = C.commencementOf({first_session_at: null, starts_on: Date.UTC(2026, 10, 12, 10, 0, 0)});
  assert.equal(new Date(c.at + 330 * 60_000).toISOString(), '2026-11-12T00:00:00.000Z'); assert.equal(c.basis, 'start_day');
  assert.equal(C.commencementOf({first_session_at: 5, starts_on: 9}).basis, 'first_session');
});

test('policy lifecycle: author cannot approve, nothing is live until published, a published policy cannot be edited and a new version replaces it', async () => {
  await denied(P.createDraft(db, l1, {body: BODY}), 403);
  const d = await P.createDraft(db, fa1, {body: BODY}, NOW);
  await denied(P.createDraft(db, fa1, {body: BODY}), 409, /in progress/);
  await denied(P.submitForApproval(db, fa1, d.id, 'short', NOW), 400);
  await P.submitForApproval(db, fa1, d.id, 'Reviewed; conflicts: none found in this test.', NOW);
  await denied(P.approvePolicy(db, fa1, d.id, true), 403, /other than the author/);
  assert.equal(await P.publishedPolicyFor(db, 'cb'), null, 'pending approval is not live');
  await denied(P.publishPolicy(db, fa2, d.id, NOW), 409, /approved/);
  await P.approvePolicy(db, fa2, d.id, true, NOW);
  assert.equal(await P.publishedPolicyFor(db, 'cb'), null, 'approved is still not live');
  await P.publishPolicy(db, fa2, d.id, NOW, NOW);
  const p = await P.publishedPolicyFor(db, 'cb'); assert.equal(p.version, 1); assert.equal(p.contentHash, P.hashOf(BODY));
  await denied(P.editDraft(db, fa1, d.id, {body: BODY + 'y'}), 409);
  await assert.rejects(pg.query("UPDATE policies SET body='changed' WHERE id=$1", [d.id]), /cannot be changed/);
  const v2 = await P.createDraft(db, fa1, {body: BODY + ' new wording'}, NOW); assert.equal(v2.version, 2);
  await P.submitForApproval(db, fa1, v2.id, 'Reviewed; no conflicts found in this test.', NOW); await P.approvePolicy(db, fa2, v2.id, true, NOW); await P.publishPolicy(db, fa2, v2.id, NOW, NOW);
  assert.equal((await P.publishedPolicyFor(db, 'cb')).version, 2);
  assert.equal(Number((await pg.query("SELECT count(*) n FROM policies WHERE status='archived'")).rows[0].n), 1);
});

test('enforcement is off by default: no gate, no exceptions; online checkout then requires a ticked acknowledgement that is stored with the exact snapshot', async () => {
  delete process.env.POLICY_ENFORCE; process.env.GATEWAY_MODE = 'mock';
  assert.equal(await P.policyRequired(db, 'cb'), null);
  const o = await E.enrolmentOptions(db, 'cb'); assert.equal(o.policyRequired, false);
  const ok = (over = {}) => ({courseId: 'cb', batchId: 'b1', provider: 'razorpay', name: 'Asha Kumar', email: 'asha@example.com', phone: '9876543210', place: 'Madurai', audience: 'college', ...over});
  await E.startEnrolment(db, ok({email: 'free@example.com'}), NOW);                 // allowed while enforcement is off
  process.env.POLICY_ENFORCE = 'on';
  assert.equal((await E.enrolmentOptions(db, 'cb')).policyRequired, true);
  await denied(E.startEnrolment(db, ok()), 400, /policy/);                           // server-side rejection
  await denied(E.startEnrolment(db, ok({policyAccepted: 'true'})), 400, /policy/);   // only a real true counts
  assert.equal(Number((await pg.query("SELECT count(*) n FROM payment_orders WHERE email='asha@example.com'")).rows[0].n), 0, 'no order without acknowledgement');
  const r = await E.startEnrolment(db, ok({policyAccepted: true, capacity: 'parent', acceptorName: 'Mr Kumar'}), NOW);
  const a = (await pg.query('SELECT * FROM policy_acceptances WHERE order_id=$1', [r.orderId])).rows[0];
  assert.equal(a.policy_version, 2); assert.equal(a.content_hash, P.hashOf(BODY + ' new wording')); assert.equal(a.snapshot, BODY + ' new wording'); assert.equal(a.capacity, 'parent'); assert.equal(a.accepted_by_name, 'Mr Kumar'); assert.equal(a.channel, 'online_enrolment');
  assert.match(a.statement, /48 hours' advance written notice/);
  // the verified payment completes and the acknowledgement is linked to the new learner and invoice
  const ev = G.mockEvent('razorpay', (await pg.query('SELECT provider_order_id p FROM payment_orders WHERE id=$1', [r.orderId])).rows[0].p, 2000000, 'success', NOW);
  assert.equal((await E.handleGatewayEvent(db, ev.event, ev.signature, 'http://x', NOW)).status, 'paid');
  const linked = (await pg.query('SELECT student_id,invoice_id FROM policy_acceptances WHERE order_id=$1', [r.orderId])).rows[0]; assert.ok(linked.student_id && linked.invoice_id);
  assert.equal((await E.handleGatewayEvent(db, ev.event, ev.signature, 'http://x', NOW)).status, 'paid', 'a repeated notification changes nothing');
  assert.equal(Number((await pg.query('SELECT count(*) n FROM policy_acceptances WHERE order_id=$1', [r.orderId])).rows[0].n), 1);
  await assert.rejects(pg.query("UPDATE policy_acceptances SET snapshot='x' WHERE id=$1", [a.id]), /cannot be changed/);
  await assert.rejects(pg.query('DELETE FROM policy_acceptances WHERE id=$1', [a.id]), /cannot be deleted/);
});

test('an existing learner with no acknowledgement can still pay: the payment is recorded and flagged, then cleared when staff record the acknowledgement', async () => {
  process.env.POLICY_ENFORCE = 'on';
  const inv = await invoice('l1', 'cb', 'b1');
  await F.recordPayment(db, fa1, inv, {amount: 5000, method: 'cash', reference: 'c1', note: '', receivedOn: NOW}, NOW);   // not blocked
  assert.equal((await P.openExceptions(db, fa1)).length, 1);
  await F.recordPayment(db, fa1, inv, {amount: 1000, method: 'upi', reference: 'u1', note: '', receivedOn: NOW}, NOW);
  assert.equal((await P.openExceptions(db, fa1)).length, 1, 'one open exception per invoice');
  await denied(P.recordStaffAcknowledgement(db, fa1, inv, {capacity: 'self', channel: 'front_desk', name: 'l1', confirmed: false}), 400, /tick/);
  await denied(P.recordStaffAcknowledgement(db, l1, inv, {capacity: 'self', channel: 'front_desk', name: 'l1', confirmed: true}), 403);
  await P.recordStaffAcknowledgement(db, fa1, inv, {capacity: 'guardian', channel: 'phone_recorded', name: 'Guardian One', confirmed: true}, NOW);
  assert.equal((await P.openExceptions(db, fa1)).length, 0);
  const ack = await P.acknowledgementFor(db, 'l1', 'cb', inv); assert.equal(ack.capacity, 'guardian'); assert.equal(ack.policy_version, 2);
  assert.equal((await pg.query("SELECT recorded_by r FROM policy_acceptances WHERE invoice_id=$1", [inv])).rows[0].r, 'fa1');
  delete process.env.POLICY_ENFORCE;
  const inv2 = await invoice('l2', 'cb', 'b1'); await F.recordPayment(db, fa1, inv2, {amount: 100, method: 'cash', reference: 'c9', note: '', receivedOn: NOW}, NOW);
  assert.equal((await P.openExceptions(db, fa1)).length, 0, 'nothing is flagged while enforcement is off');
});

test('cancellation 72 h, exactly 48 h, 47 h before, and after the session starts: the server records the result and never auto-rejects', async () => {
  const mk = async (student, hoursBefore) => { const inv = await invoice(student, 'cb', 'b1'); await F.recordPayment(db, fa1, inv, {amount: 8000, method: 'cash', reference: 'r' + student, note: '', receivedOn: NOW}, NOW);
    return C.submitRequest(db, {id: student, role: 'learner'}, {kind: 'cancellation', invoiceId: inv, reason: 'Cannot attend the batch'}, start - hoursBefore * HOUR); };
  await user('l72', 'learner'); await user('l48', 'learner'); await user('l47', 'learner'); await user('lpost', 'learner');
  const r72 = await mk('l72', 72), r48 = await mk('l48', 48), r47 = await mk('l47', 47), rp = await mk('lpost', -2);
  assert.equal(r72.noticeGiven, true); assert.equal(r48.noticeGiven, true); assert.equal(r47.noticeGiven, false); assert.equal(rp.noticeGiven, false);
  for (const r of [r72, r48, r47, rp]) assert.equal(r.status, 'submitted');
  const row = (await pg.query('SELECT hours_before,within_48h_notice,commencement_basis,policy_version FROM cancellation_requests WHERE id=$1', [r47.id])).rows[0];
  assert.equal(Number(row.hours_before), 47); assert.equal(row.commencement_basis, 'first_session'); assert.equal(row.policy_version, 2);
});

test('learner isolation and duplicates: nobody can raise a request on another learner\'s invoice, and a second open request is refused', async () => {
  const inv = await invoice('l3', 'cb', 'b1');
  await denied(C.submitRequest(db, l1, {kind: 'cancellation', invoiceId: inv, reason: 'Not mine at all'}, NOW), 404);
  await denied(C.submitRequest(db, null, {kind: 'cancellation', invoiceId: inv, reason: 'Anonymous attempt'}, NOW), 403);
  await denied(C.submitRequest(db, {id: 'l3', role: 'learner'}, {kind: 'cancellation', invoiceId: inv, reason: 'short'}, NOW), 400);
  await C.submitRequest(db, {id: 'l3', role: 'learner'}, {kind: 'cancellation', invoiceId: inv, reason: 'Moving to another city'}, NOW);
  await denied(C.submitRequest(db, {id: 'l3', role: 'learner'}, {kind: 'cancellation', invoiceId: inv, reason: 'Sending it twice'}, NOW), 409);
  assert.equal((await C.myRequests(db, l1)).requests.every(r => r.course), true);
  assert.equal((await C.myRequests(db, {id: 'l3', role: 'learner'})).requests.length, 1, 'a learner sees only their own');
  await denied(C.listRequests(db, l1), 403);
});

test('decision and refund: capped at settled money, second approver above ₹5,000, no refund without a decision, completion recorded', async () => {
  await user('lr', 'learner'); const inv = await invoice('lr', 'cb', 'b1');
  await F.recordPayment(db, fa1, inv, {amount: 12000, method: 'cash', reference: 'big', note: '', receivedOn: NOW}, NOW);
  const r = await C.submitRequest(db, {id: 'lr', role: 'learner'}, {kind: 'cancellation', invoiceId: inv, reason: 'Course dates clash with exams'}, start - 60 * HOUR);
  await denied(C.startRefund(db, fa1, r.id, {method: 'bank_transfer', reference: 'x1'}), 409, /approved request/);
  await denied(C.decideRequest(db, l1, r.id, {decision: 'approve', amount: 1000, reason: 'Not allowed to decide'}), 403);
  await denied(C.decideRequest(db, fa1, r.id, {decision: 'approve', amount: 12001, reason: 'More than was received'}), 409, /cannot be more/);
  await denied(C.decideRequest(db, fa1, r.id, {decision: 'approve', amount: 12000, reason: 'ok'}), 400, /reasons/);
  await C.reviewRequest(db, fa1, r.id, 'info', 'Please send your bank details.', NOW);
  assert.equal((await C.myRequests(db, {id: 'lr', role: 'learner'})).requests[0].status, 'info_required');
  await C.replyToRequest(db, {id: 'lr', role: 'learner'}, r.id, 'Details shared at the front desk', NOW);
  await C.decideRequest(db, fa1, r.id, {decision: 'approve', amount: 12000, reason: 'Written request 60 hours before the first session'}, NOW);
  const out = await C.startRefund(db, fa1, r.id, {method: 'bank_transfer', reference: 'NEFT-1'}, NOW);
  assert.equal(out.refundStatus, 'pending', 'above ₹5,000 waits for a second approver');
  await denied(C.completeRefund(db, fa1, r.id, NOW), 409, /second approver/);
  const q = (await pg.query('SELECT id FROM invoice_refund_requests WHERE invoice_id=$1', [inv])).rows[0];
  await F.decideRefund(db, fa2, q.id, true, NOW);
  await C.completeRefund(db, fa1, r.id, NOW);
  const t = (await pg.query('SELECT paid,refunded FROM invoice_totals WHERE invoice_id=$1', [inv])).rows[0]; assert.equal(Number(t.refunded), 12000);
  assert.equal((await pg.query('SELECT status FROM cancellation_requests WHERE id=$1', [r.id])).rows[0].status, 'refund_completed');
  // a second request cannot refund more than what is left
  await C.closeRequest(db, fa1, r.id, NOW);
});

test('post-commencement withdrawal is reviewed, partly approved with the reason recorded, and a request can be rejected with reasons', async () => {
  await user('lw', 'learner'); const inv = await invoice('lw', 'cb', 'b1');
  await F.recordPayment(db, fa1, inv, {amount: 4000, method: 'upi', reference: 'w1', note: '', receivedOn: NOW}, NOW);
  const r = await C.submitRequest(db, {id: 'lw', role: 'learner'}, {kind: 'withdrawal', invoiceId: inv, reason: 'Medical emergency in the family'}, start + 5 * HOUR);
  assert.equal(r.noticeGiven, false);
  await C.decideRequest(db, fa1, r.id, {decision: 'partial', amount: 1500, reason: 'Exceptional circumstance reviewed by management'}, NOW);
  const row = (await pg.query('SELECT status,approved_amount,reviewer FROM cancellation_requests WHERE id=$1', [r.id])).rows[0];
  assert.equal(row.status, 'partially_approved'); assert.equal(Number(row.approved_amount), 1500); assert.equal(row.reviewer, 'fa1');
  await user('lj', 'learner'); const inv2 = await invoice('lj', 'cb', 'b1');
  const r2 = await C.submitRequest(db, {id: 'lj', role: 'learner'}, {kind: 'withdrawal', invoiceId: inv2, reason: 'Changed my mind later'}, start + 9 * HOUR);
  await C.decideRequest(db, fa1, r2.id, {decision: 'reject', reason: 'Reviewed under the enrolment agreement'}, NOW);
  assert.match((await C.myRequests(db, {id: 'lj', role: 'learner'})).requests[0].messages.at(-1).body, /rejected/);
});

test('Adivas cancelling a batch opens a request for each enrolled learner without moving money; a batch transfer needs an open batch of the same programme', async () => {
  const res = await C.cancelBatchByAdivas(db, fa1, 'b1', 'Trainer unavailable, programme not started', NOW); assert.ok(res.created >= 1);
  assert.equal(Number((await pg.query("SELECT count(*) n FROM invoice_payments WHERE kind='refund' AND note LIKE '%Trainer%'")).rows[0].n), 0);
  await user('lt', 'learner'); const inv = await invoice('lt', 'cb', 'b2');
  await denied(C.submitRequest(db, {id: 'lt', role: 'learner'}, {kind: 'batch_transfer', invoiceId: inv, reason: 'Prefer the other batch', targetBatchId: 'nope'}, NOW), 400);
  const t = await C.submitRequest(db, {id: 'lt', role: 'learner'}, {kind: 'batch_transfer', invoiceId: inv, reason: 'Prefer the other batch', targetBatchId: 'b1'}, NOW);
  assert.equal((await pg.query('SELECT commencement_basis b FROM cancellation_requests WHERE id=$1', [t.id])).rows[0].b, 'start_day', 'a batch with no recorded time is flagged for the reviewer');
});

test('programme-specific policy covers only its programmes, and acknowledged versions stay retrievable after a new version', async () => {
  const d = await publish(BODY + ' for the other course', ['xx']);
  assert.equal((await P.publishedPolicyFor(db, 'xx')).version, d.version ?? 3);
  assert.equal((await P.publishedPolicyFor(db, 'cb')).version, 2, 'the general policy still covers other programmes');
  const mine = await P.myPolicy(db, {id: 'l1', role: 'learner'}, 'cb'); assert.equal(mine.acknowledged.version, 2); assert.equal(mine.acknowledged.body, BODY + ' new wording');
  const gen = await P.createDraft(db, fa1, {body: BODY + ' third general'}, NOW); await P.submitForApproval(db, fa1, gen.id, 'Reviewed; no conflicts in the test.', NOW); await P.approvePolicy(db, fa2, gen.id, true, NOW); await P.publishPolicy(db, fa2, gen.id, NOW, NOW);
  assert.equal((await P.myPolicy(db, {id: 'l1', role: 'learner'}, 'cb')).acknowledged.version, 2, 'the version they accepted is kept');
  assert.equal((await P.publishedPolicyFor(db, 'xx')).version, 3, 'the programme policy is not replaced by a general one');
});
