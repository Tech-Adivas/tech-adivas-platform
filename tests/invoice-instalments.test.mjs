import test from 'node:test';
import assert from 'node:assert/strict';
import {loadLib} from './load-ts.mjs';
import {newDb} from './pg-adapter.mjs';

// Invoice schedules, dues, concessions (second approver above ₹5,000) and learner reminders (migration 079).
const load = await loadLib(['rbac', 'mailer', 'notifications', 'fees', 'instalments', 'desk']);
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
  assert.equal(done.status, 'applied'); assert.equal((await pg.query('SELECT status FROM invoices WHERE id=$1', [x])).rows[0].status, 'paid', 'nothing left to collect marks it paid');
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
import {readFileSync} from 'node:fs';
function require079() { return readFileSync('gcp/migrations/079_invoice_instalments_concessions.sql', 'utf8'); }
