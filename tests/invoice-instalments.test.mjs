import test from 'node:test';
import assert from 'node:assert/strict';
import {loadLib} from './load-ts.mjs';
import {newDb} from './pg-adapter.mjs';

// Invoice schedules, dues, concessions (second approver above ₹5,000) and learner reminders (migration 079).
const load = await loadLib(['rbac', 'mailer', 'notifications', 'fees', 'instalments', 'desk', 'guardians']);
const rbac = await load('rbac'), F = await load('fees'), I = await load('instalments');
const {db, pg} = await newDb();
const users = {sa: 'super_admin', f1: 'finance_admin', ia: 'institute_admin', l1: 'learner', l2: 'learner', l3: 'learner'};
for (const [id, role] of Object.entries(users)) await db.prepare('INSERT INTO students(id,name,email,phone,place,password_hash,salt,created,role,audience) VALUES(?,?,?,?,?,?,?,?,?,?)').bind(id, 'Name ' + id, id + '@x.in', '', '', 'h', 's', 1, role, 'college').run();
await pg.exec("INSERT INTO courses(id,title,category,summary,duration,fee,weeks) VALUES ('cb','Computer Basics','x','s','6w',0,6),('py','Python','x','s','8w',0,8)");
const as = id => ({id, role: users[id]});
const denied = (p, status, re) => assert.rejects(p, e => e instanceof rbac.Denied && (status === undefined || e.status === status) && (!re || re.test(e.message)), 'expected Denied ' + (status ?? ''));
const DAY = 86_400_000, day = I.dayStart, today = day(Date.now());
const sched = async id => (await pg.query('SELECT seq,due_on::bigint,amount::bigint,paid_amount::bigint FROM invoice_instalment_status WHERE invoice_id=$1 ORDER BY seq', [id])).rows.map(r => ({seq: r.seq, due: Number(r.due_on), amount: Number(r.amount), paid: Number(r.paid_amount)}));
const total = async id => Number((await pg.query('SELECT coalesce(sum(amount),0) AS s FROM invoice_instalments WHERE invoice_id=$1', [id])).rows[0].s);
const planRow = (id, status = 'approved', extra = '') => pg.query(`INSERT INTO instalment_plans(id,name,course_id,instalments,schedule,down_payment_text,charges_text,down_payment_percent,interval_days,status,created,updated,proposed_by,approved_by,approved_at ${extra ? ',' + extra.split('|')[0] : ''}) VALUES($1,'Plan '||$1,NULL,4,'s','d','c',25,30,$2,1,1,'sa',$3,1 ${extra ? ',' + extra.split('|')[1] : ''})`, [id, status, status === 'approved' ? 'f1' : null]);

test('the schedule always adds up to the amount: down payment first, the rest equal, leftover rupees on the last', () => {
  const s = I.buildSchedule(10000, {instalments: 4, down_payment_percent: 25, interval_days: 30}, today);
  assert.deepEqual(s.map(x => x.amount), [2500, 2500, 2500, 2500]); assert.deepEqual(s.map(x => (x.due_on - today) / DAY), [0, 30, 60, 90]);
  const odd = I.buildSchedule(10001, {instalments: 3}, today); assert.deepEqual(odd.map(x => x.amount), [3333, 3333, 3335]);
  assert.equal(I.buildSchedule(7, {instalments: 7}, today).length, 7);
  assert.throws(() => I.buildSchedule(3, {instalments: 4}, today), /too small/);
  assert.throws(() => I.checkSchedule(100, [{dueOn: '2026-12-01', amount: 40}, {dueOn: '2026-11-01', amount: 60}]), /date order/);
  assert.throws(() => I.checkSchedule(100, [{dueOn: '2026-12-01', amount: 40}]), /add up/);
  assert.equal(I.dayStart('2026-02-30'), null);
});

let inv;
test('an invoice follows an approved plan; money fills the oldest instalment first and the ledger is never edited', async () => {
  await planRow('p4'); await planRow('pdraft', 'draft');
  await denied(F.createInvoice(db, as('ia'), 'l1', 'cb', 10000, '', {planId: 'p4'}), 403);
  await denied(F.createInvoice(db, as('f1'), 'l1', 'cb', 10000, '', {planId: 'pdraft'}), 409, /approved/);
  await denied(F.createInvoice(db, as('f1'), 'l1', 'cb', 10000, '', {planId: 'nope'}), 409);
  inv = (await F.createInvoice(db, as('f1'), 'l1', 'cb', 10000, '', {planId: 'p4', startOn: '2026-01-10'})).id;
  assert.deepEqual((await sched(inv)).map(x => x.amount), [2500, 2500, 2500, 2500]);
  await F.recordPayment(db, as('f1'), inv, {amount: 3000, method: 'upi', reference: 'U1'});
  assert.deepEqual((await sched(inv)).map(x => x.paid), [2500, 500, 0, 0], 'the first instalment is covered, the next is part paid');
  const d = await F.getInvoice(db, as('f1'), inv); assert.equal(d.instalments.length, 4); assert.equal(d.instalments[1].balance, 2000); assert.equal(d.list_amount, 10000);
  const mine = await F.myInvoices(db, as('l1')); assert.equal(mine[0].instalments.length, 4, 'the learner sees their own schedule');
  await denied(F.createInvoice(db, as('f1'), 'l1', 'cb', 500, ''), 409, /already has an unpaid/);
  assert.equal((await pg.query('SELECT count(*)::int n FROM invoice_instalments WHERE invoice_id=$1', [inv])).rows[0].n, 4, 'the refused invoice left no instalments behind');
});
test('an unpaid invoice can be re-planned; instalments already covered stay as they are; a reason is required', async () => {
  const before = await sched(inv);
  await denied(F.replanInvoice(db, as('f1'), inv, [{dueOn: '2026-06-01', amount: 7500}], 'short'), 400);
  await denied(F.replanInvoice(db, as('f1'), inv, [{dueOn: '2026-06-01', amount: 7000}], 'learner asked for more time'), 400, /add up/);
  await denied(F.replanInvoice(db, as('ia'), inv, [{dueOn: '2026-06-01', amount: 7500}], 'learner asked for more time'), 403);
  await F.replanInvoice(db, as('f1'), inv, [{dueOn: '2026-06-01', amount: 4000}, {dueOn: '2026-07-01', amount: 3500}], 'learner asked for more time');
  const after = await sched(inv);
  assert.deepEqual(after.map(x => x.amount), [2500, 4000, 3500]); assert.equal(after[0].due, before[0].due, 'the paid instalment is untouched'); assert.equal(await total(inv), 10000);
  assert.deepEqual(after.map(x => x.paid), [2500, 500, 0]);
  const log = (await pg.query("SELECT detail FROM audit WHERE action='invoice-replan'")).rows; assert.equal(log.length, 1);
});
test('dues list overdue, today and next week, with the learner and what is still owed', async () => {
  await F.createInvoice(db, as('f1'), 'l2', 'py', 3000, '', {startOn: today});
  const all = await F.instalmentDues(db, as('f1'), 'all'), od = await F.instalmentDues(db, as('f1'), 'overdue'), td = await F.instalmentDues(db, as('f1'), 'today');
  assert.ok(od.rows.every(r => r.days_overdue > 0)); assert.equal(td.rows.length, 1); assert.equal(td.rows[0].learner, 'Name l2'); assert.equal(td.rows[0].balance, 3000);
  assert.equal(all.rows.find(r => r.invoice_id === inv && r.seq === 2).balance, 3500, 'the part-paid instalment shows what is left');
  assert.ok(od.overdue >= 3500);
  await denied(F.instalmentDues(db, as('l1'), 'all'), 403);
});
test('a concession up to ₹5,000 is applied at once and comes off the last instalments; the amount payable and list amount differ', async () => {
  await denied(F.requestConcession(db, as('ia'), inv, {amount: 100, reason: 'scholarship for learner'}), 403);
  await denied(F.requestConcession(db, as('f1'), inv, {amount: 100, reason: 'short'}), 400);
  const c = await F.requestConcession(db, as('f1'), inv, {amount: 4000, reason: 'merit scholarship, approved by management'});
  assert.equal(c.status, 'applied');
  const d = await F.getInvoice(db, as('f1'), inv); assert.equal(d.amount, 6000); assert.equal(d.list_amount, 10000); assert.equal(d.concessions[0].status, 'applied');
  assert.deepEqual((await sched(inv)).map(x => x.amount), [2500, 3500], 'the later instalments absorb it: 3,500 is removed, then 500 more from the one before'); assert.equal(await total(inv), 6000);
});
test('a concession above ₹5,000 waits for a different approver; the requester cannot decide it; the database refuses a self-approval', async () => {
  const x = (await F.createInvoice(db, as('f1'), 'l3', 'cb', 20000, '', {instalments: [{dueOn: '2027-01-01', amount: 10000}, {dueOn: '2027-02-01', amount: 10000}]})).id;
  const c = await F.requestConcession(db, as('f1'), x, {amount: 6000, reason: 'sibling discount approved by director'});
  assert.equal(c.status, 'pending'); assert.equal((await F.getInvoice(db, as('f1'), x)).amount, 20000, 'nothing changes until it is approved');
  assert.equal((await F.pendingConcessions(db, as('sa'))).length, 1);
  await denied(F.decideConcession(db, as('f1'), c.id, true), 403, /you asked for/);
  await denied(F.decideConcession(db, as('ia'), c.id, true), 403);
  await assert.rejects(pg.query("UPDATE invoice_concessions SET status='applied',decided_by=requested_by,decided_at=1 WHERE id=$1", [c.id]), /concession_limit_check/, 'the database enforces the rule too');
  await F.decideConcession(db, as('sa'), c.id, true);
  const d = await F.getInvoice(db, as('f1'), x); assert.equal(d.amount, 14000); assert.deepEqual(d.instalments.map(i => i.amount), [10000, 4000]);
  await denied(F.decideConcession(db, as('sa'), c.id, true), 409, /already/);
  const r = await F.requestConcession(db, as('sa'), x, {amount: 9000, reason: 'second request to be rejected'});
  await F.decideConcession(db, as('f1'), r.id, false); assert.equal((await F.getInvoice(db, as('f1'), x)).amount, 14000);
  await F.recordPayment(db, as('f1'), x, {amount: 13000, method: 'cash'});
  await denied(F.requestConcession(db, as('f1'), x, {amount: 2000, reason: 'more than is left to collect'}), 409, /below what has already been received/);
  const done = await F.requestConcession(db, as('f1'), x, {amount: 1000, reason: 'closing the last balance'});
  assert.equal(done.status, 'pending', 'concessions already given on the invoice (6,000) count towards the limit, so even 1,000 more needs the second approver');
  await F.decideConcession(db, as('sa'), done.id, true); assert.equal((await pg.query('SELECT status FROM invoices WHERE id=$1', [x])).rows[0].status, 'paid', 'nothing left to collect marks it paid');
});
test('an approved offer gives its own discount, only for its courses and dates, and stackable rules hold', async () => {
  await pg.exec("INSERT INTO offers(id,kind,title,discount_amount,course_ids,status,proposed_by,approved_by,approved_at,created,updated,stackable) VALUES('o1','other','Early bird',1500,'py','approved','sa','f1',1,1,1,false),('o2','other','Draft offer',500,'','draft',NULL,NULL,NULL,1,1,false)");
  const y = (await F.createInvoice(db, as('f1'), '', 'py', 8000, 'l1@x.in', {startOn: '2027-03-01'})).id;
  await denied(F.requestConcession(db, as('f1'), y, {offerId: 'o2'}), 409, /approved offer/);
  const c = await F.requestConcession(db, as('f1'), y, {offerId: 'o1'}); assert.equal(c.status, 'applied'); assert.equal((await F.getInvoice(db, as('f1'), y)).amount, 6500);
  await denied(F.requestConcession(db, as('f1'), y, {offerId: 'o1'}), 409, /cannot be combined/);
  await pg.exec("UPDATE offers SET course_ids='cb' WHERE id='o1'"); await F.voidInvoice(db, as('f1'), y, 'recreating for another course');
  const z = (await F.createInvoice(db, as('f1'), '', 'py', 8000, 'l1@x.in')).id; await denied(F.requestConcession(db, as('f1'), z, {offerId: 'o1'}), 409, /does not apply/);
});
test('reminders: 3 days before, on the day and weekly once late; the same one is never sent twice', async () => {
  const {db: d2, pg: p2} = await newDb();
  await d2.prepare('INSERT INTO students(id,name,email,phone,place,password_hash,salt,created,role,audience) VALUES(?,?,?,?,?,?,?,?,?,?)').bind('f1', 'F', 'f@x.in', '', '', 'h', 's', 1, 'finance_admin', 'college').run();
  await d2.prepare('INSERT INTO students(id,name,email,phone,place,password_hash,salt,created,role,audience) VALUES(?,?,?,?,?,?,?,?,?,?)').bind('l1', 'L', 'l@x.in', '', '', 'h', 's', 1, 'learner', 'college').run();
  await p2.exec("INSERT INTO courses(id,title,category,summary,duration,fee,weeks) VALUES ('cb','Computer Basics','x','s','6w',0,6)");
  const now = Date.now(), t = day(now);
  await F.createInvoice(d2, {id: 'f1', role: 'finance_admin'}, 'l1', 'cb', 9000, '', {instalments: [{dueOn: t - 7 * DAY, amount: 3000}, {dueOn: t + 2 * DAY, amount: 3000}, {dueOn: t + 40 * DAY, amount: 3000}]});
  const first = await F.notifyInstalmentsDue(d2, now); assert.equal(first.sent, 2, 'one overdue by exactly a week, one due in two days; the far one is left alone');
  assert.equal((await F.notifyInstalmentsDue(d2, now)).sent, 0, 'running again the same day sends nothing');
  const titles = (await p2.query('SELECT title FROM notifications WHERE user_id=$1 ORDER BY title', ['l1'])).rows.map(r => r.title); assert.ok(titles.some(x => /7 days overdue/.test(x)) && titles.some(x => /is due on/.test(x)));
  assert.equal((await F.notifyInstalmentsDue(d2, now + 2 * DAY)).sent, 1, 'two days later the second one is due today');
  await p2.query("UPDATE invoice_payments SET amount=amount"); // ledger untouched: nothing to assert beyond the call not failing for paid invoices
});
test('invoices that existed before get one instalment for the whole amount, due the day they were raised', async () => {
  const {db: d3, pg: p3} = await newDb({upTo: '078_finance_export_fee_views.sql'});
  await d3.prepare('INSERT INTO students(id,name,email,phone,place,password_hash,salt,created,role,audience) VALUES(?,?,?,?,?,?,?,?,?,?)').bind('l1', 'L', 'l@x.in', '', '', 'h', 's', 1, 'learner', 'college').run();
  await p3.exec("INSERT INTO courses(id,title,category,summary,duration,fee,weeks) VALUES ('cb','Computer Basics','x','s','6w',0,6)");
  await p3.exec("INSERT INTO invoices(id,student_id,course_id,amount,created_by,created) VALUES('old','l1','cb',5000,'l1',1700000000000),('oldc','l1','cb',900,'l1',1700000000001)"); await p3.exec("UPDATE invoices SET status='cancelled' WHERE id='oldc'");
  await p3.exec(require079());
  const rows = (await p3.query('SELECT invoice_id,amount::int a,due_on::bigint d FROM invoice_instalments')).rows; assert.deepEqual(rows.map(r => [r.invoice_id, r.a, Number(r.d)]), [['old', 5000, 1700000000000]]);
  assert.equal(Number((await p3.query("SELECT list_amount FROM invoices WHERE id='old'")).rows[0].list_amount), 5000);
});
for (const id of ['l4', 'l5', 'l6', 'l7', 'l8']) await db.prepare('INSERT INTO students(id,name,email,phone,place,password_hash,salt,created,role,audience) VALUES(?,?,?,?,?,?,?,?,?,?)').bind(id, 'Name ' + id, id + '@x.in', '9000000000', 'Madurai', 'h', 's', Date.now(), 'learner', 'college').run();
test('refunds above ₹5,000 need a different approver and are posted only when approved; the database refuses self-approval', async () => {
  const x = (await F.createInvoice(db, as('f1'), '', 'cb', 30000, 'l4@x.in', {startOn: '2027-04-01'})).id;
  await F.recordPayment(db, as('f1'), x, {amount: 20000, method: 'upi', reference: 'R-1'});
  const small = await F.recordRefund(db, as('f1'), x, {amount: 5000, method: 'upi', note: 'Paid twice by mistake'}); assert.equal(small.status, 'due', 'up to ₹5,000 is posted at once');
  const big = await F.recordRefund(db, as('f1'), x, {amount: 6000, method: 'upi', note: 'Learner withdrew from the batch'}); assert.equal(big.status, 'pending');
  assert.equal((await F.getInvoice(db, as('f1'), x)).refunded, 5000, 'nothing is posted until it is approved');
  await denied(F.recordRefund(db, as('f1'), x, {amount: 6000, method: 'cash', note: 'A second refund while one waits'}), 409, /already waiting/);
  await denied(F.recordRefund(db, as('f1'), x, {amount: 16000, method: 'cash', note: 'More than was received'}), 409, /at most/);
  assert.equal((await F.pendingRefunds(db, as('sa'))).length, 1);
  await denied(F.decideRefund(db, as('f1'), big.id, true), 403, /you asked for/); await denied(F.decideRefund(db, as('ia'), big.id, true), 403);
  await assert.rejects(pg.query("UPDATE invoice_refund_requests SET status='approved',decided_by=requested_by,decided_at=1 WHERE id=$1", [big.id]), /refund_request_decision_check/);
  await F.decideRefund(db, as('sa'), big.id, true);
  const d = await F.getInvoice(db, as('f1'), x); assert.equal(d.refunded, 11000); assert.equal(d.payments.at(-1).kind, 'refund');
  const again = await F.recordRefund(db, as('f1'), x, {amount: 6000, method: 'upi', note: 'Another refund to be rejected'}); await F.decideRefund(db, as('sa'), again.id, false);
  assert.equal((await F.getInvoice(db, as('f1'), x)).refunded, 11000, 'a rejected refund posts nothing');
});
test('invoice numbers are unique and sequential; GST is split in whole rupees, inclusive or exclusive, and re-worked after a concession', async () => {
  const a = await F.createInvoice(db, as('f1'), '', 'py', 11800, 'l5@x.in', {gstPercent: 18, taxMode: 'inclusive', startOn: '2027-05-01'});
  const d = await F.getInvoice(db, as('f1'), a.id); assert.match(a.invoiceNo, /^INV-\d{5}$/); assert.equal(d.invoice_no, a.invoiceNo);
  assert.deepEqual([d.amount, d.base_amount, d.gst_amount, d.gst_percent], [11800, 10000, 1800, 18]);
  const b = await F.createInvoice(db, as('f1'), '', 'py', 10000, 'l6@x.in', {gstPercent: 18, taxMode: 'exclusive', startOn: '2027-05-01'});
  const e = await F.getInvoice(db, as('f1'), b.id); assert.deepEqual([e.amount, e.base_amount, e.gst_amount], [11800, 10000, 1800], 'exclusive adds GST to the amount entered');
  assert.notEqual(a.invoiceNo, b.invoiceNo);
  assert.deepEqual(F.taxSplit(1000, 5, 'inclusive'), {total: 1000, base: 952, gst: 48}); assert.deepEqual(F.taxSplit(1000, 0, 'inclusive'), {total: 1000, base: 1000, gst: 0});
  await denied(F.createInvoice(db, as('f1'), '', 'cb', 1000, 'l7@x.in', {gstPercent: 40}), 400);
  await F.requestConcession(db, as('f1'), a.id, {amount: 1180, reason: 'merit scholarship, approved by management'});
  const c = await F.getInvoice(db, as('f1'), a.id); assert.deepEqual([c.amount, c.base_amount, c.gst_amount], [10620, 9000, 1620], 'GST follows the new total');
  assert.equal((await pg.query("SELECT count(*)::int n FROM invoices WHERE invoice_no IS NULL")).rows[0].n, 0);
});
test('an offer cannot be used more times than its quantity', async () => {
  await pg.exec("INSERT INTO offers(id,kind,title,discount_amount,course_ids,status,proposed_by,approved_by,approved_at,created,updated,stackable,quantity) VALUES('oq','other','Two only',500,'','approved','sa','f1',1,1,1,false,1)");
  const u = (await F.createInvoice(db, as('f1'), '', 'cb', 9000, 'l7@x.in', {startOn: '2027-06-01'})).id;
  await F.requestConcession(db, as('f1'), u, {offerId: 'oq'});
  await F.voidInvoice(db, as('f1'), u, 'recreating to test the quantity');
  const v = (await F.createInvoice(db, as('f1'), '', 'cb', 9000, 'l7@x.in')).id;
  await denied(F.requestConcession(db, as('f1'), v, {offerId: 'oq'}), 409, /full number of times/);
});
test('an unpaid invoice with no money can have its amount corrected, with a reason; otherwise it cannot', async () => {
  const k = (await F.createInvoice(db, as('f1'), '', 'cb', 9900, 'l8@x.in', {gstPercent: 18, taxMode: 'inclusive', startOn: '2027-07-01'}));
  await denied(F.reviseInvoiceAmount(db, as('f1'), k.id, 39900, 'short'), 400); await denied(F.reviseInvoiceAmount(db, as('ia'), k.id, 39900, 'fee was entered wrongly'), 403);
  await F.reviseInvoiceAmount(db, as('f1'), k.id, 39900, 'The course fee is 39,900, not 9,900');
  const d = await F.getInvoice(db, as('f1'), k.id); assert.deepEqual([d.amount, d.list_amount, d.base_amount, d.gst_amount], [39900, 39900, 33814, 6086]); assert.deepEqual(d.instalments.map(i => i.amount), [39900]);
  await F.recordPayment(db, as('f1'), k.id, {amount: 100, method: 'cash'});
  await denied(F.reviseInvoiceAmount(db, as('f1'), k.id, 5000, 'trying to lower it after a payment'), 409, /can only be increased/);
});
test('an invoice raised for the first instalment only and paid in full can be raised to the full fee: what was paid stays, the rest is a new instalment, and it is open again', async () => {
  const k = (await F.createInvoice(db, as('f1'), '', 'py', 9900, 'l9@x.in', {startOn: '2027-11-01', gstPercent: 18, taxMode: 'inclusive'}));
  await F.recordPayment(db, as('f1'), k.id, {amount: 9900, method: 'upi', reference: 'FULL-1'});
  assert.equal((await F.getInvoice(db, as('f1'), k.id)).status, 'paid');
  await denied(F.reviseInvoiceAmount(db, as('f1'), k.id, 9900, 'same amount, nothing to change'), 409, /can only be increased/);
  await denied(F.reviseInvoiceAmount(db, as('f1'), k.id, 39900, 'short'), 400); await denied(F.reviseInvoiceAmount(db, as('ia'), k.id, 39900, 'invoice was for the first instalment only'), 403);
  await F.reviseInvoiceAmount(db, as('f1'), k.id, 39900, 'Invoice was raised for the first instalment only', '2027-12-15');
  const d = await F.getInvoice(db, as('f1'), k.id);
  assert.deepEqual([d.status, d.amount, d.paid, d.balance, d.base_amount, d.gst_amount], ['due', 39900, 9900, 30000, 33814, 6086]);
  assert.deepEqual(d.instalments.map(i => [i.amount, i.paid]), [[9900, 9900], [30000, 0]]); assert.equal(d.instalments[1].due_on, I.dayStart('2027-12-15'));
  assert.equal(d.payments.length, 1, 'the receipt is untouched');
  await F.recordPayment(db, as('f1'), k.id, {amount: 30000, method: 'cash'}); assert.equal((await F.getInvoice(db, as('f1'), k.id)).status, 'paid');
});
test('an invoice can be split into equal instalments with an optional down payment, with no approved plan needed; wrong choices are refused', async () => {
  const a = await F.createInvoice(db, as('f1'), '', 'py', 14900, 'l11@x.in', {startOn: '2028-01-05', split: {count: 3, intervalDays: 30, downPercent: 40}, gstPercent: 18, taxMode: 'inclusive'});
  const d = await F.getInvoice(db, as('f1'), a.id); assert.deepEqual(d.instalments.map(i => i.amount), [5960, 4470, 4470]); assert.equal(d.instalments.reduce((t, i) => t + i.amount, 0), 14900);
  assert.equal(d.instalments[1].due_on - d.instalments[0].due_on, 30 * DAY);
  await F.voidInvoice(db, as('f1'), a.id, 'testing the split again');
  await denied(F.createInvoice(db, as('f1'), '', 'py', 1000, 'l11@x.in', {split: {count: 1}}), 400, /2 to 60/); await denied(F.createInvoice(db, as('f1'), '', 'py', 1000, 'l11@x.in', {split: {count: 3, downPercent: 95}}), 400);
  const e = await F.createInvoice(db, as('f1'), '', 'py', 3000, 'l11@x.in', {startOn: '2028-02-01', split: {count: 3}, gstPercent: 18, taxMode: 'exclusive'}); const g = await F.getInvoice(db, as('f1'), e.id);
  assert.equal(g.amount, 3540); assert.deepEqual(g.instalments.map(i => i.amount), [1180, 1180, 1180]);
});
test('the printed invoice document carries the template fields, is limited to staff, the learner and a linked parent, and words the total the Indian way', async () => {
  const W = await (await loadLib(['money-words']))('money-words');
  assert.equal(W.rupeesInWords(39900), 'Rupees Thirty Nine Thousand Nine Hundred Only'); assert.equal(W.rupeesInWords(1250000), 'Rupees Twelve Lakh Fifty Thousand Only'); assert.equal(W.rupeesInWords(0), 'Rupees Zero Only'); assert.equal(W.rupeesInWords(10500), 'Rupees Ten Thousand Five Hundred Only'); assert.equal(W.rupeesInWords(1_00_00_000), 'Rupees One Crore Only');
  await db.prepare('INSERT INTO students(id,name,email,phone,place,password_hash,salt,created,role,audience) VALUES(?,?,?,?,?,?,?,?,?,?)').bind('l12', 'Name l12', 'l12@x.in', '9000000000', 'Madurai', 'h', 's', Date.now(), 'learner', 'college').run();
  await pg.query("INSERT INTO guardianships(id,guardian_id,student_id,relationship,learner_consent,verified_by,verified_at,created) VALUES('g12','pa1','l12','mother',1,'sa',1,1)");
  const k = (await F.createInvoice(db, as('f1'), '', 'py', 11800, 'l12@x.in', {startOn: '2028-03-01', gstPercent: 18, taxMode: 'inclusive', split: {count: 2, intervalDays: 30}}));
  await F.recordPayment(db, as('f1'), k.id, {amount: 5900, method: 'upi', reference: 'U-DOC'});
  const d = await F.invoiceDocument(db, as('f1'), k.id);
  assert.deepEqual([d.invoice_no, d.learner.name, d.course, d.subtotal, d.discount, d.tax, d.total, d.received, d.balance, d.words], [k.invoiceNo, 'Name l12', 'Python', 10000, 0, 1800, 11800, 5900, 5900, 'Rupees Eleven Thousand Eight Hundred Only']);
  assert.equal(d.payments[0].reference, 'U-DOC'); assert.equal(d.due_on, d.instalments[1].due_on, 'the due date is the next unpaid instalment'); assert.equal(d.institute.phone, '7904490016');
  assert.equal((await F.invoiceDocument(db, {id: 'l12', role: 'learner'}, k.id)).invoice_no, k.invoiceNo);
  await denied(F.invoiceDocument(db, {id: 'l11', role: 'learner'}, k.id), 404); await denied(F.invoiceDocument(db, {id: 'pa2', role: 'parent'}, k.id, 'l12'), 404);
  assert.equal((await F.invoiceDocument(db, {id: 'pa1', role: 'parent'}, k.id, 'l12')).invoice_no, k.invoiceNo, 'a linked parent may open it');
  await F.requestConcession(db, as('f1'), k.id, {amount: 1180, reason: 'merit scholarship for the document test'});
  const c = await F.invoiceDocument(db, as('f1'), k.id); assert.deepEqual([c.subtotal, c.discount, c.tax, c.total], [10000, 1000, 1620, 10620]);
});
test('the agreed fee from admission is found by e-mail and course', async () => {
  await pg.exec("INSERT INTO course_fees(course_id,amount,updated_by,updated) VALUES('py',39900,'sa',1) ON CONFLICT (course_id) DO UPDATE SET amount=39900");
  const none = await F.agreedFee(db, as('f1'), 'nobody@x.in', 'py'); assert.deepEqual([none.agreed, none.courseFee], [null, null]);
  await denied(F.agreedFee(db, as('l1'), 'l1@x.in', 'py'), 403);
});
for (const id of ['l9', 'l10', 'l11', 'pa1', 'pa2']) await db.prepare('INSERT INTO students(id,name,email,phone,place,password_hash,salt,created,role,audience) VALUES(?,?,?,?,?,?,?,?,?,?)').bind(id, 'Name ' + id, id + '@x.in', '9000000000', 'Madurai', 'h', 's', Date.now(), id.startsWith('pa') ? 'parent' : 'learner', 'college').run();
test('a cheque waits for clearance; a bounce stops it counting as money received and reopens the invoice; the ledger rows stay as they were', async () => {
  const k = (await F.createInvoice(db, as('f1'), '', 'cb', 10000, 'l9@x.in', {startOn: '2027-08-01'})).id;
  const r = await F.recordPayment(db, as('f1'), k, {amount: 10000, method: 'cheque', reference: 'CHQ-1'}); assert.equal(r.status, 'paid');
  const wait = await F.pendingClearances(db, as('f1')); assert.equal(wait.length, 1); assert.equal(wait[0].learner, 'Name l9'); await denied(F.pendingClearances(db, as('ia')), 403);
  await denied(F.decideClearance(db, as('f1'), wait[0].id, 'bounced', ''), 400, /why it bounced/); await denied(F.decideClearance(db, as('f1'), wait[0].id, 'maybe', ''), 400);
  await F.decideClearance(db, as('f1'), wait[0].id, 'bounced', 'Insufficient funds');
  const d = await F.getInvoice(db, as('f1'), k); assert.equal(d.status, 'due'); assert.equal(d.paid, 0); assert.equal(d.balance, 10000); assert.equal(d.payments.length, 1, 'the payment row is still there');
  assert.deepEqual((await sched(k)).map(x => x.paid), [0], 'the schedule follows the totals');
  await denied(F.decideClearance(db, as('f1'), wait[0].id, 'cleared', ''), 409, /already/);
  assert.equal((await pg.query("SELECT count(*)::int n FROM notifications WHERE kind='fees.bounced'")).rows[0].n, 1);
  const ok = await F.recordPayment(db, as('f1'), k, {amount: 4000, method: 'cheque', reference: 'CHQ-2'}); const w2 = await F.pendingClearances(db, as('f1')); await F.decideClearance(db, as('f1'), w2[0].id, 'cleared', '');
  assert.equal((await F.getInvoice(db, as('f1'), k)).paid, 4000); assert.equal((await F.pendingClearances(db, as('f1'))).length, 0);
  await assert.rejects(pg.query("UPDATE invoice_payments SET amount=1 WHERE id=$1", [ok.id]), /cannot be changed/);
});
test('a bounced cheque is left out of the export to Finance', async () => {
  const n = (await pg.query("SELECT count(*)::int n FROM finance_export_payments p JOIN payment_clearances c ON c.payment_id=p.id WHERE c.status='bounced'")).rows[0].n;
  assert.equal(n, 0); assert.ok((await pg.query("SELECT count(*)::int n FROM payment_clearances WHERE status='bounced'")).rows[0].n > 0);
});
test('the learner and a linked parent see fees, schedule and receipts; no one else does; staff names are left out', async () => {
  const k = (await F.createInvoice(db, as('f1'), '', 'py', 9000, 'l10@x.in', {startOn: '2027-09-01'})).id;
  await F.recordPayment(db, as('f1'), k, {amount: 3000, method: 'upi', reference: 'U-9'});
  const mine = await F.myFees(db, {id: 'l10', role: 'learner'}); assert.equal(mine.invoices.length, 1); assert.deepEqual([mine.totals.billed, mine.totals.paid, mine.totals.balance], [9000, 3000, 6000]);
  assert.equal(mine.invoices[0].payments[0].receipt_no.slice(0, 3), 'RC-'); assert.doesNotMatch(JSON.stringify(mine), /Name f1|recorded_by/);
  await denied(F.myFees(db, {id: 'pa1', role: 'parent'}), 403);
  await pg.query("INSERT INTO guardianships(id,guardian_id,student_id,relationship,learner_consent,verified_by,verified_at,created) VALUES('g1','pa1','l10','mother',1,'sa',1,1)");
  const gl = await load('guardians'); const kids = await gl.childFees(db, {id: 'pa1', role: 'parent'}, 'l10'); assert.equal(kids.invoices[0].invoice_no, mine.invoices[0].invoice_no);
  await assert.rejects(gl.childFees(db, {id: 'pa2', role: 'parent'}, 'l10'), e => e.status === 404, 'another family sees nothing');
  await assert.rejects(gl.childFees(db, {id: 'l11', role: 'learner'}, 'l10'), e => e.status === 403);
  assert.equal((await pg.query("SELECT count(*)::int n FROM notifications WHERE user_id='l10' AND kind='fees.receipt'")).rows[0].n, 1, 'the learner is told about the receipt');
  await denied(F.getInvoice(db, {id: 'l11', role: 'learner'}, k), 404);
});
test('bulk invoicing bills everyone in a batch who has no open invoice, at the agreed fee or the course fee, and reports who was skipped', async () => {
  await pg.exec("INSERT INTO course_fees(course_id,amount,updated_by,updated) VALUES('cb',20000,'sa',1) ON CONFLICT (course_id) DO UPDATE SET amount=20000");
  await pg.exec("INSERT INTO batches(id,code,course_id,mode,capacity,starts_on,status,created) VALUES('b1','CB-01','cb','online',20,1,'open',1)");
  await pg.exec("INSERT INTO batch_members(batch_id,student_id,status,joined) VALUES('b1','l11','active',1),('b1','l4','active',1),('b1','l8','withdrawn',1)");
  await denied(F.bulkInvoice(db, as('ia'), {batchId: 'b1', dryRun: true}), 403); await denied(F.bulkInvoice(db, as('f1'), {batchId: 'nope'}), 404);
  const preview = await F.bulkInvoice(db, as('f1'), {batchId: 'b1', dryRun: true}); assert.deepEqual(preview.learners.map(l => [l.id, l.amount, l.source]).sort(), [['l11', 20000, 'course fee']], 'l4 already has an open invoice for this course; the withdrawn learner is left out');
  const done = await F.bulkInvoice(db, as('f1'), {batchId: 'b1', startOn: '2027-10-01', gstPercent: 18, taxMode: 'inclusive'}); assert.equal(done.created.length, 1); assert.equal(done.created[0].amount, 20000); assert.match(done.created[0].invoiceNo, /^INV-/);
  assert.equal((await F.bulkInvoice(db, as('f1'), {batchId: 'b1', dryRun: true})).learners.length, 0, 'running it again bills no one twice');
});
test('the collection report groups money by day, person and method, nets refunds and leaves bounced cheques out', async () => {
  const ymd = off => new Date(Date.now() + 19800000 + off * DAY).toISOString().slice(0, 10), rep = await F.collectionReport(db, as('f1'), ymd(-30), ymd(1));
  assert.ok(rep.rows.length > 0 && rep.total > 0); assert.ok(rep.byMethod.upi > 0 && rep.byMethod.cheque >= 0);
  assert.ok(rep.rows.every(r => r.person && /^\d{4}-\d{2}-\d{2}$/.test(r.day))); assert.ok(rep.rows.some(r => r.person === 'Name f1'));
  await denied(F.collectionReport(db, as('ia'), '2026-01-01', '2026-01-31'), 403); await denied(F.collectionReport(db, as('f1'), '2026-02-01', '2026-01-01'), 400);
  const bounced = (await pg.query("SELECT sum(p.amount)::int s FROM invoice_payments p JOIN payment_clearances c ON c.payment_id=p.id WHERE c.status='bounced'")).rows[0].s;
  assert.equal(bounced, 10000, 'the bounced cheque exists in the ledger but not in the report'); const cheques = rep.rows.filter(r => r.method === 'cheque').reduce((a, r) => a + r.received, 0); assert.equal(cheques, 4000);
});
test('the daily digest tells Finance once a day how much is overdue and how many cheques are waiting', async () => {
  const {db: d4, pg: p4} = await newDb();
  for (const [id, role] of [['f1', 'finance_admin'], ['l1', 'learner']]) await d4.prepare('INSERT INTO students(id,name,email,phone,place,password_hash,salt,created,role,audience) VALUES(?,?,?,?,?,?,?,?,?,?)').bind(id, id, id + '@x.in', '', '', 'h', 's', 1, role, 'college').run();
  await p4.exec("INSERT INTO courses(id,title,category,summary,duration,fee,weeks) VALUES ('cb','Computer Basics','x','s','6w',0,6)");
  const now = Date.now(); assert.equal((await F.notifyFinanceDigest(d4, now)).sent, 0, 'nothing overdue, nothing sent');
  await F.createInvoice(d4, {id: 'f1', role: 'finance_admin'}, 'l1', 'cb', 6000, '', {instalments: [{dueOn: I.dayStart(now) - 3 * DAY, amount: 6000}]});
  assert.equal((await F.notifyFinanceDigest(d4, now)).sent, 1); assert.equal((await F.notifyFinanceDigest(d4, now)).sent, 0, 'once a day');
  const msg = (await p4.query("SELECT title,body FROM notifications WHERE kind='fees.digest'")).rows[0]; assert.match(msg.title, /1 instalment is overdue/); assert.match(msg.body, /₹6,000/);
});
import {readFileSync} from 'node:fs';
function require079() { return readFileSync('gcp/migrations/079_invoice_instalments_concessions.sql', 'utf8'); }
const D = await load('desk');
test('the invoice list says how many invoices each filter holds, and each filter returns exactly its own', async () => {
  const all = await D.listInvoicesPage(db, as('f1'), undefined);
  const c = all.counts; assert.equal(c.all, all.invoices.length); assert.equal(c.all, c.due + c.paid + c.cancelled, 'every invoice is due, paid or cancelled');
  for (const [f, n] of [['due', c.due], ['part', c.part], ['paid', c.paid], ['cancelled', c.cancelled]]) assert.equal((await D.listInvoicesPage(db, as('f1'), f)).invoices.length, n, f);
  assert.ok(c.paid > 0 && c.part <= c.due);
});

test('F-04: refunds count in total towards the ₹5,000 limit, so small refunds cannot be stacked past the second approver', async () => {
  for (const id of ['m90', 'm91', 'm92']) await db.prepare('INSERT INTO students(id,name,email,phone,place,password_hash,salt,created,role,audience) VALUES(?,?,?,?,?,?,?,?,?,?)').bind(id, 'Name ' + id, id + '@x.in', '9000000000', 'Madurai', 'h', 's', Date.now(), 'learner', 'college').run();
  const x = (await F.createInvoice(db, as('f1'), '', 'cb', 30000, 'm90@x.in', {startOn: '2027-04-01'})).id;
  await F.recordPayment(db, as('f1'), x, {amount: 20000, method: 'upi', reference: 'R-F04'});
  assert.equal((await F.recordRefund(db, as('f1'), x, {amount: 4000, method: 'upi', note: 'Paid twice by mistake'})).status, 'due');
  const next = await F.recordRefund(db, as('f1'), x, {amount: 2000, method: 'upi', note: 'A second small refund the same week'});
  assert.equal(next.status, 'pending', '4,000 already returned, so 2,000 more passes the 5,000 limit and waits for a different approver');
  assert.equal((await F.getInvoice(db, as('f1'), x)).refunded, 4000);
});
test('F-04: concessions count in total, and a concession that could never apply is refused when asked for', async () => {
  const x = (await F.createInvoice(db, as('f1'), '', 'cb', 30000, 'm91@x.in', {startOn: '2027-04-01'})).id;
  assert.equal((await F.requestConcession(db, as('f1'), x, {amount: 3000, reason: 'first scholarship instalment'})).status, 'applied');
  assert.equal((await F.requestConcession(db, as('f1'), x, {amount: 3000, reason: 'second scholarship instalment'})).status, 'pending');
  await F.recordPayment(db, as('f1'), x, {amount: 20000, method: 'cash'});
  await denied(F.requestConcession(db, as('f1'), x, {amount: 9000, reason: 'more than is left to collect now'}), 409, /below what has already been received/);
});
test('F-05: an unpaid invoice can be corrected a little, but a cut above the concession limit goes through a concession', async () => {
  const x = (await F.createInvoice(db, as('f1'), '', 'cb', 20000, 'm92@x.in', {startOn: '2027-04-01'})).id;
  await denied(F.reviseInvoiceAmount(db, as('f1'), x, 1000, 'Typed the wrong amount at the counter'), 409, /record a concession/);
  await F.reviseInvoiceAmount(db, as('f1'), x, 16000, 'Corrected a typing error in the amount');
  assert.equal((await F.getInvoice(db, as('f1'), x)).amount, 16000);
  await F.reviseInvoiceAmount(db, as('f1'), x, 18000, 'Added the books charge that was left out');
  assert.equal((await F.getInvoice(db, as('f1'), x)).amount, 18000);
});
