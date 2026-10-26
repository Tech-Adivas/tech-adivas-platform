process.env.QUIZ_QUESTIONS = '4';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {loadLib} from './load-ts.mjs';
import {newDb} from './pg-adapter.mjs';

// Edit, archive, void and withdraw actions on admin screens: quizzes, questions, guardian links and fee proposals.
const load = await loadLib(['rbac', 'mailer', 'notifications', 'passwords', 'grading', 'course-content', 'quiz', 'ops', 'learning', 'guardians', 'fees']);
const rbac = await load('rbac'), quiz = await load('quiz'), G = await load('guardians'), F = await load('fees');
const {db, pg} = await newDb();
const now = Date.now(), DAY = 86400_000;
const users = {ah: 'academic_head', ad: 'institute_admin', sa: 'super_admin', f1: 'finance_admin', t1: 'trainer', t2: 'trainer', l1: 'learner', kid: 'learner', c1: 'counsellor'};
for (const [id, role] of Object.entries(users)) await db.prepare('INSERT INTO students(id,name,email,phone,place,password_hash,salt,created,role,audience) VALUES(?,?,?,?,?,?,?,?,?,?)').bind(id, 'Name ' + id, id + '@x.in', '9000000000', 'Madurai', 'h', 's', now, role, id === 'kid' ? 'school' : 'college').run();
await pg.exec(`INSERT INTO courses(id,title,category,summary,duration,fee,weeks) VALUES ('cb','Computer Basics','x','s','6w',0,6);
 INSERT INTO teaching(staff_id,course_id) VALUES ('t1','cb');
 INSERT INTO enrolments(student_id,course_id,starts,active) VALUES ('l1','cb',1,1);`);
const as = id => ({id, role: users[id]});
const denied = (p, status, re) => assert.rejects(p, e => e instanceof rbac.Denied && (status === undefined || e.status === status) && (!re || re.test(e.message)), 'expected Denied ' + (status ?? ''));
const one = async (sql, ...a) => (await pg.query(sql, a)).rows[0];
const audited = async action => Number((await one('SELECT count(*)::int n FROM audit WHERE action=$1', action)).n);

// ---- quizzes and questions --------------------------------------------------------------------------------------------------
const content = JSON.parse(readFileSync('content/courses/computer-basics.json', 'utf8'));
const toInput = q => ({courseId: 'cb', week: q.week, tier: q.tier, type: q.type, skill: q.skill, difficulty: q.difficulty, marks: q.marks, en: q.en, ta: q.ta, answer: q.answer, diagram: q.diagram, outcome: 'O1'});
const qids = [];
test('questions: a draft is edited in place; once sent for review it is locked', async () => {
  for (const q of content.questions.slice(0, 6)) qids.push((await quiz.createQuestion(db, as('t1'), toInput(q))).id);
  const src = content.questions[0], before = Number((await one('SELECT count(*)::int n FROM questions')).n);
  await denied(quiz.updateQuestion(db, as('t2'), qids[0], toInput(src)), 403);            // trainer not on this course
  await denied(quiz.updateQuestion(db, as('t1'), qids[0], {...toInput(src), answer: 9}), 400);
  await quiz.updateQuestion(db, as('t1'), qids[0], {...toInput(src), skill: 'Renamed skill', en: {...src.en, q: 'Which key saves a file in most programs?'}});
  const row = await one('SELECT skill,body FROM questions WHERE id=$1', qids[0]);
  assert.equal(row.skill, 'Renamed skill');
  assert.equal(JSON.parse(row.body).en.q, 'Which key saves a file in most programs?');
  assert.equal(Number((await one('SELECT count(*)::int n FROM questions')).n), before, 'no copy was made');
  await quiz.submitQuestionForReview(db, as('t1'), qids[0]);
  await denied(quiz.updateQuestion(db, as('t1'), qids[0], toInput(src)), 409, /Only a draft/);
});

let qz;
test('quizzes: a draft quiz\'s settings can be changed; archiving keeps it and its pool', async () => {
  for (const id of qids.slice(0, 5)) { if ((await one('SELECT review_status FROM questions WHERE id=$1', id)).review_status === 'draft') await quiz.submitQuestionForReview(db, as('t1'), id); await quiz.reviewQuestion(db, as('ah'), id, true); }
  qz = (await quiz.createQuiz(db, as('ah'), {courseId: 'cb', title: 'Week 1 check', kind: 'weekly', week: 1, durationMinutes: 20, poolSize: 4, resultsRelease: 'immediate'})).id;
  const edit = {title: 'Week one checkpoint', week: 2, durationMinutes: 30, passPercent: 60, maxAttempts: 2, resultsRelease: 'manual'};
  await denied(quiz.updateQuiz(db, as('l1'), qz, edit), 403);
  await denied(quiz.updateQuiz(db, as('t1'), qz, edit), 403);   // trainers assign quizzes; they do not author them
  await assert.rejects(quiz.updateQuiz(db, as('ah'), qz, {...edit, week: 0}), /belongs to a week/);
  await assert.rejects(quiz.updateQuiz(db, as('ah'), qz, {...edit, resultsRelease: 'after_close'}), /closing time/);
  await quiz.updateQuiz(db, as('ah'), qz, edit);
  const z = await one('SELECT title,week,duration_minutes,pass_percent,max_attempts,results_release,kind FROM quizzes WHERE id=$1', qz);
  assert.deepEqual([z.title, Number(z.week), Number(z.duration_minutes), Number(z.pass_percent), Number(z.max_attempts), z.results_release, z.kind], ['Week one checkpoint', 2, 30, 60, 2, 'manual', 'weekly']);
  const approvedIds = (await pg.query("SELECT id FROM questions WHERE review_status='approved' AND week<=2")).rows.map(r => r.id);
  if (approvedIds.length >= 4) {
    await quiz.setQuizPool(db, as('ah'), qz, approvedIds);
    await assert.rejects(quiz.updateQuiz(db, as('ah'), qz, {...edit, week: 3}), /Clear the question set/);
    await quiz.submitQuizForReview(db, as('ah'), qz);
    await denied(quiz.updateQuiz(db, as('ah'), qz, edit), 409, /Only a draft/);
    await denied(quiz.archiveQuestion(db, as('t1'), approvedIds[0]), 409, /uses this question/);
  }
  await quiz.archiveQuiz(db, as('ah'), qz);
  assert.equal((await one('SELECT state FROM quizzes WHERE id=$1', qz)).state, 'archived');
  await denied(quiz.archiveQuiz(db, as('ah'), qz), 409, /already archived/);
});

test('questions: archiving retires a question and takes it out of draft quiz sets', async () => {
  const id = qids[5];
  const d = (await quiz.createQuiz(db, as('ah'), {courseId: 'cb', title: 'Practice', kind: 'diagnostic', durationMinutes: 20, poolSize: 4, resultsRelease: 'immediate'})).id;
  await pg.query('INSERT INTO quiz_pool(quiz_id,question_id) VALUES($1,$2)', [d, id]);
  await denied(quiz.archiveQuestion(db, as('c1'), id), 403);
  await quiz.archiveQuestion(db, as('t1'), id);
  assert.equal((await one('SELECT review_status FROM questions WHERE id=$1', id)).review_status, 'archived');
  assert.equal(await one('SELECT 1 FROM quiz_pool WHERE question_id=$1', id), undefined);
  await denied(quiz.archiveQuestion(db, as('t1'), id), 409, /already archived/);
  await denied(quiz.updateQuestion(db, as('t1'), id, toInput(content.questions[5])), 409);
});

// ---- guardians --------------------------------------------------------------------------------------------------------------
test('guardian links: relationship, phone and email can be corrected on a live link only', async () => {
  const {id} = await G.createGuardianship(db, as('ad'), {studentId: 'kid', name: 'Parent One', email: 'p1@x.in', phone: '9000000001', relationship: 'mother'});
  await denied(G.updateGuardianship(db, as('t1'), id, {relationship: 'father', phone: '9000000002', email: 'p1@x.in'}), 403);
  await denied(G.updateGuardianship(db, as('ad'), id, {relationship: 'uncle', phone: '9000000002', email: 'p1@x.in'}), 400);
  await denied(G.updateGuardianship(db, as('ad'), id, {relationship: 'father', phone: '9000000002', email: 'l1@x.in'}), 409, /another account/);
  await G.updateGuardianship(db, as('ad'), id, {relationship: 'guardian', phone: '9000000002', email: 'parent.one@x.in'});
  const g = (await G.guardiansOfLearner(db, as('ad'), 'kid'))[0];
  assert.deepEqual([g.relationship, g.phone, g.email], ['guardian', '9000000002', 'parent.one@x.in']);
  await G.revokeGuardianship(db, as('ad'), id, 'Entered in error');
  await denied(G.updateGuardianship(db, as('ad'), id, {relationship: 'mother', phone: '9000000002', email: 'parent.one@x.in'}), 404);
  assert.equal(await audited('guardian-update'), 1);
});

// ---- fees -------------------------------------------------------------------------------------------------------------------
test('fee proposals: only the proposer withdraws, only while pending; the row is kept', async () => {
  const {id} = await F.proposeFee(db, as('f1'), 'cb', 12000, 'New syllabus adds a lab week');
  await denied(F.withdrawFeeProposal(db, as('sa'), id), 403, /Only the person/);
  await denied(F.withdrawFeeProposal(db, as('t1'), id), 403);
  await F.withdrawFeeProposal(db, as('f1'), id);
  const p = await one('SELECT status,decided_by,decided_at FROM fee_proposals WHERE id=$1', id);
  assert.equal(p.status, 'withdrawn'); assert.equal(p.decided_by, null); assert.ok(p.decided_at);
  await denied(F.withdrawFeeProposal(db, as('f1'), id), 409);
  await denied(F.decideFee(db, as('sa'), id, true), 409);
  assert.equal((await F.feeSchedule(db, as('sa'))).proposals.length, 0, 'a withdrawn proposal is no longer pending');
  const again = (await F.proposeFee(db, as('f1'), 'cb', 13000, 'Revised after the withdrawal')).id;   // the course is free for a new proposal
  await F.decideFee(db, as('sa'), again, true);
  await denied(F.withdrawFeeProposal(db, as('f1'), again), 409, /already been decided/);
});
