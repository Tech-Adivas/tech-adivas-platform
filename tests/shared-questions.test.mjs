process.env.QUIZ_QUESTIONS = '4';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {loadLib} from './load-ts.mjs';
import {newDb} from './pg-adapter.mjs';

const load = await loadLib(['rbac', 'quiz', 'quiz-assign', 'shared-questions']);
const rbac = await load('rbac'), quiz = await load('quiz'), QA = await load('quiz-assign'), S = await load('shared-questions');
const {db, pg} = await newDb();
const now = Date.now();
const users = {t1: 'trainer', ah: 'academic_head', a1: 'admin', l1: 'learner', l2: 'learner'};
for (const [id, role] of Object.entries(users)) await db.prepare('INSERT INTO students(id,name,email,phone,place,password_hash,salt,created,role) VALUES(?,?,?,?,?,?,?,?,?)').bind(id, id, id + '@x.in', '9000000000', 'Madurai', 'h', 's', now, role).run();
await pg.exec(`INSERT INTO courses(id,title,category,summary,duration,fee,weeks) VALUES ('das','Diploma in Accounting','Other','s','6m',0,24),('tally-prime-gst','Tally Prime + GST','Other','s','2m',0,8);
 INSERT INTO teaching(staff_id,course_id) VALUES ('t1','das');
 INSERT INTO enrolments(student_id,course_id,starts,active) VALUES ('l1','das',${now},1),('l2','tally-prime-gst',${now},1);
 INSERT INTO batches(id,code,course_id,mode,trainer_id,capacity,starts_on,status,created) VALUES ('b1','B1','das','offline','t1',20,${now},'running',${now});
 INSERT INTO batch_members(batch_id,student_id,status,joined) VALUES ('b1','l1','active',${now});`);
const as = id => ({id, role: users[id]});
const denied = (p, status) => assert.rejects(p, e => e instanceof rbac.Denied && (status === undefined || e.status === status));

// Tally questions as they are stored: bank questions carry a module (T01..), questions written for the 8-week plan do not.
const body = n => JSON.stringify({en: {q: 'Question ' + n, options: ['A', 'B', 'C', 'D'], explain: 'Because.'}, ta: {q: 'Question ' + n, options: ['A', 'B', 'C', 'D'], explain: 'Because.'}});
const add = async (id, week, mod, status = 'approved', skill = 'Skill') => {
  await db.prepare("INSERT INTO questions(id,course_id,week,module_ref,outcome,case_group,skill,tier,type,difficulty,marks,body,source,review_status,created_by,reviewed_by,created) VALUES(?,?,?,?,'','',?,'college','mcq',1,1,?,'authored',?,'x','ah',?)").bind(id, 'tally-prime-gst', week, mod, skill, body(id), status, now).run();
  await db.prepare('INSERT INTO question_keys(question_id,answer) VALUES(?,?)').bind(id, '0').run();
};
const t01 = ['b1', 'b2', 'b3', 'b4', 'b5'];
for (const id of t01) await add(id, 1, 'T01');
await add('gstmaster', 2, 'T02', 'approved', 'GST and inventory master review');
await add('stock', 4, 'T04');
await add('draft', 1, 'T01', 'draft');
for (const id of ['w1a', 'w1b', 'w1c', 'w1d']) await add(id, 1, '');   // 8-week plan, week 1
await add('w5', 5, '');                                                   // 8-week plan, week 5 (GST)

test('the mapping places every Tally week and module no earlier than DAS teaches it', () => {
  const [share] = S.sharesFor('das'), das = JSON.parse(readFileSync('content/courses/das.json', 'utf8'));
  assert.equal(share.from, 'tally-prime-gst');
  for (const w of [...Object.values(share.modules), ...Object.values(share.weeks), ...Object.values(share.skills)]) assert.ok(w >= 1 && w <= das.weeks.length);
  assert.equal(S.sharedWeek(share, {week: 2, module_ref: 'T02', skill: 'GST and inventory master review'}), 14);
  assert.equal(S.sharedWeek(share, {week: 2, module_ref: 'T02', skill: 'Company setup and masters'}), 5);
  assert.equal(S.sharedWeek(share, {week: 9, module_ref: '', skill: ''}), null);   // no week 9 in the 8-week plan: not shared
  assert.deepEqual(S.sharesFor('tally-prime-gst'), []);
});

test('DAS staff see approved Tally questions at the DAS week; drafts are never shared', async () => {
  const list = await quiz.listQuestions(db, as('t1'), 'das');
  const byId = Object.fromEntries(list.map(q => [q.id, q]));
  assert.equal(byId.b1.week, 3); assert.equal(byId.b1.sourceWeek, 1); assert.equal(byId.b1.sharedFrom, 'tally-prime-gst'); assert.equal(byId.b1.answer, 0);
  assert.equal(byId.gstmaster.week, 14); assert.equal(byId.stock.week, 12); assert.equal(byId.w1a.week, 3); assert.equal(byId.w5.week, 16);
  assert.ok(!byId.draft);
  assert.ok((await quiz.listQuestions(db, as('ah'), 'tally-prime-gst')).every(q => !q.sharedFrom));   // the source course is unchanged
});

test('a DAS weekly quiz takes shared questions only from that DAS week or earlier, and a DAS learner can take it', async () => {
  const id = (await quiz.createQuiz(db, as('ah'), {courseId: 'das', title: 'Week 3 checkpoint', kind: 'weekly', week: 3, durationMinutes: 20, poolSize: 4, maxAttempts: 2, resultsRelease: 'immediate'})).id;
  await denied(quiz.setQuizPool(db, as('ah'), id, [...t01.slice(0, 3), 'stock']), 400);   // stock is DAS week 12
  await denied(quiz.setQuizPool(db, as('ah'), id, [...t01.slice(0, 3), 'draft']), 400);   // not approved
  await quiz.setQuizPool(db, as('ah'), id, t01.slice(0, 4));
  await quiz.submitQuizForReview(db, as('ah'), id); await quiz.approveQuiz(db, as('a1'), id); await quiz.publishQuiz(db, as('ah'), id);
  await QA.assignQuiz(db, as('t1'), {quizId: id, batchId: 'b1'});
  assert.ok((await quiz.availableQuizzes(db, as('l1'))).some(q => q.id === id));
  const a = await quiz.startAttempt(db, as('l1'), id);
  assert.equal(a.questions.length, 4);
  await denied(quiz.startAttempt(db, as('l2'), id), 404);   // a Tally learner is not enrolled in DAS

  const w2 = (await quiz.createQuiz(db, as('ah'), {courseId: 'das', title: 'Week 4 checkpoint', kind: 'weekly', week: 4, durationMinutes: 20, poolSize: 4, maxAttempts: 2, resultsRelease: 'immediate'})).id;
  await denied(quiz.setQuizPool(db, as('ah'), w2, ['b1', 'w1a', 'w1b', 'w1c']), 400);   // b1 is already in the DAS week 3 quiz
  await quiz.setQuizPool(db, as('ah'), w2, ['b5', 'w1a', 'w1b', 'w1c']);
});

test('a question from a course that is not shared is still refused', async () => {
  await pg.exec(`INSERT INTO courses(id,title,category,summary,duration,fee,weeks) VALUES ('other','Other','Other','s','1m',0,4);`);
  await db.prepare("INSERT INTO questions(id,course_id,week,module_ref,outcome,case_group,skill,tier,type,difficulty,marks,body,source,review_status,created_by,reviewed_by,created) VALUES('o1','other',1,'','','','S','college','mcq',1,1,?,'authored','approved','x','ah',?)").bind(body('o1'), now).run();
  const id = (await quiz.createQuiz(db, as('ah'), {courseId: 'das', title: 'Diagnostic', kind: 'diagnostic', durationMinutes: 20, poolSize: 4, resultsRelease: 'immediate'})).id;
  await denied(quiz.setQuizPool(db, as('ah'), id, ['o1', 'b2', 'b3', 'b4']), 400);
  await quiz.setQuizPool(db, as('ah'), id, ['stock', 'b2', 'b3', 'gstmaster']);   // a whole-course quiz may use any shared week
});
