// The production rule: every quiz has exactly 20 questions per attempt. (No QUIZ_QUESTIONS override is set in this file.)
import test from 'node:test';
import assert from 'node:assert/strict';
import {loadLib} from './load-ts.mjs';
import {newDb} from './pg-adapter.mjs';

assert.equal(process.env.QUIZ_QUESTIONS, undefined);
const load = await loadLib(['rbac', 'quiz', 'quiz-assign']);
const quiz = await load('quiz'), QA = await load('quiz-assign'), rbac = await load('rbac'), {Invalid} = await load('invalid');
const {db, pg} = await newDb();
for (const [id, role] of [['ah', 'academic_head'], ['a1', 'admin'], ['t1', 'trainer']]) await db.prepare('INSERT INTO students(id,name,email,phone,place,password_hash,salt,created,role) VALUES(?,?,?,?,?,?,?,?,?)').bind(id, id, id + '@x.in', '9000000000', 'Madurai', 'h', 's', 1, role).run();
await pg.exec("INSERT INTO courses(id,title,category,summary,duration,fee,weeks) VALUES ('c1','Course One','x','s','8w',0,6)");
const as = (id, role) => ({id, role}), ah = as('ah', 'academic_head');
const base = {courseId: 'c1', title: 'Week 1 check', kind: 'weekly', week: 1, durationMinutes: 20, resultsRelease: 'immediate'};
const denied = (p, status, re) => assert.rejects(p, e => e instanceof rbac.Denied && (status === undefined || e.status === status) && (!re || re.test(e.message)));
const bank = async (n) => { for (let i = 0; i < n; i++) await pg.query("INSERT INTO questions(id,course_id,week,skill,tier,type,difficulty,marks,body,source,review_status,created_by,reviewed_by,created) VALUES ($1,'c1',1,'s','school','mcq',1,1,'{}','authored','approved','ah','a1',1)", ['qb' + i + '-' + Math.random().toString(36).slice(2, 6)]); };

test('the size is 20, and a production server cannot change it', () => {
  assert.equal(quiz.quizQuestions(), 20);
  const was = process.env.NODE_ENV; process.env.NODE_ENV = 'production'; process.env.QUIZ_QUESTIONS = '5'; assert.equal(quiz.quizQuestions(), 20, 'the override is ignored in production'); delete process.env.QUIZ_QUESTIONS; process.env.NODE_ENV = was ?? ''; if (was === undefined) delete process.env.NODE_ENV;
});

test('a quiz is created with exactly 20 questions per attempt: omitted means 20, anything else is refused', async () => {
  for (const poolSize of [1, 5, 10, 19, 21, 50, 100]) await assert.rejects(quiz.createQuiz(db, ah, {...base, poolSize}), e => e instanceof Invalid && /exactly 20/.test(e.fields.pool), 'poolSize ' + poolSize);
  const id = (await quiz.createQuiz(db, ah, base)).id, id2 = (await quiz.createQuiz(db, ah, {...base, title: 'Explicit twenty', poolSize: 20})).id;
  for (const q of [id, id2]) assert.equal((await pg.query('SELECT pool_size FROM quizzes WHERE id=$1', [q])).rows[0].pool_size, 20);
});

test('the question bank is unlimited, but a quiz needs at least 20 to draw from before it can be sent for review or published', async () => {
  const id = (await quiz.createQuiz(db, ah, {...base, title: 'Needs a pool'})).id; await bank(25);
  const ids = (await pg.query("SELECT id FROM questions WHERE course_id='c1' ORDER BY id")).rows.map(r => r.id);
  await denied(quiz.setQuizPool(db, ah, id, ids.slice(0, 19)), 400, /at least 20/); await denied(quiz.setQuizPool(db, ah, id, []), 400, /at least 20/);
  await quiz.setQuizPool(db, ah, id, ids.slice(0, 20)); await quiz.setQuizPool(db, ah, id, ids);               // 20, then all 25: any number above 20 is fine
  assert.equal((await pg.query('SELECT count(*)::int n FROM quiz_pool WHERE quiz_id=$1', [id])).rows[0].n, 25);
  await quiz.submitQuizForReview(db, ah, id); await quiz.approveQuiz(db, as('a1', 'admin'), id); await quiz.publishQuiz(db, ah, id);
  assert.equal((await pg.query('SELECT state FROM quizzes WHERE id=$1', [id])).rows[0].state, 'published');
});

test('an older quiz that was set to another size cannot be sent for review or published', async () => {
  await pg.exec("INSERT INTO quizzes(id,course_id,title,kind,week,duration_minutes,pass_percent,max_attempts,pool_size,state,created_by,results_release,created) VALUES ('old5','c1','Old five','weekly',1,20,50,1,5,'draft','ah','immediate',1)");
  const ids = (await pg.query("SELECT id FROM questions WHERE course_id='c1' LIMIT 25")).rows.map(r => r.id);
  await quiz.setQuizPool(db, ah, 'old5', ids); await denied(quiz.submitQuizForReview(db, ah, 'old5'), 409, /exactly 20/);
  await pg.exec("UPDATE quizzes SET state='approved',approved_by='a1' WHERE id='old5'"); await denied(quiz.publishQuiz(db, ah, 'old5'), 409, /exactly 20/);
});
