import test from 'node:test';
import assert from 'node:assert/strict';
import {loadLib} from './load-ts.mjs';
import {newDb} from './pg-adapter.mjs';

const load = await loadLib(['rbac', 'ops']);
const rbac = await load('rbac'), ops = await load('ops');
const {db, pg} = await newDb();
const now = Date.now(), H = 3600_000, DAY = 24 * H;

const users = {a1: 'admin', ah: 'academic_head', t1: 'trainer', t2: 'trainer', c1: 'counsellor', f1: 'finance_admin', l1: 'learner', l2: 'learner', l3: 'learner', l4: 'learner'};
for (const [id, role] of Object.entries(users)) await db.prepare('INSERT INTO students(id,name,email,phone,place,password_hash,salt,created,role) VALUES(?,?,?,?,?,?,?,?,?)').bind(id, 'Name ' + id, id + '@x.in', '9000000000', 'Madurai', 'h', 's', now, role).run();
await pg.exec("INSERT INTO courses(id,title,category,summary,duration,fee,weeks) VALUES ('c1','Course One','x','s','8w',0,8),('c2','Course Two','x','s','8w',0,8)");
const as = id => ({id, role: users[id]});
const denied = (p, status) => assert.rejects(p, e => e instanceof rbac.Denied && (status === undefined || e.status === status), 'expected Denied' + (status ? ' ' + status : ''));
const monday10 = Date.UTC(2031, 0, 6, 4, 30);   // 10:00 India time, a Monday

let smallLab, lab, room, bOff, bOn, bOff2, other;
test('only operations staff can create rooms and batches; inputs are validated', async () => {
  for (const u of ['l1', 'c1', 't1', 'f1']) await denied(ops.createRoom(db, as(u), {name: 'Lab 1', kind: 'lab', capacity: 20}), 403);
  await denied(ops.createRoom(db, null, {name: 'Lab 1', kind: 'lab', capacity: 20}));
  await denied(ops.createRoom(db, as('a1'), {name: 'x', kind: 'lab', capacity: 20}), 400);
  await denied(ops.createRoom(db, as('a1'), {name: 'Lab 1', kind: 'garage', capacity: 20}), 400);
  smallLab = (await ops.createRoom(db, as('a1'), {name: 'Tiny Lab', kind: 'lab', capacity: 2})).id;
  lab = (await ops.createRoom(db, as('ah'), {name: 'Lab 1', kind: 'lab', capacity: 4})).id;
  room = (await ops.createRoom(db, as('a1'), {name: 'Room A', kind: 'classroom', capacity: 30})).id;
  await denied(ops.createRoom(db, as('a1'), {name: 'Lab 1', kind: 'lab', capacity: 4}), 409);
  const base = {code: 'C1-AM', courseId: 'c1', mode: 'offline', trainerId: 't1', capacity: 3, startsOn: monday10};
  for (const u of ['l1', 'c1', 't1']) await denied(ops.createBatch(db, as(u), base), 403);
  await denied(ops.createBatch(db, as('a1'), {...base, courseId: 'nope'}), 404);
  await denied(ops.createBatch(db, as('a1'), {...base, trainerId: 'l1'}), 400);
  await denied(ops.createBatch(db, as('a1'), {...base, mode: 'blended'}), 400);
  bOff = (await ops.createBatch(db, as('a1'), base)).id;
  await denied(ops.createBatch(db, as('a1'), base), 409);
  bOn = (await ops.createBatch(db, as('a1'), {...base, code: 'C1-ONLINE', mode: 'online', trainerId: 't2', capacity: 50})).id;
  bOff2 = (await ops.createBatch(db, as('a1'), {...base, code: 'C1-PM', trainerId: 't2', capacity: 3})).id;
  other = (await ops.createBatch(db, as('a1'), {...base, code: 'C2-AM', courseId: 'c2', trainerId: 't2', capacity: 2})).id;
  assert.equal((await pg.query("SELECT count(*)::int n FROM teaching WHERE staff_id='t1' AND course_id='c1'")).rows[0].n, 1, 'the batch trainer can now work on the course');
});

const slot = (batchId, startOffsetH, durH = 2, extra = {}) => ({batchId, starts: monday10 + startOffsetH * H, ends: monday10 + (startOffsetH + durH) * H, ...extra});

test('timetable: only operations staff schedule; offline needs a suitably sized room', async () => {
  for (const u of ['l1', 't1', 'c1']) await denied(ops.scheduleSession(db, as(u), slot(bOff, 0, 2, {roomId: room})), 403);
  await denied(ops.scheduleSession(db, as('a1'), slot(bOff, 0)), 400);                                   // offline needs a room
  await denied(ops.scheduleSession(db, as('a1'), slot(bOff, 0, 2, {roomId: smallLab})), 409);             // room too small for the batch
  await denied(ops.scheduleSession(db, as('a1'), slot(bOff, 0, 2, {roomId: 'no-room'})), 400);
  await denied(ops.scheduleSession(db, as('a1'), {batchId: bOff, starts: monday10, ends: monday10, roomId: room}), 400);
  await denied(ops.scheduleSession(db, as('a1'), slot(bOff, 0, 13, {roomId: room})), 400);                // longer than 12 hours
  await ops.scheduleSession(db, as('a1'), slot(bOff, 0, 2, {roomId: lab}));
  await ops.scheduleSession(db, as('a1'), slot(bOn, 0));                                                  // online: no room needed
});

test('clashes: the same trainer, the same room, but not back-to-back, and cancelling frees the slot', async () => {
  await assert.rejects(ops.scheduleSession(db, as('a1'), slot(bOff, 1, 2, {roomId: room})), e => e.status === 409 && /trainer already/.test(e.message));   // t1 teaches 10:00-12:00
  await ops.scheduleSession(db, as('a1'), slot(bOff, 2, 2, {roomId: lab}));                                                                           // back-to-back is fine (12:00-14:00 in the lab)
  await assert.rejects(ops.scheduleSession(db, as('a1'), slot(bOff2, 3, 2, {roomId: lab})), e => e.status === 409 && /room or lab/.test(e.message));   // t2 is free then, but the lab is taken
  const free = (await ops.scheduleSession(db, as('a1'), slot(bOff2, 5, 1, {roomId: lab}))).id;
  await ops.cancelSession(db, as('a1'), free, 'trainer unwell');
  await ops.scheduleSession(db, as('a1'), slot(bOff2, 5, 1, {roomId: lab}));                                                                          // the cancelled slot is reusable
  await denied(ops.cancelSession(db, as('t1'), free, 'not allowed'), 403);
  await denied(ops.cancelSession(db, as('a1'), free, 'again please'), 404);                                                                           // already cancelled
  await denied(ops.cancelSession(db, as('a1'), free, 'x'), 400);
});

test('rescheduling re-checks clashes; holidays block scheduling unless a make-up class is confirmed', async () => {
  const s2 = (await ops.scheduleSession(db, as('a1'), slot(bOff, 24 + 8, 2, {roomId: room}))).id;
  await assert.rejects(ops.rescheduleSession(db, as('a1'), s2, monday10 + 1 * H, monday10 + 3 * H), e => e.status === 409);
  await ops.rescheduleSession(db, as('a1'), s2, monday10 + 3 * DAY, monday10 + 3 * DAY + 2 * H);
  const tue = monday10 + DAY;
  await denied(ops.setHoliday(db, as('t1'), '2031-01-07', 'Pongal'), 403);
  await denied(ops.setHoliday(db, as('a1'), '07-01-2031', 'Bad date'), 400);
  await ops.setHoliday(db, as('a1'), '2031-01-07', 'Pongal (example)');
  await assert.rejects(ops.scheduleSession(db, as('a1'), slot(bOff, 24 + 6, 1, {roomId: lab})), e => e.status === 409 && /holiday/i.test(e.message));
  await ops.scheduleSession(db, as('a1'), slot(bOff, 24 + 6, 1, {roomId: lab, allowHoliday: true}));      // explicit make-up class
  await assert.rejects(ops.rescheduleSession(db, as('a1'), s2, tue + 2 * H, tue + 4 * H), e => /holiday/i.test(e.message));
  // the holiday is judged by the India calendar day, not UTC
  assert.equal(ops.istDay(Date.UTC(2031, 0, 6, 19, 0)), '2031-01-07');
  assert.equal(ops.istDay(Date.UTC(2031, 0, 7, 18, 29)), '2031-01-07');
  assert.equal(ops.istDay(Date.UTC(2031, 0, 7, 18, 30)), '2031-01-08');
  assert.deepEqual((await ops.listHolidays(db)).map(h => h.day), ['2031-01-07']);
  await ops.removeHoliday(db, as('a1'), '2031-01-07');
});

test('membership: capacity is enforced atomically, one active batch per course, enrolment follows the batch', async () => {
  for (const u of ['l1', 't1', 'c1']) await denied(ops.addMember(db, as(u), bOff, 'l1'), 403);
  await denied(ops.addMember(db, as('a1'), bOff, 't1'), 404);                                             // only learners
  await ops.addMember(db, as('a1'), bOff, 'l1'); await ops.addMember(db, as('a1'), bOff, 'l2'); await ops.addMember(db, as('a1'), bOff, 'l3');
  await denied(ops.addMember(db, as('a1'), bOff, 'l4'), 409);                                             // capacity 3
  await denied(ops.addMember(db, as('a1'), bOff2, 'l1'), 409);                                            // already in a batch for c1
  const en = (await pg.query("SELECT starts,active FROM enrolments WHERE student_id='l1' AND course_id='c1'")).rows[0];
  assert.deepEqual([en.starts, en.active], [monday10, 1]);
  await ops.addMember(db, as('a1'), bOn, 'l4');
  await denied(ops.transferMember(db, as('t1'), 'l4', bOn, bOff2), 403);
  await denied(ops.transferMember(db, as('a1'), 'l4', bOn, other), 400);                                  // different course
  await denied(ops.transferMember(db, as('a1'), 'l1', bOn, bOff2), 404);                                  // l1 is not in bOn
  await ops.transferMember(db, as('a1'), 'l4', bOn, bOff2);
  assert.equal((await pg.query("SELECT status FROM batch_members WHERE batch_id=$1 AND student_id='l4'", [bOn])).rows[0].status, 'transferred');
  assert.equal((await pg.query("SELECT status FROM batch_members WHERE batch_id=$1 AND student_id='l4'", [bOff2])).rows[0].status, 'active');
  await ops.addMember(db, as('a1'), other, 'l1');                                                          // a different course is fine
});

test('removing a learner withdraws their access; they can rejoin if there is room', async () => {
  await ops.removeMember(db, as('a1'), other, 'l1', 'withdrawn');
  assert.equal((await pg.query("SELECT active FROM enrolments WHERE student_id='l1' AND course_id='c2'")).rows[0].active, 0);
  await denied(ops.removeMember(db, as('a1'), other, 'l1'), 404);
  await ops.addMember(db, as('a1'), other, 'l1');
  assert.equal((await pg.query("SELECT active FROM enrolments WHERE student_id='l1' AND course_id='c2'")).rows[0].active, 1);
});

let sessions;
test('attendance: only the batch trainer (or operations staff) can mark it, for members, on live classes', async () => {
  sessions = await ops.batchSessions(db, as('t1'), bOff);
  assert.ok(sessions.length >= 3);
  await denied(ops.batchSessions(db, as('t2'), bOff), 404);                                               // another trainer's batch looks like it does not exist
  await denied(ops.batchSessions(db, as('l1'), bOff), 403);
  const NOW = monday10 + 3 * H, first = sessions[0].id, entries = [{studentId: 'l1', status: 'present'}, {studentId: 'l2', status: 'late'}, {studentId: 'l3', status: 'absent'}];
  await denied(ops.markAttendance(db, null, first, entries, NOW));
  for (const u of ['l1', 'c1', 'f1']) await denied(ops.markAttendance(db, as(u), first, entries, NOW), 403);
  await denied(ops.markAttendance(db, as('t2'), first, entries, NOW), 404);
  await denied(ops.markAttendance(db, as('t1'), first, [{studentId: 'l4', status: 'present'}], NOW), 400);   // not in this batch
  await denied(ops.markAttendance(db, as('t1'), first, [{studentId: 'l1', status: 'maybe'}], NOW), 400);
  await denied(ops.markAttendance(db, as('t1'), first, [], NOW), 400);
  assert.deepEqual(await ops.markAttendance(db, as('t1'), first, entries, NOW), {ok: true, marked: 3});
  await denied(ops.markAttendance(db, as('t1'), first, [{studentId: 'l3', status: 'excused'}], NOW), 400);   // a correction must give a reason
  await denied(ops.markAttendance(db, as('t1'), first, [{studentId: 'l3', status: 'excused'}], NOW, 'short'), 400);
  await ops.markAttendance(db, as('t1'), first, [{studentId: 'l3', status: 'excused'}], NOW, 'Medical note shown on the day');   // correcting a mark overwrites it
  const aud = (await pg.query("SELECT detail FROM audit WHERE action='attendance-mark' ORDER BY seq DESC LIMIT 1")).rows[0].detail;
  assert.deepEqual(aud.changes, [{studentId: 'l3', from: 'absent', to: 'excused'}]); assert.equal(aud.reason, 'Medical note shown on the day');
  await denied(ops.markAttendance(db, as('t1'), first, [{studentId: 'l3', status: 'present'}], NOW + 31 * 24 * 3600_000, 'Late correction attempt'), 409);   // a trainer cannot rewrite old classes: they send a request to the academic head
  assert.equal((await pg.query('SELECT status FROM attendance WHERE session_id=$1 AND student_id=\'l3\'', [first])).rows[0].status, 'excused');
  assert.equal((await pg.query('SELECT status FROM batch_sessions WHERE id=$1', [first])).rows[0].status, 'held');
  const cancelled = (await pg.query("SELECT id FROM batch_sessions WHERE status='cancelled' AND batch_id=$1 LIMIT 1", [bOff2])).rows[0]?.id;
  assert.ok(cancelled, 'a cancelled class exists'); await denied(ops.markAttendance(db, as('a1'), cancelled, [{studentId: 'l4', status: 'present'}], NOW), 409);
  await denied(ops.markAttendance(db, as('t1'), sessions[0].id, entries), 409);                              // the real clock: this class is years away
});

test('attendance percentage counts present and late, and leaves excused classes out', async () => {
  const [s1, s2, s3] = sessions;
  const NOW = monday10 + 3 * DAY;
  await ops.markAttendance(db, as('a1'), s2.id, [{studentId: 'l1', status: 'present'}, {studentId: 'l2', status: 'absent'}, {studentId: 'l3', status: 'present'}], NOW);
  await ops.markAttendance(db, as('a1'), s3.id, [{studentId: 'l1', status: 'absent'}, {studentId: 'l2', status: 'absent'}, {studentId: 'l3', status: 'late'}], NOW);
  assert.deepEqual(await ops.attendanceSummary(db, 'l1', bOff), {present: 2, late: 0, absent: 1, excused: 0, held: 3, percent: 67});
  assert.deepEqual(await ops.attendanceSummary(db, 'l2', bOff), {present: 0, late: 1, absent: 2, excused: 0, held: 3, percent: 33});
  assert.deepEqual(await ops.attendanceSummary(db, 'l3', bOff), {present: 2 - 1 + 0, late: 1, absent: 0, excused: 1, held: 3, percent: 100});
  assert.equal((await ops.attendanceSummary(db, 'l4')).percent, null, 'no classes held yet');
});

test('learners see only their own timetable and attendance; staff views are scoped', async () => {
  const sch = await ops.studentSchedule(db, as('l1'), monday10 - H);
  assert.ok(sch.upcoming.every(u => u.batch === 'C1-AM' || u.batch === 'C2-AM'), 'no other batch appears');
  assert.ok(sch.upcoming.length >= 1 && sch.upcoming[0].course_title && sch.upcoming[0].trainer);
  assert.equal(sch.attendance.find(a => a.code === 'C1-AM').percent, 67);
  const l4 = await ops.studentSchedule(db, as('l4'), monday10 - H);
  assert.ok(l4.upcoming.every(u => u.batch === 'C1-PM'));
  await denied(ops.studentSchedule(db, null));
  const mine = await ops.trainerBatches(db, as('t1'));
  assert.deepEqual(mine.map(b => b.code), ['C1-AM']);
  assert.ok(mine[0].members === 3);
  assert.ok((await ops.trainerBatches(db, as('a1'))).length === 4);
  await denied(ops.trainerBatches(db, as('l1')), 403);
  const roster = await ops.batchRoster(db, as('t1'), bOff);
  assert.equal(roster.learners.length, 3); assert.ok(roster.learners.every(l => l.attendance && 'weeksDone' in l));
  await denied(ops.batchRoster(db, as('t2'), bOff), 404);
  await denied(ops.batchRoster(db, as('c1'), bOff), 403);
  const sheet = await ops.attendanceSessionSheet(db, as('t1'), sessions[0].id);
  assert.equal(sheet.learners.length, 3);
  await denied(ops.attendanceSessionSheet(db, as('t2'), sessions[0].id), 404);
});
