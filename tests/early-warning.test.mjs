import test from 'node:test';
import assert from 'node:assert/strict';
import {loadLib} from './load-ts.mjs';
import {newDb} from './pg-adapter.mjs';

const load = await loadLib(['rbac', 'mailer', 'notifications', 'ops', 'online', 'learning', 'early-warning']);
const rbac = await load('rbac'), ops = await load('ops'), L = await load('learning'), W = await load('early-warning');
const {db, pg} = await newDb();
const DAY = 864e5, NOW = Date.UTC(2031, 5, 1, 6, 0);
for (const [id, role] of [['a1', 'admin'], ['t1', 'trainer'], ['l1', 'learner'], ['l2', 'learner'], ['p1', 'parent']]) await db.prepare('INSERT INTO students(id,name,email,phone,place,password_hash,salt,created,role,audience) VALUES(?,?,?,?,?,?,?,?,?,?)').bind(id, 'Name ' + id, id + '@x.test', '9' + id.length, 'x', 'h', 's', 1, role, 'college').run();
await pg.exec("INSERT INTO courses(id,title,category,summary,duration,fee,weeks) VALUES ('c1','Course One','x','s','6w',0,6)");
await pg.exec("INSERT INTO teaching(staff_id,course_id) VALUES ('t1','c1')");
const as = id => ({id, role: {a1: 'admin', t1: 'trainer', l1: 'learner', l2: 'learner'}[id]});
const bid = (await ops.createBatch(db, as('a1'), {code: 'C1-ON', courseId: 'c1', mode: 'online', trainerId: 't1', capacity: 10, startsOn: NOW - 4 * 7 * DAY})).id;
for (const l of ['l1', 'l2']) await ops.addMember(db, as('a1'), bid, l);
await pg.exec("INSERT INTO guardianships(id,guardian_id,student_id,relationship,learner_consent,consent_note,verified_by,verified_at,created) VALUES ('g1','p1','l1','mother',1,'','a1',1,1)");
const mine = async (uid, kind) => (await pg.query('SELECT body FROM notifications WHERE user_id=$1 AND kind=$2', [uid, kind])).rows;

test('a learner two or more weeks behind is told, with their parent and trainer, and only again if they fall further behind', async () => {
  await pg.exec("INSERT INTO progress(student_id,lesson_id,completed) VALUES ('l2','wk:c1:1',1),('l2','wk:c1:2',1),('l2','wk:c1:3',1),('l2','wk:c1:4',1)");   // l2 is up to date on week 5? 4 of 5 weeks: one behind
  const r = await W.sendEarlyWarnings(db, NOW);
  assert.ok(r.behind >= 3);
  assert.equal((await mine('l1', 'progress.behind')).length, 1);
  assert.equal((await mine('p1', 'progress.behind')).length, 1);
  assert.equal((await mine('t1', 'progress.behind')).length, 1);
  assert.equal((await mine('l2', 'progress.behind')).length, 0);                                    // one week behind is normal
  assert.match((await mine('l1', 'progress.behind'))[0].body, /5 weeks behind/);
  assert.equal((await W.sendEarlyWarnings(db, NOW + 3600_000)).behind, 0);                           // the next hourly run says nothing new
  assert.ok((await W.sendEarlyWarnings(db, NOW + 7 * DAY)).behind > 0);                              // a week later the learner is further behind: told again
});

test('work past its due date is flagged for those who have not handed it in; older history is left alone', async () => {
  await pg.exec(`INSERT INTO work_items(id,course_id,batch_id,week,title,brief,kind,allow_text,allow_link,allow_file,due,max_attempts,max_score,status,created_by,created,updated) VALUES
    ('w1','c1',NULL,1,'Recent project','b','project',1,1,0,${NOW - 2 * DAY},2,100,'open','t1',1,1),('w0','c1',NULL,1,'Old project','b','project',1,1,0,${NOW - 30 * DAY},2,100,'open','t1',1,1)`);
  await pg.exec(`INSERT INTO work_submissions(id,item_id,student_id,attempt,status,created) VALUES ('s2','w1','l2',1,'submitted',${NOW - DAY})`);
  const r = await W.sendEarlyWarnings(db, NOW + 8 * DAY - 7 * DAY);
  assert.equal((await mine('l1', 'work.overdue')).length, 1);                                         // l1 handed nothing in
  assert.equal((await mine('p1', 'work.overdue')).length, 1);
  assert.equal((await mine('l2', 'work.overdue')).length, 0);                                         // l2 handed in
  assert.ok(!(await mine('l1', 'work.overdue'))[0].body.includes('Old project'));
  assert.equal(r.overdue, 3);
});

test('work waiting three days or more for a mark is raised with the staff who review the course, once', async () => {
  const before = (await mine('t1', 'work.review_waiting')).length;
  assert.equal(before, 0);
  const r = await W.sendEarlyWarnings(db, NOW + 3 * DAY);                                              // submitted at NOW - 1 day: now 4 days old
  assert.ok(r.reviewWaiting >= 1);
  assert.equal((await mine('t1', 'work.review_waiting')).length, 1);
  assert.equal((await W.sendEarlyWarnings(db, NOW + 3 * DAY + 3600_000)).reviewWaiting, 0);
});

test('the learner sees what is left before a certificate', async () => {
  const o = await L.myCertificateOutlook(db, as('l1'), NOW);
  assert.equal(o.length, 1); assert.equal(o[0].eligible, false); assert.ok(o[0].left >= 1);
  assert.ok(o[0].checks.some(c => /weeks completed/i.test(c.name)));
  await assert.rejects(L.myCertificateOutlook(db, as('t1'), NOW), e => e instanceof rbac.Denied);
});
