import test from 'node:test';
import assert from 'node:assert/strict';
import {loadLib} from './load-ts.mjs';
import {newDb} from './pg-adapter.mjs';

const load = await loadLib(['rbac', 'mailer', 'notifications', 'ops', 'online']);
const rbac = await load('rbac'), ops = await load('ops');
const {db, pg} = await newDb();
const H = 36e5, NOW = Date.UTC(2031, 5, 1, 6, 0);
const denied = (p, status) => assert.rejects(p, e => e instanceof rbac.Denied && (status === undefined || e.status === status));
for (const [id, role] of [['a1', 'admin'], ['ah', 'academic_head'], ['t1', 'trainer'], ['t2', 'trainer'], ['l1', 'learner'], ['l2', 'learner'], ['x1', 'learner']]) await db.prepare('INSERT INTO students(id,name,email,phone,place,password_hash,salt,created,role,audience) VALUES(?,?,?,?,?,?,?,?,?,?)').bind(id, 'Name ' + id, id + '@x.test', '9' + id.length, 'x', 'h', 's', 1, role, 'college').run();
await pg.exec("INSERT INTO courses(id,title,category,summary,duration,fee,weeks) VALUES ('c1','Course One','x','s','6w',0,6)");
const roles = {a1: 'admin', ah: 'academic_head', t1: 'trainer', t2: 'trainer', l1: 'learner'}, as = id => ({id, role: roles[id]});
const bid = (await ops.createBatch(db, as('a1'), {code: 'C1-ON', courseId: 'c1', mode: 'online', trainerId: 't1', capacity: 10, startsOn: NOW - 30 * 24 * H})).id;
for (const l of ['l1', 'l2']) await ops.addMember(db, as('a1'), bid, l);
const mk = async (endedHoursAgo, topic) => (await ops.scheduleSession(db, as('a1'), {batchId: bid, starts: NOW - (endedHoursAgo + 2) * H, ends: NOW - endedHoursAgo * H, topic})).id;
const recent = await mk(2, 'Recent'), late = await mk(30, 'Late'), later = await mk(60, 'Later');
const entries = [{studentId: 'l1', status: 'present'}, {studentId: 'l2', status: 'absent'}];

test('a trainer marks directly until 12 hours after the class ends, then must ask', async () => {
  await ops.markAttendance(db, as('t1'), recent, entries, NOW);
  await denied(ops.markAttendance(db, as('t1'), late, entries, NOW), 409);
  await ops.markAttendance(db, as('a1'), late, entries, NOW);                                          // administrative staff are not held to the window
  assert.equal(Number((await pg.query("SELECT count(*)::int n FROM attendance WHERE session_id=$1", [late])).rows[0].n), 2);
});

test('a request needs the batch trainer, a reason, a class outside the window and a sensible list', async () => {
  await denied(ops.requestAttendanceApproval(db, as('a1'), later, entries, 'Network was down on the day', NOW), 403);   // staff mark directly
  await denied(ops.requestAttendanceApproval(db, as('t2'), later, entries, 'Network was down on the day', NOW), 404);
  await denied(ops.requestAttendanceApproval(db, as('t1'), recent, entries, 'Network was down on the day', NOW), 400);  // still inside the window
  await denied(ops.requestAttendanceApproval(db, as('t1'), later, entries, 'short', NOW), 400);
  await denied(ops.requestAttendanceApproval(db, as('t1'), later, [{studentId: 'x1', status: 'present'}], 'Network was down on the day', NOW), 400);
  await denied(ops.requestAttendanceApproval(db, as('t1'), later, [{studentId: 'l1', status: 'maybe'}], 'Network was down on the day', NOW), 400);
});

let reqId;
test('a request reaches the academic head, one at a time per class', async () => {
  const r = await ops.requestAttendanceApproval(db, as('t1'), later, entries, 'Network was down on the day', NOW); reqId = r.id;
  await denied(ops.requestAttendanceApproval(db, as('t1'), later, entries, 'Sending a second one again', NOW), 409);
  assert.equal((await pg.query("SELECT 1 FROM notifications WHERE user_id='ah' AND kind='attendance.request'")).rows.length, 1);
  const mine = await ops.listAttendanceRequests(db, as('t1')), theirs = await ops.listAttendanceRequests(db, as('ah'));
  assert.equal(mine.canDecide, false); assert.equal(mine.requests.length, 1); assert.equal(mine.requests[0].status, 'pending');
  assert.equal(theirs.canDecide, true); assert.deepEqual(theirs.requests[0].counts, {present: 1, late: 0, absent: 1, excused: 0});
  assert.equal((await ops.listAttendanceRequests(db, as('t2'))).requests.length, 0);                    // another trainer sees none of it
});

test('only the academic head decides; a rejection needs a reason; an approval records the marks once', async () => {
  for (const u of ['t1', 'a1']) await denied(ops.decideAttendanceRequest(db, as(u), reqId, 'approve', ''), 403);
  await denied(ops.decideAttendanceRequest(db, as('ah'), reqId, 'maybe', ''), 400);
  await denied(ops.decideAttendanceRequest(db, as('ah'), reqId, 'reject', ''), 400);
  assert.equal(Number((await pg.query("SELECT count(*)::int n FROM attendance WHERE session_id=$1", [later])).rows[0].n), 0);   // nothing recorded yet
  assert.deepEqual(await ops.decideAttendanceRequest(db, as('ah'), reqId, 'approve', 'Checked with the trainer', NOW), {ok: true, status: 'approved'});
  const rows = (await pg.query("SELECT student_id,status,marked_by FROM attendance WHERE session_id=$1 ORDER BY student_id", [later])).rows;
  assert.deepEqual(rows.map(r => [r.student_id, r.status, r.marked_by]), [['l1', 'present', 't1'], ['l2', 'absent', 't1']]);
  assert.equal((await pg.query("SELECT 1 FROM audit WHERE action='attendance-mark' AND resource=$1 AND detail::text LIKE '%approvedBy%'", [later])).rows.length, 1);
  assert.equal((await pg.query("SELECT status FROM batch_sessions WHERE id=$1", [later])).rows[0].status, 'held');
  assert.equal((await pg.query("SELECT 1 FROM notifications WHERE user_id='t1' AND kind='attendance.decision'")).rows.length, 1);
  await denied(ops.decideAttendanceRequest(db, as('ah'), reqId, 'approve', ''), 409);
});

test('a rejected request records nothing and the trainer can ask again', async () => {
  const older = await mk(100, 'Older');
  const r = await ops.requestAttendanceApproval(db, as('t1'), older, entries, 'Forgot to mark it that week', NOW);
  await ops.decideAttendanceRequest(db, as('ah'), r.id, 'reject', 'Please bring the register', NOW);
  assert.equal(Number((await pg.query("SELECT count(*)::int n FROM attendance WHERE session_id=$1", [older])).rows[0].n), 0);
  const mine = (await ops.listAttendanceRequests(db, as('t1'), older)).requests;
  assert.equal(mine[0].status, 'rejected'); assert.equal(mine[0].decisionNote, 'Please bring the register');
  await ops.requestAttendanceApproval(db, as('t1'), older, entries, 'Register brought, please approve', NOW);   // a new request is allowed after a rejection
});

test('the screens offer the request flow: a form for the trainer, approve and reject for the academic head', async () => {
  const {readFileSync} = await import('node:fs');
  const page = readFileSync('app/trainer/batch/[id]/page.tsx', 'utf8'), board = readFileSync('app/attendance-board.tsx', 'utf8');
  assert.match(page, /Send request to academic head/); assert.match(page, /action: 'request-attendance'/); assert.match(page, /canMarkDirectly/);
  assert.match(board, /decide-attendance-request/); assert.match(board, /reqs\.data\.canDecide/);
  assert.equal((await ops.attendanceSessionSheet(db, as('t1'), late, NOW)).canMarkDirectly, false);
  assert.equal((await ops.attendanceSessionSheet(db, as('a1'), late, NOW)).canMarkDirectly, true);
  assert.equal((await ops.attendanceSessionSheet(db, as('t1'), recent, NOW)).canMarkDirectly, true);
});

test('a trainer with no classes is told who schedules them and where', async () => {
  const {readFileSync} = await import('node:fs');
  assert.match(readFileSync('app/trainer/batch/[id]/page.tsx', 'utf8'), /Trainers cannot schedule classes: ask your academic head or an administrator[^<]*Schedule classes/);
});

test('scheduling offers one class on a date or a weekly pattern, and staff see the real reason when a save is refused', async () => {
  const {readFileSync} = await import('node:fs');
  const panel = readFileSync('app/admin/batches/timetable-panel.tsx', 'utf8'), shield = readFileSync('node_modules/@tech-adivas-tass/platform-kit/src/ui/error-shield.tsx', 'utf8'), kit = readFileSync('app/portal-kit.tsx', 'utf8');
  assert.match(panel, />One class<\/button>/); assert.match(panel, />Repeat weekly<\/button>/);
  assert.match(panel, /action: 'schedule'/); assert.match(panel, /For a number of weeks/); assert.match(panel, /const classes = \(n: number\)/);
  assert.doesNotMatch(panel, /\{classes\} classes|created\} classes|classes\.length\} classes/);   // "1 classes" is gone
  assert.match(panel, /Choose at least one day of the week/);
  assert.match(kit, /'x-show-reason': '1'/);
  assert.match(shield, /get\('x-show-reason'\) === '1'\) return res/);
});
