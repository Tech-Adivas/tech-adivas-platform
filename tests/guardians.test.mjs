import test from 'node:test';
import assert from 'node:assert/strict';
import {loadLib} from './load-ts.mjs';
import {newDb} from './pg-adapter.mjs';

const load = await loadLib(['rbac', 'mailer', 'notifications', 'passwords', 'grading', 'course-content', 'quiz', 'ops', 'learning', 'guardians']);
const rbac = await load('rbac'), G = await load('guardians'), ops = await load('ops'), L = await load('learning'), pw = await load('passwords');
const {db, pg} = await newDb();
const DAY = 864e5, H = 36e5, NOW = Date.UTC(2031, 5, 1, 6, 0), START = NOW - 15 * DAY;
const denied = (p, status) => assert.rejects(p, e => e instanceof rbac.Denied && (status === undefined || e.status === status), 'expected Denied' + (status ? ' ' + status : ''));

const people = {a1: ['admin', 'college'], ah: ['academic_head', 'college'], t1: ['trainer', 'college'], c1: ['counsellor', 'college'], f1: ['finance_admin', 'college'],
  kid1: ['learner', 'school'], kid2: ['learner', 'school'], adult: ['learner', 'college'], other: ['learner', 'school'], inactive: ['learner', 'school']};
for (const [id, [role, aud]] of Object.entries(people)) await db.prepare('INSERT INTO students(id,name,email,phone,place,password_hash,salt,created,role,audience) VALUES(?,?,?,?,?,?,?,?,?,?)').bind(id, id === 'kid1' ? 'Priya Selvam' : id === 'other' ? 'Other Learner' : 'Name ' + id, id + '@x.in', '9000000000', 'Madurai', 'h', 's', 1, role, aud).run();
await pg.exec("UPDATE students SET active=0 WHERE id='inactive'");
await pg.exec("INSERT INTO courses(id,title,category,summary,duration,fee,weeks) VALUES ('c1','Course One','x','s','6w',0,6)");
await pg.exec(`INSERT INTO course_fees(course_id,amount,updated_by,updated) VALUES ('c1',34900,'seed',1)`);
const as = (id, role) => ({id, role: role || people[id][0]});
const bid = (await ops.createBatch(db, as('a1'), {code: 'C1-ON', courseId: 'c1', mode: 'online', trainerId: 't1', capacity: 10, startsOn: START})).id;
for (const l of ['kid1', 'kid2', 'adult', 'other']) await ops.addMember(db, as('a1'), bid, l);
const mk = (batch, hoursAgo, dur = 1) => ops.scheduleSession(db, as('a1'), {batchId: batch, starts: NOW - hoursAgo * H, ends: NOW - hoursAgo * H + dur * H, topic: 'Class ' + hoursAgo}).then(r => r.id);
const s1 = await mk(bid, 72), s2 = await mk(bid, 48), s3 = await mk(bid, 24);
const mark = (sid, entries) => ops.markAttendance(db, as('t1'), sid, entries, NOW);
await mark(s1, [{studentId: 'kid1', status: 'present'}, {studentId: 'other', status: 'present'}, {studentId: 'kid2', status: 'present'}, {studentId: 'adult', status: 'present'}]);
await mark(s2, [{studentId: 'kid1', status: 'absent'}, {studentId: 'other', status: 'present'}, {studentId: 'kid2', status: 'present'}, {studentId: 'adult', status: 'present'}]);
await mark(s3, [{studentId: 'kid1', status: 'late'}, {studentId: 'other', status: 'absent'}, {studentId: 'kid2', status: 'present'}, {studentId: 'adult', status: 'present'}]);
await ops.scheduleSession(db, as('a1'), {batchId: bid, starts: NOW + DAY, ends: NOW + DAY + 2 * H, topic: 'Tomorrow class'});
await ops.setHoliday(db, as('a1'), '2031-06-10', 'Example holiday'); await ops.setHoliday(db, as('a1'), '2031-05-01', 'Past holiday');
// An assignment for kid1: overdue and needing revision; plus another for kid1 that is reviewed with feedback.
const mkA = async (title, week, due) => { const id = (await L.createAssignment(db, as('t1'), {courseId: 'c1', week, title, brief: 'Do the work described here carefully.', rubric: [{criterion: 'Accuracy', weight: 50}, {criterion: 'Clarity', weight: 50}], due})).id; await L.submitAssignmentForReview(db, as('t1'), id); await L.approveAssignment(db, as('a1'), id); await L.publishAssignment(db, as('t1'), id); return id; };
const a1 = await mkA('Folder task', 1, NOW - 2 * DAY), a2 = await mkA('Email task', 2, NOW + 5 * DAY);
await pg.exec("INSERT INTO files(id,owner_id,context,context_id,name,mime,size,sha256,storage_key,created) VALUES ('f-secret','kid1','assignment_submission','none','private-essay.pdf','application/pdf',10,'x','submissions/zz/zz/f1',1)");
const sub = (await L.submitWork(db, as('kid1'), a2, 'PRIVATE ESSAY TEXT that parents must not see', NOW - 3 * H)).id;
await L.reviewSubmission(db, as('t1'), sub, {status: 'needs_resubmission', score: 55, feedback: 'Good effort. Please add the missing steps.'}, NOW - 2 * H);
for (let w = 1; w <= 2; w++) await L.markWeekComplete(db, as('kid2'), 'c1', w, NOW);
// Quizzes: one released, one hidden until it closes.
await pg.exec(`INSERT INTO quizzes(id,course_id,title,kind,duration_minutes,pool_size,results_release,state,created_by,approved_by,created,closes) VALUES
  ('qz-open','c1','Released quiz','weekly',20,3,'immediate','published','t1','ah',1,0),('qz-hidden','c1','Hidden quiz','weekly',20,3,'after_close','published','t1','ah',1,${NOW + 3 * DAY})`);
for (const [id, quiz] of [['at1', 'qz-open'], ['at2', 'qz-hidden']]) await pg.exec(`INSERT INTO quiz_attempts(id,quiz_id,student_id,attempt_no,started,deadline,status,served,answers,graded,score,max_score,submitted_at,released) VALUES ('${id}','${quiz}','kid1',1,${NOW - DAY},${NOW},'submitted','[]','{}','[]',7,10,${NOW - DAY + H},0)`);
// A certificate for kid1 (and a revoked one for kid2).
await pg.exec(`INSERT INTO certificates(id,student_id,course_id,verify_code,issued_by,issued_at) VALUES ('cert1','kid1','c1','ADV-AAAA-BBBB-CC','a1',${NOW})`);

let linkA, linkB, linkAdult;
test('only authorised staff can link a guardian; adults must have consented; inputs are validated', async () => {
  const base = {studentId: 'kid1', name: 'Selvi Selvam', email: 'selvi@example.com', phone: '9876543210', relationship: 'mother'};
  for (const [u, role] of [['kid1', 'learner'], ['t1', 'trainer'], ['c1', 'counsellor'], ['f1', 'finance_admin']]) await denied(G.createGuardianship(db, as(u, role), base), 403);
  await denied(G.createGuardianship(db, null, base));
  await denied(G.createGuardianship(db, as('a1'), {...base, studentId: 'a1'}), 404);                       // not a learner
  await denied(G.createGuardianship(db, as('a1'), {...base, studentId: 'inactive'}), 404);
  await denied(G.createGuardianship(db, as('a1'), {...base, relationship: 'uncle'}), 400);
  await denied(G.createGuardianship(db, as('a1'), {...base, email: 'not-an-email'}), 400);
  await denied(G.createGuardianship(db, as('a1'), {...base, name: 'x'}), 400);
  await denied(G.createGuardianship(db, as('a1'), {...base, phone: 'call me'}), 400);
  await denied(G.createGuardianship(db, as('a1'), {...base, email: 'kid2@x.in'}), 409);                    // email belongs to a learner account
  linkA = await G.createGuardianship(db, as('a1'), base);
  assert.ok(linkA.tempPassword && linkA.tempPassword.length >= 16);
  const acct = (await pg.query("SELECT role,must_change,salt,password_hash,hash_iterations FROM students WHERE id=$1", [linkA.guardianId])).rows[0];
  assert.deepEqual([acct.role, acct.must_change], ['parent', 1], 'a temporary password that must be replaced at first sign-in');
  assert.equal(acct.password_hash, await pw.passwordHash(linkA.tempPassword, acct.salt, acct.hash_iterations));
  assert.notEqual(acct.password_hash, linkA.tempPassword);
  await denied(G.createGuardianship(db, as('ah'), base), 409);                                              // already linked
  await denied(G.createGuardianship(db, as('a1'), {studentId: 'adult', name: 'Adult Parent', email: 'adultparent@example.com', phone: '9876543211', relationship: 'father'}), 409);   // consent missing
  linkAdult = await G.createGuardianship(db, as('ah'), {studentId: 'adult', name: 'Adult Parent', email: 'adultparent@example.com', phone: '9876543211', relationship: 'father', learnerConsent: true, consentNote: 'Consent given in person on 1 June.'});
  assert.equal((await pg.query('SELECT learner_consent,consent_note FROM guardianships WHERE id=$1', [linkAdult.id])).rows[0].learner_consent, 1);
  // the same parent for a sibling reuses the account; a second parent for kid1; a different family for "other"
  const sibling = await G.createGuardianship(db, as('a1'), {studentId: 'kid2', email: 'SELVI@example.com', relationship: 'mother'});
  assert.equal(sibling.guardianId, linkA.guardianId); assert.equal(sibling.tempPassword, null, 'an existing parent gets no new password');
  linkB = await G.createGuardianship(db, as('a1'), {studentId: 'other', name: 'Other Parent', email: 'otherparent@example.com', phone: '9876543212', relationship: 'guardian'});
  await G.createGuardianship(db, as('a1'), {studentId: 'kid1', name: 'Selvam K', email: 'father@example.com', phone: '9876543213', relationship: 'father'});
  await assert.rejects(pg.query("INSERT INTO guardianships(id,guardian_id,student_id,relationship,verified_by,verified_at,created) VALUES('self',$1,$1,'other','a1',1,1)", [linkA.guardianId]), /guardian_not_self_check/);
});

const parentA = () => as(linkA.guardianId, 'parent'), parentB = () => as(linkB.guardianId, 'parent');

test('a parent sees only their own verified children', async () => {
  assert.deepEqual((await G.children(db, parentA())).map(c => c.name).sort(), ['Name kid2', 'Priya Selvam'], 'one parent, two children');
  assert.deepEqual((await G.children(db, parentB())).map(c => c.name), ['Other Learner']);
  const second = as((await pg.query("SELECT id FROM students WHERE email='father@example.com'")).rows[0].id, 'parent');
  assert.deepEqual((await G.children(db, second)).map(c => c.name), ['Priya Selvam'], 'two parents can share a child');
  for (const [u, role] of [['kid1', 'learner'], ['t1', 'trainer'], ['a1', 'admin'], ['c1', 'counsellor']]) { await denied(G.children(db, as(u, role)), 403); await denied(G.childOverview(db, as(u, role), 'kid1', NOW), 403); }
  await denied(G.children(db, null)); await denied(G.childOverview(db, null, 'kid1', NOW));
});

test('another family\'s child, a missing child and a revoked link all look the same', async () => {
  const missing = await G.childOverview(db, parentA(), 'no-such-child', NOW).catch(e => e);
  const foreign = await G.childOverview(db, parentA(), 'other', NOW).catch(e => e);
  const inactive = await G.childOverview(db, parentA(), 'inactive', NOW).catch(e => e);
  for (const e of [missing, foreign, inactive]) { assert.ok(e instanceof rbac.Denied); assert.equal(e.status, 404); }
  assert.deepEqual([foreign.message, inactive.message], [missing.message, missing.message]);
  await denied(G.childOverview(db, parentB(), 'kid1', NOW), 404);
  await denied(G.childOverview(db, parentA(), 'adult', NOW), 404);                                         // adult child of a different parent
});

test('the overview shows attendance, progress, classes, notices, results and feedback', async () => {
  const o = await G.childOverview(db, parentA(), 'kid1', NOW);
  assert.deepEqual([o.child.firstName, o.child.relationship, o.child.school], ['Priya', 'mother', true]);
  assert.equal(o.summary.attendancePercent, 67); assert.equal(o.summary.classesHeld, 3);
  assert.deepEqual(o.summary.courses.map(c => [c.title, c.weeksDone, c.currentWeek, c.behind]), [['Course One', 0, 3, 3]]);
  assert.deepEqual(o.recentClasses.map(c => c.status), ['late', 'absent', 'present'], 'newest first');
  assert.equal(o.upcomingClasses[0].topic, 'Tomorrow class');
  assert.deepEqual(o.holidays.map(h => h.day), ['2031-06-10'], 'only upcoming holidays');
  const en = o.notices.map(n => n.en).join(' | ');
  assert.match(en, /Attendance is 67%/); assert.match(en, /3 weeks behind/); assert.ok(!/Folder task|Email task/.test(en));
  assert.ok(o.notices.every(n => /[஀-௿]/.test(n.ta)), 'every notice also exists in Tamil');
  assert.deepEqual(o.assignments, []);
  assert.ok((await db.prepare('SELECT 1 AS ok FROM assignment_submissions WHERE id=?').bind(sub).first()), 'historical submission retained');
  assert.deepEqual(o.feedback, []);
  assert.deepEqual(o.certificates.map(c => c.course), ['Course One']);
  const kid2 = await G.childOverview(db, parentA(), 'kid2', NOW);
  assert.deepEqual([kid2.summary.attendancePercent, kid2.summary.courses[0].weeksDone, kid2.notices.length], [100, 2, 0], 'a sibling has their own attendance/progress and no retired assignment reminders');
});

test('assessment results appear only when the institute has released them', async () => {
  const o = await G.childOverview(db, parentA(), 'kid1', NOW);
  const byTitle = Object.fromEntries(o.results.map(r => [r.title, r]));
  assert.deepEqual([byTitle['Released quiz'].released, byTitle['Released quiz'].score, byTitle['Released quiz'].percent], [true, 7, 70]);
  assert.deepEqual([byTitle['Hidden quiz'].released, byTitle['Hidden quiz'].score, byTitle['Hidden quiz'].maxScore], [false, null, null], 'a result held back for learners is held back for parents');
  await pg.exec(`UPDATE quizzes SET closes=${Date.now() - 1000} WHERE id='qz-hidden'`);                       // the quiz closes (the release rule uses the real clock): results are released
  const after = await G.childOverview(db, parentA(), 'kid1', NOW + 1);
  assert.equal(after.results.find(r => r.title === 'Hidden quiz').score, 7);
});

test('data minimisation: no submitted work, files, answer keys, contact details, fees or other learners', async () => {
  const text = JSON.stringify(await G.childOverview(db, parentA(), 'kid1', NOW));
  for (const banned of ['PRIVATE ESSAY', 'private-essay', 'submissions/', 'storage_key', 'priya@', 'kid1@x.in', '9000000000', 'Other Learner', 'Name kid2', 'Name adult', 'name other', '34900', 'explain', '"answer"', 'password', 'salt', 'brief', 'rubric'])
    assert.ok(!text.toLowerCase().includes(banned.toLowerCase()), 'leaked: ' + banned);
  const list = JSON.stringify(await G.children(db, parentA()));
  assert.ok(!/@|9000000000|password/i.test(list), 'the child list carries no contact details');
});

test('every parent view is audited', async () => {
  assert.ok((await pg.query("SELECT count(*)::int n FROM audit WHERE action='guardian-view'")).rows[0].n >= 3);
  assert.ok((await pg.query("SELECT count(*)::int n FROM audit WHERE action='guardian-link'")).rows[0].n >= 4);
});

test('learners can see who has access; adults can withdraw consent, school students cannot', async () => {
  assert.deepEqual((await G.myGuardians(db, as('kid1'))).map(g => g.relationship).sort(), ['father', 'mother']);
  assert.ok(!JSON.stringify(await G.myGuardians(db, as('kid1'))).includes('@'), 'no contact details of guardians either');
  await denied(G.myGuardians(db, as('t1', 'trainer')), 403);
  const mine = (await G.myGuardians(db, as('kid1')))[0].id;
  await denied(G.withdrawGuardianConsent(db, as('kid1'), mine), 403);                                       // minors: the institute manages it
  await denied(G.withdrawGuardianConsent(db, as('adult'), linkB.id), 404);                                  // not their link
  await denied(G.withdrawGuardianConsent(db, as('other'), linkAdult.id), 403);                              // school student cannot touch it either
  await G.withdrawGuardianConsent(db, as('adult'), linkAdult.id);
  const adultParent = as(linkAdult.guardianId, 'parent');
  assert.deepEqual(await G.children(db, adultParent), []);
  await denied(G.childOverview(db, adultParent, 'adult', NOW), 404);
  await denied(G.withdrawGuardianConsent(db, as('adult'), linkAdult.id), 404);                              // already ended
  assert.ok((await pg.query("SELECT 1 FROM audit WHERE action='guardian-consent-withdrawn'")).rows.length === 1);
});

test('staff can end a link with a reason; the parent loses access immediately', async () => {
  const link = (await pg.query("SELECT id FROM guardianships WHERE guardian_id=$1 AND student_id='kid2'", [linkA.guardianId])).rows[0].id;
  for (const [u, role] of [['t1', 'trainer'], ['kid1', 'learner']]) await denied(G.revokeGuardianship(db, as(u, role), link, 'a good reason'), 403);
  await denied(G.revokeGuardianship(db, as('a1'), link, 'no'), 400);
  await G.revokeGuardianship(db, as('a1'), link, 'Custody changed; confirmed by the institute.');
  assert.deepEqual((await G.children(db, parentA())).map(c => c.name), ['Priya Selvam']);
  await denied(G.childOverview(db, parentA(), 'kid2', NOW), 404);
  await denied(G.revokeGuardianship(db, as('a1'), link, 'twice over'), 404);
  assert.equal((await G.guardiansOfLearner(db, as('a1'), 'kid2')).length, 0);
  await denied(G.guardiansOfLearner(db, as('t1', 'trainer'), 'kid1'), 403);
  assert.equal((await G.guardiansOfLearner(db, as('a1'), 'kid1')).length, 2);
  // a link can be created again after it ended
  assert.ok((await G.createGuardianship(db, as('a1'), {studentId: 'kid2', email: 'selvi@example.com', relationship: 'mother'})).id);
});
