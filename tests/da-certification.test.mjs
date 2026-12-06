// Weighted certification (Data Analytics & Power BI): scoring, mandatory components, the practical-examination gate, the 70% pass mark,
// no override of those requirements, lesson-level progress, assignment codes, and Power BI file uploads.
import test from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdtempSync, readFileSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {loadLib} from './load-ts.mjs';
import {newDb} from './pg-adapter.mjs';

const load = await loadLib(['rbac', 'mailer', 'notifications', 'grading', 'course-content', 'quiz', 'ops', 'learning', 'certification', 'uploads']);
const rbac = await load('rbac'), ops = await load('ops'), L = await load('learning'), C = await load('certification'), U = await load('uploads');
const {db, pg} = await newDb();
const DAY = 24 * 3600_000, NOW = Date.UTC(2031, 5, 1, 6, 0), START = NOW - 100 * DAY;       // every one of 12 weeks is open at NOW
const users = {a1: 'admin', ah: 'academic_head', a2: 'institute_admin', t1: 'trainer', t2: 'trainer', f1: 'finance_admin', c1: 'counsellor', p1: 'parent', l1: 'learner', l2: 'learner', l3: 'learner', l4: 'learner', l5: 'learner', l6: 'learner', l7: 'learner'};
for (const [id, role] of Object.entries(users)) await db.prepare('INSERT INTO students(id,name,email,phone,place,password_hash,salt,created,role,audience) VALUES(?,?,?,?,?,?,?,?,?,?)').bind(id, 'Name ' + id, id + '@adivas.test', '900000' + id.length + id.charCodeAt(1), 'Madurai', 'h', 's', NOW, role, role === 'learner' ? 'college' : 'professional').run();
await pg.exec("INSERT INTO courses(id,title,category,summary,duration,fee,weeks) VALUES ('da','Data Analytics','x','s','12w',0,12),('other','Other','x','s','6w',0,6)");
const as = id => ({id, role: users[id]});
const denied = (p, status) => assert.rejects(p, e => e instanceof rbac.Denied && (status === undefined || e.status === status));
const bid = (await ops.createBatch(db, as('a1'), {code: 'DA-ON', courseId: 'da', mode: 'online', trainerId: 't1', capacity: 20, startsOn: START})).id;
for (const l of ['l1', 'l2', 'l3', 'l4', 'l5', 'l6', 'l7']) await ops.addMember(db, as('a1'), bid, l);

const policy = {overallPercent: 70, note: 'Test policy.', gates: [{id: 'exam', label: 'Practical examination', code: 'DA-EXAM', percent: 60}], components: [
  {id: 'work', label: 'Practical work', weight: 50, items: ['DA-W1', 'DA-W2', 'DA-EXAM']},
  {id: 'capstone', label: 'Final capstone', weight: 30, items: ['DA-CAP'], mandatory: true, trainerApproval: true},
  {id: 'viva', label: 'Practical viva', weight: 20, items: ['DA-VIVA'], mandatory: true}]};
const rubric = [{criterion: 'Correct result', weight: 60}, {criterion: 'Clear explanation', weight: 40}];
const ids = {};
for (const [code, component] of [['DA-W1', 'work'], ['DA-W2', 'work'], ['DA-EXAM', 'work'], ['DA-CAP', 'capstone'], ['DA-VIVA', 'viva']]) {
  const r = await L.createAssignment(db, as('ah'), {courseId: 'da', week: 12, title: code + ' piece of work', brief: 'Do the piece of work and describe what you did and found.', rubric, code, component});
  await L.submitAssignmentForReview(db, as('ah'), r.id); await L.approveAssignment(db, as('a2'), r.id); await L.publishAssignment(db, as('ah'), r.id); ids[code] = r.id;
}
const finish = async (learner, scores) => {
  for (const [code, score] of Object.entries(scores)) {
    const s = await L.submitWork(db, as(learner), ids[code], 'My work for ' + code, NOW);
    await L.reviewSubmission(db, as('t1'), s.id, {status: 'accepted', score, feedback: 'Reviewed against the rubric.'}, NOW);
  }
};
const allWeeks = async learner => { for (let w = 1; w <= 12; w++) await L.markWeekComplete(db, as(learner), 'da', w, NOW); };
const full = (n, over = {}) => ({'DA-W1': n, 'DA-W2': n, 'DA-EXAM': n, 'DA-CAP': n, 'DA-VIVA': n, ...over});

test('assignment codes and components are validated, unique per course and visible to the learner', async () => {
  const mk = extra => L.createAssignment(db, as('ah'), {courseId: 'da', week: 1, title: 'Extra work', brief: 'Describe the extra piece of work in a few words.', rubric, ...extra});
  await assert.rejects(mk({code: 'bad code'})); await assert.rejects(mk({code: 'da-lower'})); await assert.rejects(mk({component: 'Not Valid'}));
  await denied(mk({code: 'DA-W1'}), 409);
  await denied(L.createAssignment(db, as('l1'), {courseId: 'da', week: 1, title: 'x'.repeat(10), brief: 'x'.repeat(30), rubric, code: 'DA-ZZZ'}), 403);
  const mine = await L.availableAssignments(db, as('l1'), NOW);
  assert.deepEqual(mine.map(a => a.code).sort(), ['DA-CAP', 'DA-EXAM', 'DA-VIVA', 'DA-W1', 'DA-W2']);
  assert.equal(mine.find(a => a.code === 'DA-CAP').component, 'capstone');
  assert.deepEqual((await L.availableAssignments(db, as('l1'), START)).map(a => a.code), [], 'nothing opens before week 12');
});

test('a learner with nothing accepted fails every certification requirement', async () => {
  const r = await C.evaluatePolicy(db, 'l1', 'da', policy);
  assert.equal(r.overall, 0); assert.ok(r.checks.every(c => !c.ok && c.blocking));
  assert.equal(r.checks.length, 4, 'two mandatory components, one gate, one overall');
});

test('weighted score: averages inside a component, weights between components', async () => {
  await finish('l1', full(0, {'DA-W1': 90, 'DA-W2': 80, 'DA-EXAM': 70, 'DA-CAP': 85, 'DA-VIVA': 75}));
  const r = await C.evaluatePolicy(db, 'l1', 'da', policy);
  assert.equal(r.components.find(c => c.id === 'work').score, 80);
  assert.equal(r.overall, 80.5);                                       // 80*50% + 85*30% + 75*20%
  assert.ok(r.checks.every(c => c.ok), JSON.stringify(r.checks));
});

test('the practical-examination gate: 59% fails even with a high weighted score, 60% passes', async () => {
  await finish('l2', full(95, {'DA-EXAM': 59}));
  const r = await C.evaluatePolicy(db, 'l2', 'da', policy);
  assert.ok(r.overall >= 70, 'the overall score is fine'); assert.equal(r.checks.find(c => /Practical examination/.test(c.name)).ok, false);
  await finish('l3', full(95, {'DA-EXAM': 60}));
  assert.equal((await C.evaluatePolicy(db, 'l3', 'da', policy)).checks.find(c => /Practical examination/.test(c.name)).ok, true);
});

test('the pass mark: 69.x fails, exactly 70 passes', async () => {
  await finish('l4', full(69)); await finish('l5', full(70));
  assert.equal((await C.evaluatePolicy(db, 'l4', 'da', policy)).checks.find(c => /overall/.test(c.name)).ok, false);
  assert.equal((await C.evaluatePolicy(db, 'l5', 'da', policy)).checks.find(c => /overall/.test(c.name)).ok, true);
});

test('mandatory components: a missing capstone or viva blocks, whatever the other scores', async () => {
  await finish('l6', {'DA-W1': 100, 'DA-W2': 100, 'DA-EXAM': 100, 'DA-VIVA': 100});
  const r = await C.evaluatePolicy(db, 'l6', 'da', policy);
  assert.equal(r.checks.find(c => /capstone/.test(c.name)).ok, false); assert.match(r.checks.find(c => /capstone/.test(c.name)).detail, /DA-CAP/);
  await finish('l7', {'DA-W1': 100, 'DA-W2': 100, 'DA-EXAM': 100, 'DA-CAP': 100});
  assert.equal((await C.evaluatePolicy(db, 'l7', 'da', policy)).checks.find(c => /viva/.test(c.name)).ok, false);
});

test('work that needs resubmission does not count towards any component', async () => {
  const s = await L.submitWork(db, as('l7'), ids['DA-VIVA'], 'Viva note', NOW);
  await L.reviewSubmission(db, as('t1'), s.id, {status: 'needs_resubmission', score: 90, feedback: 'Please add your talking points.'}, NOW);
  assert.equal((await C.evaluatePolicy(db, 'l7', 'da', policy)).components.find(c => c.id === 'viva').complete, false);
});

test('certificates: requirements that cannot be waived stay blocked even with a reason and an admin', async () => {
  for (const l of ['l1', 'l2', 'l4', 'l6']) await allWeeks(l);
  const reason = 'Completed offline with trainer sign-off recorded on paper.';
  for (const l of ['l2', 'l4', 'l6']) {                                  // gate, pass mark, mandatory component
    await denied(L.issueCertificate(db, as('a1'), l, 'da', reason, NOW, policy), 409);
    await denied(L.issueCertificate(db, as('a1'), l, 'da', undefined, NOW, policy), 409);
  }
  assert.equal((await pg.query("SELECT count(*)::int AS n FROM certificates WHERE course_id='da'")).rows[0].n, 0);
  const el = await L.certificateEligibility(db, 'l1', 'da', NOW, policy);
  assert.equal(el.eligible,false);assert.equal(el.checks.find(c=>c.name==='Replacement certification policy reviewed').ok,false);
  for (const u of ['l1', 't1', 'c1', 'f1', 'p1']) await denied(L.issueCertificate(db, as(u), 'l1', 'da', undefined, NOW, policy), 403);
  await denied(L.issueCertificate(db,as('ah'),'l1','da',undefined,NOW,policy),409);
});

test('without a policy a course still requires published graded quizzes', async () => {
  const el = await L.certificateEligibility(db, 'l1', 'da', NOW);
  assert.ok(el.checks.some(c=>c.blocking&&!c.ok));assert.equal(el.eligible,false);
});

test('lesson progress: a lesson opens with its week, and a week cannot be finished before its lessons', async () => {
  const lessons = [{id: 'M1-L01', week: 1}, {id: 'M1-L02', week: 1}, {id: 'M2-L01', week: 2}];
  await denied(L.markLessonComplete(db, as('l1'), 'da', 'nope', lessons, NOW), 400);
  await denied(L.markLessonComplete(db, as('l1'), 'other', 'M1-L01', lessons, NOW), 404);
  await denied(L.markLessonComplete(db, as('t1'), 'da', 'M1-L01', lessons, NOW), 403);
  await denied(L.markLessonComplete(db, as('l1'), 'da', 'M1-L01', lessons, START - DAY), 409);
  await L.markLessonComplete(db, as('l2'), 'da', 'M1-L01', lessons, NOW); await L.markLessonComplete(db, as('l2'), 'da', 'M1-L01', lessons, NOW);   // repeatable
  assert.deepEqual(await L.lessonsDone(db, 'l2', 'da'), ['M1-L01']);
  assert.deepEqual(await L.lessonsDone(db, 'l3', 'da'), [], 'one learner never sees another\'s progress');
  await pg.exec("DELETE FROM progress WHERE lesson_id LIKE 'wk:da:1'");
  await denied(L.markWeekComplete(db, as('l2'), 'da', 1, NOW, lessons.filter(l => l.week === 1)), 409);
  await L.markLessonComplete(db, as('l2'), 'da', 'M1-L02', lessons, NOW);
  assert.deepEqual(await L.markWeekComplete(db, as('l2'), 'da', 1, NOW, lessons.filter(l => l.week === 1)), {ok: true});
  assert.deepEqual(await L.markWeekComplete(db, as('l3'), 'da', 1, NOW, []), {ok: true}, 'a course without full lessons is unaffected');
});

test('a Power BI project file is accepted only when it really is a zip package', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'pbix-')); writeFileSync(join(dir, 'Report.txt'), 'layout'); execFileSync('zip', ['-q', '-j', join(dir, 'a.zip'), join(dir, 'Report.txt')]);
  const real = new Uint8Array(readFileSync(join(dir, 'a.zip')));
  const [ok] = await U.prepareFiles([{name: 'Capstone.pbix', bytes: real}]); assert.equal(ok.ext, 'pbix');
  await assert.rejects(U.prepareFiles([{name: 'fake.pbix', bytes: new TextEncoder().encode('not a zip at all')}]), /valid Power BI/);
  await assert.rejects(U.prepareFiles([{name: 'x.pbit.exe', bytes: real}]));
  assert.ok(U.allowedExtensions.includes('pbix'));
});
