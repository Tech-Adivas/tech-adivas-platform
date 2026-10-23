process.env.QUIZ_QUESTIONS = '4';   // small fixtures; the real rule (20) is tested in quiz-size.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {loadLib} from './load-ts.mjs';
import {newDb} from './pg-adapter.mjs';

const load = await loadLib(['rbac', 'grading', 'course-content', 'mailer', 'notifications', 'quiz', 'quiz-assign']);
const rbac = await load('rbac'), grading = await load('grading'), quiz = await load('quiz'), QA = await load('quiz-assign');
const {db, pg} = await newDb();
const now = Date.now();
const content = JSON.parse(readFileSync('content/courses/computer-basics.json', 'utf8'));

const users = {t1: 'trainer', t2: 'trainer', ah: 'academic_head', a1: 'admin', l1: 'learner', l2: 'learner', l3: 'learner', c1: 'counsellor'};
for (const [id, role] of Object.entries(users)) await db.prepare('INSERT INTO students(id,name,email,phone,place,password_hash,salt,created,role) VALUES(?,?,?,?,?,?,?,?,?)').bind(id, id, id + '@x.in', '9000000000', 'Madurai', 'h', 's', now, role).run();
await pg.exec(`INSERT INTO courses(id,title,category,summary,duration,fee,weeks) VALUES ('cb','Computer Basics','Other','s','6w',0,6),('other','Other course','Other','s','4w',0,4);
 INSERT INTO teaching(staff_id,course_id) VALUES ('t1','cb');
 INSERT INTO enrolments(student_id,course_id,starts,active) VALUES ('l1','cb',${now},1),('l3','cb',${now},1);
 INSERT INTO batches(id,code,course_id,mode,trainer_id,capacity,starts_on,status,created) VALUES ('b1','B1','cb','offline','t1',20,${now},'running',${now});
 INSERT INTO batch_members(batch_id,student_id,status,joined) VALUES ('b1','l1','active',${now}),('b1','l3','active',${now});`);
const as = id => ({id, role: users[id]});
const denied = (p, status) => assert.rejects(p, e => e instanceof rbac.Denied && (status === undefined || e.status === status), 'expected Denied' + (status ? ' ' + status : ''));
const toInput = q => ({courseId: 'cb', week: q.week, tier: q.tier, type: q.type, skill: q.skill, difficulty: q.difficulty, marks: q.marks, en: q.en, ta: q.ta, answer: q.answer, diagram: q.diagram, outcome: 'O1'});

// ---- authoring --------------------------------------------------------------------------------------------------------------
const qids = [];
test('only authorised staff scoped to the course can write questions; invalid questions are refused', async () => {
  await denied(quiz.createQuestion(db, null, toInput(content.questions[0])));
  for (const u of ['l1', 'c1']) await denied(quiz.createQuestion(db, as(u), toInput(content.questions[0])), 403);
  await denied(quiz.createQuestion(db, as('t2'), toInput(content.questions[0])), 403);               // trainer not assigned to the course
  await denied(quiz.createQuestion(db, as('t1'), {...toInput(content.questions[0]), answer: 9}), 400); // answer out of range
  await denied(quiz.createQuestion(db, as('t1'), {...toInput(content.questions[0]), tier: 'school', ta: {...content.questions[0].ta, q: 'English only'}}), 400);   // Tamil is checked for school-level questions
  for (const q of content.questions) qids.push((await quiz.createQuestion(db, as('t1'), toInput(q))).id);
  assert.equal(qids.length, content.questions.length);
  const keys = (await pg.query('SELECT count(*)::int n FROM question_keys')).rows[0].n;
  assert.equal(keys, content.questions.length);
});

test('academic review: authors cannot approve their own work; only approved questions reach a quiz', async () => {
  await denied(quiz.reviewQuestion(db, as('t1'), qids[0], true), 403);                  // trainer lacks content.approve
  await denied(quiz.submitQuestionForReview(db, as('t2'), qids[0]), 403);
  for (const id of qids) await quiz.submitQuestionForReview(db, as('t1'), id);
  await denied(quiz.submitQuestionForReview(db, as('t1'), qids[0]), 409);               // no longer a draft
  await denied(quiz.reviewQuestion(db, as('l1'), qids[0], true), 403);
  await assert.rejects(() => pg.query("UPDATE questions SET review_status='approved',reviewed_by=created_by WHERE id=$1", [qids[0]]), /question_review_check/);   // database enforces it too
  for (const id of qids) await quiz.reviewQuestion(db, as('ah'), id, true);
  const statuses = new Set((await pg.query('SELECT review_status FROM questions')).rows.map(r => r.review_status));
  assert.deepEqual([...statuses], ['approved']);
});

// ---- quizzes ----------------------------------------------------------------------------------------------------------------
const mk = async (extra = {}) => (await quiz.createQuiz(db, as('ah'), {courseId: 'cb', title: 'Week 1 checkpoint', kind: 'weekly', durationMinutes: 20, poolSize: 4, maxAttempts: 2, resultsRelease: 'immediate', ...extra})).id;
// The academic head authors and publishes; an administrator approves (a different person); the batch's trainer assigns it.
async function publish(id, pool = qids, give = true) {
  await quiz.setQuizPool(db, as('ah'), id, pool);
  await quiz.submitQuizForReview(db, as('ah'), id);
  await quiz.approveQuiz(db, as('a1'), id);
  await quiz.publishQuiz(db, as('ah'), id);
  if (give) await QA.assignQuiz(db, as('t1'), {quizId: id, batchId: 'b1'});
}

test('quiz lifecycle: pool rules, maker-checker and immutability after publishing', async () => {
  for (const u of ['t1', 't2', 'l1', 'c1']) await denied(quiz.createQuiz(db, as(u), {courseId: 'cb', title: 'x quiz', kind: 'weekly', durationMinutes: 10, poolSize: 3}), 403);   // trainers no longer author quizzes
  await denied(quiz.createQuiz(db, as('ah'), {courseId: 'cb', title: 'Bad', kind: 'weekly', durationMinutes: 0, poolSize: 3}), 400);
  await denied(quiz.createQuiz(db, as('ah'), {courseId: 'cb', title: 'Bad close', kind: 'weekly', durationMinutes: 10, poolSize: 3, resultsRelease: 'after_close'}), 400);
  const id = await mk();
  await denied(quiz.submitQuizForReview(db, as('ah'), id), 400);                          // empty pool
  await denied(quiz.setQuizPool(db, as('t1'), id, qids), 403);                              // a trainer cannot set the pool
  await quiz.setQuizPool(db, as('ah'), id, qids);
  await pg.exec("INSERT INTO questions(id,course_id,week,skill,tier,type,difficulty,marks,body,created_by,created) VALUES ('draftq','cb',1,'s','school','mcq',1,1,'{}','t1',1)");
  await denied(quiz.setQuizPool(db, as('ah'), id, ['draftq']), 400);                        // not approved
  await denied(quiz.setQuizPool(db, as('ah'), id, [qids[0], qids[0]]), 400);
  await quiz.submitQuizForReview(db, as('ah'), id);
  await denied(quiz.approveQuiz(db, as('t1'), id), 403);                                    // no content.approve
  await denied(quiz.approveQuiz(db, as('ah'), id), 403);                                    // the author cannot approve their own quiz
  await denied(quiz.publishQuiz(db, as('ah'), id), 409);                                    // not approved yet
  await quiz.approveQuiz(db, as('a1'), id);
  await denied(quiz.publishQuiz(db, as('t1'), id), 403);                                    // a trainer cannot publish
  await quiz.publishQuiz(db, as('ah'), id);
  await denied(quiz.setQuizPool(db, as('ah'), id, qids.slice(0, 5)), 409);                 // pool frozen
  const tiered = await mk({tier: 'school', title: 'School tier quiz'});
  await denied(quiz.setQuizPool(db, as('ah'), tiered, qids), 400);                          // college/professional questions rejected for a school quiz
});

// ---- learner journey --------------------------------------------------------------------------------------------------------
let imm;
test('setup: a published quiz with immediate results', async () => { imm = await mk({title: 'Immediate results', maxAttempts: 2}); await publish(imm); });
const keyFor = async qid => JSON.parse((await pg.query('SELECT answer FROM question_keys WHERE question_id=$1', [qid])).rows[0].answer);
async function perfect(attemptId, wrongOn = new Set()) {
  const served = JSON.parse((await pg.query('SELECT served FROM quiz_attempts WHERE id=$1', [attemptId])).rows[0].served), out = {};
  for (const s of served) {
    const p = s.perm, k = s.key, wrong = wrongOn.has(s.qid);
    if (s.q.type === 'mcq') out[s.qid] = wrong ? (p.indexOf(k) + 1) % p.length : p.indexOf(k);
    else if (s.q.type === 'multi') out[s.qid] = wrong ? [p.indexOf(k[0])] : k.map(x => p.indexOf(x));
    else if (s.q.type === 'sequence') out[s.qid] = wrong ? p.map((_, i) => i) : p.map((_, i) => p.indexOf(i));
    else out[s.qid] = wrong ? p.map((_, i) => i) : p.map((_, i) => p.indexOf(i));
  }
  return out;
}

test('only enrolled learners can start; others get not-found', async () => {
  await denied(quiz.startAttempt(db, null, imm));
  await denied(quiz.startAttempt(db, as('l2'), imm), 404);          // not enrolled
  await denied(quiz.startAttempt(db, as('t1'), imm), 403);          // staff cannot take quizzes
  assert.ok((await quiz.availableQuizzes(db, as('l1'))).some(q => q.id === imm));
  assert.equal((await quiz.availableQuizzes(db, as('l1'))).find(q => q.id === imm).pool_size, 4);
  assert.deepEqual(await quiz.availableQuizzes(db, as('l2')), []);
});

let attempt;
test('an open attempt never contains answer keys or explanations, and shuffles per attempt', async () => {
  attempt = await quiz.startAttempt(db, as('l1'), imm);
  assert.equal(attempt.questions.length, 4);
  const text = JSON.stringify(attempt);
  for (const banned of ['"explain"', '"answer"', '"key"', '"correct"', '"perm"', 'Why:']) assert.ok(!text.includes(banned), 'leaked ' + banned);
  for (const q of attempt.questions) assert.ok(q.en && q.marks && (q.tier === 'school' ? q.ta : q.ta === null));
  for (const q of attempt.questions) if (q.tier !== 'school') assert.ok(!/[஀-௿]/.test(JSON.stringify(q)), 'no Tamil in a college or professional question, diagram labels included');   // both languages for school questions so language can switch; none for other levels
  const again = await quiz.startAttempt(db, as('l1'), imm);
  assert.equal(again.attemptId, attempt.attemptId, 'resumes the open attempt instead of creating another');
  assert.deepEqual(again.questions.map(q => q.id), attempt.questions.map(q => q.id));
});

test('another learner cannot read, save or submit someone else\'s attempt', async () => {
  for (const u of ['l2', 'l3']) {
    await denied(quiz.saveProgress(db, as(u), attempt.attemptId, {}), 404);
    await denied(quiz.submitAttempt(db, as(u), attempt.attemptId, {}), 404);
    await denied(quiz.getResult(db, as(u), attempt.attemptId), 404);
  }
  await denied(quiz.getResult(db, null, attempt.attemptId));
});

test('progress is saved, and unknown or malformed answers are ignored', async () => {
  const good = await perfect(attempt.attemptId);
  await quiz.saveProgress(db, as('l1'), attempt.attemptId, {...good, bogus: 5, [attempt.questions[0].id]: 'nonsense'});
  const saved = JSON.parse((await pg.query('SELECT answers FROM quiz_attempts WHERE id=$1', [attempt.attemptId])).rows[0].answers);
  assert.ok(!('bogus' in saved)); assert.ok(!(attempt.questions[0].id in saved));
  await denied(quiz.getResult(db, as('l1'), attempt.attemptId), 409);                       // not submitted yet
});

test('submission is graded on the server, is idempotent, and cannot be tampered with', async () => {
  const good = await perfect(attempt.attemptId);
  const r1 = await quiz.submitAttempt(db, as('l1'), attempt.attemptId, {...good, score: 999, maxScore: 1});   // extra client "score" fields are ignored
  const r2 = await quiz.submitAttempt(db, as('l1'), attempt.attemptId, {});                                  // network retry with different body
  assert.deepEqual(r1, r2);
  const row = (await pg.query('SELECT score,max_score,submitted_at FROM quiz_attempts WHERE id=$1', [attempt.attemptId])).rows[0];
  assert.equal(row.score, row.max_score); assert.ok(row.max_score > 0);
  const result = await quiz.getResult(db, as('l1'), attempt.attemptId);
  assert.equal(result.resultsAvailable, true); assert.equal(result.percent, 100); assert.equal(result.passed, true);
  assert.ok(result.questions.every(q => q.explanation.en && q.correctAnswer.en && (q.tier === 'school' ? q.explanation.ta && q.correctAnswer.ta : q.explanation.ta === null && q.correctAnswer.ta === null)));
  await denied(quiz.saveProgress(db, as('l1'), attempt.attemptId, good), 409);              // cannot change a submitted attempt
});

test('retakes prefer unseen questions, wrong answers lose marks, and attempts are capped', async () => {
  const first = JSON.parse((await pg.query('SELECT served FROM quiz_attempts WHERE id=$1', [attempt.attemptId])).rows[0].served).map(s => s.qid);
  const second = await quiz.startAttempt(db, as('l1'), imm);
  assert.equal(second.attemptNo, 2);
  assert.equal(second.questions.filter(q => first.includes(q.id)).length, 0, 'unseen questions drawn first');
  const wrongAll = new Set(second.questions.map(q => q.id));
  await quiz.submitAttempt(db, as('l1'), second.attemptId, await perfect(second.attemptId, wrongAll));
  const res = await quiz.getResult(db, as('l1'), second.attemptId);
  assert.ok(res.percent < 100);
  await denied(quiz.startAttempt(db, as('l1'), imm), 409);                                 // max_attempts = 2
  const mine = await quiz.myAttempts(db, as('l1'));
  assert.equal(mine.length, 2); assert.ok(mine.every(a => a.resultsAvailable));
});

test('server-authoritative time: late saves are refused, late submissions grade only what was saved in time', async () => {
  const id = await mk({title: 'Timed quiz', maxAttempts: 3}); await publish(id);
  const a = await quiz.startAttempt(db, as('l3'), id);
  const good = await perfect(a.attemptId), half = Object.fromEntries(Object.entries(good).slice(0, 2));
  await quiz.saveProgress(db, as('l3'), a.attemptId, half);
  await pg.query("UPDATE quiz_attempts SET deadline=$1 WHERE id=$2", [Date.now() - 120000, a.attemptId]);      // time ran out two minutes ago
  await denied(quiz.saveProgress(db, as('l3'), a.attemptId, good), 409);
  const r = await quiz.submitAttempt(db, as('l3'), a.attemptId, good);                                          // late payload with all answers
  assert.equal(r.late, true);
  const row = (await pg.query('SELECT score,max_score FROM quiz_attempts WHERE id=$1', [a.attemptId])).rows[0];
  assert.ok(row.score < row.max_score, 'answers sent after the deadline are not counted');
  // An abandoned attempt past its deadline is closed as late when the learner returns, and a new one begins.
  const b = await quiz.startAttempt(db, as('l3'), id); await pg.query("UPDATE quiz_attempts SET deadline=$1 WHERE id=$2", [Date.now() - 120000, b.attemptId]);
  const c = await quiz.startAttempt(db, as('l3'), id);
  assert.notEqual(c.attemptId, b.attemptId); assert.equal((await pg.query('SELECT late FROM quiz_attempts WHERE id=$1', [b.attemptId])).rows[0].late, 1);
});

test('results release policies: after_close and manual keep scores hidden until released', async () => {
  const ac = await mk({title: 'After close', resultsRelease: 'after_close', closes: Date.now() + 3600000, maxAttempts: 1}); await publish(ac);
  const a = await quiz.startAttempt(db, as('l1'), ac);
  await quiz.submitAttempt(db, as('l1'), a.attemptId, await perfect(a.attemptId));
  let res = await quiz.getResult(db, as('l1'), a.attemptId);
  assert.equal(res.resultsAvailable, false); assert.ok(!('score' in res) && !('questions' in res));
  assert.ok((await quiz.myAttempts(db, as('l1'))).find(x => x.id === a.attemptId).score === null);
  await pg.query('UPDATE quizzes SET closes=$1 WHERE id=$2', [Date.now() - 1000, ac]);                         // the quiz closes
  await pg.query('UPDATE quiz_attempts SET window_closes=$1 WHERE id=$2', [Date.now() - 1000, a.attemptId]);   // and so does the batch's window the attempt was started in
  assert.equal((await quiz.getResult(db, as('l1'), a.attemptId)).resultsAvailable, true);

  const man = await mk({title: 'Manual release', resultsRelease: 'manual', maxAttempts: 1}); await publish(man);
  const m = await quiz.startAttempt(db, as('l3'), man);
  await quiz.submitAttempt(db, as('l3'), m.attemptId, await perfect(m.attemptId));
  assert.equal((await quiz.getResult(db, as('l3'), m.attemptId)).resultsAvailable, false);
  await denied(quiz.releaseResults(db, as('l3'), man), 403);
  const asg = (await pg.query('SELECT id FROM quiz_assignments WHERE quiz_id=$1', [man])).rows[0].id;
  await denied(quiz.releaseResults(db, as('t1'), man), 400);                  // release is per assignment now: an assignment must be named (changed from 404/whole-quiz release)
  await denied(quiz.releaseResults(db, as('t2'), man, asg), 404);              // and another trainer's is refused
  await quiz.releaseResults(db, as('t1'), man, asg);
  assert.equal((await quiz.getResult(db, as('l3'), m.attemptId)).resultsAvailable, true);
});

test('past results do not change when a question is later edited', async () => {
  const before = await quiz.getResult(db, as('l1'), attempt.attemptId);
  await pg.query("UPDATE questions SET body='{\"en\":{\"q\":\"CHANGED\"},\"ta\":{\"q\":\"CHANGED\"}}'");
  await pg.query("UPDATE question_keys SET answer='99'");
  const after = await quiz.getResult(db, as('l1'), attempt.attemptId);
  assert.deepEqual(after, before);
});

test('mark overrides need the right role, scope, bounds and a reason; the audit trail is kept', async () => {
  const q0 = (await quiz.getResult(db, as('l1'), attempt.attemptId)).questions[0];
  await denied(quiz.overrideMarks(db, as('l1'), attempt.attemptId, q0.id, 0, 'learner tries to edit'), 403);
  await denied(quiz.overrideMarks(db, as('t2'), attempt.attemptId, q0.id, 0, 'not my course at all'), 403);
  await denied(quiz.overrideMarks(db, as('t1'), attempt.attemptId, q0.id, 0, 'short'), 400);
  await denied(quiz.overrideMarks(db, as('t1'), attempt.attemptId, q0.id, q0.max + 1, 'more than the maximum'), 400);
  await denied(quiz.overrideMarks(db, as('t1'), attempt.attemptId, 'nope', 0, 'unknown question in attempt'), 404);
  const before = (await pg.query('SELECT score FROM quiz_attempts WHERE id=$1', [attempt.attemptId])).rows[0].score;
  await quiz.overrideMarks(db, as('t1'), attempt.attemptId, q0.id, 0, 'Practical task re-marked after review');
  const after = (await pg.query('SELECT score FROM quiz_attempts WHERE id=$1', [attempt.attemptId])).rows[0].score;
  assert.equal(after, before - q0.max);
  assert.equal((await quiz.getResult(db, as('l1'), attempt.attemptId)).questions[0].overridden, true);
  assert.equal((await pg.query('SELECT count(*)::int n FROM mark_overrides')).rows[0].n, 1);
  assert.ok((await pg.query("SELECT 1 FROM audit WHERE action='mark-override'")).rows.length === 1);
  const ad = (await pg.query("SELECT detail FROM audit WHERE action='mark-override'")).rows[0].detail;
  assert.deepEqual([ad.from, ad.to, ad.reason], [q0.max, 0, 'Practical task re-marked after review'], 'the audit keeps the old and new marks and the reason');
  const sa = await quiz.staffAttempt(db, as('t1'), attempt.attemptId);                                  // staff see every question with the answer and the marks
  assert.equal(sa.status, 'submitted'); assert.ok(sa.questions.length > 0 && sa.questions.every(q => typeof q.text === 'string' && typeof q.yourAnswer === 'string' && typeof q.correctAnswer === 'string'));
  assert.equal(sa.questions[0].overridden, true); assert.equal(sa.learner.length > 0, true);
  await denied(quiz.staffAttempt(db, as('l1'), attempt.attemptId), 403); await denied(quiz.staffAttempt(db, as('t2'), attempt.attemptId), 403); await denied(quiz.staffAttempt(db, as('ah'), 'nope'), 404);
  for (const who of [null, as('l1'), as('c1')]) for (const call of [() => quiz.staffAttempt(db, who, 'no-such-id'), () => quiz.listAttempts(db, who, 'no-such-id'), () => quiz.quizAnalytics(db, who, 'no-such-id')]) await denied(call(), 403);   // no hint whether an id exists
  await denied(quiz.overrideMarks(db, as('ah'), 'no-such-attempt', q0.id, 0, 'attempt does not exist'), 404);
});

test('analytics are scoped to staff for the course', async () => {
  await denied(quiz.quizAnalytics(db, as('l1'), imm), 403);
  await denied(quiz.quizAnalytics(db, as('t2'), imm), 403);
  await denied(quiz.listAttempts(db, as('c1'), imm), 403);
  const a = await quiz.quizAnalytics(db, as('t1'), imm);
  assert.ok(a.attempts >= 2 && a.questions.length > 0 && a.averagePercent !== null);
  assert.ok(a.questions.every(q => typeof q.text === 'string' && q.text.length > 0), 'item analysis names each question');
  assert.ok((await quiz.listAttempts(db, as('ah'), imm)).length >= 2);
});

// ---- grading rules ---------------------------------------------------------------------------------------------------------
test('grading: mcq all-or-nothing; multi, sequence and match give proportional whole marks', () => {
  const g = grading.gradeQuestion;
  assert.deepEqual(g({type: 'mcq', marks: 2, itemCount: 3, answer: 1}, 1), {earned: 2, correct: true});
  assert.deepEqual(g({type: 'mcq', marks: 2, itemCount: 3, answer: 1}, 0), {earned: 0, correct: false});
  assert.deepEqual(g({type: 'mcq', marks: 2, itemCount: 3, answer: 1}, '1'), {earned: 0, correct: false});
  assert.equal(g({type: 'multi', marks: 4, itemCount: 4, answer: [0, 2]}, [0, 2]).earned, 4);
  assert.equal(g({type: 'multi', marks: 4, itemCount: 4, answer: [0, 2]}, [0]).earned, 2);
  assert.equal(g({type: 'multi', marks: 4, itemCount: 4, answer: [0, 2]}, [0, 1]).earned, 0, 'a wrong pick cancels a right pick');
  assert.equal(g({type: 'multi', marks: 4, itemCount: 4, answer: [0, 2]}, [0, 1, 2, 3]).earned, 0);
  assert.equal(g({type: 'sequence', marks: 4, itemCount: 4}, [0, 1, 2, 3]).correct, true);
  assert.equal(g({type: 'sequence', marks: 4, itemCount: 4}, [0, 1, 3, 2]).earned, 2);
  assert.equal(g({type: 'sequence', marks: 4, itemCount: 4}, [0, 1]).earned, 0, 'wrong length');
  assert.equal(g({type: 'match', marks: 3, itemCount: 3}, [0, 1, 2]).earned, 3);
  assert.equal(g({type: 'match', marks: 3, itemCount: 3}, [0, 2, 1]).earned, 1);
  assert.equal(g({type: 'match', marks: 3, itemCount: 3}, null).earned, 0);
  const o = grading.seededOrder(8, 'abc'); assert.deepEqual(o, grading.seededOrder(8, 'abc')); assert.deepEqual([...o].sort(), [0, 1, 2, 3, 4, 5, 6, 7].map(String).sort().map(Number).sort((a, b) => a - b));
});


test('a weekly quiz uses only questions taught by that week, and no question is reused by a different week\'s quiz', async () => {
  const rows = (await pg.query("SELECT id,week FROM questions WHERE course_id='cb' AND review_status IN ('approved','published') ORDER BY week,id")).rows;
  const weeks = [...new Set(rows.map(r => r.week))].sort((a, b) => a - b);
  const upTo = w => rows.filter(r => r.week <= w).map(r => r.id);
  const wA = weeks.find(w => upTo(w).length >= 4), wB = weeks.find(w => w > wA && rows.filter(r => r.week <= w).length >= 8);
  assert.ok(wA !== undefined && wB !== undefined, 'fixtures have questions across weeks');
  const a = await mk({week: wA, title: 'Early weekly'}), later = rows.find(r => r.week > wA);
  if (later) await denied(quiz.setQuizPool(db, as('ah'), a, [...upTo(wA).slice(0, 3), later.id]), 400);        // a question from a later week
  const poolA = upTo(wA).slice(0, 4); await quiz.setQuizPool(db, as('ah'), a, poolA);
  const b = await mk({week: wB, title: 'Later weekly'});
  await denied(quiz.setQuizPool(db, as('ah'), b, [poolA[0], ...upTo(wB).filter(id => !poolA.includes(id)).slice(0, 3)]), 400);   // already used by the earlier week
  await quiz.setQuizPool(db, as('ah'), b, upTo(wB).filter(id => !poolA.includes(id)).slice(0, 4));                              // fresh questions are fine
});

test('answer guides are available to authorised question reviewers and denied to learners or unrelated trainers', async () => {
  const rows=await quiz.listQuestions(db,as('ah'),'cb');
  const first=rows.find(q=>q.id===qids[0]);
  assert.ok(first);
  assert.deepEqual(first.answer,JSON.parse((await pg.query('SELECT answer FROM question_keys WHERE question_id=$1',[qids[0]])).rows[0].answer));
  for(const id of ['l1','t2','c1'])await denied(quiz.listQuestions(db,as(id),'cb'),403);
  await denied(quiz.listQuestions(db,null,'cb'),403);
});
