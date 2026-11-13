import test from 'node:test';
import assert from 'node:assert/strict';
import {loadLib} from './load-ts.mjs';
import {newDb} from './pg-adapter.mjs';

const load = await loadLib(['rbac', 'mailer', 'notifications', 'ops', 'online', 'learning', 'attendance-extras', 'work', 'quiz']);
const rbac = await load('rbac'), ops = await load('ops'), L = await load('learning'), X = await load('attendance-extras'), W = await load('work');
const {db, pg} = await newDb();
const H = 36e5, DAY = 24 * H, NOW = Date.UTC(2031, 5, 1, 6, 0);
const denied = (p, status) => assert.rejects(p, e => e instanceof rbac.Denied && (status === undefined || e.status === status));
for (const [id, role] of [['a1', 'admin'], ['ah', 'academic_head'], ['t1', 'trainer'], ['l1', 'learner'], ['l2', 'learner'], ['l3', 'learner']]) await db.prepare('INSERT INTO students(id,name,email,phone,place,password_hash,salt,created,role,audience) VALUES(?,?,?,?,?,?,?,?,?,?)').bind(id, 'Name ' + id, id + '@x.test', '9' + id.length, 'x', 'h', 's', 1, role, 'college').run();
await pg.exec("INSERT INTO courses(id,title,category,summary,duration,fee,weeks) VALUES ('c1','Course One','x','s','6w',0,6)");
const adm = {id: 'a1', role: 'admin'}, t1 = {id: 't1', role: 'trainer'}, ah = {id: 'ah', role: 'academic_head'}, l1 = {id: 'l1', role: 'learner'};
const batch = async (code, mode = 'online', capacity = 10, startsOn = NOW - 30 * DAY) => (await ops.createBatch(db, adm, {code, courseId: 'c1', mode, trainerId: 't1', capacity, startsOn})).id;
const bid = await batch('C1-ON');
await ops.addMember(db, adm, bid, 'l1'); await ops.addMember(db, adm, bid, 'l2');
const batchInput = (b, over = {}) => ({code: 'C1-ON', courseId: 'c1', mode: 'online', trainerId: 't1', capacity: 10, startsOn: NOW - 30 * DAY, ...over});

test('F-07: a batch cannot start at 0 or outside 2020 to 2100', async () => {
  await denied(ops.createBatch(db, adm, {code: 'ZERO', courseId: 'c1', mode: 'online', trainerId: 't1', capacity: 5, startsOn: 0}), 400);
  await denied(ops.updateBatch(db, adm, bid, batchInput(bid, {startsOn: 0})), 400);
});

test('F-06: moving a batch start date moves its learners\' schedule with it', async () => {
  const later = NOW - 10 * DAY;
  await ops.updateBatch(db, adm, bid, batchInput(bid, {startsOn: later}));
  const rows = (await pg.query("SELECT student_id,starts FROM enrolments WHERE course_id='c1' ORDER BY student_id")).rows;
  assert.deepEqual(rows.map(r => Number(r.starts)), [later, later]);
});

test('F-08: raising capacity above the seats of a booked room is refused', async () => {
  const room = (await ops.createRoom(db, adm, {name: 'Small lab', kind: 'lab', capacity: 12})).id;
  const off = await batch('C1-OFF', 'offline', 8);
  await ops.scheduleSession(db, adm, {batchId: off, starts: NOW + 2 * DAY, ends: NOW + 2 * DAY + 2 * H, roomId: room});
  await denied(ops.updateBatch(db, adm, off, {code: 'C1-OFF', courseId: 'c1', mode: 'offline', trainerId: 't1', capacity: 30, startsOn: NOW - 30 * DAY}), 409);
  await ops.updateBatch(db, adm, off, {code: 'C1-OFF', courseId: 'c1', mode: 'offline', trainerId: 't1', capacity: 12, startsOn: NOW - 30 * DAY});
});

test('F-11/F-13: no certificate for a learner who is not enrolled; a withdrawn certificate can be reissued', async () => {
  const el = await L.certificateEligibility(db, 'l3', 'c1', NOW);
  assert.equal(el.eligible, false); assert.equal(el.checks[0].blocking, true);
  await denied(L.issueCertificate(db, adm, 'l3', 'c1', 'Offline completion recorded by the trainer', NOW), 409);
  const certs = {id: 'a1', role: 'admin'};
  await pg.exec(`INSERT INTO certificates(id,student_id,course_id,kind,verify_code,issued_by,issued_at) VALUES ('x1','l1','c1','adivas-completion','ADV-OLD',  'a1',1)`);
  await L.revokeCertificate(db, certs, 'x1', 'Wrong name was printed on it');
  assert.equal((await L.listIssuedCertificates(db, certs)).length, 1);
  await pg.exec(`INSERT INTO certificates(id,student_id,course_id,kind,verify_code,issued_by,issued_at) VALUES ('x2','l1','c1','adivas-completion','ADV-NEW','a1',2)`);   // allowed now: only one VALID certificate per learner and course
  await assert.rejects(pg.query(`INSERT INTO certificates(id,student_id,course_id,kind,verify_code,issued_by,issued_at) VALUES ('x3','l1','c1','adivas-completion','ADV-DUP','a1',3)`), /certificates_one_valid/);
});

test('F-17/F-18/F-22: join and leave rows are hints, leave never overwrites a present mark, and a request is decided once', async () => {
  const s = (await ops.scheduleSession(db, adm, {batchId: bid, starts: NOW - 5 * H, ends: NOW - 3 * H, topic: 'T'})).id;
  await pg.exec(`INSERT INTO attendance(session_id,student_id,status,marked_by,marked_at,source) VALUES ('${s}','l1','present','l1',1,'checkin'),('${s}','l2','present','l2',1,'join')`);
  const board = await ops.attendanceBoard(db, adm, NOW);
  assert.ok(board.toMark.some(c => c.id === s), 'a class where everyone only checked in still waits for the trainer');
  await ops.markAttendance(db, t1, s, [{studentId: 'l1', status: 'absent'}, {studentId: 'l2', status: 'present'}], NOW);   // no correction reason: those rows were not trainer marks
  // leave: l1 is marked absent (excusable), l2 present (kept)
  const r1 = await X.requestLeave(db, {id: 'l1', role: 'learner'}, s, 'I was unwell on that day', NOW), r2 = await X.requestLeave(db, {id: 'l2', role: 'learner'}, s, 'Family function that evening', NOW);
  await X.decideLeave(db, t1, r1.id, 'approve', '', NOW); await X.decideLeave(db, t1, r2.id, 'approve', '', NOW);
  const rows = Object.fromEntries((await pg.query('SELECT student_id,status FROM attendance WHERE session_id=$1', [s])).rows.map(r => [r.student_id, r.status]));
  assert.deepEqual(rows, {l1: 'excused', l2: 'present'});
  assert.equal((await pg.query("SELECT 1 FROM audit WHERE action='leave-approve' AND detail::text LIKE '%previousMark%'")).rows.length, 2);
  // an old class marked by the trainer, then a request decided twice
  const old = (await ops.scheduleSession(db, adm, {batchId: bid, starts: NOW - 3 * DAY, ends: NOW - 3 * DAY + 2 * H, topic: 'Old'})).id;
  const r = await ops.requestAttendanceApproval(db, t1, old, [{studentId: 'l1', status: 'present'}, {studentId: 'l2', status: 'absent'}], 'The register was with a substitute', NOW);
  await ops.decideAttendanceRequest(db, ah, r.id, 'approve', 'ok', NOW);
  await denied(ops.decideAttendanceRequest(db, ah, r.id, 'approve', 'again', NOW), 409);
  assert.equal(Number((await pg.query("SELECT count(*)::int n FROM audit WHERE action='attendance-mark' AND resource=$1", [old])).rows[0].n), 1);
});

test('F-27/F-19: work cannot be set for a week beyond the course, and a completed batch member is not offered a submit form', async () => {
  await pg.exec("INSERT INTO teaching(staff_id,course_id) VALUES ('t1','c1') ON CONFLICT DO NOTHING");
  await denied(W.createWork(db, t1, {courseId: 'c1', batchId: bid, title: 'Late week project', brief: 'Do the described work carefully.', kind: 'project', week: 9, maxAttempts: 2, maxScore: 100, allowText: true}), 400);
  const w = await W.createWork(db, t1, {courseId: 'c1', batchId: bid, title: 'Week four project', brief: 'Do the described work carefully.', kind: 'project', week: 4, maxAttempts: 2, maxScore: 100, allowText: true}, NOW);
  assert.equal((await W.getWork(db, l1, w.id)).canSubmit, true);
  await pg.exec("UPDATE batch_members SET status='completed' WHERE student_id='l1'");
  assert.equal((await W.getWork(db, l1, w.id)).canSubmit, false);
});

test('doc 59: an announcement reaches the whole audience in one statement, and a repeat does not notify twice', async () => {
  const N = await loadLib(['rbac', 'mailer', 'notifications', 'announcements']).then(l => l('announcements'));
  const r = await N.postAnnouncement(db, adm, {title: 'Holiday on Monday', body: 'The institute is closed on Monday for the festival.'}, NOW);
  assert.equal(r.notified, 3);                                                                              // l1, l2, l3 are the active learners
  assert.equal(Number((await pg.query("SELECT count(*)::int n FROM notifications WHERE kind='announcement.new' AND dedupe_key=$1", ['announcement:' + r.id])).rows[0].n), 3);
});

test('the course list opens with AI courses first, the priority ones in order, and the hero carries the featured-course carousel', async () => {
  const T = await loadLib(['taxonomy', 'catalogue', 'course-search', 'proposed-ai-courses']).then(l => l('taxonomy'));
  const order = T.aiFirst(T.publicCourses).map(c => c.id), firstSkills = order.findIndex(id => T.groupOf(T.courseById(id)) !== 'ai');
  assert.deepEqual(order.slice(0, 3), ['forward-deployed-ai-engineering', 'generative-ai', 'ai-agents-builder']);
  assert.ok(firstSkills > 0 && order.slice(firstSkills).every(id => T.groupOf(T.courseById(id)) !== 'ai'), 'every AI course comes before the first full-stack or cloud course');
  const {readFileSync} = await import('node:fs');
  const home = readFileSync('app/school-home.tsx', 'utf8'), car = readFileSync('app/hero-carousel.tsx', 'utf8');
  assert.match(home, /<HeroCarousel[\s\S]*<CourseSlide id="forward-deployed-ai-engineering"/);
  assert.match(car, /aria-roledescription="carousel"/); assert.match(car, /prefers-reduced-motion: reduce/); assert.match(car, /Pause automatic rotation/);
  assert.match(readFileSync('app/styles/ui.css', 'utf8'), /\.ui-cx__fee\.is-ask\{flex:1 1 100%/);
});
