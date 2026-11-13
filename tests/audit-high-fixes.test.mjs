import test from 'node:test';
import assert from 'node:assert/strict';
import {loadLib} from './load-ts.mjs';
import {newDb} from './pg-adapter.mjs';

const load = await loadLib(['rbac', 'mailer', 'notifications', 'ops', 'online', 'learning', 'quiz-certification', 'quiz']);
const ops = await load('ops'), L = await load('learning'), C = await load('quiz-certification');
const {db, pg} = await newDb();
const H = 36e5, DAY = 24 * H, NOW = Date.UTC(2031, 5, 1, 6, 0);
for (const [id, role] of [['a1', 'admin'], ['h1', 'academic_head'], ['t1', 'trainer'], ['l1', 'learner'], ['l2', 'learner']]) await db.prepare('INSERT INTO students(id,name,email,phone,place,password_hash,salt,created,role,audience) VALUES(?,?,?,?,?,?,?,?,?,?)').bind(id, 'Name ' + id, id + '@x.test', '9' + id.length, 'x', 'h', 's', 1, role, 'college').run();
await pg.exec("INSERT INTO courses(id,title,category,summary,duration,fee,weeks) VALUES ('c1','Course One','x','s','6w',0,6)");
const adm = {id: 'a1', role: 'admin'};
const bid = (await ops.createBatch(db, adm, {code: 'C1-ON', courseId: 'c1', mode: 'online', trainerId: 't1', capacity: 10, startsOn: NOW - 30 * DAY})).id;
await ops.addMember(db, adm, bid, 'l1');
await pg.exec(`INSERT INTO enrolments(student_id,course_id,starts,active) VALUES ('l2','c1',${NOW - 30 * DAY},1) ON CONFLICT DO NOTHING`);   // l2 has no batch: self-paced
const attCheck = async who => (await L.certificateEligibility(db, who, 'c1', NOW)).checks.find(c => /^Attendance/.test(c.name));

test('F-02: a learner in a batch with no attendance on record does not meet the attendance requirement', async () => {
  const a = await attCheck('l1'); assert.equal(a.ok, false); assert.match(a.detail, /No attended classes are recorded/);
  const b = await attCheck('l2'); assert.equal(b.ok, true); assert.match(b.detail, /Not applicable/);          // no batch, so no classes to attend
  const s = (await ops.scheduleSession(db, adm, {batchId: bid, starts: NOW - 5 * H, ends: NOW - 3 * H, topic: 'T'})).id;
  await ops.markAttendance(db, adm, s, [{studentId: 'l1', status: 'present'}], NOW);
  assert.equal((await attCheck('l1')).ok, true);
});

const quiz = (id, state = 'published') => db.prepare("INSERT INTO quizzes(id,course_id,title,kind,week,duration_minutes,pass_percent,max_attempts,pool_size,state,created_by,approved_by,results_release,created) VALUES(?,?,?,'weekly',1,20,60,3,20,?,'h1','a1','manual',?)").bind(id, 'c1', id, state, NOW).run();
const attempt = (id, q) => db.prepare("INSERT INTO quiz_attempts(id,quiz_id,student_id,attempt_no,started,deadline,status,served,graded,score,max_score,released,submitted_at) VALUES(?,?,'l1',1,?,?,'submitted','[]','[]',20,20,1,?)").bind(id, q, NOW - 1000, NOW + 1000, NOW).run();
const passCheck = async () => (await C.quizCertificateChecks(db, 'l1', 'c1', NOW)).find(c => /^All graded/.test(c.name));

test('F-03: a published quiz that was never assigned to the learner\'s batch is not required of them', async () => {
  await quiz('qa'); await quiz('qu');
  await pg.exec(`INSERT INTO quiz_assignments(id,quiz_id,batch_id,status,assigned_by,created) VALUES ('as1','qa','${bid}','active','h1',${NOW})`);
  let p = await passCheck(); assert.equal(p.ok, false); assert.equal(p.blocking, true); assert.match(p.detail, /qa/); assert.ok(!/qu\b/.test(p.detail.replace('qa', '')));
  await attempt('qa1', 'qa');
  p = await passCheck(); assert.equal(p.ok, true); assert.match(p.detail, /1 published quiz is not assigned to this batch/);
});

test('F-03: with nothing assigned to the batch the check says so and can be waived with a recorded reason', async () => {
  await pg.exec("DELETE FROM quiz_attempts WHERE quiz_id='qa'; UPDATE quiz_assignments SET status='cancelled'");
  await pg.exec("UPDATE quiz_assignments SET status='active'"); await pg.exec("DELETE FROM quiz_assignments");
  const p = await passCheck(); assert.equal(p.ok, false); assert.equal(p.blocking, false); assert.match(p.detail, /No graded quiz has been assigned/);
  const sw = await C.quizCertificateChecks(db, 'l2', 'c1', NOW);                                              // l2 has no batch: the old rule, every published quiz
  assert.equal(sw.find(c => /^All graded/.test(c.name)).blocking, true);
});

test('F-01: a trainer sees only learners in their own batches, with attendance from those courses only', async () => {
  await db.prepare("INSERT INTO students(id,name,email,phone,place,password_hash,salt,created,role,audience) VALUES('t2','Name t2','t2@x.test','922','x','h','s',1,'trainer','college')").run();
  const t1 = {id: 't1', role: 'trainer'}, t2 = {id: 't2', role: 'trainer'};
  await pg.exec("INSERT INTO teaching(staff_id,course_id) VALUES ('t2','c1') ON CONFLICT DO NOTHING");                // t2 teaches the course but has no batch with these learners
  assert.equal((await L.learnerProgressForStaff(db, t1, 'l1', NOW)).learner.id, 'l1');
  await assert.rejects(L.learnerProgressForStaff(db, t2, 'l1', NOW), e => e.status === 404);
  await assert.rejects(L.learnerProgressForStaff(db, t1, 'l2', NOW), e => e.status === 404);                           // l2 is enrolled but in no batch of t1
  assert.equal((await L.learnerProgressForStaff(db, adm, 'l2', NOW)).learner.id, 'l2');                                // staff who manage batches still see every learner
  const a = (await L.learnerProgressForStaff(db, t1, 'l1', NOW)).attendance; assert.equal(a.present, 1);
});

