import test from 'node:test';
import assert from 'node:assert/strict';
import {loadLib} from './load-ts.mjs';
import {newDb} from './pg-adapter.mjs';

// Commercial terms (migration 061): payment methods, instalment plans, course terms and offers. Nothing is public until a second person approves it.
const load = await loadLib(['rbac', 'mailer', 'notifications', 'site', 'outbox', 'validate', 'invalid', 'commercial', 'commercial-public', 'fee-explorer', 'fee-format', 'batch-labels', 'whatsapp', 'cro-events']);
const rbac = await load('rbac'), C = await load('commercial'), P = await load('commercial-public'), F = await load('fee-explorer'), W = await load('whatsapp');
const {db, pg} = await newDb();
const now = Date.now(), DAY = 86_400_000;
const users = {f1: 'finance_admin', f2: 'finance_admin', ah: 'academic_head', sa: 'super_admin', a1: 'institute_admin', c1: 'counsellor', t1: 'trainer', l1: 'learner'};
for (const [id, role] of Object.entries(users)) await db.prepare('INSERT INTO students(id,name,email,phone,place,password_hash,salt,created,role) VALUES(?,?,?,?,?,?,?,?,?)').bind(id, id, id + '@x.in', '9000000000', 'Madurai', 'h', 's', now, role).run();
await pg.exec("INSERT INTO courses(id,title,category,summary,duration,fee,weeks) VALUES('c1','Course One','Other','s','8w',0,8),('c2','Course Two','Other','s','8w',0,8)");
const as = id => ({id, role: users[id]});
const denied = (p, status = 403) => assert.rejects(p, e => e instanceof rbac.Denied && e.status === status, `expected Denied ${status}`);
const rejects = (sql, pattern) => assert.rejects(() => pg.query(sql), pattern);
const approvedFlow = async (kind, id, maker = 'f1', checker = 'f2') => { await C.proposeItem(db, as(maker), kind, id); await C.approveItem(db, as(checker), kind, id); };

test('migration: the seeded offers are drafts, and no method, plan or course term is seeded', async () => {
  const o = (await pg.query('SELECT id,kind,status,price,discount_amount,credit_percent,weeks,quantity,valid_from,valid_to,terms,approved_by FROM offers ORDER BY id')).rows;
  assert.deepEqual(o.map(r => r.id), ['scholarship-voucher', 'starter-sprint']);
  assert.ok(o.every(r => r.status === 'draft' && r.approved_by === null && /To be confirmed by management/.test(r.terms)));
  const s = o.find(r => r.id === 'starter-sprint'), v = o.find(r => r.id === 'scholarship-voucher');
  assert.deepEqual([s.price, s.weeks, s.credit_percent], [2999, 3, 100]); assert.deepEqual([v.discount_amount, v.quantity, v.valid_from, v.valid_to], [1500, null, null, null]);
  for (const t of ['payment_methods', 'instalment_plans', 'course_terms']) assert.equal((await pg.query(`SELECT count(*)::int AS n FROM ${t}`)).rows[0].n, 0, t);
});

test('migration: the database refuses self-approval and approval without an approver or time', async () => {
  await rejects("INSERT INTO payment_methods(id,label,status,created,updated,proposed_by,approved_by,approved_at) VALUES('m1','UPI','approved',1,1,'f1','f1',5)", /payment_methods_approval_check/);
  await rejects("INSERT INTO payment_methods(id,label,status,created,updated,proposed_by,approved_by) VALUES('m2','UPI','approved',1,1,'f1','f2')", /payment_methods_approval_check/);
  await rejects("INSERT INTO payment_methods(id,label,status,created,updated,approved_by,approved_at) VALUES('m3','UPI','approved',1,1,'f2',5)", /payment_methods_approval_check/);
  await rejects("UPDATE offers SET status='approved',approved_by='f1',proposed_by='f1',approved_at=5 WHERE id='starter-sprint'", /offers_approval_check/);
  await rejects("UPDATE offers SET status='approved',approved_by='f2',proposed_by='f1' WHERE id='starter-sprint'", /offers_approval_check/);
  await rejects("INSERT INTO instalment_plans(id,name,instalments,status,created,updated) VALUES('p0','x',1,'draft',1,1)", /instalment_plans_count_check/);
  await rejects("INSERT INTO offers(id,kind,title,status,created,updated) VALUES('o0','weird','x','draft',1,1)", /offers_kind_check/);
  await pg.query("INSERT INTO payment_methods(id,label,status,created,updated,proposed_by,approved_by,approved_at) VALUES('m4','UPI','approved',1,1,'f1','f2',5)");
  await pg.query("DELETE FROM payment_methods WHERE id='m4'");
});

test('permissions: only Finance, the Academic head and the Super administrator; learners, trainers, counsellors and institute administrators cannot', async () => {
  for (const u of ['f1', 'ah', 'sa']) { await C.listCommercial(db, as(u)); assert.ok(await rbac.can(db, as(u), 'commercial.approve')); }
  for (const u of ['a1', 'c1', 't1', 'l1']) { await denied(C.listCommercial(db, as(u))); await denied(C.createItem(db, as(u), 'method', {label: 'UPI'})); await denied(C.approveItem(db, as(u), 'offer', 'starter-sprint')); }
  await denied(C.listCommercial(db, null));
});

test('validation: field errors are 400s and nothing is stored', async () => {
  await denied(C.createItem(db, as('f1'), 'method', {label: ''}), 400);
  await denied(C.createItem(db, as('f1'), 'plan', {name: 'Plan', instalments: 1}), 400);
  await denied(C.createItem(db, as('f1'), 'plan', {name: 'Plan', instalments: 3, courseId: 'nope'}), 404);
  await denied(C.createItem(db, as('f1'), 'plan', {name: 'Plan', instalments: 3, chargesAmount: -5}), 400);
  await denied(C.createItem(db, as('f1'), 'offer', {kind: 'other', title: 'X', price: 1.5}), 400);
  await denied(C.createItem(db, as('f1'), 'offer', {kind: 'other', title: 'X', creditPercent: 150}), 400);
  await denied(C.createItem(db, as('f1'), 'offer', {kind: 'bogus', title: 'X'}), 400);
  await denied(C.createItem(db, as('f1'), 'offer', {kind: 'other', title: 'X', validFrom: '2026-12-10', validTo: '2026-12-01'}), 400);
  await denied(C.createItem(db, as('f1'), 'offer', {kind: 'other', title: 'X', validFrom: 'soon'}), 400);
  await denied(C.setCourseTerms(db, as('f1'), 'c1', {examFee: -1}), 400);
  await denied(C.setCourseTerms(db, as('f1'), 'nope', {examFee: 100}), 404);
  assert.equal((await pg.query("SELECT count(*)::int AS n FROM instalment_plans")).rows[0].n, 0);
});

test('maker-checker: the writer or proposer cannot approve; a different person can; edits reset who counts as the writer', async () => {
  const {id} = await C.createItem(db, as('f1'), 'method', {label: 'UPI', instructions: 'Pay to the number on your receipt.'});
  await denied(C.approveItem(db, as('f2'), 'method', id), 409);          // still a draft
  await C.proposeItem(db, as('f1'), 'method', id);
  await denied(C.approveItem(db, as('f1'), 'method', id));               // the proposer
  await denied(C.updateItem(db, as('f2'), 'method', id, {label: 'x'}), 409);   // proposed items are locked
  await C.approveItem(db, as('f2'), 'method', id);
  const r = (await pg.query('SELECT status,approved_by,approved_at FROM payment_methods WHERE id=$1', [id])).rows[0];
  assert.deepEqual([r.status, r.approved_by], ['approved', 'f2']); assert.ok(Number(r.approved_at) > 0);
  await denied(C.approveItem(db, as('sa'), 'method', id), 409);          // already decided
  // a draft written by f1 and proposed by f2: neither of them may approve it
  const d = await C.createItem(db, as('f1'), 'method', {label: 'Cash'});
  await C.proposeItem(db, as('f2'), 'method', d.id);
  await denied(C.approveItem(db, as('f2'), 'method', d.id));
  await C.approveItem(db, as('ah'), 'method', d.id);
});

test('retire: a retired item stays on record and is never public; a draft can be discarded', async () => {
  const {id} = await C.createItem(db, as('f1'), 'method', {label: 'Cheque'});
  await approvedFlow('method', id);
  assert.ok((await P.publicCommercial(now, db)).methods.some(m => m.id === id));
  await C.retireItem(db, as('ah'), 'method', id);
  assert.ok(!(await P.publicCommercial(now, db)).methods.some(m => m.id === id));
  await denied(C.retireItem(db, as('ah'), 'method', id), 409);
  assert.equal((await pg.query('SELECT status FROM payment_methods WHERE id=$1', [id])).rows[0].status, 'retired');
  await denied(C.retireItem(db, as('l1'), 'method', id));
});

test('propose is refused while placeholders remain: the seeded offers cannot go to approval as they are', async () => {
  await denied(C.proposeItem(db, as('f1'), 'offer', 'starter-sprint'), 400);
  await denied(C.proposeItem(db, as('f1'), 'offer', 'scholarship-voucher'), 400);
  await denied(C.createItem(db, as('f1'), 'plan', {name: 'Plan A', instalments: 3}).then(r => C.proposeItem(db, as('f1'), 'plan', r.id)), 400);   // schedule, down payment and charges are missing
  await denied(C.setCourseTerms(db, as('f1'), 'c2', {}).then(() => C.proposeItem(db, as('f1'), 'terms', 'c2')), 400);   // nothing entered
});

test('public query: draft, proposed, retired and out-of-date items are never returned; approved in-date items are', async () => {
  const full = {kind: 'other', title: 'Winter offer', discountAmount: 500, eligibility: 'New learners', refundPolicy: 'Refund as per policy text', terms: 'Terms written by management'};
  const mk = async (title, extra, step) => { const {id} = await C.createItem(db, as('f1'), 'offer', {...full, title, ...extra}); if (step >= 1) await C.proposeItem(db, as('f1'), 'offer', id); if (step >= 2) await C.approveItem(db, as('f2'), 'offer', id); return id; };
  const draft = await mk('Draft one', {}, 0), proposed = await mk('Proposed one', {}, 1), live = await mk('Live one', {validFrom: new Date(now - 2 * DAY).toISOString().slice(0, 10), validTo: new Date(now + 5 * DAY).toISOString().slice(0, 10)}, 2),
    future = await mk('Future one', {validFrom: new Date(now + 10 * DAY).toISOString().slice(0, 10)}, 2), past = await mk('Past one', {validTo: new Date(now - 10 * DAY).toISOString().slice(0, 10)}, 2), open = await mk('Open one', {}, 2), retired = await mk('Retired one', {}, 2);
  await C.retireItem(db, as('f1'), 'offer', retired);
  const ids = (await P.publicCommercial(now, db)).offers.map(o => o.id).sort();
  assert.deepEqual(ids, [live, open].sort());
  for (const bad of [draft, proposed, future, past, retired, 'starter-sprint']) { assert.equal(await P.publicOffer(bad, now, db), null, bad); }
  assert.equal((await P.publicOffer(live, now, db)).title, 'Live one');
  assert.equal(await P.publicOffer("x' OR '1'='1", now, db), null);
  // an end date is the last moment of that day in India time: still valid late on the final day
  const o = (await pg.query('SELECT valid_to FROM offers WHERE id=$1', [live])).rows[0];
  assert.ok(await P.publicOffer(live, Number(o.valid_to), db)); assert.equal(await P.publicOffer(live, Number(o.valid_to) + 1, db), null);
});

test('public query: instalment plans and course terms follow the same rule, and editing approved terms hides them again', async () => {
  const plan = (await C.createItem(db, as('f1'), 'plan', {name: 'Three part plan', courseId: 'c1', instalments: 3, schedule: 'Day 1, month 2, month 3', downPaymentText: 'One third on enrolment', chargesText: 'No extra charges', chargesAmount: 0})).id;
  assert.equal((await P.publicCommercial(now, db)).plans.length, 0);
  await approvedFlow('plan', plan);
  assert.deepEqual((await P.publicCommercial(now, db)).plans.map(p => [p.name, p.instalments, p.chargesAmount]), [['Three part plan', 3, 0]]);
  await C.setCourseTerms(db, as('f1'), 'c1', {onlineAvailable: 'yes', classroomAvailable: 'no', examFee: 0, materialFee: 0, projectEvaluationFee: 0});
  assert.deepEqual((await P.publicCommercial(now, db)).terms, {});
  await approvedFlow('terms', 'c1');
  assert.deepEqual((await P.publicCommercial(now, db)).terms.c1, {online: true, classroom: false, examFee: 0, examFeeNote: '', materialFee: 0, projectEvaluationFee: 0});
  await C.setCourseTerms(db, as('f2'), 'c1', {onlineAvailable: 'yes', examFee: 1000});
  assert.deepEqual((await P.publicCommercial(now, db)).terms, {}, 'changed terms are draft again and hidden until a second person approves');
});

test('explorer rules: a total only when the fee and every extra charge are set (an explicit 0 counts); GST is never computed', () => {
  const full = {examFee: 1000, materialFee: 0, projectEvaluationFee: 500, examFeeNote: ''};
  const v = F.feeView(10000, full); assert.equal(v.totalShown, true); assert.equal(v.total, 11500); assert.match(v.rows.at(-1).value, /11,500 before GST/); assert.equal(v.gstLine, 'GST as applicable is added');
  assert.equal(F.feeView(10000, {...full, projectEvaluationFee: null}).totalShown, false, 'a missing component blocks the total');
  assert.equal(F.feeView(undefined, full).totalShown, false, 'no published fee, no total');
  assert.equal(F.feeView(10000).totalShown, false); assert.equal(F.feeView(10000, null).total, null);
  assert.equal(F.feeView(10000, {examFee: 0, materialFee: 0, projectEvaluationFee: 0, examFeeNote: ''}).total, 10000);
  assert.equal(F.feeView(10000, {...full, materialFee: 0}).rows.find(r => r.label === 'Study material').value, 'No separate charge');
  assert.equal(F.feeView(10000, {...full, projectEvaluationFee: null}).rows.at(-1).value, 'Shared in your written quotation');
});

test('explorer rules: instalments show the full payable amount (fee plus stated charges) and never claim 0% interest', () => {
  const plan = {id: 'p', name: 'Plan', courseId: null, instalments: 4, schedule: 'Monthly', downPayment: 'A quarter', charges: 'Processing charge', chargesAmount: 600, validFrom: null, validTo: null};
  const [v] = F.planViews([plan], 'c1', 10000); assert.equal(v.payable, 10600); assert.match(v.payableText, /10,600/); assert.match(v.payableText, /GST as applicable is added/); assert.doesNotMatch(JSON.stringify(v), /0%|interest-free|zero interest/i);
  assert.equal(F.planViews([plan], 'c1', undefined)[0].payable, null, 'no fee, no payable');
  assert.equal(F.planViews([{...plan, chargesAmount: null}], 'c1', 10000)[0].payable, null, 'charges not stated as an amount: payable is left to the quotation');
  assert.equal(F.planViews([{...plan, courseId: 'c2'}], 'c1', 10000).length, 0, 'a plan for another course is not shown');
  assert.equal(F.planViews([{...plan, chargesAmount: 0}], 'c1', 10000)[0].payable, 10000);
});

test('explorer rules: payment text, modes and offers', () => {
  assert.equal(F.paymentView([]).text, 'Ask Our Counsellor About Available Payment Options.'); assert.equal(F.paymentView([]).listed, false);
  const pv = F.paymentView([{id: 'm', label: 'UPI', instructions: 'x'}]); assert.equal(pv.listed, true); assert.equal(pv.items[0].label, 'UPI');
  const B = [{id: 'b1', courseId: 'c1', mode: 'offline', startsOn: 1}];
  assert.deepEqual(F.modesFor(B, 'c1', {online: true, classroom: null}), ['offline', 'online']);
  assert.deepEqual(F.modesFor([], 'c1', {online: false, classroom: false}), [], 'a stated no adds nothing');
  assert.deepEqual(F.modesFor([], 'c1', null), []);
  const o = {id: 'o', kind: 'other', title: 'T', price: 2999, discountAmount: null, creditPercent: 100, weeks: 3, eligibility: 'Anyone', courseIds: [], quantity: null, validFrom: Date.UTC(2026, 10, 1), validTo: Date.UTC(2026, 10, 30), stackable: false, refundPolicy: '', terms: ''};
  const v = F.offerView(o); assert.match(v.headline, /2,999/); assert.match(v.headline, /Less than one month/); assert.doesNotMatch(v.headline, /week/i); assert.equal(v.href, '/school/offers/o'); assert.match(v.validity, /November 2026/);
  assert.doesNotMatch(JSON.stringify(v), /hurry|last chance|ends soon|only \d+ left|countdown/i);
  assert.equal(F.offersFor([o, {...o, id: 'x', courseIds: ['c9']}], 'c1').length, 1);
});

test('enquiry messages carry the plan or offer name only when one is chosen', () => {
  assert.doesNotMatch(W.waMessage({kind: 'fee', course: 'Course One'}), /instalment plan|offer/i);
  assert.match(W.waMessage({kind: 'fee', course: 'Course One', plan: 'Three part plan'}), /Three part plan instalment plan/);
  assert.match(W.waMessage({kind: 'fee', course: 'Course One', offer: 'Winter offer'}), /Winter offer offer/);
  assert.match(W.waMessage({kind: 'offer', offer: 'Winter offer'}), /Winter offer/);
  assert.match(F.quotationContext('', undefined, {plan: 'P', offer: 'O'}), /Instalment plan: P\nOffer: O/); assert.doesNotMatch(F.quotationContext('', undefined), /plan|Offer/);
});
