import test from 'node:test';
import assert from 'node:assert/strict';
import {loadLib} from './load-ts.mjs';
import {newDb} from './pg-adapter.mjs';

const load = await loadLib(['rbac', 'mailer', 'notifications', 'grading', 'course-content', 'quiz', 'ops', 'learning']);
const rbac = await load('rbac'), ops = await load('ops'), L = await load('learning'), N = await load('notifications');
const {db, pg} = await newDb();
const H = 3600_000, DAY = 24 * H, NOW = Date.UTC(2031, 5, 1, 6, 0), START = NOW - 15 * DAY;
const users = {a1: 'admin', t1: 'trainer', l1: 'learner', l2: 'learner'};
for (const [id, role] of Object.entries(users)) await db.prepare('INSERT INTO students(id,name,email,phone,place,password_hash,salt,created,role,audience) VALUES(?,?,?,?,?,?,?,?,?,?)').bind(id, 'Name ' + id, id + '@x.in', '9000000000', 'Chennai', 'h', 's', 1, role, 'college').run();
await pg.exec("INSERT INTO courses(id,title,category,summary,duration,fee,weeks) VALUES ('c1','Course One','x','s','6w',0,6)");
const as = id => ({id, role: users[id]});
const denied = (p, status) => assert.rejects(p, e => e instanceof rbac.Denied && (status === undefined || e.status === status));
const bid = (await ops.createBatch(db, as('a1'), {code: 'C1-ON', courseId: 'c1', mode: 'online', trainerId: 't1', capacity: 10, startsOn: START})).id;
for (const l of ['l1', 'l2']) await ops.addMember(db, as('a1'), bid, l);
const lessons = [{id: 'L-01', week: 1, selfCheck: [{q: 'What is a folder?', a: 'A container.'}, {q: 'Why name files?', a: 'To find them.'}]}, {id: 'L-02', week: 1}, {id: 'L-09', week: 6, selfCheck: [{q: 'q', a: 'a'}]}];

test('a lesson with self-check questions cannot be completed until the learner has answered them', async () => {
  await denied(L.markLessonComplete(db, as('l1'), 'c1', 'L-01', lessons, NOW), 409);
  await denied(L.submitSelfCheck(db, as('l1'), 'c1', 'L-01', ['only one'], lessons, NOW), 400);
  await denied(L.submitSelfCheck(db, as('l1'), 'c1', 'L-01', ['a', '   '], lessons, NOW), 400);
  await denied(L.submitSelfCheck(db, as('l1'), 'c1', 'L-02', ['x'], lessons, NOW), 400);          // no self-check on that lesson
  await denied(L.submitSelfCheck(db, as('l1'), 'c1', 'L-09', ['x'], lessons, NOW), 409);          // week not open yet
  await denied(L.submitSelfCheck(db, as('t1'), 'c1', 'L-01', ['a', 'b'], lessons, NOW), 403);
  assert.equal(await L.mySelfCheck(db, 'l1', 'c1', 'L-01'), null);
  await L.submitSelfCheck(db, as('l1'), 'c1', 'L-01', ['  a box for files ', 'so I can find them'], lessons, NOW);
  assert.deepEqual(await L.mySelfCheck(db, 'l1', 'c1', 'L-01'), ['a box for files', 'so I can find them']);
  await L.markLessonComplete(db, as('l1'), 'c1', 'L-01', lessons, NOW);
  assert.deepEqual(await L.lessonsDone(db, 'l1', 'c1'), ['L-01']);
  await denied(L.markLessonComplete(db, as('l2'), 'c1', 'L-01', lessons, NOW), 409);               // another learner's attempt does not count
});

test('lessons without self-check complete as before; re-submitting replaces the earlier answers', async () => {
  await L.markLessonComplete(db, as('l2'), 'c1', 'L-02', lessons, NOW);
  await L.submitSelfCheck(db, as('l1'), 'c1', 'L-01', ['new one', 'new two'], lessons, NOW + 1);
  assert.deepEqual(await L.mySelfCheck(db, 'l1', 'c1', 'L-01'), ['new one', 'new two']);
});

test('dashboard has no retired assignment stubs and hides revoked certificates', async () => {
  await pg.exec("INSERT INTO certificates(id,student_id,course_id,verify_code,issued_by,issued_at,override_reason,revoked_at) VALUES ('x1','l1','c1','CODE1','a1',1,'',5)");
  const d = await L.dashboard(db, as('l1'), NOW);
  assert.equal('assignments' in d || 'feedback' in d || 'pendingAssignments' in d || 'awaitingReview' in d, false);
  assert.deepEqual(d.certificates, []);
  assert.equal((await L.myCertificates(db, as('l1'))).length, 1);                                   // the certificates page still lists it (as withdrawn)
});

test('notifications: unread by default, read history with scope all, count unchanged', async () => {
  await N.notify(db, ['l1'], {kind: 't', title: 'One', dedupeKey: 'a'}, NOW); await N.notify(db, ['l1'], {kind: 't', title: 'Two', dedupeKey: 'b'}, NOW + 1);
  const first = (await N.myNotifications(db, as('l1'))).items.find(n => n.title === 'One');
  await N.markRead(db, as('l1'), first.id, NOW + 2);
  const unread = await N.myNotifications(db, as('l1'));
  assert.deepEqual(unread.items.map(n => n.title), ['Two']); assert.equal(unread.unread, 1);
  const all = await N.myNotifications(db, as('l1'), 100, 'all');
  assert.deepEqual(all.items.map(n => [n.title, n.read_at !== null]), [['Two', false], ['One', true]]); assert.equal(all.unread, 1);
  assert.equal((await N.myNotifications(db, as('l2'), 100, 'all')).items.length, 0, 'never someone else\'s');
});
