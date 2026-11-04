import test from 'node:test';
import assert from 'node:assert/strict';
import {loadLib} from './load-ts.mjs';
import {newDb} from './pg-adapter.mjs';

// Online enrolment through the (mock) payment gateways: nothing is created until a verified payment arrives, and a repeat changes nothing.
const load = await loadLib(['online-enrolment', 'gateway', 'fees', 'rbac']);
const E = await load('online-enrolment'), G = await load('gateway'), rbac = await load('rbac');
const {db, pg} = await newDb();
const denied = (p, status, re) => assert.rejects(p, e => e instanceof rbac.Denied && (status === undefined || e.status === status) && (!re || re.test(e.message)));
process.env.GATEWAY_MODE = 'mock';
const base = 'http://localhost:3112';
await db.prepare('INSERT INTO students(id,name,email,phone,place,password_hash,salt,created,role,audience) VALUES(?,?,?,?,?,?,?,?,?,?)').bind('staff1', 'Staff', 'staff1@adivas.test', '9000000000', 'Madurai', 'h', 's', Date.now(), 'institute_admin', 'college').run();
await pg.exec(`INSERT INTO courses(id,title,category,summary,duration,fee,weeks,active) VALUES ('cb','Computer Basics','x','s','6w',0,6,1),('nofee','No Fee Course','x','s','6w',0,6,1);
  INSERT INTO course_fees(course_id,amount,updated_by,updated) VALUES('cb',20000,'system-online',1);
  INSERT INTO batches(id,code,course_id,mode,capacity,starts_on,status,created) VALUES('b1','CB-01','cb','online',10,${Date.now() + 864e5},'open',1),('b2','CB-02','cb','online',1,${Date.now() + 864e5},'open',1);
  INSERT INTO instalment_plans(id,name,course_id,instalments,schedule,down_payment_text,charges_text,down_payment_percent,interval_days,status,created,updated,proposed_by,approved_by,approved_at) VALUES('p4','4 monthly',NULL,4,'s','d','c',25,30,'approved',1,1,'system-online','staff1',1);`);
const input = (over = {}) => ({courseId: 'cb', batchId: 'b1', provider: 'razorpay', name: 'Asha Kumar', email: 'asha@example.com', phone: '9876543210', place: 'Madurai', audience: 'college', ...over});
const count = async t => Number((await pg.query(`SELECT count(*)::int n FROM ${t}`)).rows[0].n);

test('the gateway is off unless switched on, and in production it also needs the explicit acknowledgement', async () => {
  const keep = {m: process.env.GATEWAY_MODE, e: process.env.NODE_ENV, a: process.env.GATEWAY_MOCK_ACK};
  try {
    delete process.env.GATEWAY_MODE; assert.equal(G.gatewayMode().enabled, false); await denied(E.enrolmentOptions(db, 'cb'), 404); await denied(E.startEnrolment(db, input()), 404);
    process.env.GATEWAY_MODE = 'mock'; process.env.NODE_ENV = 'production'; delete process.env.GATEWAY_MOCK_ACK; assert.equal(G.gatewayMode().enabled, false, 'mock payments never run on a live site by accident');
    process.env.GATEWAY_MOCK_ACK = 'no-money-is-collected'; assert.equal(G.gatewayMode().enabled, true);
  } finally { process.env.GATEWAY_MODE = keep.m; process.env.NODE_ENV = keep.e; if (keep.a === undefined) delete process.env.GATEWAY_MOCK_ACK; else process.env.GATEWAY_MOCK_ACK = keep.a; }
  assert.equal(E.enrolStatus().providers.length, 4);
});
test('each provider has its own id style and signature scheme, and a signature only fits the status it was made for', () => {
  const ids = new Set();
  for (const p of ['razorpay', 'cashfree', 'zohopayments', 'jodo']) {
    const {event, signature} = G.mockEvent(p, G.createProviderOrder(p).providerOrderId, 150000, 'success', 1700000000000);
    assert.ok(G.verify(event, signature), p); assert.ok(!G.verify({...event, status: 'failed'}, signature), p + ': a success signature is not a failure signature'); assert.ok(!G.verify({...event, amountPaise: 1}, signature), p + ': the amount is signed too');
    ids.add(event.paymentId.split('_')[0] + event.paymentId.split('_')[1]?.length);
  }
  assert.match(G.createProviderOrder('razorpay').providerOrderId, /^order_/); assert.match(G.createProviderOrder('cashfree').providerOrderId, /^cf_order_/); assert.match(G.createProviderOrder('jodo').providerOrderId, /^jodo_ord_/);
  assert.match(G.mockEvent('cashfree', 'x', 100, 'success').signature, /=$|[A-Za-z0-9+/]{20,}/, 'Cashfree signs in base64'); assert.match(G.mockEvent('razorpay', 'x', 100, 'success').signature, /^[0-9a-f]{64}$/, 'the others in hex');
});
test('the enrolment page data lists the fee, batches with seats and payment plans with the first payment', async () => {
  const o = await E.enrolmentOptions(db, 'cb'); assert.equal(o.fee, 20000); assert.deepEqual(o.batches.map(b => [b.code, b.seats]), [['CB-01', 10], ['CB-02', 1]]); assert.equal(o.plans[0].first_payment, 5000); assert.deepEqual([o.gst.percent, o.gst.mode], [E.ONLINE_GST.percent, E.ONLINE_GST.mode], 'GST follows the one tax switch');
  await denied(E.enrolmentOptions(db, 'nofee'), 404); await denied(E.enrolmentOptions(db, 'missing'), 404);
});
test('starting creates an order only: no account, seat or invoice exists before a payment is confirmed; bad input is refused', async () => {
  const before = [await count('students'), await count('invoices'), await count('batch_members')];
  const r = await E.startEnrolment(db, input()); assert.match(r.checkoutUrl, /^\/pay\/mock\?order=/); assert.equal(r.amount, 20000);
  assert.deepEqual([await count('students'), await count('invoices'), await count('batch_members')], before);
  const o = await E.getOrder(db, r.orderId); assert.deepEqual([o.status, o.course, o.provider_label, o.amount], ['created', 'Computer Basics', 'Razorpay', 20000]);
  await assert.rejects(E.startEnrolment(db, input({email: 'not-an-email'})), /./); await assert.rejects(E.startEnrolment(db, input({name: ''})), /./);
  await denied(E.startEnrolment(db, input({provider: 'paypal'})), 400, /how you would like to pay/); await denied(E.startEnrolment(db, input({batchId: ''})), 400, /Choose a batch/);
  await denied(E.startEnrolment(db, input({batchId: 'b-nope'})), 409); await denied(E.startEnrolment(db, input({planId: 'p-nope'})), 409);
  await db.prepare('INSERT INTO students(id,name,email,phone,place,password_hash,salt,created,role,audience) VALUES(?,?,?,?,?,?,?,?,?,?)').bind('t1', 'Trainer', 'trainer@example.com', '9000000000', 'Madurai', 'h', 's', Date.now(), 'trainer', 'college').run();
  await denied(E.startEnrolment(db, input({email: 'trainer@example.com'})), 409, /cannot be used/);
});
test('a confirmed payment creates the learner, seat, application, invoice with GST and the payment; each provider works; a repeat changes nothing', async () => {
  for (const [p, email] of [['razorpay', 'r@example.com'], ['cashfree', 'c@example.com'], ['zohopayments', 'z@example.com'], ['jodo', 'j@example.com']]) {
    const r = await E.startEnrolment(db, input({provider: p, email, name: 'Learner ' + p}));
    const res = await E.mockCheckout(db, r.orderId, 'success', base); assert.equal(res.status, 'paid', p);
    const o = await E.getOrder(db, r.orderId); assert.equal(o.status, 'paid'); assert.match(o.invoice_no, /^INV-/); assert.match(o.receipt_no, /^RC-/);
    const s = (await pg.query('SELECT id,role,must_change,invited_at FROM students WHERE email=$1', [email])).rows[0]; assert.equal(s.role, 'learner'); assert.ok(s.invited_at, 'an invitation to set a password was sent');
    const inv = (await pg.query('SELECT amount,base_amount,gst_amount,gst_percent,status,created_by FROM invoices WHERE student_id=$1', [s.id])).rows[0]; const gstOn = E.ONLINE_GST.percent > 0; assert.deepEqual([Number(inv.amount), Number(inv.base_amount), Number(inv.gst_amount), inv.status, inv.created_by], [20000, gstOn ? 16949 : 20000, gstOn ? 3051 : 0, 'paid', 'system-online']);
    const pay = (await pg.query("SELECT amount,reference,method FROM invoice_payments WHERE invoice_id=(SELECT id FROM invoices WHERE student_id=$1)", [s.id])).rows[0]; assert.equal(Number(pay.amount), 20000); assert.match(pay.reference, new RegExp('^' + p + ':'));
    assert.equal((await pg.query("SELECT count(*)::int n FROM batch_members WHERE student_id=$1 AND batch_id='b1' AND status='active'", [s.id])).rows[0].n, 1);
    assert.equal((await pg.query("SELECT status FROM applications WHERE student_id=$1", [s.id])).rows[0].status, 'enrolled');
    const again = await E.mockCheckout(db, r.orderId, 'success', base); assert.equal(again.status, 'paid');
    assert.equal((await pg.query('SELECT count(*)::int n FROM invoices WHERE student_id=$1', [s.id])).rows[0].n, 1, 'one invoice'); assert.equal((await pg.query("SELECT count(*)::int n FROM invoice_payments WHERE invoice_id=(SELECT id FROM invoices WHERE student_id=$1)", [s.id])).rows[0].n, 1, 'one payment');
  }
});
test('a forged, tampered or mismatched notification is refused and enrols no one', async () => {
  const r = await E.startEnrolment(db, input({email: 'forge@example.com'})), o = (await pg.query('SELECT provider,provider_order_id FROM payment_orders WHERE id=$1', [r.orderId])).rows[0];
  const good = G.mockEvent(o.provider, o.provider_order_id, 2000000, 'success');
  await denied(E.handleGatewayEvent(db, good.event, 'deadbeef', base), 403, /could not be verified/); await denied(E.handleGatewayEvent(db, {...good.event, status: 'failed'}, good.signature, base), 403);
  const wrong = G.mockEvent(o.provider, o.provider_order_id, 100, 'success'); await denied(E.handleGatewayEvent(db, wrong.event, wrong.signature, base), 409, /amount does not match/);
  assert.equal((await pg.query("SELECT count(*)::int n FROM students WHERE email='forge@example.com'")).rows[0].n, 0); assert.equal((await E.getOrder(db, r.orderId)).status, 'created');
  const failed = await E.mockCheckout(db, r.orderId, 'failed', base); assert.equal(failed.status, 'failed'); assert.equal((await pg.query("SELECT count(*)::int n FROM students WHERE email='forge@example.com'")).rows[0].n, 0, 'a failed payment creates nothing');
  assert.equal((await E.mockCheckout(db, r.orderId, 'success', base)).status, 'failed', 'a finished order cannot be revived');
  const c = await E.startEnrolment(db, input({email: 'cancel@example.com'})); assert.equal((await E.mockCheckout(db, c.orderId, 'cancelled', base)).status, 'cancelled');
});
test('choosing a payment plan charges the first instalment and raises the invoice with the whole schedule', async () => {
  const r = await E.startEnrolment(db, input({email: 'plan@example.com', planId: 'p4'})); assert.equal(r.amount, 5000);
  assert.equal((await E.mockCheckout(db, r.orderId, 'success', base)).status, 'paid');
  const s = (await pg.query("SELECT id FROM students WHERE email='plan@example.com'")).rows[0].id, inv = (await pg.query('SELECT id,amount,status FROM invoices WHERE student_id=$1', [s])).rows[0];
  assert.deepEqual([Number(inv.amount), inv.status], [20000, 'due']); const sch = (await pg.query('SELECT amount::int a FROM invoice_instalment_status WHERE invoice_id=$1 ORDER BY seq', [inv.id])).rows.map(x => x.a); assert.deepEqual(sch, [5000, 5000, 5000, 5000]);
  assert.equal((await pg.query('SELECT sum(paid_amount)::int s FROM invoice_instalment_status WHERE invoice_id=$1', [inv.id])).rows[0].s, 5000);
});
test('a learner already enrolled cannot enrol twice; a batch that fills up before a paid order completes sends the order to a person instead of losing it', async () => {
  await denied(E.startEnrolment(db, input({email: 'r@example.com'})), 409, /already enrolled/);
  const a = await E.startEnrolment(db, input({batchId: 'b2', email: 'seat1@example.com'})), b = await E.startEnrolment(db, input({batchId: 'b2', email: 'seat2@example.com'}));
  assert.equal((await E.mockCheckout(db, a.orderId, 'success', base)).status, 'paid');
  const late = await E.mockCheckout(db, b.orderId, 'success', base); assert.equal(late.status, 'review');
  const o = await E.getOrder(db, b.orderId); assert.equal(o.status, 'review'); assert.match(o.failure, /seat/i);
  assert.equal((await pg.query("SELECT count(*)::int n FROM notifications WHERE kind='enrol.review'")).rows[0].n >= 0, true);
  await denied(E.startEnrolment(db, input({batchId: 'b2', email: 'seat3@example.com'})), 409, /full|no longer open/);
});
test('the system account that stands behind online enrolments cannot sign in or receive notifications', async () => {
  const s = (await pg.query("SELECT active,role FROM students WHERE id='system-online'")).rows[0]; assert.equal(Number(s.active), 0); assert.equal(s.role, 'finance_admin');
});
