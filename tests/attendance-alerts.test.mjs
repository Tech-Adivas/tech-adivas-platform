import test from 'node:test';
import assert from 'node:assert/strict';
import {loadLib} from './load-ts.mjs';
import {newDb} from './pg-adapter.mjs';

const load = await loadLib(['rbac', 'mailer', 'notifications', 'ops', 'online']);
const rbac = await load('rbac'), ops = await load('ops');
const {db, pg} = await newDb();
const H = 36e5, NOW = Date.UTC(2031, 5, 1, 6, 0), START = NOW - 30 * 864e5;
const denied = (p, status) => assert.rejects(p, e => e instanceof rbac.Denied && (status === undefined || e.status === status));
for (const [id, role] of [['a1', 'admin'], ['t1', 'trainer'], ['l1', 'learner'], ['l2', 'learner'], ['p1', 'parent']]) await db.prepare('INSERT INTO students(id,name,email,phone,place,password_hash,salt,created,role,audience) VALUES(?,?,?,?,?,?,?,?,?,?)').bind(id, 'Name ' + id, id + '@x.test', '9' + id.length, 'x', 'h', 's', 1, role, 'college').run();
await pg.exec("INSERT INTO courses(id,title,category,summary,duration,fee,weeks) VALUES ('c1','Course One','x','s','6w',0,6)");
const as = id => ({id, role: {a1: 'admin', t1: 'trainer', l1: 'learner'}[id]});
const bid = (await ops.createBatch(db, as('a1'), {code: 'C1-ON', courseId: 'c1', mode: 'online', trainerId: 't1', capacity: 10, startsOn: START})).id;
for (const l of ['l1', 'l2']) await ops.addMember(db, as('a1'), bid, l);
await pg.exec("INSERT INTO guardianships(id,guardian_id,student_id,relationship,learner_consent,consent_note,verified_by,verified_at,created) VALUES ('g1','p1','l1','mother',1,'',  'a1',1,1)");
const mk = async n => (await ops.scheduleSession(db, as('a1'), {batchId: bid, starts: NOW - (10 - n) * 24 * H, ends: NOW - (10 - n) * 24 * H + 2 * H, topic: 'Class ' + n})).id;
const sess = []; for (let n = 1; n <= 6; n++) sess.push(await mk(n));
const mark = (i, entries, reason) => ops.markAttendance(db, as('a1'), sess[i], entries, NOW, reason);
const alerts = async uid => (await pg.query("SELECT body FROM notifications WHERE user_id=$1 AND kind='attendance.low'", [uid])).rows;

test('no alert while attendance stays at or above 75%, or before enough classes have been held', async () => {
  await mark(0, [{studentId: 'l1', status: 'absent'}, {studentId: 'l2', status: 'present'}]);   // 0% but only one class
  await mark(1, [{studentId: 'l1', status: 'present'}, {studentId: 'l2', status: 'present'}]);
  await mark(2, [{studentId: 'l1', status: 'present'}, {studentId: 'l2', status: 'present'}]);   // l1 is at 2/3 = 67% on the third class but was already low
  assert.equal((await alerts('l2')).length, 0);
});

test('an alert goes to the learner, the parent, the trainer and staff when a learner drops below 75%, once', async () => {
  await mark(3, [{studentId: 'l1', status: 'present'}, {studentId: 'l2', status: 'present'}]);   // l1 3/4 = 75%
  await mark(4, [{studentId: 'l1', status: 'present'}, {studentId: 'l2', status: 'absent'}]);    // l2 4/5 = 80%
  assert.equal((await alerts('l2')).length, 0);
  await mark(5, [{studentId: 'l1', status: 'present'}, {studentId: 'l2', status: 'absent'}]);    // l2 4/6 = 67%: crosses below
  for (const u of ['l2', 't1', 'a1']) assert.equal((await alerts(u)).length, 1, u);
  assert.match((await alerts('l2'))[0].body, /67%/);
  assert.equal((await alerts('l1')).length, 0);
  assert.equal((await alerts('p1')).length, 0);                                                    // l1's parent is not told about l2
});

test('a learner who stays low is not alerted again; the parent is told when their child drops', async () => {
  const extra = await ops.scheduleSession(db, as('a1'), {batchId: bid, starts: NOW - 2 * H, ends: NOW - H, topic: 'Extra'});
  await ops.markAttendance(db, as('a1'), extra.id, [{studentId: 'l2', status: 'absent'}, {studentId: 'l1', status: 'absent'}], NOW);
  assert.equal((await alerts('l2')).length, 1);                                                    // already low: no second alert
  assert.equal((await alerts('l1')).length, 1);                                                    // l1 was 5/6 = 83% and is now 5/7 = 71%: crosses below
  assert.equal((await alerts('p1')).length, 1);                                                    // and l1's parent is told
});

test('arrival and departure times are optional, kept with the mark, validated and cleared for absences', async () => {
  const s = (await pg.query('SELECT starts,ends FROM batch_sessions WHERE id=$1', [sess[0]])).rows[0], st = Number(s.starts);
  await denied(ops.markAttendance(db, as('a1'), sess[0], [{studentId: 'l1', status: 'present', timeIn: st + 10 * 60_000, timeOut: st + 5 * 60_000}], NOW, 'fix the times please'), 400);
  await denied(ops.markAttendance(db, as('a1'), sess[0], [{studentId: 'l1', status: 'present', timeIn: st - 9 * H}], NOW, 'fix the times please'), 400);
  await ops.markAttendance(db, as('a1'), sess[0], [{studentId: 'l1', status: 'late', timeIn: st + 15 * 60_000, timeOut: st + 100 * 60_000}], NOW, 'the learner was present, late');
  let sheet = await ops.attendanceSessionSheet(db, as('t1'), sess[0]), row = sheet.learners.find(l => l.student_id === 'l1');
  assert.equal(row.time_in, st + 15 * 60_000); assert.equal(row.time_out, st + 100 * 60_000);
  assert.equal(ops.minutesAttended(st, Number(s.ends), row.time_in, row.time_out), 85);
  await ops.markAttendance(db, as('a1'), sess[0], [{studentId: 'l1', status: 'late'}], NOW);   // times not mentioned: kept
  row = (await ops.attendanceSessionSheet(db, as('t1'), sess[0])).learners.find(l => l.student_id === 'l1'); assert.equal(row.time_in, st + 15 * 60_000);
  await ops.markAttendance(db, as('a1'), sess[0], [{studentId: 'l1', status: 'absent'}], NOW, 'marked in error, was absent');
  row = (await ops.attendanceSessionSheet(db, as('t1'), sess[0])).learners.find(l => l.student_id === 'l1'); assert.equal(row.time_in, null); assert.equal(row.time_out, null);
  assert.equal(ops.minutesAttended(1, 2, null, 5), null);
});

test('trainers always see the Take attendance button; a class that is too far ahead shows when marking opens', async () => {
  const {readFileSync} = await import('node:fs');
  const page = readFileSync('app/trainer/batch/[id]/page.tsx', 'utf8');
  assert.match(page, /<span className="att-soon"><button type="button" disabled[^>]*>Take attendance<\/button>/);
  assert.match(page, /Opens at \{fmtDateTime\(s\.starts - 6 \* 3600_000\)\}/);
  assert.match(readFileSync('app/attendance-board.tsx', 'utf8'), /Marking opens \{fmtDateTime\(c\.starts - 6 \* 3600_000\)\}/);
});
