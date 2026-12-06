import test from 'node:test';
import assert from 'node:assert/strict';
import {loadLib} from './load-ts.mjs';
import {newDb} from './pg-adapter.mjs';

const load = await loadLib(['rbac', 'grading', 'course-content', 'mailer', 'notifications', 'quiz', 'quiz-assign']);
const rbac = await load('rbac'), quiz = await load('quiz'), QA = await load('quiz-assign');
const {db, pg} = await newDb();
const now = Date.now(), H = 3600_000, D = 24 * H;
const users = {t1: 'trainer', t2: 'trainer', ah: 'academic_head', a1: 'admin', l1: 'learner', l2: 'learner', l3: 'learner', c1: 'counsellor', fa: 'finance_admin', pa: 'parent', re: 'recruiter', ia: 'institute_admin', sa: 'super_admin'};
for (const [id, role] of Object.entries(users)) await db.prepare('INSERT INTO students(id,name,email,phone,place,password_hash,salt,created,role) VALUES(?,?,?,?,?,?,?,?,?)').bind(id, id, id + '@x.in', '9000000000', 'Madurai', 'h', 's', 1, role).run();
await pg.exec(`INSERT INTO courses(id,title,category,summary,duration,fee,weeks) VALUES ('cb','Computer Basics','Other','s','4w',0,4),('other','Other course','Other','s','4w',0,4);
 INSERT INTO teaching(staff_id,course_id) VALUES ('t1','cb'),('t2','other');
 INSERT INTO enrolments(student_id,course_id,starts,active) VALUES ('l1','cb',${now},1),('l2','cb',${now},1),('l3','cb',${now},1);
 INSERT INTO batches(id,code,course_id,mode,trainer_id,capacity,starts_on,status,created) VALUES ('b1','B1','cb','offline','t1',20,${now},'running',${now}),('b2','B2','cb','offline','t2',20,${now},'running',${now}),('bo','BO','other','offline','t2',20,${now},'running',${now}),('bd','BD','cb','offline','t1',20,${now},'completed',${now});
 INSERT INTO batch_members(batch_id,student_id,status,joined) VALUES ('b1','l1','active',${now}),('b1','l3','active',${now}),('b2','l2','active',${now});`);
const as = id => ({id, role: users[id]});
const denied = (p, status) => assert.rejects(p, e => e instanceof rbac.Denied && (status === undefined || e.status === status), 'expected Denied' + (status ? ' ' + status : ''));
let n = 0;
const mkQuiz = async (o = {}) => { const id = 'q' + ++n; await pg.query("INSERT INTO quizzes(id,course_id,title,kind,week,duration_minutes,pass_percent,max_attempts,pool_size,state,created_by,approved_by,results_release,opens,closes,created) VALUES ($1,$2,$3,$4,1,20,50,2,4,$5,'ah','a1',$6,$7,$8,1)", [id, o.course || 'cb', o.title || 'Quiz ' + n, o.kind || 'weekly', o.state || 'published', o.release || 'immediate', o.opens || 0, o.closes || 0]); return id; };
const visible = async (u) => (await quiz.availableQuizzes(db, as(u))).map(q => q.id);

test('trainers hold the assign permission but not authoring, approval or publishing of quizzes', async () => {
  assert.equal(await rbac.can(db, as('t1'), 'quizzes.assign'), true);
  for (const p of ['quizzes.manage', 'content.approve']) assert.equal(await rbac.can(db, as('t1'), p), false, p);
  for (const p of ['quizzes.assign', 'quizzes.manage']) assert.equal(await rbac.can(db, as('ah'), p), true, p);
  for (const u of ['l1', 'c1']) assert.equal(await rbac.can(db, as(u), 'quizzes.assign'), false);
});

test('assessment capability matrix is consistent across every LMS role', async () => {
  for(const id of ['ah','a1','ia','sa']) for(const permission of ['questions.write','content.approve','quizzes.manage','quizzes.assign','batches.manage']) assert.equal(await rbac.can(db,as(id),permission),true,id+':'+permission);
  assert.equal(await rbac.can(db,as('t1'),'questions.write'),true);
  for(const permission of ['quizzes.manage','content.approve','batches.manage']) assert.equal(await rbac.can(db,as('t1'),permission),false,'trainer:'+permission);
  for(const id of ['fa','pa','re','c1','l1']) {
    for(const permission of ['questions.write','content.approve','quizzes.manage','quizzes.assign']) assert.equal(await rbac.can(db,as(id),permission),false,id+':'+permission);
    await denied(QA.assignmentOverview(db,as(id)),403);
  }
});

test('the overview shows a trainer only their own active batches and the published quizzes for those courses', async () => {
  const q1 = await mkQuiz(), draft = await mkQuiz({state: 'draft'}), otherCourse = await mkQuiz({course: 'other'});
  const mine = await QA.assignmentOverview(db, as('t1'));
  assert.deepEqual(mine.batches.map(b => b.code), ['B1'], 'B2 belongs to another trainer; BD is completed');
  assert.deepEqual(mine.quizzes.map(q => q.id), [q1], 'only published quizzes of the batch course');
  assert.equal(mine.canAuthor, false);
  assert.deepEqual((await QA.assignmentOverview(db, as('t2'))).batches.map(b => b.code), ['B2', 'BO']);
  const all = await QA.assignmentOverview(db, as('ah')); assert.deepEqual(all.batches.map(b => b.code), ['B1', 'B2', 'BO']); assert.equal(all.canAuthor, true);
  for (const u of ['l1', 'c1']) await denied(QA.assignmentOverview(db, as(u)), 403);
  await denied(QA.assignmentOverview(db, null), 403);
});

test('assigning: only the batch trainer, a published quiz of the same course, valid windows and weeks', async () => {
  const q = await mkQuiz(), draft = await mkQuiz({state: 'draft'}), other = await mkQuiz({course: 'other'});
  await denied(QA.assignQuiz(db, as('l1'), {quizId: q, batchId: 'b1'}), 403);
  await denied(QA.assignQuiz(db, as('t2'), {quizId: q, batchId: 'b1'}), 403);          // another trainer's batch
  await denied(QA.assignQuiz(db, as('t1'), {quizId: draft, batchId: 'b1'}), 409);        // not published
  await denied(QA.assignQuiz(db, as('t1'), {quizId: other, batchId: 'b1'}), 400);        // different course
  await denied(QA.assignQuiz(db, as('t1'), {quizId: q, batchId: 'bd'}), 409);            // completed batch
  await denied(QA.assignQuiz(db, as('t1'), {quizId: 'nope', batchId: 'b1'}), 404);
  await denied(QA.assignQuiz(db, as('t1'), {quizId: q, batchId: 'b1', closes: now - 1000}), 400);
  await denied(QA.assignQuiz(db, as('t1'), {quizId: q, batchId: 'b1', opens: now + 2 * H, closes: now + H}), 400);
  await denied(QA.assignQuiz(db, as('t1'), {quizId: q, batchId: 'b1', closes: now + 120 * D}), 400);   // longer than 90 days
  await denied(QA.assignQuiz(db, as('t1'), {quizId: q, batchId: 'b1', afterWeek: 9}), 400);
  await denied(QA.assignQuiz(db, as('t1'), {quizId: q, batchId: 'b1', afterWeek: 1.5}), 400);
  await denied(QA.assignQuiz(db, as('t1'), {quizId: q, batchId: 'b1', opens: 'soon'}), 400);
  const needsClose = await mkQuiz({release: 'after_close'}); await denied(QA.assignQuiz(db, as('t1'), {quizId: needsClose, batchId: 'b1'}), 400);
  const boxed = await mkQuiz({closes: now + 2 * D}); await denied(QA.assignQuiz(db, as('t1'), {quizId: boxed, batchId: 'b1', closes: now + 5 * D}), 400);   // cannot outlive the quiz itself
  const ok = await QA.assignQuiz(db, as('t1'), {quizId: q, batchId: 'b1'}); assert.equal(ok.notified, 2);
  await denied(QA.assignQuiz(db, as('t1'), {quizId: q, batchId: 'b1'}), 409);            // already assigned
  for(const actor of ['t1','ah','a1']) assert.ok(!(await QA.assignmentOverview(db,as(actor))).batches.find(b=>b.id==='b1').availableQuizIds.includes(q), 'assigned assessment is hidden for '+actor);
  assert.ok((await QA.assignmentOverview(db,as('ah'))).batches.find(b=>b.id==='b2').availableQuizIds.includes(q), 'another batch may still receive it');
  assert.equal((await QA.assignQuiz(db, as('ah'), {quizId: boxed, batchId: 'b2'})).notified, 1, 'the academic head can assign to any batch');
});

test('learners see a graded quiz only through an assignment to their own batch', async () => {
  const q = await mkQuiz({title: 'Gated week 1'});
  assert.ok(!(await visible('l1')).includes(q) && !(await visible('l2')).includes(q), 'unassigned graded quizzes are invisible');
  await denied(quiz.startAttempt(db, as('l1'), q), 404);
  await QA.assignQuiz(db, as('t1'), {quizId: q, batchId: 'b1'});
  assert.ok((await visible('l1')).includes(q) && (await visible('l3')).includes(q), 'the batch members see it');
  assert.ok(!(await visible('l2')).includes(q), 'an enrolled learner in another batch does not');
  await denied(quiz.startAttempt(db, as('l2'), q), 404);
  assert.notEqual((await assert.rejects(quiz.startAttempt(db, as('l1'), q), e => e instanceof rbac.Denied && e.status !== 404, 'a member is let through to the paper')), 1);
});

test('the window decides when it is open: not yet, open, and closed', async () => {
  const early = await mkQuiz(), late = await mkQuiz(), both = await mkQuiz();
  await QA.assignQuiz(db, as('t1'), {quizId: early, batchId: 'b1', opens: now + 3 * H});
  assert.ok(!(await visible('l1')).includes(early), 'not open yet');
  await pg.query('UPDATE quiz_assignments SET opens=$1 WHERE quiz_id=$2', [now - H, early]); assert.ok((await visible('l1')).includes(early), 'open once its time comes');
  await QA.assignQuiz(db, as('t1'), {quizId: late, batchId: 'b1', closes: now + H}); assert.ok((await visible('l1')).includes(late));
  await pg.query('UPDATE quiz_assignments SET closes=$1 WHERE quiz_id=$2', [now - 1000, late]); assert.ok(!(await visible('l1')).includes(late), 'gone after it closes');
  await denied(quiz.startAttempt(db, as('l1'), late), 404);
  await QA.assignQuiz(db, as('t1'), {quizId: both, batchId: 'b1', opens: now - H, closes: now + 2 * D}); await pg.query('UPDATE quizzes SET closes=$1 WHERE id=$2', [now - 500, both]);
  assert.ok(!(await visible('l1')).includes(both), "the quiz's own closing date still applies");
});

test('"after week N" keeps the quiz hidden until that week is marked complete', async () => {
  const q = await mkQuiz({title: 'After week 2'});
  await QA.assignQuiz(db, as('t1'), {quizId: q, batchId: 'b1', afterWeek: 2});
  assert.ok(!(await visible('l1')).includes(q), 'hidden before the week is done');
  await pg.query("INSERT INTO progress(student_id,lesson_id,completed) VALUES ('l1','wk:cb:1',1)");
  assert.ok(!(await visible('l1')).includes(q), 'week 1 alone is not enough');
  await pg.query("INSERT INTO progress(student_id,lesson_id,completed) VALUES ('l1','wk:cb:2',1)");
  assert.ok((await visible('l1')).includes(q), 'visible for the learner who completed week 2');
  assert.ok(!(await visible('l3')).includes(q), 'and still hidden for a batch-mate who has not');
});

test('open practice without an assignment stays open to enrolled learners, until it is assigned to a batch', async () => {
  const p = await mkQuiz({kind: 'daily_practice', title: 'Daily practice'});
  for (const u of ['l1', 'l2', 'l3']) assert.ok((await visible(u)).includes(p), u + ' sees open practice');
  await QA.assignQuiz(db, as('t1'), {quizId: p, batchId: 'b1'});
  assert.ok((await visible('l1')).includes(p) && !(await visible('l2')).includes(p), 'once assigned, only that batch has it');
});

test('cancelling hides the quiz, keeps past results, and only the right trainer may do it', async () => {
  const q = await mkQuiz({title: 'To cancel'}); const {id} = await QA.assignQuiz(db, as('t1'), {quizId: q, batchId: 'b1'});
  await denied(QA.cancelAssignment(db, as('t2'), id), 403); await denied(QA.cancelAssignment(db, as('l1'), id), 403); await denied(QA.cancelAssignment(db, as('t1'), 'nope'), 404);
  await QA.cancelAssignment(db, as('t1'), id); assert.ok(!(await visible('l1')).includes(q));
  await denied(QA.cancelAssignment(db, as('t1'), id), 409);
  await QA.assignQuiz(db, as('t1'), {quizId: q, batchId: 'b1'});                               // it can be assigned again afterwards
  assert.ok((await visible('l1')).includes(q));
});

test('members are told about a new assignment, and every action is audited', async () => {
  const q = await mkQuiz({title: 'Notify me'}); const {id} = await QA.assignQuiz(db, as('t1'), {quizId: q, batchId: 'b1', afterWeek: 1});
  const rows = (await pg.query("SELECT user_id,title,body FROM notifications WHERE kind='quiz.assigned' AND dedupe_key=$1", ['quiz-assigned:' + id])).rows;
  assert.deepEqual(rows.map(r => r.user_id).sort(), ['l1', 'l3']); assert.match(rows[0].title, /Notify me/); assert.match(rows[0].body, /week 1/);
  assert.ok((await pg.query("SELECT count(*)::int n FROM audit WHERE action='quiz-assign'")).rows[0].n >= 3);
});

test('an expired open attempt on a closed quiz is graded but never leads to a fresh attempt', async () => {
  const q = await mkQuiz({max_attempts: 3});
  await QA.assignQuiz(db, as('t1'), {quizId: q, batchId: 'b1', closes: now + H});
  await pg.query('UPDATE quiz_assignments SET closes=$1 WHERE quiz_id=$2', [now - 2 * H, q]);                 // the window has closed
  await pg.query("INSERT INTO quiz_attempts(id,quiz_id,student_id,attempt_no,started,deadline,status,served,answers) VALUES ('x-att',$1,'l1',1,$2,$3,'in_progress','[]','{}')", [q, now - 3 * H, now - 2 * H]);
  await denied(quiz.startAttempt(db, as('l1'), q), 404);
  const rows = (await pg.query('SELECT status FROM quiz_attempts WHERE quiz_id=$1 AND student_id=$2', [q, 'l1'])).rows;
  assert.deepEqual(rows.map(r => r.status), ['submitted'], 'the expired attempt was closed and graded; no second attempt exists');
});
