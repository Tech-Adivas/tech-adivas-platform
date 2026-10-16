// Input hardening: bad values are refused with a clear 400/404/409 (never a 503 or a stored garbage row), and nothing is saved when refused.
process.env.QUIZ_QUESTIONS = '5';   // small fixtures; the real rule (20) is tested in quiz-size.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import {loadLib} from './load-ts.mjs';
import {newDb} from './pg-adapter.mjs';

const load = await loadLib(['rbac', 'safe-input', 'ops', 'quiz', 'quiz-assign', 'leads', 'learning', 'placement', 'guardians', 'fees', 'validate', 'invalid']);
const rbac = await load('rbac'), safe = await load('safe-input'), ops = await load('ops'), quiz = await load('quiz'), QA = await load('quiz-assign'), leads = await load('leads');
const L = await load('learning'), P = await load('placement'), G = await load('guardians'), F = await load('fees'), {Invalid} = await load('invalid');
const {db, pg} = await newDb();
const now = Date.now(), H = 3600_000, DAY = 24 * H;
const users = {a1: 'admin', ah: 'academic_head', t1: 'trainer', c1: 'counsellor', f1: 'finance_admin', l1: 'learner'};
for (const [id, role] of Object.entries(users)) await db.prepare('INSERT INTO students(id,name,email,phone,place,password_hash,salt,created,role) VALUES(?,?,?,?,?,?,?,?,?)').bind(id, 'Name ' + id, id + '@x.in', '9000000000', 'Madurai', 'h', 's', 1, role).run();
await pg.exec(`INSERT INTO courses(id,title,category,summary,duration,fee,weeks) VALUES ('c1','Course One','x','s','8w',0,6);
 INSERT INTO teaching(staff_id,course_id) VALUES ('t1','c1');
 INSERT INTO enrolments(student_id,course_id,starts,active) VALUES ('l1','c1',${now},1);`);
const as = id => ({id, role: users[id]});
const denied = (p, status, re) => assert.rejects(p, e => e instanceof rbac.Denied && (status === undefined || e.status === status) && (!re || re.test(e.message)), 'expected a ' + (status || 'Denied') + (re ? ' matching ' + re : ''));
const count = async (sql, args = []) => (await pg.query(sql, args)).rows[0].n;

test('control characters are refused in any nested request body; ordinary and Indic text is fine', () => {
  for (const bad of [{a: 'x\u0000y'}, {a: ['ok', {b: 'x\u0007'}]}, {['k\u0000']: 'v'}, {a: 'bell\u0007'}, {a: 'x\u001F'}, {a: 'x\u007F'}]) assert.equal(safe.cleanStrings(bad), false, JSON.stringify(bad));
  for (const good of [{a: 'line one\nline two\ttab\r\n'}, {a: 'தமிழ் எழுத்து'}, {a: 'क्‍ष with joiner ‍'}, {n: 5, b: true, z: null, arr: [1, 'two']}]) assert.equal(safe.cleanStrings(good), true, JSON.stringify(good));
  let deep = {}; for (let i = 0; i < 40; i++) deep = {d: deep}; assert.equal(safe.cleanStrings(deep), false, 'absurdly deep bodies are refused');
});

test('database errors caused by input map to 400, 404 or 409; faults stay unmapped', () => {
  assert.deepEqual(safe.dbProblem({code: '23505'}).status, 409); assert.equal(safe.dbProblem({code: '23503'}).status, 404);
  for (const c of ['22P02', '22003', '22021', '23514', '23502']) assert.equal(safe.dbProblem({code: c}).status, 400, c);
  for (const e of [new Error('boom'), null, undefined, {code: '57014'}, 'x']) assert.equal(safe.dbProblem(e), null);
});

test('create-quiz: week range, kinds, times and numbers are validated; refused quizzes are not stored', async () => {
  const ok = {courseId: 'c1', title: 'Week 1 check', kind: 'weekly', week: 2, durationMinutes: 20, poolSize: 5, resultsRelease: 'immediate'};
  const before = await count('SELECT count(*)::int n FROM quizzes');
  const cases = [[{title: 'ab'}, /Quiz title/], [{title: 'x'.repeat(151)}, /150/], [{week: 7}, /Week must be between 0 and 6/], [{week: 1.5}, /Week/], [{week: 'abc'}, /Week/], [{kind: 'exam'}, /Quiz kind/],
    [{tier: 'toddler'}, /Audience/], [{durationMinutes: 0}, /Time allowed/], [{poolSize: 101}, /Questions per attempt|exactly/], [{passPercent: 101}, /Pass mark/], [{maxAttempts: 0}, /Attempts/],
    [{resultsRelease: 'never'}, /Results option/], [{closes: 'abc', resultsRelease: 'immediate'}, /closing time/], [{closes: now - 5000}, /future/], [{closes: 1e21}, /closing time/], [{opens: 1e21}, /opening time/],
    [{opens: -5}, /opening time/], [{resultsRelease: 'after_close'}, /needs a closing time/], [{opens: now + 2 * DAY, closes: now + DAY}, /after the opening/]];
  for (const [patch, re] of cases) await assert.rejects(quiz.createQuiz(db, as('ah'), {...ok, ...patch}), e => e instanceof Invalid && e.status === 400 && new RegExp(re.source, 'i').test(Object.values(e.fields).join(' ')), JSON.stringify(patch));
  assert.equal(await count('SELECT count(*)::int n FROM quizzes'), before, 'nothing was stored');
  const q = await quiz.createQuiz(db, as('ah'), {...ok, opens: now + DAY, closes: now + 3 * DAY, title: '  Spaced   title  '});
  assert.equal((await pg.query('SELECT title,week FROM quizzes WHERE id=$1', [q.id])).rows[0].title, 'Spaced title');
});

test('create-question: source, id and outcome are validated; a duplicate id is a clean refusal', async () => {
  const q = {courseId: 'c1', week: 1, tier: 'school', type: 'mcq', skill: 'Saving', difficulty: 1, marks: 1, answer: 0,
    en: {q: 'Which key saves a file?', explain: 'Control and S saves the file.', options: ['Ctrl S', 'Ctrl P', 'Ctrl X']}, ta: {q: 'கோப்பைச் சேமிக்கும் விசை எது?', explain: 'Ctrl மற்றும் S விசைகள் சேமிக்கும்.', options: ['Ctrl S', 'Ctrl P', 'Ctrl X']}};
  await denied(quiz.createQuestion(db, as('ah'), {...q, source: 'made-up'}), 400); await denied(quiz.createQuestion(db, as('ah'), {...q, outcome: 'a b c'}), 400); await denied(quiz.createQuestion(db, as('ah'), {...q, id: 'bad id!'}), 400);
  await denied(quiz.createQuestion(db, as('ah'), {...q, en: {...q.en, q: 'x'.repeat(601)}}), 400, /too long/);
  await denied(quiz.createQuestion(db, as('ah'), {...q, skill: 'x'.repeat(61)}), 400);
  assert.ok((await quiz.createQuestion(db, as('ah'), {...q, id: 'dup-1', outcome: 'O1'})).id === 'dup-1');
  await assert.rejects(quiz.createQuestion(db, as('ah'), {...q, id: 'dup-1'}), e => safe.dbProblem(e)?.status === 409, 'a duplicate id surfaces as a database conflict that the API turns into 409');
});

test('assign-quiz: an absurd opening or closing time is refused, not stored', async () => {
  await pg.exec(`INSERT INTO quizzes(id,course_id,title,kind,week,duration_minutes,pass_percent,max_attempts,pool_size,state,created_by,approved_by,results_release,created) VALUES ('qa','c1','Assignable','weekly',1,20,50,1,1,'published','ah','a1','immediate',1);
   INSERT INTO batches(id,code,course_id,mode,trainer_id,capacity,starts_on,status,created) VALUES ('b1','B-1','c1','online','t1',10,${now},'running',${now});`);
  for (const patch of [{opens: 1e21}, {opens: 9.2e15}, {opens: 'soon'}, {closes: 1e21}, {opens: -1}, {closes: 1.5}]) await denied(QA.assignQuiz(db, as('t1'), {quizId: 'qa', batchId: 'b1', ...patch}), 400);
  assert.equal(await count('SELECT count(*)::int n FROM quiz_assignments'), 0);
  assert.ok((await QA.assignQuiz(db, as('t1'), {quizId: 'qa', batchId: 'b1', closes: now + DAY})).id);
});

test('lead follow-up: omitting keeps it, null clears it, garbage is refused', async () => {
  await leads.createLead(db, {name: 'Follow Up', phone: '9444400001', consent: true, requestType: 'callback'});
  const id = (await pg.query("SELECT id FROM leads WHERE phone_norm='9444400001'")).rows[0].id, fu = async () => Number((await pg.query('SELECT next_follow_up f FROM leads WHERE id=$1', [id])).rows[0].f) || 0;
  await leads.updateLead(db, as('a1'), id, {status: 'contacted', nextFollowUp: now + DAY}); assert.equal(await fu(), now + DAY);
  await leads.updateLead(db, as('a1'), id, {status: 'qualified'}); assert.equal(await fu(), now + DAY, 'a status-only update keeps the follow-up');
  for (const bad of ['abc', 1e30, -1, [], {}, false]) await denied(leads.updateLead(db, as('a1'), id, {nextFollowUp: bad}), 400);
  assert.equal(await fu(), now + DAY, 'refused updates change nothing');
  await leads.updateLead(db, as('a1'), id, {nextFollowUp: null}); assert.equal(await fu(), 0, 'null clears it');
});

test('operations: real calendar days, tidy batch codes, case-insensitive duplicates, sane class times, one-way batch status', async () => {
  await denied(ops.setHoliday(db, as('a1'), '2027-02-30', 'Not a day'), 400); await denied(ops.setHoliday(db, as('a1'), '0001-01-01', 'Ancient'), 400); await denied(ops.setHoliday(db, as('a1'), '2027-13-01', 'Month 13'), 400);
  await ops.setHoliday(db, as('a1'), '2027-01-26', 'Republic Day'); await denied(ops.removeHoliday(db, as('a1'), '2027-02-30'), 400); await denied(ops.removeHoliday(db, as('a1'), '2027-03-03'), 404); await ops.removeHoliday(db, as('a1'), '2027-01-26');
  const base = {code: 'LAB-A', courseId: 'c1', mode: 'online', trainerId: 't1', capacity: 5, startsOn: now};
  for (const code of ['x', 'has space', 'semi;colon', '<b>', '-lead']) await denied(ops.createBatch(db, as('a1'), {...base, code}), 400);
  const b = await ops.createBatch(db, as('a1'), base); await denied(ops.createBatch(db, as('a1'), {...base, code: 'lab-a'}), 409, /already exists/);
  await ops.createRoom(db, as('a1'), {name: 'Studio One', kind: 'lab', capacity: 5}); await denied(ops.createRoom(db, as('a1'), {name: 'studio one', kind: 'lab', capacity: 5}), 409);
  const t = {batchId: b.id, starts: now + DAY, ends: now + DAY + H, topic: 'Folders'};
  for (const patch of [{starts: 0, ends: H}, {starts: 4e12 * 2, ends: 4e12 * 2 + H}, {topic: 'x'.repeat(201)}, {topic: 'bad\u0000topic'}, {topic: 12}]) await denied(ops.scheduleSession(db, as('a1'), {...t, ...patch}), 400);
  assert.ok((await ops.scheduleSession(db, as('a1'), t)).id);
  await ops.setBatchStatus(db, as('a1'), b.id, 'running'); await ops.setBatchStatus(db, as('a1'), b.id, 'completed');
  await denied(ops.setBatchStatus(db, as('a1'), b.id, 'planned'), 409, /cannot become/); await denied(ops.setBatchStatus(db, as('a1'), b.id, 'running'), 409);
});

test('assignments and certificates: due dates, text limits, unknown courses', async () => {
  const ok = {courseId: 'c1', week: 1, title: 'Build a poster', brief: 'Design a one page poster about internet safety for your class.', rubric: [{criterion: 'Clarity', weight: 50}, {criterion: 'Design', weight: 50}]};
  for (const patch of [{due: 1e21}, {due: 9.2e15}, {due: -1}, {due: now - DAY}, {due: 'tomorrow'}, {title: 'ab'}, {title: 'x'.repeat(151)}, {brief: 'too short'}, {brief: 'x'.repeat(5001)}, {rubric: [{criterion: 'x'.repeat(151), weight: 50}, {criterion: 'Design', weight: 50}]}]) await denied(L.createAssignment(db, as('t1'), {...ok, ...patch}), 400, undefined);
  assert.equal(await count("SELECT count(*)::int n FROM assignments WHERE title='Build a poster'"), 0);
  assert.ok((await L.createAssignment(db, as('t1'), {...ok, due: now + 2 * DAY})).id);
  await denied(L.issueCertificate(db, as('a1'), 'l1', 'no-such-course', 'Completed offline with sign-off.', now), 404);
  await denied(L.issueCertificate(db, as('a1'), 'l1', 'c1', 'x'.repeat(501), now), 400);
});

test('placement and guardians: dates, links, emails and text are checked', async () => {
  const emp = {name: 'Acme Software', website: 'https://acme.example.com', contactName: 'Hiring Lead', contactEmail: 'hr@acme.example.com'};
  for (const patch of [{contactEmail: 'a@b.c'}, {contactEmail: '<b>x</b>@y.zz'}, {website: 'http://insecure.example.com'}, {website: 'https://user:pass@acme.example.com'}, {website: 'https://nodot'}, {website: 'https://' + 'a'.repeat(600) + '.com'}, {name: 'Bad\u0000Name'}]) await denied(P.createEmployer(db, as('a1'), {...emp, ...patch}), 400);
  const e = await P.createEmployer(db, as('a1'), emp); await P.setEmployerStatus(db, as('a1'), e.id, 'active');
  const op = {employerId: e.id, title: 'Junior developer', kind: 'job', location: 'Madurai', mode: 'onsite', description: 'Build and maintain internal tools with the team.', sourceNote: 'Confirmed by phone with the HR manager.', applyBy: now + 30 * DAY, courseIds: ['c1']};
  for (const patch of [{applyBy: 1.5}, {applyBy: 1e21}, {applyBy: now - 1}, {applyBy: 'x'}, {applyBy: undefined}, {courseIds: ['no-such-course']}, {courseIds: [5]}, {courseIds: Array(31).fill('c1')}]) await denied(P.createOpportunity(db, as('a1'), {...op, ...patch}), 400);
  const made = await P.createOpportunity(db, as('a1'), {...op, courseIds: ['c1', 'c1']}); assert.deepEqual(JSON.parse((await pg.query('SELECT course_ids FROM opportunities WHERE id=$1', [made.id])).rows[0].course_ids), ['c1'], 'duplicates are removed');
  const g = {studentId: 'l1', name: 'Mother Name', email: 'mother@example.com', phone: '9876543210', relationship: 'mother', learnerConsent: true};
  for (const patch of [{email: 'a@b.c'}, {name: '12345'}, {phone: '------'}, {place: '<script>'}, {consentNote: 'x'.repeat(301)}]) await denied(G.createGuardianship(db, as('a1'), {...g, ...patch}), 400);
  assert.ok((await G.createGuardianship(db, as('a1'), g)).guardianId);
});

test('fees: a second unpaid invoice for the same learner and course is refused', async () => {
  await F.createInvoice(db, as('f1'), 'l1', 'c1', 5000); await denied(F.createInvoice(db, as('f1'), 'l1', 'c1', 5000), 409, /unpaid invoice/);
});
