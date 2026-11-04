import test from 'node:test';
import assert from 'node:assert/strict';
import {loadLib} from './load-ts.mjs';
import {newDb} from './pg-adapter.mjs';

// Invoice payments, part payments, refunds and voids: Finance and the super administrator only; the ledger is append-only.
const load = await loadLib(['rbac', 'mailer', 'notifications', 'fees', 'desk']);
const rbac = await load('rbac'), F = await load('fees'), D = await load('desk');
const {db, pg} = await newDb();
const users = {sa: 'super_admin', f1: 'finance_admin', ia: 'institute_admin', ah: 'academic_head', t1: 'trainer', c1: 'counsellor', l1: 'learner', l2: 'learner', l3: 'learner'};
for (const [id, role] of Object.entries(users)) await db.prepare('INSERT INTO students(id,name,email,phone,place,password_hash,salt,created,role,audience) VALUES(?,?,?,?,?,?,?,?,?,?)').bind(id, 'Name ' + id, id + '@x.in', '9000000000', 'Madurai', 'h', 's', Date.now(), role, 'college').run();
await pg.exec("INSERT INTO courses(id,title,category,summary,duration,fee,weeks) VALUES ('cb','Computer Basics','x','s','6w',0,6)");
const as = id => ({id, role: users[id]});
const denied = (p, status, re) => assert.rejects(p, e => e instanceof rbac.Denied && (status === undefined || e.status === status) && (!re || re.test(e.message)), 'expected Denied ' + (status ?? ''));
const row = async id => (await pg.query('SELECT status,void_reason FROM invoices WHERE id=$1', [id])).rows[0];
const pay = (id, amount, extra = {}, who = 'f1') => F.recordPayment(db, as(who), id, {amount, method: 'upi', ...extra});
let inv;

test('only Finance and the super administrator create invoices and record money', async () => {
  for (const u of ['ia', 'ah', 't1', 'c1', 'l1']) await denied(F.createInvoice(db, as(u), 'l1', 'cb', 10000), 403);
  inv = (await F.createInvoice(db, as('f1'), '', 'cb', 10000, 'L1@x.in')).id;                      // by learner e-mail, case-insensitive
  for (const u of ['ia', 'ah', 't1', 'c1', 'l1']) { await denied(pay(inv, 100, {}, u), 403); await denied(F.recordRefund(db, as(u), inv, {amount: 1, method: 'cash', note: 'not allowed at all'}), 403); await denied(F.voidInvoice(db, as(u), inv, 'not allowed at all'), 403); }
  await denied(F.createInvoice(db, as('f1'), '', 'cb', 10000, 'nobody@x.in'), 404);
});
test('part payments reduce the balance; the invoice is paid only when the balance reaches zero', async () => {
  const a = await pay(inv, 4000, {reference: 'UTR-1001', receivedOn: Date.now() - 86400_000});
  assert.equal(a.status, 'due'); assert.equal(a.balance, 6000); assert.match(a.receiptNo, /^RC-\d{8}-[A-Z2-9]{5}$/);
  const d = await F.getInvoice(db, as('f1'), inv); assert.equal(d.paid, 4000); assert.equal(d.balance, 6000); assert.equal(d.payments.length, 1);
  await denied(pay(inv, 6001), 409, /more than the balance/);                                       // overpayment refused
  await denied(pay(inv, 100, {reference: 'UTR-1001'}), 409, /already recorded/);                    // the same reference twice
  await denied(pay(inv, 0), 400); await denied(pay(inv, 10.5), 400); await denied(pay(inv, 100, {method: 'gold'}), 400);
  await denied(pay(inv, 100, {receivedOn: Date.now() + 5 * 86400_000}), 400);                      // not in the future
  const b = await pay(inv, 6000, {method: 'cash'}); assert.equal(b.status, 'paid'); assert.equal(b.balance, 0);
  assert.equal((await row(inv)).status, 'paid');
  await denied(pay(inv, 1), 409, /already paid/);
});
test('a voided or cancelled invoice takes no money; a paid invoice cannot be voided', async () => {
  await denied(F.voidInvoice(db, as('f1'), inv, 'wrong amount entered'), 409, /Refund the full amount/);
  const x = (await F.createInvoice(db, as('sa'), 'l2', 'cb', 5000)).id;
  await denied(F.voidInvoice(db, as('sa'), x, 'short'), 400);
  await F.voidInvoice(db, as('sa'), x, 'Duplicate of another invoice');
  assert.deepEqual(await row(x), {status: 'cancelled', void_reason: 'Duplicate of another invoice'});
  await denied(pay(x, 100), 409, /cancelled/); await denied(F.voidInvoice(db, as('sa'), x, 'cancel it again please'), 409);
  await F.createInvoice(db, as('sa'), 'l2', 'cb', 5000);                                           // a cancelled invoice frees the one-open-invoice rule
});
test('refunds: only what was received and not yet returned, with a reason; a full refund of a paid invoice cancels it', async () => {
  await denied(F.recordRefund(db, as('f1'), inv, {amount: 100, method: 'upi'}), 400);                // a reason is required
  await denied(F.recordRefund(db, as('f1'), inv, {amount: 10001, method: 'upi', note: 'Learner withdrew from batch'}), 409, /at most ₹10,000/);
  const r1 = await F.recordRefund(db, as('f1'), inv, {amount: 3000, method: 'bank_transfer', reference: 'RF-77', note: 'Learner withdrew in week one'});
  assert.equal(r1.status, 'paid'); assert.match(r1.receiptNo, /^RF-/);
  let d = await F.getInvoice(db, as('f1'), inv); assert.equal(d.refunded, 3000); assert.equal(d.net, 7000);
  await denied(F.recordRefund(db, as('f1'), inv, {amount: 7001, method: 'upi', note: 'Over the amount held'}), 409, /at most ₹7,000/);
  await denied(F.recordRefund(db, as('f1'), inv, {amount: 100, method: 'upi', reference: 'RF-77', note: 'Entered twice by mistake'}), 409, /already recorded/);
  const r2 = await F.recordRefund(db, as('sa'), inv, {amount: 7000, method: 'cash', note: 'Remaining amount returned'});
  assert.equal(r2.status, 'pending', 'more than ₹5,000 waits for a different approver');
  await F.decideRefund(db, as('f1'), r2.id, true); d = await F.getInvoice(db, as('f1'), inv); assert.equal(d.status, 'cancelled');
  assert.equal(d.net, 0); assert.equal(d.balance, 0); assert.equal(d.void_reason, 'Fully refunded'); assert.equal(d.payments.length, 4);
});
test('refunding part of a part payment leaves the invoice open for the balance', async () => {
  const y = (await F.createInvoice(db, as('f1'), 'l1', 'cb', 8000)).id;
  await pay(y, 2000); await F.recordRefund(db, as('f1'), y, {amount: 2000, method: 'upi', note: 'Paid twice by mistake'});
  assert.equal((await row(y)).status, 'due');
  await F.voidInvoice(db, as('f1'), y, 'Learner chose another course');                             // nothing is held, so it can be cancelled
  assert.equal((await row(y)).status, 'cancelled');
  const z = (await F.createInvoice(db, as('f1'), 'l1', 'cb', 8000)).id; await pay(z, 1000);
  await denied(F.voidInvoice(db, as('f1'), z, 'Learner chose another course'), 409, /Refund it first/);
});
test('two people recording at once cannot overpay (the insert itself checks the balance)', async () => {
  const w = (await F.createInvoice(db, as('f1'), 'l3', 'cb', 3000)).id;
  const results = await Promise.allSettled([pay(w, 2000, {reference: 'A'}), pay(w, 2000, {reference: 'B', method: 'cash'}, 'sa')]);
  assert.equal(results.filter(r => r.status === 'fulfilled').length, 1, 'exactly one of the two fits the balance');
  assert.equal((await F.getInvoice(db, as('f1'), w)).paid, 2000);
});
test('learners see only their own invoice and ledger; staff reading another learner is audited', async () => {
  const mine = await F.myInvoices(db, as('l1')); assert.ok(mine.length >= 1 && mine.every(i => i.paid !== undefined && i.balance !== undefined));
  const d = await F.getInvoice(db, as('l1'), inv); assert.equal(d.payments[0].recorded_by, undefined, 'staff names are not shown to the learner'); assert.equal(d.learner, undefined);
  await denied(F.getInvoice(db, as('l2'), inv), 404); await denied(F.getInvoice(db, as('t1'), inv), 404);
  const n0 = Number((await pg.query("SELECT count(*)::int n FROM audit WHERE action='invoice-read'")).rows[0].n);
  await F.getInvoice(db, as('f1'), inv); assert.equal(Number((await pg.query("SELECT count(*)::int n FROM audit WHERE action='invoice-read'")).rows[0].n), n0 + 1);
});
test('the payment ledger cannot be edited or deleted', async () => {
  await assert.rejects(pg.query("UPDATE invoice_payments SET amount=1"), /cannot be changed/);
  await assert.rejects(pg.query('DELETE FROM invoice_payments'), /cannot be changed/);
});
test('every money action is audited with its details, and Collections reports what is owed and collected', async () => {
  const a = (await pg.query("SELECT detail FROM audit WHERE action='payment-record' ORDER BY seq LIMIT 1")).rows[0].detail;
  assert.equal(a.amount, 4000); assert.equal(a.reference, 'UTR-1001'); assert.equal(a.balanceAfter, 6000);
  assert.ok(Number((await pg.query("SELECT count(*)::int n FROM audit WHERE action IN ('payment-refund','invoice-void')")).rows[0].n) >= 4);
  const desk = await D.financeDesk(db, as('f1'));
  assert.ok(desk.receivedMonth > 0 && desk.refundedMonth > 0 && desk.owed >= 0);
  const all = await D.listInvoices(db, as('f1')); assert.ok(all.every(i => i.balance >= 0 && typeof i.paid === 'number'));
  assert.ok((await D.listInvoices(db, as('f1'), 'part')).every(i => i.status === 'due' && i.paid > 0));
  await denied(D.listInvoices(db, as('t1')), 403);
});
