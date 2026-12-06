import test from 'node:test';
import assert from 'node:assert/strict';
import {loadLib} from './load-ts.mjs';
import {newDb} from './pg-adapter.mjs';

const load = await loadLib(['rbac', 'mailer', 'notifications', 'ops', 'online', 'exports', 'attendance-extras']);
const rbac = await load('rbac'), ops = await load('ops'), X = await load('attendance-extras');
const {db, pg} = await newDb();
const H = 36e5, MIN = 6e4, NOW = Date.UTC(2031, 5, 1, 6, 0);
const denied = (p, status) => assert.rejects(p, e => e instanceof rbac.Denied && (status === undefined || e.status === status));
for (const [id, role] of [['a1', 'admin'], ['t1', 'trainer'], ['t2', 'trainer'], ['l1', 'learner'], ['l2', 'learner'], ['x1', 'learner']]) await db.prepare('INSERT INTO students(id,name,email,phone,place,password_hash,salt,created,role,audience) VALUES(?,?,?,?,?,?,?,?,?,?)').bind(id, 'Name ' + id, id + '@x.test', '9' + id.length, 'x', 'h', 's', 1, role, 'college').run();
await pg.exec("INSERT INTO courses(id,title,category,summary,duration,fee,weeks) VALUES ('c1','Course One','x','s','6w',0,6)");
const roles = {a1: 'admin', t1: 'trainer', t2: 'trainer', l1: 'learner', l2: 'learner', x1: 'learner'}, as = id => ({id, role: roles[id]});
const bid = (await ops.createBatch(db, as('a1'), {code: 'C1-ON', courseId: 'c1', mode: 'online', trainerId: 't1', capacity: 10, startsOn: NOW - 30 * 24 * H})).id;
for (const l of ['l1', 'l2']) await ops.addMember(db, as('a1'), bid, l);
const mk = async (startOffsetMin, durMin = 120, topic = 'Class') => (await ops.scheduleSession(db, as('a1'), {batchId: bid, starts: NOW + startOffsetMin * MIN, ends: NOW + (startOffsetMin + durMin) * MIN, topic})).id;
const future = await mk(3 * 24 * 60), live = await mk(-30), ended = await mk(-26 * 60 - 120), older = await mk(-40 * 60);

test('a learner asks for leave; the trainer decides; approval records the class as excused', async () => {
  await denied(X.requestLeave(db, as('x1'), future, 'I have a family event that day', NOW), 404);          // not in the batch
  await denied(X.requestLeave(db, as('l1'), future, 'short', NOW), 400);
  await denied(X.requestLeave(db, as('t1'), future, 'I have a family event that day', NOW), 403);          // learners only
  await denied(X.requestLeave(db, as('l1'), older, 'I was unwell and could not attend', NOW), 409);        // more than a day after the class
  const r = await X.requestLeave(db, as('l1'), future, 'I have a family event that day', NOW);
  await denied(X.requestLeave(db, as('l1'), future, 'Asking a second time for the same', NOW), 409);
  assert.equal((await pg.query("SELECT 1 FROM notifications WHERE user_id='t1' AND kind='attendance.leave_request'")).rows.length, 1);
  assert.equal((await X.listLeave(db, as('t1'))).requests.length, 1);
  assert.equal((await X.listLeave(db, as('t2'))).requests.length, 0);                                       // another trainer sees nothing
  assert.equal((await X.listLeave(db, as('l1'))).requests.length, 1); assert.equal((await X.listLeave(db, as('l2'))).requests.length, 0);
  await denied(X.decideLeave(db, as('t2'), r.id, 'approve', '', NOW), 404);
  await denied(X.decideLeave(db, as('l1'), r.id, 'approve', '', NOW), 403);
  await denied(X.decideLeave(db, as('t1'), r.id, 'reject', '', NOW), 400);
  assert.deepEqual(await X.decideLeave(db, as('t1'), r.id, 'approve', 'Noted', NOW), {ok: true, status: 'approved'});
  const a = (await pg.query("SELECT status,source FROM attendance WHERE session_id=$1 AND student_id='l1'", [future])).rows[0];
  assert.deepEqual([a.status, a.source], ['excused', 'leave']);
  assert.equal((await pg.query("SELECT 1 FROM notifications WHERE user_id='l1' AND kind='attendance.leave_decision'")).rows.length, 1);
  await denied(X.decideLeave(db, as('t1'), r.id, 'approve', '', NOW), 409);
  const late = await X.requestLeave(db, as('l2'), live, 'I was unwell and missed the class', NOW);
  await denied(X.decideLeave(db, as('t1'), late.id, 'approve', '', NOW + 8 * 24 * H), 409);   // a trainer cannot rewrite a class more than a week old
  assert.deepEqual(await X.decideLeave(db, as('a1'), late.id, 'approve', 'Medical note seen', NOW + 8 * 24 * H), {ok: true, status: 'approved'});
  const w = await X.requestLeave(db, as('l2'), future, 'Hospital appointment that morning', NOW);
  assert.deepEqual(await X.withdrawLeave(db, as('l2'), w.id), {ok: true}); await denied(X.withdrawLeave(db, as('l2'), w.id), 404);
});

test('a check-in code lets a learner record their own arrival, within the window, with limited tries', async () => {
  await denied(X.makeCheckinCode(db, as('t1'), future, NOW), 409);                                         // too early
  await denied(X.makeCheckinCode(db, as('t2'), live, NOW), 404);
  const {code} = await X.makeCheckinCode(db, as('t1'), live, NOW);
  assert.match(code, /^\d{6}$/);
  assert.equal((await X.currentCheckinCode(db, as('t1'), live, NOW)).code, code);
  await denied(X.checkIn(db, as('x1'), live, code, NOW), 404);
  await denied(X.checkIn(db, as('l1'), future, code, NOW), 409);
  for (let i = 0; i < 5; i++) await denied(X.checkIn(db, as('l2'), live, '000000' === code ? '111111' : '000000', NOW), 400);
  await denied(X.checkIn(db, as('l2'), live, code, NOW), 429);                                             // locked after five wrong tries
  const r = await X.checkIn(db, as('l1'), live, code, NOW);
  assert.equal(r.status, 'late');                                                                          // the class began 30 minutes ago
  const row = (await pg.query("SELECT status,source,time_in FROM attendance WHERE session_id=$1 AND student_id='l1'", [live])).rows[0];
  assert.deepEqual([row.status, row.source, Number(row.time_in)], ['late', 'checkin', NOW]);
  await ops.markAttendance(db, as('t1'), live, [{studentId: 'l1', status: 'absent'}, {studentId: 'l2', status: 'present'}], NOW, 'Trainer register says absent');
  assert.equal((await pg.query("SELECT status FROM attendance WHERE session_id=$1 AND student_id='l1'", [live])).rows[0].status, 'absent');
  assert.equal((await X.currentCheckinCode(db, as('t1'), live, NOW)).checkedIn, 1);
  await denied(X.checkIn(db, as('l1'), live, code, NOW + 3 * H), 409);                                     // closed 30 minutes after the class
});

test('the institute sees every batch and trainer side by side, and can export the compliance file', async () => {
  await ops.markAttendance(db, as('a1'), ended, [{studentId: 'l1', status: 'absent'}, {studentId: 'l2', status: 'present'}], NOW);
  await ops.markAttendance(db, as('a1'), older, [{studentId: 'l1', status: 'absent'}, {studentId: 'l2', status: 'present'}], NOW);
  const a = await X.attendanceAnalytics(db, as('a1'), NOW);
  assert.equal(a.batches.length, 1); assert.equal(a.batches[0].code, 'C1-ON'); assert.ok(a.batches[0].percent !== null);
  assert.ok(a.batches[0].below.some(l => l.name === 'Name l1')); assert.equal(a.trainers[0].trainer, 'Name t1'); assert.ok(a.minimum === 75);
  await denied(X.attendanceAnalytics(db, as('l1'), NOW), 403); await denied(X.attendanceComplianceRows(db, as('t1')), 403);
  const rows = await X.attendanceComplianceRows(db, as('a1'));
  assert.equal(rows.length, 2); assert.equal(rows[0].length, X.COMPLIANCE_HEADER.length);
  assert.ok(rows.some(r => r[2] === 'Name l1' && r[9] === 'below minimum'));
  assert.equal((await pg.query("SELECT 1 FROM audit WHERE action='export-attendance-compliance'")).rows.length, 1);
});

test('the screens offer leave and check-in to learners, the code and leave decisions to trainers, and analytics to the institute', async () => {
  const {readFileSync} = await import('node:fs');
  const learner = readFileSync('app/learn/attendance/page.tsx', 'utf8'), extras = readFileSync('app/trainer/batch/[id]/session-extras.tsx', 'utf8'), board = readFileSync('app/attendance-board.tsx', 'utf8'), routeLearn = readFileSync('app/api/learn/route.ts', 'utf8'), routeOps = readFileSync('app/api/ops/route.ts', 'utf8');
  assert.match(learner, /action: 'leave-request'/); assert.match(learner, /action: 'check-in'/); assert.match(learner, /Check in with a code/);
  assert.match(extras, /make-checkin-code/); assert.match(extras, /decide-leave/); assert.match(board, /attendance-analytics/); assert.match(board, /attendance-compliance/);
  for (const a of ["'leave-request'", "'leave-withdraw'", "'check-in'", "'my-leave'"]) assert.ok(routeLearn.includes(a), a);
  for (const a of ["'decide-leave'", "'make-checkin-code'", "'checkin-code'", "'leave-requests'", "'attendance-analytics'"]) assert.ok(routeOps.includes(a), a);
});

test('portal screens show a loading skeleton, not bare text, and the design scale is defined', async () => {
  const {readFileSync, readdirSync, statSync} = await import('node:fs');
  const kit = readFileSync('app/portal-kit.tsx', 'utf8'), css = readFileSync('app/styles/portal-theme.css', 'utf8');
  assert.match(kit, /if \(state === 'loading'\) return <Skeleton/);
  assert.match(readFileSync('node_modules/@tech-adivas-tass/platform-kit/src/ui/skeleton.tsx', 'utf8'), /aria-busy="true"/);
  for (const t of ['--sp-1:', '--sp-5:', '--fs-lg:', '--r-lg:', '--el-3:', '@keyframes sk-shimmer', 'prefers-reduced-motion:reduce){.sk-line']) assert.ok(css.includes(t), t);
  const bare = [], walk = d => { for (const f of readdirSync(d)) { const p = d + '/' + f; if (statSync(p).isDirectory()) { if (!/school|tcps/.test(p)) walk(p); } else if (/\.tsx$/.test(f) && /(admin|trainer|learn|parent)\//.test(p) && /<p role="status">Loading…<\/p>/.test(readFileSync(p, 'utf8'))) bare.push(p); } };
  walk('app'); assert.deepEqual(bare, []);
});
