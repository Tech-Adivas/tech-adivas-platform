import test from 'node:test';
import assert from 'node:assert/strict';
import {loadLib} from './load-ts.mjs';
import {newDb} from './pg-adapter.mjs';

const load = await loadLib(['rbac', 'grading', 'course-content', 'mailer', 'notifications', 'quiz', 'results', 'learning', 'ops', 'passwords', 'site', 'outbox', 'timetable']);
const R = await load('results'), L = await load('learning'), {Denied} = await load('rbac');
const {db, pg} = await newDb();
const now = Date.now();
for (const [id, role] of [['l1', 'learner'], ['l2', 'learner'], ['t1', 'trainer'], ['ap', 'academic_head']]) await db.prepare('INSERT INTO students(id,name,email,phone,place,password_hash,salt,created,role) VALUES(?,?,?,?,?,?,?,?,?)').bind(id, id, id + '@x.in', '9000000000', 'Madurai', 'h', 's', 1, role).run();
await pg.exec(`INSERT INTO courses(id,title,category,summary,duration,fee,weeks) VALUES ('cb','Computer Basics','Other','s','4w',0,4),('xx','Other','Other','s','4w',0,4);
 INSERT INTO enrolments(student_id,course_id,starts,active) VALUES ('l1','cb',${now - 9 * 864e5},1),('l2','xx',${now},1);`);
const quiz = (id, o = {}) => pg.query("INSERT INTO quizzes(id,course_id,title,kind,week,duration_minutes,pass_percent,max_attempts,pool_size,state,created_by,approved_by,results_release,closes,created) VALUES ($1,$2,$3,'weekly',1,20,50,3,4,'published','t1','ap',$4,$5,1)", [id, o.course || 'cb', o.title || id, o.release || 'immediate', o.closes || 0]);
const attempt = (id, quizId, student, no, score, max, o = {}) => pg.query("INSERT INTO quiz_attempts(id,quiz_id,student_id,attempt_no,status,started,submitted_at,released,score,max_score,served,graded,deadline) VALUES ($1,$2,$3,$4,'submitted',$5,$5,$6,$7,$8,'{}','{}',$5)", [id, quizId, student, no, now - 1000, o.released ? 1 : 0, score, max]);

test('only a signed-in learner can read results', async () => {
  for (const a of [null, {id: 't1', role: 'trainer'}]) await assert.rejects(R.myResults(db, a), e => e instanceof Denied && e.status === 403);
});

test('an enrolled learner with no activity gets empty lists and null averages', async () => {
  const r = await R.myResults(db, {id: 'l1', role: 'learner'}, now);
  assert.deepEqual(r.courses.map(c => c.courseId), ['cb']); assert.deepEqual(r.courses[0].quizzes, []); assert.equal(r.overall.quizAverage, null); assert.equal(r.overall.quizzesTaken, 0);
});

test('immediate results show the best attempt with pass or fail; attempts are counted', async () => {
  await quiz('q1', {title: 'Week 1 quiz'}); await attempt('a1', 'q1', 'l1', 1, 3, 10); await attempt('a2', 'q1', 'l1', 2, 8, 10);
  const q = (await R.myResults(db, {id: 'l1', role: 'learner'}, now)).courses[0].quizzes.find(x => x.quizId === 'q1');
  assert.equal(q.attempts, 2); assert.equal(q.best.percent, 80); assert.equal(q.best.passed, true); assert.equal(q.best.attemptNo, 2); assert.equal(q.resultsPending, false);
});

test('a failed quiz is shown as not passed, and results held back show no mark until released', async () => {
  await quiz('q2', {title: 'Held back', release: 'manual'}); await attempt('a3', 'q2', 'l1', 1, 9, 10);
  await quiz('q3', {title: 'Fail', release: 'immediate'}); await attempt('a4', 'q3', 'l1', 1, 2, 10);
  let r = (await R.myResults(db, {id: 'l1', role: 'learner'}, now)).courses[0];
  const held = r.quizzes.find(x => x.quizId === 'q2'); assert.equal(held.best, null); assert.equal(held.resultsPending, true); assert.ok(!JSON.stringify(held).includes('"score":9'), 'the hidden mark never reaches the learner');
  assert.equal(r.quizzes.find(x => x.quizId === 'q3').best.passed, false);
  await pg.query("UPDATE quiz_attempts SET released=1 WHERE id='a3'");
  r = (await R.myResults(db, {id: 'l1', role: 'learner'}, now)).courses[0]; assert.equal(r.quizzes.find(x => x.quizId === 'q2').best.percent, 90);
  assert.equal(r.summary.quizzesTaken, 3); assert.equal(r.summary.quizzesPassed, 2); assert.equal(r.summary.quizAverage, Math.round((80 + 90 + 20) / 3));
});

test('results after the closing time appear only once it has passed', async () => {
  await quiz('q4', {title: 'After close', release: 'after_close', closes: now + 3600_000}); await attempt('a5', 'q4', 'l1', 1, 7, 10);
  const open = (await R.myResults(db, {id: 'l1', role: 'learner'}, now)).courses[0].quizzes.find(x => x.quizId === 'q4'); assert.equal(open.best, null);
  const later = (await R.myResults(db, {id: 'l1', role: 'learner'}, now + 2 * 3600_000)).courses[0].quizzes.find(x => x.quizId === 'q4'); assert.equal(later.best.percent, 70);
});

test('assignment marks appear after review, use the latest attempt, and hide scores of work still waiting', async () => {
  await pg.exec(`INSERT INTO assignments(id,course_id,week,title,brief,rubric,state,created_by,approved_by,created) VALUES ('as1','cb',1,'Build a poster','brief','[]','published','t1','ap',1),('as2','cb',2,'Spreadsheet','brief','[]','published','t1','ap',1);
   INSERT INTO assignment_submissions(id,assignment_id,assignment_version,student_id,attempt,content,status,score,created) VALUES ('s1','as1',1,'l1',1,'x','needs_resubmission',40,1),('s2','as1',1,'l1',2,'x','accepted',85,2),('s3','as2',1,'l1',1,'x','submitted',NULL,3);`);
  const r = (await R.myResults(db, {id: 'l1', role: 'learner'}, now)).courses[0];
  const a1 = r.assignments.find(x => x.assignmentId === 'as1'), a2 = r.assignments.find(x => x.assignmentId === 'as2');
  assert.deepEqual([a1.status, a1.score, a1.attempt], ['accepted', 85, 2]); assert.deepEqual([a2.status, a2.score], ['submitted', null]);
  assert.equal(r.summary.assignmentAverage, 85); assert.equal(r.summary.assignmentsAccepted, 1);
});

test("one learner's results never include another learner's or another course's", async () => {
  const r2 = await R.myResults(db, {id: 'l2', role: 'learner'}, now);
  assert.deepEqual(r2.courses.map(c => c.courseId), ['xx']); assert.deepEqual(r2.courses[0].quizzes, []); assert.deepEqual(r2.courses[0].assignments, []);
});

test('the curriculum builder reports completed, open and upcoming weeks, and shows detail only for open weeks', () => {
  const content = {weeks: [1, 2, 3, 4].map(n => ({title: 'T' + n, theory: ['a' + n], lab: 'l', homework: 'h', deliverable: 'd', checkpoint: 'c'}))};
  const w = L.buildWeeks({weeks: 4, currentWeek: 2, done: [1]}, content);
  assert.deepEqual(w.map(x => x.status), ['completed', 'open', 'upcoming', 'upcoming']);
  assert.ok(w[1].theory && !('theory' in w[2]), 'an upcoming week reveals only its title');
  assert.deepEqual(L.buildWeeks({weeks: 2, currentWeek: 1, done: []}, null).map(x => x.title), ['Week 1', 'Week 2']);
});
