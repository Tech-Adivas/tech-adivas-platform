import test from 'node:test';
import assert from 'node:assert/strict';
import {loadLib} from './load-ts.mjs';
import {newDb} from './pg-adapter.mjs';

const load = await loadLib(['rbac', 'mailer', 'notifications', 'ops', 'exports', 'announcements', 'tutor', 'ai-usage']);
const rbac = await load('rbac'), ops = await load('ops'), ex = await load('exports'), ann = await load('announcements'), tutor = await load('tutor'), ai = await load('ai-usage');
const {db, pg} = await newDb();
const now = Date.now(), H = 3600_000, DAY = 24 * H;
const users = {a1: 'admin', ah: 'academic_head', t1: 'trainer', t2: 'trainer', l1: 'learner', l2: 'learner', l3: 'learner'};
for (const [id, role] of Object.entries(users)) await db.prepare('INSERT INTO students(id,name,email,phone,place,password_hash,salt,created,role) VALUES(?,?,?,?,?,?,?,?,?)').bind(id, 'Name ' + id, id + '@x.in', '9000000000', 'Madurai', 'h', 's', now, role).run();
await pg.exec("INSERT INTO courses(id,title,category,summary,duration,fee,weeks) VALUES ('c1','Course One','x','s','8w',0,8),('c2','Course Two','x','s','8w',0,8)");
const as = id => ({id, role: users[id]});
const denied = (p, status) => assert.rejects(p, e => e instanceof rbac.Denied && (status === undefined || e.status === status));
const bId = (await ops.createBatch(db, as('a1'), {code: 'B1', courseId: 'c1', mode: 'online', trainerId: 't1', capacity: 5, startsOn: now - 30 * DAY})).id;
await db.prepare("UPDATE batches SET status='running' WHERE id=?").bind(bId).run();
for (const l of ['l1', 'l2', 'l3']) await ops.addMember(db, as('a1'), bId, l);
const mkSession = async (id, starts, status = 'scheduled', batch = bId) => db.prepare('INSERT INTO batch_sessions(id,batch_id,trainer_id,starts,ends,topic,status) VALUES(?,?,?,?,?,?,?)').bind(id, batch, 't1', starts, starts + 2 * H, 'T', status).run();
const mark = (sid, l, st) => db.prepare('INSERT INTO attendance(session_id,student_id,status,marked_by,marked_at) VALUES(?,?,?,?,?)').bind(sid, l, st, 't1', now).run();

test('attendance export: no withdrawn learners, no future or cancelled classes labelled not marked', async () => {
  await mkSession('h1', now - 5 * DAY, 'held'); await mkSession('f1', now + 5 * DAY); await mkSession('x1', now - 3 * DAY, 'cancelled');
  await mark('h1', 'l1', 'present'); await mark('h1', 'l2', 'absent');
  await ops.removeMember(db, as('a1'), bId, 'l3');   // withdrawn
  const {csv} = await ex.exportAttendance(db, as('a1'), bId);
  assert.ok(csv.includes('Name l1') && csv.includes('Name l2'));
  assert.ok(!csv.includes('Name l3'), 'withdrawn learner not listed');
  assert.ok(!/not marked/.test(csv), 'nothing is "not marked"');
  assert.equal(csv.trim().split('\r\n').length, 3);   // header + 2 rows (future and cancelled classes are absent)
});

test('attendance board: counts only active members, shows older count, hides finished batches; roster has no N+1 shape change', async () => {
  const b = await ops.attendanceBoard(db, as('a1'), now);
  const h1 = b.toMark.find(c => c.id === 'h1');
  assert.equal(h1, undefined, 'l1 and l2 marked and l3 withdrawn: class is complete');
  await mkSession('h2', now - 2 * DAY, 'held'); await mark('h2', 'l3', 'present');   // a mark for a withdrawn learner must not count
  const b2 = await ops.attendanceBoard(db, as('a1'), now);
  assert.ok(b2.toMark.some(c => c.id === 'h2'), 'unmarked active learners keep the class waiting');
  await mkSession('old1', now - 70 * DAY, 'scheduled');
  const b3 = await ops.attendanceBoard(db, as('a1'), now);
  assert.equal(b3.olderUnmarked, 1); assert.ok(!b3.toMark.some(c => c.id === 'old1'));
  assert.ok(b3.batches[0].low.length >= 0 && b3.batches[0].members === 2);
  await db.prepare("UPDATE batches SET status='completed' WHERE id=?").bind(bId).run();
  assert.equal((await ops.attendanceBoard(db, as('a1'), now)).batches.length, 0, 'completed batches are not listed by default');
  assert.equal((await ops.attendanceBoard(db, as('a1'), now, {includeFinished: true})).batches.length, 1);
  const r = await ops.batchRoster(db, as('a1'), bId);
  assert.equal(r.learners.length, 2); assert.equal(r.learners[0].attendance.present, 1);
  await db.prepare("UPDATE batches SET status='running' WHERE id=?").bind(bId).run();
});

test('trainer batch order and cancelling a batch cancels future scheduled classes only', async () => {
  const c = (await ops.createBatch(db, as('a1'), {code: 'A0', courseId: 'c2', mode: 'online', trainerId: 't1', capacity: 5, startsOn: now})).id;
  await db.prepare("UPDATE batches SET status='cancelled' WHERE id=?").bind(c).run();
  const list = await ops.trainerBatches(db, as('t1'));
  assert.equal(list[0].code, 'B1'); assert.equal(list.at(-1).code, 'A0');
  const d = (await ops.createBatch(db, as('a1'), {code: 'D1', courseId: 'c2', mode: 'online', trainerId: 't2', capacity: 5, startsOn: now})).id;
  await mkSession('df', now + 4 * DAY, 'scheduled', d); await db.prepare("UPDATE batch_sessions SET trainer_id='t2' WHERE id='df'").run();
  await mkSession('dh', now - 4 * DAY, 'held', d); await db.prepare("UPDATE batch_sessions SET trainer_id='t2' WHERE id='dh'").run();
  const res = await ops.setBatchStatus(db, as('a1'), d, 'cancelled');
  assert.equal(res.cancelledClasses, 1);
  assert.equal((await db.prepare("SELECT status FROM batch_sessions WHERE id='df'").first()).status, 'cancelled');
  assert.equal((await db.prepare("SELECT status FROM batch_sessions WHERE id='dh'").first()).status, 'held');
  const a = await db.prepare("SELECT detail FROM audit WHERE action='batch-status' AND resource=?").bind(d + ':cancelled').first();
  assert.equal(a.detail.cancelledClasses, 1); assert.equal(a.detail.from, 'planned');
  const t2 = await ops.trainerBatches(db, as('t2'));
  assert.equal(t2[0].next_session, null);
});

test('reschedule: past, closed batch, holiday override, clash day, notifications; cancel stores a reason', async () => {
  const start = now + 10 * DAY, id = 'rs1';
  await mkSession(id, start, 'scheduled'); await mkSession('rs2', start + 20 * H, 'scheduled');
  await denied(ops.rescheduleSession(db, as('a1'), id, now - H, now + H, false, now), 400);
  await denied(ops.rescheduleSession(db, as('a1'), id, start + 20 * H, start + 22 * H, false, now), 409);   // trainer clash with rs2
  const day = new Date(start + 3 * DAY + 19_800_000).toISOString().slice(0, 10);
  await db.prepare("INSERT INTO holidays(day,name,created) VALUES(?,?,?)").bind(day, 'Fest', now).run();
  const t = start + 3 * DAY;
  await denied(ops.rescheduleSession(db, as('a1'), id, t, t + 2 * H, false, now), 409);
  await ops.rescheduleSession(db, as('a1'), id, t, t + 2 * H, true, now);
  const n = await db.prepare("SELECT count(*)::int AS n FROM notifications WHERE kind='class.rescheduled'").first();
  assert.equal(n.n, 3, 'two active learners and the trainer were told');
  await ops.cancelSession(db, as('a1'), 'rs2', 'Trainer unwell');
  const row = await db.prepare("SELECT cancel_reason,cancelled_by FROM batch_sessions WHERE id='rs2'").first();
  assert.equal(row.cancel_reason, 'Trainer unwell'); assert.equal(row.cancelled_by, 'a1');
  const sch = await ops.studentSchedule(db, as('l1'), now);
  assert.ok(sch.cancelled.some(c => c.cancel_reason === 'Trainer unwell'));
  await db.prepare("UPDATE batches SET status='completed' WHERE id=?").bind(bId).run();
  await denied(ops.rescheduleSession(db, as('a1'), id, t + DAY, t + DAY + 2 * H, true, now), 409);
  await db.prepare("UPDATE batches SET status='running' WHERE id=?").bind(bId).run();
});

test('announcements: removal retracts notifications; completed batches refused', async () => {
  const r = await ann.postAnnouncement(db, as('t1'), {batchId: bId, title: 'Hello class', body: 'Bring laptops'});
  assert.equal(r.notified, 2);
  assert.equal((await db.prepare("SELECT count(*)::int AS n FROM notifications WHERE dedupe_key=?").bind('announcement:' + r.id).first()).n, 2);
  const out = await ann.removeAnnouncement(db, as('t1'), r.id);
  assert.equal(out.retracted, 2);
  assert.equal((await db.prepare("SELECT count(*)::int AS n FROM notifications WHERE dedupe_key=?").bind('announcement:' + r.id).first()).n, 0);
  await db.prepare("UPDATE batches SET status='completed' WHERE id=?").bind(bId).run();
  await denied(ann.postAnnouncement(db, as('a1'), {batchId: bId, title: 'Late news', body: 'x'}), 409);
  await db.prepare("UPDATE batches SET status='running' WHERE id=?").bind(bId).run();
});

test('tutor reports: trainers see only their courses, approvers all, note stored; AI usage open to academic head', async () => {
  await pg.exec("INSERT INTO teaching(staff_id,course_id) VALUES ('t1','c1') ON CONFLICT DO NOTHING"); await pg.exec("DELETE FROM teaching WHERE staff_id='t1' AND course_id='c2'");
  for (const [i, c] of [['m1', 'c1'], ['m2', 'c2']]) await db.prepare('INSERT INTO tutor_reports(id,message_id,user_id,course_id,question,answer,reason,created) VALUES(?,?,?,?,?,?,?,?)').bind('r' + i, i, 'l1', c, 'q', 'a', 'wrong answer', now).run();
  assert.deepEqual((await tutor.listReports(db, as('t1'))).map(r => r.course_id), ['c1']);
  assert.equal((await tutor.listReports(db, as('ah'))).length, 2);
  assert.equal((await tutor.reportsPage(db, as('ah'), {course: 'c2'})).total, 1);
  await denied(tutor.listReports(db, as('l1')), 403);
  await denied(tutor.resolveReport(db, as('t1'), 'rm2', 'x'), 404);   // not their course
  await tutor.resolveReport(db, as('t1'), 'rm1', 'Fixed lesson 2');
  assert.equal((await db.prepare("SELECT resolution_note FROM tutor_reports WHERE id='rm1'").first()).resolution_note, 'Fixed lesson 2');
  assert.ok((await ai.usageReport(db, as('ah'))).budget > 0);
  await denied(ai.usageReport(db, as('t1')), 403);
});
