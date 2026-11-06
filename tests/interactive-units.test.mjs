// Interactive units: the browser never receives answers, every answer is graded on the server, progress is saved per learner,
// a wrong answer reveals nothing, the check is scored on first tries, and only enrolled learners of an open week can use a unit.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {loadLib} from './load-ts.mjs';
import {newDb} from './pg-adapter.mjs';

const load = await loadLib(['rbac', 'mailer', 'notifications', 'grading', 'course-content', 'quiz', 'ops', 'learning', 'interactive']);
const rbac = await load('rbac'), ops = await load('ops'), I = await load('interactive');
const {db, pg} = await newDb();
const DAY = 24 * 3600_000, NOW = Date.UTC(2031, 5, 1, 6, 0);
const UNIT = JSON.parse(readFileSync('content/interactive/tally-prime-gst/w1-accounting-basics.json', 'utf8'));
const load1 = async (c, u) => (c === 'tally' && u === UNIT.id ? {...UNIT, courseId: 'tally'} : null);
const users = {a1: 'admin', ah: 'academic_head', t1: 'trainer', t2: 'trainer', l1: 'learner', l2: 'learner', l3: 'learner', l4: 'learner'};
for (const [id, role] of Object.entries(users)) await db.prepare('INSERT INTO students(id,name,email,phone,place,password_hash,salt,created,role,audience) VALUES(?,?,?,?,?,?,?,?,?,?)').bind(id, 'Name ' + id, id + '@adivas.test', '900000' + id.length + id.charCodeAt(0), 'x', 'h', 's', 1, role, 'college').run();
await pg.exec("INSERT INTO courses(id,title,category,summary,duration,fee,weeks) VALUES ('tally','Tally','x','s','8w',0,8)");
await pg.exec("INSERT INTO teaching(staff_id,course_id) VALUES ('t1','tally')");
const as = id => ({id, role: users[id]});
const denied = (p, status) => assert.rejects(p, e => e instanceof rbac.Denied && (status === undefined || e.status === status));
const bid = (await ops.createBatch(db, as('a1'), {code: 'T-ON', courseId: 'tally', mode: 'online', trainerId: 't1', capacity: 20, startsOn: NOW - 10 * DAY})).id;
for (const l of ['l1', 'l2', 'l3']) await ops.addMember(db, as('a1'), bid, l);
const open = (l = 'l1') => I.openUnit(db, as(l), 'tally', UNIT.id, load1, NOW);
const ans = (l, block, item, choice) => I.answerItem(db, as(l), 'tally', UNIT.id, block, item, choice, load1, NOW);

test('the unit file passes its quality gate, and a damaged copy does not', () => {
  assert.deepEqual(I.validateUnit(UNIT, {courseId: 'tally-prime-gst'}), []);
  const bad = structuredClone(UNIT); bad.blocks[0].steps[2].values.Cash = 1; assert.ok(I.validateUnit(bad).some(p => /do not balance/.test(p)));
  const dup = structuredClone(UNIT); dup.blocks[3].items[1].options[1] = dup.blocks[3].items[1].options[0]; assert.ok(I.validateUnit(dup).some(p => /different options/.test(p)));
  const noSide = structuredClone(UNIT); noSide.blocks[1].items[0].accounts[1].side = 'Debit'; assert.ok(I.validateUnit(noSide).some(p => /one debit and one credit/.test(p)));
});

test('the page receives no answers and no reasons', async () => {
  const text = JSON.stringify((await open()).unit);
  assert.ok(!/"answer"|"why"|"side"/.test(text), 'no answer, reason or side in what the browser gets');
  assert.ok(text.includes('Cash account') && text.includes('Week 1 check'));
});

test('only an enrolled learner of an open week can open or answer a unit; staff and strangers cannot', async () => {
  await denied(I.openUnit(db, as('l4'), 'tally', UNIT.id, load1, NOW), 404);                       // not enrolled
  await denied(I.openUnit(db, as('t1'), 'tally', UNIT.id, load1, NOW), 403);                        // staff use the stats view
  await denied(I.openUnit(db, null, 'tally', UNIT.id, load1, NOW), 403);
  await denied(I.openUnit(db, as('l1'), 'tally', 'nope', load1, NOW), 404);
  await denied(I.openUnit(db, as('l1'), 'tally', UNIT.id, load1, NOW - 40 * DAY), 404);            // the week has not opened yet
  await denied(ans('l4', 'check', 'q1', '2'), 404);
});

test('a wrong answer gives a nudge only; a right answer shows the reason; right stays right', async () => {
  const w = await ans('l1', 'check', 'q1', '0');
  assert.equal(w.correct, false); assert.ok(w.nudge && !w.why && !JSON.stringify(w).includes('liability'));
  const r = await ans('l1', 'check', 'q1', '2');
  assert.equal(r.correct, true); assert.match(r.why, /liability/); assert.equal(r.attempts, 2);
  const again = await ans('l1', 'check', 'q1', '0');                                                   // answering again after success changes nothing
  assert.equal(again.correct, true); assert.equal(again.already, true);
  const s = (await open()).state['check/q1'];
  assert.equal(s.correct, true); assert.equal(s.firstTry, false); assert.equal(s.attempts, 2); assert.match(s.why, /liability/);
  assert.equal((await open('l2')).state['check/q1'], undefined, 'another learner sees none of it');
});

test('bad input is refused', async () => {
  await denied(ans('l1', 'check', 'q2', '9'), 400);                                                    // not one of the options
  await denied(ans('l1', 'check', 'nope', '1'), 400);
  await denied(ans('l1', 'nope', 'q2', '1'), 400);
  await denied(ans('l1', 'equation', 's0', '1'), 400);                                                 // a walkthrough is not answered
  await denied(ans('l1', 'debit-credit', 't1.cash', 'Sideways'), 400);
  await denied(ans('l1', 'check', 'q2', 1), 400);                                                      // choices are text
});

test('the check is scored on first tries, so retrying cannot raise the score', async () => {
  // l2 gets q1..q3 right first time and q4, q5 wrong first then right: 3 of 5 on first tries = 60%, below the 70% pass mark
  for (const [q, c] of [['q1', '2'], ['q2', '1'], ['q3', '0']]) await ans('l2', 'check', q, c);
  for (const q of ['q4', 'q5']) await ans('l2', 'check', q, '0');
  await ans('l2', 'check', 'q4', '3'); await ans('l2', 'check', 'q5', '1');
  const s = (await open('l2')).summary.blocks.find(b => b.id === 'check');
  assert.equal(s.complete, true); assert.equal(s.firstTryPercent, 60);
  // l3 gets four of five right first time: 80%
  for (const [q, c] of [['q1', '2'], ['q2', '1'], ['q3', '0'], ['q4', '3']]) await ans('l3', 'check', q, c);
  await ans('l3', 'check', 'q5', '0'); await ans('l3', 'check', 'q5', '1');
  assert.equal((await open('l3')).summary.blocks.find(b => b.id === 'check').firstTryPercent, 80);
});

test('a unit is complete only when every block is: steps seen, practice and sorting right, check answered', async () => {
  const l = 'l3';
  assert.equal((await open(l)).summary.complete, false);
  for (let i = 0; i < 5; i++) await I.viewStep(db, as(l), 'tally', UNIT.id, 'equation', i, load1, NOW);
  await I.viewStep(db, as(l), 'tally', UNIT.id, 'equation', 2, load1, NOW);                           // seeing a step twice is harmless
  await denied(I.viewStep(db, as(l), 'tally', UNIT.id, 'equation', 9, load1, NOW), 400);
  await denied(I.viewStep(db, as(l), 'tally', UNIT.id, 'check', 0, load1, NOW), 400);
  assert.equal((await open(l)).summary.blocks.find(b => b.id === 'equation').complete, true);
  for (const [t, a, side] of [['t1', 'cash', 'Debit'], ['t1', 'sales', 'Credit'], ['t2', 'rent', 'Debit'], ['t2', 'cash', 'Credit'], ['t3', 'purchases', 'Debit'], ['t3', 'suresh', 'Credit']]) {
    const bad = await ans(l, 'debit-credit', `${t}.${a}`, side === 'Debit' ? 'Credit' : 'Debit'); assert.equal(bad.correct, false);
    assert.equal((await ans(l, 'debit-credit', `${t}.${a}`, side)).correct, true);
  }
  const mid = await open(l); assert.equal(mid.summary.complete, false); assert.equal(mid.summary.passed, false);
  const kinds = {cash: '0', furniture: '0', rent: '2', ravi: '1', sales: '2', loan: '1', salary: '2', stove: '0', commission: '2', suresh: '1'};
  for (const [k, c] of Object.entries(kinds)) await ans(l, 'kinds', k, c);
  const done = await open(l);
  assert.equal(done.summary.complete, true); assert.equal(done.summary.passed, true, '80% on first tries passes at 70%');
  assert.equal(done.summary.done, done.summary.total);
  assert.equal((await open('l2')).summary.passed, false, 'l2 finished the check at 60% and has not done the rest');
});

test('trainers see completion and the items learners miss; strangers do not', async () => {
  const st = await I.unitStats(db, as('t1'), 'tally', UNIT.id, load1);
  assert.ok(st.started >= 3 && st.complete >= 1);
  assert.ok(st.hardest.length > 0 && st.hardest[0].firstTryPercent <= st.hardest.at(-1).firstTryPercent, 'hardest first');
  assert.ok(!JSON.stringify(st).includes('Name l1'), 'no learner names in the aggregate');
  await denied(I.unitStats(db, as('t2'), 'tally', UNIT.id, load1), 403);                              // a trainer outside the course
  await denied(I.unitStats(db, as('l1'), 'tally', UNIT.id, load1), 403);
});
