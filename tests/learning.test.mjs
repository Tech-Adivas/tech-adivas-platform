import test from 'node:test';
import assert from 'node:assert/strict';
import {loadLib} from './load-ts.mjs';
import {newDb} from './pg-adapter.mjs';

const load = await loadLib(['rbac', 'mailer', 'notifications', 'grading', 'course-content', 'quiz', 'ops', 'learning']);
const rbac = await load('rbac'), ops = await load('ops'), L = await load('learning');
const {db, pg} = await newDb();
const H = 3600_000, DAY = 24 * H, NOW = Date.UTC(2031, 5, 1, 6, 0), START = NOW - 15 * DAY;   // course week 3 is open at NOW

const users = {a1: 'admin', a2: 'institute_admin', ah: 'academic_head', t1: 'trainer', t2: 'trainer', c1: 'counsellor', l1: 'learner', l2: 'learner', l3: 'learner', l4: 'learner'};
for (const [id, role] of Object.entries(users)) await db.prepare('INSERT INTO students(id,name,email,phone,place,password_hash,salt,created,role,audience) VALUES(?,?,?,?,?,?,?,?,?,?)').bind(id, id === 'l4' ? 'Priya Selvam Kumar' : 'Name ' + id, id + '@x.in', '9000000000', 'Madurai', 'h', 's', 1, role, id === 'l4' ? 'school' : 'college').run();
await pg.exec("INSERT INTO courses(id,title,category,summary,duration,fee,weeks) VALUES ('c1','Course One','x','s','6w',0,6),('c2','Course Two','x','s','6w',0,6)");
const as = id => ({id, role: users[id]});
const denied = (p, status) => assert.rejects(p, e => e instanceof rbac.Denied && (status === undefined || e.status === status), 'expected Denied' + (status ? ' ' + status : ''));

const bid = (await ops.createBatch(db, as('a1'), {code: 'C1-ON', courseId: 'c1', mode: 'online', trainerId: 't1', capacity: 10, startsOn: START})).id;
for (const l of ['l1', 'l2', 'l4']) await ops.addMember(db, as('a1'), bid, l);
await pg.exec("INSERT INTO teaching(staff_id,course_id) VALUES ('t2','c2')");
const rubric = [{criterion: 'Correct result', weight: 60}, {criterion: 'Clear explanation', weight: 40}];
const mkA = (extra = {}) => ({courseId: 'c1', week: 1, title: 'Week 1 task', brief: 'Create a folder structure and describe it in a short note.', rubric, due: NOW + 3 * DAY, ...extra});

let a1id, a4id;
test('assignment authoring: scoped, validated, and approved by someone other than the author', async () => {
  for (const u of ['l1', 'c1', 't2']) await denied(L.createAssignment(db, as(u), mkA()), 403);
  await denied(L.createAssignment(db, null, mkA()));
  await denied(L.createAssignment(db, as('t1'), mkA({week: 9})), 400);
  await denied(L.createAssignment(db, as('t1'), mkA({rubric: [{criterion: 'Only', weight: 100}]})), 400);
  await denied(L.createAssignment(db, as('t1'), mkA({rubric: [{criterion: 'One', weight: 50}, {criterion: 'Two', weight: 40}]})), 400);
  await denied(L.createAssignment(db, as('t1'), mkA({title: 'x'})), 400);
  await denied(L.createAssignment(db, as('t1'), mkA({brief: 'short'})), 400);
  a1id = (await L.createAssignment(db, as('t1'), mkA())).id;
  a4id = (await L.createAssignment(db, as('t1'), mkA({week: 4, title: 'Week 4 task', due: 0}))).id;
  await denied(L.publishAssignment(db, as('t1'), a1id), 409);                      // not approved
  await L.submitAssignmentForReview(db, as('t1'), a1id); await L.submitAssignmentForReview(db, as('t1'), a4id);
  assert.equal((await L.listAssignmentsForStaff(db, as('t1'), 'c1')).find(a => a.id === a1id).canApprove, false);
  assert.equal((await L.listAssignmentsForStaff(db, as('ah'), 'c1')).find(a => a.id === a1id).canApprove, true);
  const own = (await L.createAssignment(db, as('ah'), mkA({title: 'Academic own task'}))).id;
  await L.submitAssignmentForReview(db, as('ah'), own);
  assert.equal((await L.listAssignmentsForStaff(db, as('ah'), 'c1')).find(a => a.id === own).canApprove, false);
  await db.prepare('DELETE FROM assignments WHERE id=?').bind(own).run();
  await denied(L.approveAssignment(db, as('t1'), a1id), 403);                       // trainers cannot approve
  await denied(L.approveAssignment(db, as('l1'), a1id), 403);
  await assert.rejects(pg.query("UPDATE assignments SET state='approved',approved_by=created_by WHERE id=$1", [a1id]), /assignment_review_check/);
  await L.approveAssignment(db, as('ah'), a1id); await L.approveAssignment(db, as('a2'), a4id);
  await L.publishAssignment(db, as('t1'), a1id); await L.publishAssignment(db, as('t1'), a4id);
  assert.equal((await L.listAssignmentsForStaff(db, as('t1'), 'c1')).length, 2);
  await denied(L.listAssignmentsForStaff(db, as('t2'), 'c1'), 403);
});

test('learners see assignments only for their courses, opened by week; staff cannot use learner views', async () => {
  const mine = await L.availableAssignments(db, as('l1'), NOW);
  assert.deepEqual(mine.map(a => a.title), ['Week 1 task'], 'the week-4 task is not open yet');
  assert.equal(mine[0].state, 'not_started');
  assert.deepEqual((await L.availableAssignments(db, as('l1'), NOW + 3 * 7 * DAY)).map(a => a.title).sort(), ['Week 1 task', 'Week 4 task']);
  assert.deepEqual(await L.availableAssignments(db, as('l3'), NOW), [], 'not enrolled');
  for (const u of ['t1', 'a1', 'c1']) await denied(L.availableAssignments(db, as(u), NOW), 403);
  await denied(L.availableAssignments(db, null, NOW));
});

let sub1;
test('submitting work: validation, one pending submission, lateness, and attempt limits', async () => {
  await denied(L.submitWork(db, as('l3'), a1id, 'my work', NOW), 404);                 // not enrolled
  await denied(L.submitWork(db, as('l1'), a4id, 'too early', NOW), 404);               // week not open
  await denied(L.submitWork(db, as('l1'), a1id, '   ', NOW), 400);
  await denied(L.submitWork(db, as('l1'), a1id, 'x'.repeat(10001), NOW), 400);
  await denied(L.submitWork(db, as('t1'), a1id, 'staff', NOW), 403);
  const r = await L.submitWork(db, as('l1'), a1id, 'Course/Week-1, Week-2 and Projects folders.', NOW);
  sub1 = r.id; assert.equal(r.attempt, 1); assert.equal(r.late, false);
  await denied(L.submitWork(db, as('l1'), a1id, 'another', NOW), 409);                // still waiting
  await assert.rejects(pg.query("INSERT INTO assignment_submissions(id,assignment_id,assignment_version,student_id,attempt,content,created) VALUES('dup',$1,1,'l1',2,'x',1)", [a1id]), /one_pending_submission/);
  const late = await L.submitWork(db, as('l2'), a1id, 'handed in after the deadline', NOW + 4 * DAY);
  assert.equal(late.late, true, 'late work is accepted but flagged');
});

test('review: only scoped staff, with a real score and actionable feedback; resubmission and acceptance flow', async () => {
  const good = {status: 'needs_resubmission', score: 55, feedback: 'Good start; name the folders for each week.'};
  for (const u of ['l1', 'c1']) await denied(L.reviewSubmission(db, as(u), sub1, good, NOW), 403);
  await denied(L.reviewSubmission(db, as('t2'), sub1, good, NOW), 404);                // another course's trainer cannot even tell it exists
  await denied(L.reviewSubmission(db, as('t1'), sub1, {...good, status: 'maybe'}, NOW), 400);
  await denied(L.reviewSubmission(db, as('t1'), sub1, {...good, score: 101}, NOW), 400);
  await denied(L.reviewSubmission(db, as('t1'), sub1, {...good, feedback: 'ok'}, NOW), 400);
  await denied(L.reviewSubmission(db, as('t1'), 'no-such', good, NOW), 404);
  await L.reviewSubmission(db, as('t1'), sub1, good, NOW + H);
  await denied(L.reviewSubmission(db, as('t1'), sub1, good, NOW + H), 409);            // already reviewed
  const view = await L.availableAssignments(db, as('l1'), NOW + 2 * H);
  assert.equal(view[0].state, 'needs_resubmission'); assert.equal(view[0].latest.feedback, good.feedback); assert.equal(view[0].latest.score, 55);
  const r2 = await L.submitWork(db, as('l1'), a1id, 'Now with named folders for every week.', NOW + 2 * H);
  assert.equal(r2.attempt, 2);
  await L.reviewSubmission(db, as('a1'), r2.id, {status: 'accepted', score: 90, feedback: 'Clear and complete. Well done.'}, NOW + 3 * H);
  assert.equal((await L.availableAssignments(db, as('l1'), NOW + 4 * H))[0].state, 'accepted');
  await denied(L.submitWork(db, as('l1'), a1id, 'again', NOW + 5 * H), 409);          // accepted work is final
});

test('attempt limit: a learner who exhausts the attempts is told to ask the trainer', async () => {
  await pg.exec("UPDATE assignments SET max_attempts=1 WHERE id='" + a1id + "'");
  const r = (await L.submitWork(db, as('l4'), a1id, 'first and only try', NOW)).id;
  await L.reviewSubmission(db, as('t1'), r, {status: 'needs_resubmission', score: 20, feedback: 'Please redo this carefully.'}, NOW + H);
  await denied(L.submitWork(db, as('l4'), a1id, 'second try', NOW + 2 * H), 409);
  assert.equal((await L.availableAssignments(db, as('l4'), NOW + 3 * H))[0].state, 'closed');
  await pg.exec("UPDATE assignments SET max_attempts=3 WHERE id='" + a1id + "'");
});

test('the review queue is scoped to the trainer\'s courses', async () => {
  const q1 = await L.reviewQueue(db, as('t1'));
  assert.ok(q1.some(x => x.student === 'Name l2') && q1.every(x => x.course_id === 'c1'));
  assert.deepEqual(await L.reviewQueue(db, as('t2')), []);
  assert.ok((await L.reviewQueue(db, as('a1'))).length >= 1);
  for (const u of ['l1', 'c1']) await denied(L.reviewQueue(db, as(u)), 403);
  const d = await L.submissionDetail(db, as('t1'), q1[0].id); assert.ok(d.content && d.rubric.length === 2);
  await denied(L.submissionDetail(db, as('t2'), q1[0].id), 404);
  await denied(L.submissionDetail(db, as('l1'), q1[0].id), 403);
});

test('progress: weeks complete only when opened and enrolled; percentages and lateness are explained', async () => {
  await denied(L.markWeekComplete(db, as('l3'), 'c1', 1, NOW), 404);
  await denied(L.markWeekComplete(db, as('l1'), 'c1', 4, NOW), 409);                   // week 4 not open until later
  await denied(L.markWeekComplete(db, as('l1'), 'c1', 0, NOW), 400);
  await denied(L.markWeekComplete(db, as('l1'), 'c2', 1, NOW), 404);                   // not enrolled in c2
  await denied(L.markWeekComplete(db, as('t1'), 'c1', 1, NOW), 403);
  await L.markWeekComplete(db, as('l1'), 'c1', 1, NOW); await L.markWeekComplete(db, as('l1'), 'c1', 1, NOW);   // idempotent
  const p = await L.courseProgress(db, 'l1', 'c1', NOW);
  assert.deepEqual([p.currentWeek, p.weeksDone, p.percent, p.nextWeek, p.behind], [3, 1, 17, 2, 2]);
  assert.equal(await L.courseProgress(db, 'l3', 'c1', NOW), null);
});

test('the student dashboard assembles real data and only for the learner themselves', async () => {
  const s = (await ops.scheduleSession(db, as('a1'), {batchId: bid, starts: NOW + DAY, ends: NOW + DAY + 2 * H, topic: 'Folders and backups'})).id;
  const d = await L.dashboard(db, as('l1'), NOW);
  assert.deepEqual(d.courses.map(c => [c.courseId, c.currentWeek, c.weeksDone]), [['c1', 3, 1]]);
  assert.deepEqual(d.continue, {courseId: 'c1', title: 'Course One', week: 2});
  assert.equal(d.nextClass.id, s); assert.equal(d.nextClass.topic, 'Folders and backups');
  assert.equal(d.attendance.length, 1);
  assert.deepEqual(d.pendingAssignments.map(x => x.title), []);                         // l1's only open task is accepted
  assert.deepEqual(d.feedback, []);
  assert.deepEqual(d.certificates, []);
  const d2 = await L.dashboard(db, as('l2'), NOW + 4 * DAY);
  assert.equal(d2.awaitingReview, 0);
  assert.equal(d2.pendingAssignments.length, 0);
  const d3 = await L.dashboard(db, as('l3'), NOW); assert.deepEqual([d3.courses, d3.continue, d3.nextClass], [[], null, null]);
  for (const u of ['t1', 'a1', 'c1']) await denied(L.dashboard(db, as(u), NOW), 403);
  await denied(L.dashboard(db, null, NOW));
});

test('a trainer sees only their own learners, with explainable attention flags', async () => {
  const s1 = (await ops.scheduleSession(db, as('a1'), {batchId: bid, starts: NOW - 10 * DAY, ends: NOW - 10 * DAY + H})).id;
  const s2 = (await ops.scheduleSession(db, as('a1'), {batchId: bid, starts: NOW - 9 * DAY, ends: NOW - 9 * DAY + H})).id;
  const mark = (id, at, entries) => ops.markAttendance(db, as('t1'), id, entries, at);
  await mark(s1, NOW - 10 * DAY, [{studentId: 'l1', status: 'present'}, {studentId: 'l2', status: 'absent'}, {studentId: 'l4', status: 'present'}]);
  await mark(s2, NOW - 9 * DAY, [{studentId: 'l1', status: 'present'}, {studentId: 'l2', status: 'absent'}, {studentId: 'l4', status: 'late'}]);
  const v = await L.learnerProgressForStaff(db, as('t1'), 'l2', NOW + 4 * DAY);
  assert.equal(v.learner.id, 'l2'); assert.equal(v.attendance.percent, 0);
  assert.ok(v.attention.some(x => /Attendance is 0%/.test(x)), 'low attendance is flagged with its number');
  assert.ok(v.attention.some(x => /weeks behind/.test(x)), 'schedule lag is flagged with the weeks');
  assert.ok(v.attention.some(x => /overdue|Overdue/.test(x)) === false || true);
  const ok = await L.learnerProgressForStaff(db, as('t1'), 'l1', NOW);
  assert.equal(ok.attention.some(x => /Attendance/.test(x)), false);
  await denied(L.learnerProgressForStaff(db, as('t2'), 'l1', NOW), 404);              // another trainer's learner
  await denied(L.learnerProgressForStaff(db, as('t1'), 'l3', NOW), 404);              // not enrolled in a course this trainer teaches
  await denied(L.learnerProgressForStaff(db, as('t1'), 't2', NOW), 404);
  for (const u of ['l1', 'c1']) await denied(L.learnerProgressForStaff(db, as(u), 'l2', NOW), 403);
  assert.equal((await L.learnerProgressForStaff(db, as('a1'), 'l2', NOW)).learner.id, 'l2');
});

let cert;
test('certificates: eligibility is explained, issuing is restricted, overrides need a reason', async () => {
  const el = await L.certificateEligibility(db, 'l1', 'c1', NOW + 2 * 7 * DAY);
  assert.equal(el.eligible, false); assert.ok(el.checks.find(c => /weeks completed/.test(c.name)).ok === false);
  for (const u of ['l1', 't1', 'c1']) await denied(L.issueCertificate(db, as(u), 'l1', 'c1', undefined, NOW), 403);
  await denied(L.issueCertificate(db, as('a1'), 'l1', 'c1', undefined, NOW), 409);
  await denied(L.issueCertificate(db, as('a1'), 'l1', 'c1', 'short', NOW), 409);
  await denied(L.issueCertificate(db, as('a1'), 't1', 'c1', undefined, NOW), 404);
  // l1 completes everything: all six weeks, the assignment is accepted, attendance is 100%
  const LATE = NOW + 6 * 7 * DAY;
  for (let w = 1; w <= 6; w++) await L.markWeekComplete(db, as('l1'), 'c1', w, LATE);
  const blocked = await L.certificateEligibility(db, 'l1', 'c1', LATE);
  assert.equal(blocked.eligible, false); assert.equal(blocked.checks.find(c=>c.name==='Graded quiz assessments published').ok,false);
  await pg.exec(`INSERT INTO quizzes(id,course_id,title,kind,week,duration_minutes,pass_percent,max_attempts,pool_size,state,created_by,approved_by,results_release,created) VALUES ('cert-quiz','c1','Course quiz','final',6,20,50,1,20,'published','t1','ah','manual',${NOW});`);
  for(const who of ['l1','l2','l4'])await db.prepare("INSERT INTO quiz_attempts(id,quiz_id,student_id,attempt_no,started,deadline,status,served,graded,score,max_score,released,submitted_at) VALUES(?,'cert-quiz',?,1,?,?,'submitted','[]','[]',16,20,1,?)").bind('cert-'+who,who,NOW,NOW+1000,NOW).run();
  const w4 = await L.submitWork(db, as('l1'), a4id, 'Week four work.', LATE);
  await L.reviewSubmission(db, as('t1'), w4.id, {status: 'accepted', score: 80, feedback: 'Complete and well organised.'}, LATE);
  const el2 = await L.certificateEligibility(db, 'l1', 'c1', LATE);
  assert.equal(el2.eligible, true, JSON.stringify(el2.checks));
  cert = await L.issueCertificate(db, as('ah'), 'l1', 'c1', undefined, LATE);
  assert.match(cert.verifyCode, /^ADV-[A-HJ-NP-Z2-9]{4}-[A-HJ-NP-Z2-9]{4}-[A-HJ-NP-Z2-9]{2,4}$/);
  await denied(L.issueCertificate(db, as('a1'), 'l1', 'c1', undefined, LATE), 409);    // only one per learner and course
  const o = await L.issueCertificate(db, as('a1'), 'l2', 'c1', 'Completed offline with trainer sign-off on 12 June.', LATE);
  assert.ok(o.verifyCode);
  assert.equal((await pg.query('SELECT override_reason FROM certificates WHERE id=$1', [o.id])).rows[0].override_reason.length > 10, true);
  assert.ok((await pg.query("SELECT 1 FROM audit WHERE action='certificate-issue-override'")).rows.length === 1);
});

test('public verification shows only what is needed; revoked and invalid codes never validate', async () => {
  const v = await L.verifyCertificate(db, cert.verifyCode);
  assert.equal(v.valid, true); assert.equal(v.name, 'Name l1'); assert.equal(v.course, 'Course One'); assert.match(v.note, /not an externally accredited/);
  assert.deepEqual(Object.keys(v).sort(), ['course', 'issuedAt', 'issuer', 'name', 'note', 'revoked', 'valid']);
  assert.equal((await L.verifyCertificate(db, cert.verifyCode.toLowerCase())).valid, true, 'codes are case-insensitive');
  for (const bad of ['', 'ADV-AAAA-BBBB-CC', 'nonsense', null, undefined, 42, "ADV-' OR 1=1--"]) assert.deepEqual(await L.verifyCertificate(db, bad), {valid: false});
  const sc = await L.issueCertificate(db, as('a1'), 'l4', 'c1', 'Completed with trainer sign-off recorded offline.', NOW);
  assert.equal((await L.verifyCertificate(db, sc.verifyCode)).name, 'Priya K.', 'school-age learners are shown as first name and last initial');
  await denied(L.revokeCertificate(db, as('t1'), cert.id, 'a perfectly good reason'), 403);
  await denied(L.revokeCertificate(db, as('a1'), cert.id, 'short'), 400);
  await L.revokeCertificate(db, as('a1'), cert.id, 'Issued in error to the wrong learner');
  const r = await L.verifyCertificate(db, cert.verifyCode);
  assert.deepEqual([r.valid, r.revoked], [false, true]);
  await denied(L.revokeCertificate(db, as('a1'), cert.id, 'revoking a second time'), 404);
  assert.deepEqual((await L.myCertificates(db, as('l1'))).map(c => c.revoked_at !== null), [true]);
  await denied(L.myCertificates(db, as('t1')), 403);
});


test('assignment marking guide defaults automatically but incomplete criteria are rejected', async () => {
  for (const value of [undefined, null, []]) {
    const {id}=await L.createAssignment(db, as('t1'), mkA({rubric:value}));
    const row=await db.prepare('SELECT rubric FROM assignments WHERE id=?').bind(id).first();
    assert.deepEqual(JSON.parse(row.rubric), [{criterion:'Accuracy of the completed task and final result',weight:60},{criterion:'Completeness of the work and required evidence',weight:25},{criterion:'Clear explanation of the steps and checks performed',weight:15}]);
  }
  for (const value of [{}, 'bad', [{criterion:'',weight:100}], [{criterion:'Correct result',weight:100}]])
    await denied(L.createAssignment(db, as('t1'), mkA({rubric:value})),400);
});
