import test from 'node:test';
import assert from 'node:assert/strict';
import {loadLib} from './load-ts.mjs';
import {newDb} from './pg-adapter.mjs';

// The private calendar feed: only for learners and trainers, token stored as a hash, cancelled classes kept as CANCELLED, scoped to the person.
const load = await loadLib(['rbac', 'calendar']);
const rbac = await load('rbac'), C = await load('calendar');
const {db, pg} = await newDb();
const H = 3600_000, now = Date.UTC(2026, 9, 21, 6, 0, 0);
const users = {t1: 'trainer', t2: 'trainer', l1: 'learner', l2: 'learner', pa: 'parent', ia: 'institute_admin'};
for (const [id, role] of Object.entries(users)) await db.prepare('INSERT INTO students(id,name,email,phone,place,password_hash,salt,created,role,audience) VALUES(?,?,?,?,?,?,?,?,?,?)').bind(id, 'Name ' + id, id + '@x.in', '9000000000', 'Madurai', 'h', 's', now, role, 'college').run();
await pg.exec(`INSERT INTO courses(id,title,category,summary,duration,fee,weeks) VALUES ('cb','Computer Basics','x','s','6w',0,6);
 INSERT INTO rooms(id,name,kind,capacity) VALUES ('r1','Lab 1','lab',20);
 INSERT INTO batches(id,code,course_id,mode,trainer_id,capacity,starts_on,status,created) VALUES ('b1','CB-1','cb','offline','t1',20,${now},'running',${now}),('b2','CB-2','cb','online','t2',20,${now},'running',${now});
 INSERT INTO enrolments(student_id,course_id,starts,active) VALUES ('l1','cb',${now},1),('l2','cb',${now},1);
 INSERT INTO batch_members(batch_id,student_id,status,joined) VALUES ('b1','l1','active',${now}),('b2','l2','active',${now});
 INSERT INTO batch_sessions(id,batch_id,trainer_id,room_id,starts,ends,topic,status) VALUES ('s1','b1','t1','r1',${now + 2 * H},${now + 3 * H},'Word, tables; "layout"','scheduled');
 INSERT INTO batch_sessions(id,batch_id,trainer_id,starts,ends,topic,status,cancel_reason) VALUES ('s2','b1','t1',${now + 30 * H},${now + 31 * H},'Excel','cancelled','Trainer unwell'),('s3','b2','t2',${now + 4 * H},${now + 5 * H},'Online class','scheduled',NULL);
 INSERT INTO work_items(id,course_id,title,brief,due,created_by,created,updated) VALUES ('w1','cb','Résumé project','Build a one-page résumé and share a link to it.',${now + 48 * H},'t1',${now},${now});`);
const as = id => ({id, role: users[id]});
const denied = (p, status) => assert.rejects(p, e => e instanceof rbac.Denied && (status === undefined || e.status === status));
let tok;

test('only learners and trainers get a feed link; the token is stored as a hash and a new one replaces the old', async () => {
  for (const u of ['pa', 'ia']) await denied(C.rotateCalendarToken(db, as(u), now), 403); await denied(C.rotateCalendarToken(db, null, now), 403);
  assert.equal(await C.hasCalendarToken(db, as('l1')), false);
  tok = (await C.rotateCalendarToken(db, as('l1'), now)).token; assert.match(tok, /^[0-9a-f]{48}$/);
  const stored = (await pg.query("SELECT token_hash FROM calendar_tokens WHERE student_id='l1'")).rows[0].token_hash; assert.notEqual(stored, tok); assert.match(stored, /^[0-9a-f]{64}$/);
  assert.equal(await C.hasCalendarToken(db, as('l1')), true);
  const t2 = (await C.rotateCalendarToken(db, as('l1'), now)).token; assert.notEqual(t2, tok);
  assert.equal(await C.calendarFeed(db, tok, now), null, 'the old link stops working'); tok = t2;
});
test('the learner feed has their own classes (with cancelled ones marked), the deadline for work, and nobody else\'s', async () => {
  const f = await C.calendarFeed(db, tok, now); assert.ok(f.ics.startsWith('BEGIN:VCALENDAR\r\n') && f.ics.endsWith('END:VCALENDAR\r\n'));
  assert.ok(f.ics.includes('UID:class-s1@school.techadivas.com') && f.ics.includes('UID:class-s2@') && f.ics.includes('STATUS:CANCELLED') && f.ics.includes('Cancelled: Trainer unwell'), 'cancelled classes stay as CANCELLED');
  assert.ok(!f.ics.includes('class-s3@'), "another batch's class is not in this feed");
  assert.ok(f.ics.includes('UID:work-w1@') && f.ics.includes('Work due: Résumé project'));
  assert.ok(f.ics.includes('DTSTART:20261021T080000Z') && f.ics.includes('LOCATION:Lab 1'));
  assert.ok(f.ics.includes('SUMMARY:Computer Basics: Word\\, tables\; "layout"'), 'commas and semicolons are escaped');
  for (const line of f.ics.split('\r\n')) assert.ok(Buffer.byteLength(line) <= 75, 'lines are folded at 75 octets: ' + line.length);
});
test('the trainer feed lists the classes they teach; a submitted piece of work leaves the learner feed', async () => {
  const t = (await C.rotateCalendarToken(db, as('t2'), now)).token, f = await C.calendarFeed(db, t, now);
  assert.ok(f.ics.includes('class-s3@') && f.ics.includes('LOCATION:Online') && !f.ics.includes('class-s1@') && !f.ics.includes('work-w1@'));
  await pg.exec(`INSERT INTO work_submissions(id,item_id,student_id,attempt,body,status,created) VALUES ('x','w1','l1',1,'done','submitted',${now})`);
  assert.ok(!(await C.calendarFeed(db, tok, now)).ics.includes('work-w1@'));
});
test('unknown or malformed tokens, revoked links and deactivated accounts get nothing', async () => {
  for (const bad of ['', 'abc', 'z'.repeat(48), '0'.repeat(48)]) assert.equal(await C.calendarFeed(db, bad, now), null);
  await C.revokeCalendarToken(db, as('l1')); assert.equal(await C.calendarFeed(db, tok, now), null); assert.equal(await C.hasCalendarToken(db, as('l1')), false);
  const t = (await C.rotateCalendarToken(db, as('l2'), now)).token; await pg.exec("UPDATE students SET active=0 WHERE id='l2'"); assert.equal(await C.calendarFeed(db, t, now), null);
  const acts = (await pg.query("SELECT action FROM audit WHERE action LIKE 'calendar-%'")).rows.map(r => r.action); assert.ok(acts.includes('calendar-token-rotate') && acts.includes('calendar-token-revoke'));
});
