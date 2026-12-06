import test from 'node:test';
import assert from 'node:assert/strict';
import {loadLib} from './load-ts.mjs';
import {newDb} from './pg-adapter.mjs';

// Online classes with paste-in links: who sets them, when "Join" works, what learners can and cannot see, and Join clicks as a hint for attendance.
const load = await loadLib(['rbac', 'mailer', 'notifications', 'online', 'ops', 'calendar']);
const rbac = await load('rbac'), O = await load('online'), ops = await load('ops'), C = await load('calendar');
const {db, pg} = await newDb();
const MIN = 60_000, H = 60 * MIN, now = Date.UTC(2026, 9, 21, 6, 0, 0);
const users = {t1: 'trainer', t2: 'trainer', ah: 'academic_head', c1: 'counsellor', l1: 'learner', l2: 'learner', l3: 'learner'};
for (const [id, role] of Object.entries(users)) await db.prepare('INSERT INTO students(id,name,email,phone,place,password_hash,salt,created,role,audience) VALUES(?,?,?,?,?,?,?,?,?,?)').bind(id, 'Name ' + id, id + '@x.in', '9000000000', 'Madurai', 'h', 's', now, role, 'college').run();
await pg.exec(`INSERT INTO courses(id,title,category,summary,duration,fee,weeks) VALUES ('cb','Computer Basics','x','s','6w',0,6);
 INSERT INTO batches(id,code,course_id,mode,trainer_id,capacity,starts_on,status,created) VALUES ('b1','CB-ON','cb','online','t1',20,${now},'running',${now}),('b2','CB-OFF','cb','offline','t2',20,${now},'running',${now});
 INSERT INTO enrolments(student_id,course_id,starts,active) VALUES ('l1','cb',${now},1),('l2','cb',${now},1),('l3','cb',${now},1);
 INSERT INTO batch_members(batch_id,student_id,status,joined) VALUES ('b1','l1','active',${now}),('b1','l2','active',${now}),('b2','l3','active',${now});
 INSERT INTO batch_sessions(id,batch_id,trainer_id,starts,ends,topic,status) VALUES ('s1','b1','t1',${now + H},${now + 2 * H},'Excel basics','scheduled'),('s2','b1','t1',${now + 5 * H},${now + 6 * H},'Word','scheduled'),('s3','b2','t2',${now + H},${now + 2 * H},'Hardware','scheduled'),('sh','b1','t1',${now - 3 * H},${now - 2 * H},'Held earlier','held'),('sc','b1','t1',${now + 9 * H},${now + 10 * H},'Cancelled','cancelled');`);
const as = id => ({id, role: users[id]});
const denied = (p, status, re) => assert.rejects(p, e => e instanceof rbac.Denied && (status === undefined || e.status === status) && (!re || re.test(e.message)), 'expected Denied ' + (status ?? ''));
const MEET = 'https://meet.google.com/abc-defg-hij', ZOOM = 'https://us02web.zoom.us/j/123456789?pwd=xyz';

test('links must be https, without credentials; only the batch trainer, academic head and administrators set them', async () => {
  for (const bad of ['http://meet.example/x', 'javascript:alert(1)', 'ftp://x.example', 'not a link', 'https://user:pw@meet.example/x', 'https://' + 'a'.repeat(500) + '.com']) await denied(O.setSessionOnline(db, as('t1'), 's1', {meetingUrl: bad}), 400);
  for (const u of ['l1', 'c1']) await denied(O.setSessionOnline(db, as(u), 's1', {meetingUrl: MEET}), 403);
  await denied(O.setSessionOnline(db, null, 's1', {meetingUrl: MEET}), 403);
  await denied(O.setSessionOnline(db, as('t2'), 's1', {meetingUrl: MEET}), 404);                       // another trainer's class
  await denied(O.setSessionOnline(db, as('t1'), 'nope', {meetingUrl: MEET}), 404); await denied(O.setSessionOnline(db, as('t1'), 'sc', {meetingUrl: MEET}), 409, /cancelled/);
  await denied(O.setSessionOnline(db, as('t1'), 's1', {}), 400); await denied(O.setSessionOnline(db, as('t1'), 's1', {notes: 'x'.repeat(3001)}), 400);
  await O.setSessionOnline(db, as('t1'), 's1', {meetingUrl: MEET});
  assert.equal((await pg.query("SELECT meeting_url FROM batch_sessions WHERE id='s1'")).rows[0].meeting_url, MEET);
  await O.setSessionOnline(db, as('ah'), 's1', {meetingUrl: ZOOM}); assert.match((await pg.query("SELECT meeting_url FROM batch_sessions WHERE id='s1'")).rows[0].meeting_url, /zoom/);
  await O.setSessionOnline(db, as('t1'), 's1', {meetingUrl: MEET});
  await denied(O.setBatchMeeting(db, as('t2'), 'b1', ZOOM), 404); await denied(O.setBatchMeeting(db, as('l1'), 'b1', ZOOM), 403);
  await O.setBatchMeeting(db, as('t1'), 'b1', ZOOM);
  assert.ok((await pg.query("SELECT 1 FROM audit WHERE action='batch-meeting-update'")).rows.length === 1);
});
test('the trainer\'s roster carries the batch link so the page can show it; learners\' schedules do not', async () => {
  assert.equal((await ops.batchRoster(db, as('t1'), 'b1')).batch.default_meeting_url, ZOOM);
});
test('learners are told whether and when they can join, but the link itself never appears in any list', async () => {
  const sched = await ops.studentSchedule(db, as('l1'), now), s1 = sched.upcoming.find(c => c.id === 's1'), s2 = sched.upcoming.find(c => c.id === 's2');
  assert.equal(s1.online, true); assert.equal(s1.has_link, true); assert.equal(s1.join_open, false, 'opens 15 minutes before the class'); assert.equal(s1.join_opens_at, now + H - 15 * MIN);
  assert.equal(s2.has_link, true, 'classes without their own link use the batch link');
  assert.ok(!JSON.stringify(sched).includes('meet.google') && !JSON.stringify(sched).includes('zoom.us'), 'no link in the schedule');
  assert.ok(!JSON.stringify(await ops.myAttendanceDetail(db, as('l1'), now)).includes('meet.google'), 'no link in the attendance view');
  const off = (await ops.studentSchedule(db, as('l3'), now)).upcoming[0]; assert.equal(off.has_link, false); assert.equal(off.join_open, false); assert.equal(off.online, false);
});
test('Join: not before the window, not for other batches or cancelled classes; a learner click is logged, a trainer opening the link is not', async () => {
  await denied(O.joinSession(db, as('l1'), 's1', now), 409, /opens 15 minutes before/);
  await denied(O.joinSession(db, as('l3'), 's1', now + H), 404);                                        // not in this batch
  await denied(O.joinSession(db, as('l1'), 'sc', now + 9 * H), 409, /cancelled/); await denied(O.joinSession(db, null, 's1', now + H), 403); await denied(O.joinSession(db, as('l1'), 'nope', now), 404);
  await denied(O.joinSession(db, as('l1'), 's3', now + H), 404);                                        // a class of another batch
  const j = await O.joinSession(db, as('l1'), 's1', now + H - 10 * MIN); assert.equal(j.url, MEET); assert.equal(j.host, 'meet.google.com');
  await O.joinSession(db, as('l1'), 's1', now + H + 5 * MIN);
  const row = (await pg.query("SELECT first_joined,last_joined,clicks FROM session_joins WHERE session_id='s1' AND student_id='l1'")).rows[0];
  assert.deepEqual([Number(row.first_joined), Number(row.last_joined), Number(row.clicks)], [now + H - 10 * MIN, now + H + 5 * MIN, 2]);
  await denied(O.joinSession(db, as('l1'), 's1', now + 2 * H + 31 * MIN), 409, /ended/);
  const t = await O.joinSession(db, as('t1'), 's1', now); assert.equal(t.url, MEET, 'the trainer can open the link early'); await denied(O.joinSession(db, as('t2'), 's1', now), 404);
  assert.equal(Number((await pg.query("SELECT count(*)::int n FROM session_joins WHERE student_id='t1'")).rows[0].n), 0, 'staff openings are not logged as joins');
  await pg.exec("UPDATE batch_sessions SET meeting_url=NULL WHERE id='s1'"); await pg.exec("UPDATE batches SET default_meeting_url=NULL WHERE id='b1'");
  await denied(O.joinSession(db, as('l2'), 's1', now + H), 409, /not added the meeting link/);
  await O.setBatchMeeting(db, as('ah'), 'b1', ZOOM); assert.match((await O.joinSession(db, as('l2'), 's1', now + H)).url, /zoom/);
});
test('the trainer\'s attendance sheet shows who clicked Join, and that is only a hint: nothing is marked automatically', async () => {
  const sheet = await ops.attendanceSessionSheet(db, as('t1'), 's1'), by = Object.fromEntries(sheet.learners.map(l => [l.student_id, l]));
  assert.equal(by.l1.joined_at, now + H - 10 * MIN); assert.equal(by.l1.clicks, 2); assert.equal(by.l2.joined_at > 0, true); assert.equal(by.l1.status, null, 'no mark was made for them');
  assert.equal(Number((await pg.query("SELECT count(*)::int n FROM attendance WHERE session_id='s1'")).rows[0].n), 0);
  await denied(ops.attendanceSessionSheet(db, as('t2'), 's1'), 404);
});
test('recording and notes: set by the trainer, shown to the batch for held classes, and removable', async () => {
  await O.setSessionOnline(db, as('t1'), 'sh', {recordingUrl: 'https://drive.google.com/file/d/xyz/view', notes: 'Homework: finish the Excel sheet.'});
  const l1 = (await ops.myAttendanceDetail(db, as('l1'), now)).classes.find(c => c.id === 'sh'); assert.equal(l1.recording_url, 'https://drive.google.com/file/d/xyz/view'); assert.match(l1.class_notes, /Homework/);
  assert.equal((await ops.myAttendanceDetail(db, as('l3'), now)).classes.some(c => c.id === 'sh'), false, 'another batch never sees it');
  const staff = (await ops.batchSessions(db, as('t1'), 'b1')).find(s => s.id === 'sh'); assert.match(staff.recording_url, /drive/);
  await denied(O.setSessionOnline(db, as('t1'), 'sh', {recordingUrl: 'http://insecure.example/v'}), 400);
  await O.setSessionOnline(db, as('t1'), 'sh', {recordingUrl: '', notes: ''}); const c = (await pg.query("SELECT recording_url,class_notes FROM batch_sessions WHERE id='sh'")).rows[0]; assert.deepEqual([c.recording_url, c.class_notes], [null, null]);
});
test('the private calendar feed carries the meeting link for online classes (the feed link itself is the secret)', async () => {
  const {token} = await C.rotateCalendarToken(db, as('l1'), now), f = await C.calendarFeed(db, token, now);
  assert.ok(f.ics.includes('URL:https://us02web.zoom.us/j/123456789?pwd=xyz'), 'online class has the link'); 
  const t3 = (await C.calendarFeed(db, (await C.rotateCalendarToken(db, as('l3'), now)).token, now)).ics; assert.ok(!t3.includes('URL:'), 'offline classes have none');
});
