import test from 'node:test';
import assert from 'node:assert/strict';
import {loadLib} from './load-ts.mjs';
import {newDb} from './pg-adapter.mjs';

process.env.QUIZ_QUESTIONS = '4';
const load = await loadLib(['rbac', 'grading', 'course-content', 'mailer', 'notifications', 'quiz', 'quiz-assign', 'question-import', 'question-coverage']);
const rbac = await load('rbac'), quiz = await load('quiz'), QA = await load('quiz-assign'), QI = await load('question-import'), cov = await load('question-coverage');
const {db, pg} = await newDb();
const now = Date.now(), H = 3600_000, D = 24 * H;
const users = {t1: 'trainer', t2: 'trainer', ah: 'academic_head', a1: 'admin', l1: 'learner', l2: 'learner'};
for (const [id, role] of Object.entries(users)) await db.prepare('INSERT INTO students(id,name,email,phone,place,password_hash,salt,created,role) VALUES(?,?,?,?,?,?,?,?,?)').bind(id, id, id + '@x.in', '9000000000', 'Madurai', 'h', 's', 1, role).run();
await pg.exec(`INSERT INTO courses(id,title,category,summary,duration,fee,weeks) VALUES ('cb','Computer Basics','Other','s','4w',0,4);
 INSERT INTO teaching(staff_id,course_id) VALUES ('t1','cb'),('t2','cb');
 INSERT INTO batches(id,code,course_id,mode,trainer_id,capacity,starts_on,status,created) VALUES ('b1','B1','cb','offline','t1',20,${now},'running',${now}),('b2','B2','cb','offline','t2',20,${now},'running',${now});
 INSERT INTO batch_members(batch_id,student_id,status,joined) VALUES ('b1','l1','active',${now}),('b2','l2','active',${now});`);
const as = id => ({id, role: users[id]});
const denied = (p, status, re) => assert.rejects(p, e => (e instanceof rbac.Denied || e?.name === 'Invalid' || e?.errors) && (status === undefined || e.status === status || !e.status) && (!re || re.test(JSON.stringify(e.errors || e.message))));
const quizRow = async (o = {}) => { const id = 'q' + Math.random().toString(36).slice(2, 8); await pg.query("INSERT INTO quizzes(id,course_id,title,kind,week,duration_minutes,pass_percent,max_attempts,pool_size,state,created_by,approved_by,results_release,opens,closes,created) VALUES ($1,'cb',$2,'weekly',1,20,50,2,4,$3,$4,'a1',$5,$6,$7,1)", [id, 'Quiz ' + id, o.state || 'published', o.by || 'ah', o.release || 'manual', o.opens || 0, o.closes || 0]); return id; };
const assign = async (qid, batch, closes = 0) => { const id = 'a' + Math.random().toString(36).slice(2, 8); await pg.query('INSERT INTO quiz_assignments(id,quiz_id,batch_id,opens,closes,after_week,assigned_by,created) VALUES ($1,$2,$3,0,$4,0,$5,1)', [id, qid, batch, closes, 'ah']); return id; };
const attempt = async (qid, student, asg) => { const id = 't' + Math.random().toString(36).slice(2, 8); await pg.query("INSERT INTO quiz_attempts(id,quiz_id,student_id,attempt_no,started,deadline,status,served,answers,graded,score,max_score,assignment_id,submitted_at) VALUES ($1,$2,$3,1,1,2,'submitted','[]','{}','[]',3,4,$4,2)", [id, qid, student, asg]); return id; };
const released = async id => (await pg.query('SELECT released FROM quiz_attempts WHERE id=$1', [id])).rows[0].released;

test('release is per assignment: another batch is untouched, whole-quiz release is refused, and it can be undone', async () => {
  const q = await quizRow(), a1 = await assign(q, 'b1'), a2 = await assign(q, 'b2'), t1 = await attempt(q, 'l1', a1), t2 = await attempt(q, 'l2', a2);
  await denied(quiz.releaseResults(db, as('ah'), q), 400);
  const p = await quiz.releasePreview(db, as('ah'), q, a1); assert.equal(p.attempts, 1); assert.equal(p.batch, 'B1');
  await quiz.releaseResults(db, as('ah'), q, a1);
  assert.equal(await released(t1), 1); assert.equal(await released(t2), 0);
  await denied(quiz.unreleaseResults(db, as('t2'), q, a1), 404);              // another trainer's batch
  const u = await quiz.unreleaseResults(db, as('t1'), q, a1); assert.equal(u.unreleased, 1); assert.equal(await released(t1), 0);
  assert.ok((await pg.query("SELECT 1 FROM audit WHERE action='quiz-unrelease-assignment'")).rows.length >= 1);
});

test('a draft quiz window can be edited; a passed closing time is never silently reset', async () => {
  const q = await quizRow({state: 'draft', release: 'after_close', closes: now - D});
  const base = {title: 'Edited title', week: 1, durationMinutes: 20, passPercent: 50, maxAttempts: 1, resultsRelease: 'after_close'};
  await denied(quiz.updateQuiz(db, as('ah'), q, base), undefined, /already passed/);
  assert.equal(Number((await pg.query('SELECT closes FROM quizzes WHERE id=$1', [q])).rows[0].closes), now - D);   // not reset to 0
  await denied(quiz.updateQuiz(db, as('ah'), q, {...base, closes: now - H}), undefined, /future/);
  await denied(quiz.updateQuiz(db, as('ah'), q, {...base, closes: 0}), undefined, /needs a closing time/);
  await quiz.updateQuiz(db, as('ah'), q, {...base, opens: now + H, closes: now + 3 * D});
  const r = (await pg.query('SELECT opens,closes FROM quizzes WHERE id=$1', [q])).rows[0]; assert.equal(Number(r.closes), now + 3 * D); assert.equal(Number(r.opens), now + H);
});

test('extend deadline moves closes later only and notifies learners once per new date', async () => {
  const q = await quizRow(), closes = now + 2 * D, a = await assign(q, 'b1', closes);
  await denied(QA.extendAssignment(db, as('t2'), a, now + 5 * D), 403);
  await denied(QA.extendAssignment(db, as('t1'), a, closes - H), 400);
  const r = await QA.extendAssignment(db, as('t1'), a, now + 4 * D); assert.equal(r.closes, Math.floor(now + 4 * D)); assert.equal(r.notified, 1);
  assert.equal(Number((await pg.query('SELECT closes FROM quiz_assignments WHERE id=$1', [a])).rows[0].closes), Math.floor(now + 4 * D));
  assert.equal((await QA.extendAssignment(db, as('t1'), a, now + 4 * D + 5 * D / 5)).ok, true);   // a different date notifies again
  const n = (await pg.query("SELECT count(*)::int n FROM notifications WHERE user_id='l1' AND kind='quiz.extended'")).rows[0].n; assert.equal(n, 2);
});

test('send back with reason and author withdraw', async () => {
  const q = await quizRow({state: 'under_review', by: 'a1'});
  await denied(quiz.sendBackQuiz(db, as('t1'), q, 'not enough detail here'), 403);
  await denied(quiz.sendBackQuiz(db, as('ah'), q, 'short'), 400);
  await quiz.sendBackQuiz(db, as('ah'), q, 'Question 3 has the wrong answer key.');
  assert.equal((await pg.query('SELECT state FROM quizzes WHERE id=$1', [q])).rows[0].state, 'draft');
  assert.equal((await pg.query("SELECT count(*)::int n FROM notifications WHERE user_id='a1' AND kind='quiz.sent_back'")).rows[0].n, 1);
  await denied(quiz.sendBackQuiz(db, as('ah'), q, 'Again with a good reason'), 409);
  const w = await quizRow({state: 'under_review', by: 'ah'});
  await denied(quiz.withdrawQuiz(db, as('a1'), w), 403);
  await quiz.withdrawQuiz(db, as('ah'), w); assert.equal((await pg.query('SELECT state FROM quizzes WHERE id=$1', [w])).rows[0].state, 'draft');
});

test('import: the same question twice in one file is skipped with a row message, in dry run and on commit', async () => {
  const lines = QI.templateCsv().trim().split('\n'), file = [...lines, lines[1]].join('\n');
  const dry = await quiz.importQuestions(db, as('ah'), 'cb', {format: 'csv', text: file}, false);
  assert.equal(dry.summary.duplicates, 1); const dup = dry.rows.find(r => r.status === 'duplicate'); assert.match(dup.errors[0], /more than once in the file \(first on line 2\)/);
  const done = await quiz.importQuestions(db, as('ah'), 'cb', {format: 'csv', text: file}, true);
  assert.equal(done.imported, 4);
  const again = await quiz.importQuestions(db, as('ah'), 'cb', {format: 'csv', text: file}, false);
  assert.match(again.rows.find(r => r.status === 'duplicate').errors[0], /already in the bank/);
});

test('bank filters and the used-in-quizzes count', async () => {
  const all = await quiz.listQuestions(db, as('ah'), 'cb');
  assert.ok(all.length >= 4 && all.every(r => r.usedInQuizzes === 0));
  const one = all[0]; await pg.query("INSERT INTO quiz_pool(quiz_id,question_id) SELECT id,$1 FROM quizzes LIMIT 2", [one.id]);
  assert.equal((await quiz.listQuestions(db, as('ah'), 'cb')).find(r => r.id === one.id).usedInQuizzes, 2);
  const byDiff = await quiz.listQuestions(db, as('ah'), 'cb', undefined, {difficulty: String(one.difficulty)}); assert.ok(byDiff.every(r => r.difficulty === one.difficulty));
  assert.equal((await quiz.listQuestions(db, as('ah'), 'cb', undefined, {skill: 'zzz-none'})).length, 0);
});

test('trainers see attempts, analytics and can override only for learners in their own batches', async () => {
  const q = await quizRow(), a1 = await assign(q, 'b1'), a2 = await assign(q, 'b2'), t1 = await attempt(q, 'l1', a1); await attempt(q, 'l2', a2);
  assert.equal((await quiz.listAttempts(db, as('t1'), q)).length, 1);
  assert.equal((await quiz.listAttempts(db, as('t2'), q)).length, 1);
  assert.equal((await quiz.listAttempts(db, as('ah'), q)).length, 2);
  assert.equal((await quiz.quizAnalytics(db, as('t1'), q)).attempts, 1);
  assert.equal((await quiz.quizAnalytics(db, as('ah'), q)).attempts, 2);
  await denied(quiz.overrideMarks(db, as('t2'), t1, 'x', 1, 'a valid long reason'), 403, /not in one of your batches/);
  await denied(quiz.overrideMarks(db, as('t1'), t1, 'x', 1, 'a valid long reason'), 404);   // passes the scope check, then the question is not in the attempt
});

test('coverage thresholds are named and a week needs a full quiz', () => {
  assert.equal(cov.WEEK_NEEDS, 20); assert.ok(cov.LOW_WEEK < cov.WEEK_NEEDS);
});
