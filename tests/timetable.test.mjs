import test from 'node:test';
import assert from 'node:assert/strict';
import {loadLib} from './load-ts.mjs';
import {newDb} from './pg-adapter.mjs';

const load = await loadLib(['rbac', 'mailer', 'notifications', 'grading', 'course-content', 'quiz', 'ops', 'learning', 'timetable']);
const rbac = await load('rbac'), T = await load('timetable'), ops = await load('ops');
const {db, pg} = await newDb();
const denied = (p, status) => assert.rejects(p, e => e instanceof rbac.Denied && (status === undefined || e.status === status));
const users = {ad: 'institute_admin', ah: 'academic_head', t1: 'trainer', t2: 'trainer', l1: 'learner', l2: 'learner', c1: 'counsellor'};
for (const [id, role] of Object.entries(users)) await db.prepare('INSERT INTO students(id,name,email,phone,place,password_hash,salt,created,role) VALUES(?,?,?,?,?,?,?,?,?)').bind(id, 'Name ' + id, id + '@x.test', '9' + id.length, 'p', 'h', 's', 1, role).run();
await pg.exec("INSERT INTO courses(id,title,category,summary,duration,fee,weeks) VALUES ('computer-basics','Computer Basics','x','s','6w',0,6)");
await pg.exec("INSERT INTO rooms(id,name,kind,capacity) VALUES ('r1','Lab 1','lab',20),('r2','Lab 2','lab',20),('small','Tiny','classroom',5)");
const NOW = Date.parse('2030-01-01T03:30:00Z');                       // 09:00 IST, Tuesday 1 Jan 2030
await pg.exec(`INSERT INTO batches(id,code,course_id,mode,trainer_id,capacity,starts_on,created) VALUES ('b1','B1','computer-basics','offline','t1',15,${NOW},1),('b2','B2','computer-basics','offline','t2',15,${NOW},1),('bo','BO','computer-basics','online','t1',15,${NOW},1),('bn','BN','computer-basics','online',NULL,15,${NOW},1)`);
await pg.exec(`INSERT INTO batches(id,code,course_id,mode,trainer_id,capacity,starts_on,created) VALUES ('b3','B3','computer-basics','offline','t2',10,${NOW},1)`);
await pg.exec("INSERT INTO batch_members(batch_id,student_id,joined,status) VALUES ('b1','l1',1,'active'),('b1','l2',1,'withdrawn')");
const as = id => ({id, role: users[id]});
const MWF = [1, 3, 5];
const pat = (o = {}) => ({weekdays: MWF, startMinute: 18 * 60, durationMinutes: 120, roomId: 'r1', topic: 'Evening class', from: '2030-01-07', to: '2030-02-03', ...o});    // Mon 7 Jan .. Sun 3 Feb
const rows = async (where = '1=1') => (await pg.query(`SELECT * FROM batch_sessions WHERE ${where} ORDER BY starts`)).rows;
let rule;

test('expansion: weekdays, India time, date range and holidays', async () => {
  const occ = T.expand({weekdays: MWF, startMinute: 1080, durationMinutes: 120, from: '2030-01-07', to: '2030-01-13'});
  assert.deepEqual(occ.map(o => o.date), ['2030-01-07', '2030-01-09', '2030-01-11']);
  assert.equal(occ[0].starts, Date.parse('2030-01-07T18:00:00+05:30'));
  assert.equal(occ[0].ends - occ[0].starts, 2 * 3600_000);
  assert.equal(T.expand({weekdays: [7], startMinute: 0, durationMinutes: 60, from: '2030-01-06', to: '2030-01-06'}).length, 1, 'Sunday is 7');
  assert.equal(ops.istDay(occ[0].starts), '2030-01-07', 'a late-evening start is still the same India date');
});

test('only staff with batches.manage can build timetables; input is validated', async () => {
  for (const u of ['t1', 'l1', 'c1']) { await denied(T.previewTimetable(db, as(u), 'b1', pat(), NOW), 403); await denied(T.createTimetable(db, as(u), 'b1', pat(), {}, NOW), 403); }
  await denied(T.createTimetable(db, null, 'b1', pat(), {}, NOW), 403);
  for (const bad of [{weekdays: []}, {weekdays: [8]}, {startMinute: 1500}, {durationMinutes: 5}, {durationMinutes: 900}, {from: '2029-12-31'}, {to: '2030-01-01', from: '2030-01-07'}, {to: '2031-06-01'}, {from: '2030-02-30'}, {roomId: null}, {roomId: 'small'}, {weekdays: [1], to: '2030-01-08', from: '2030-01-08', startMinute: 600}.weekdays && {from: '2030-01-08', to: '2030-01-08', weekdays: [4]}]) await denied(T.previewTimetable(db, as('ah'), 'b1', pat(bad), NOW), bad.roomId === 'small' ? 409 : 400);
  await denied(T.previewTimetable(db, as('ah'), 'bn', pat({roomId: null}), NOW), 409);       // no trainer assigned
  await denied(T.previewTimetable(db, as('ah'), 'nope', pat(), NOW), 404);
});

test('preview writes nothing; create makes one class per date and skips holidays', async () => {
  await pg.exec("INSERT INTO holidays(day,name,created) VALUES ('2030-01-14','Pongal',1)");
  const pv = await T.previewTimetable(db, as('ah'), 'b1', pat(), NOW);
  assert.equal(pv.classes.length, 11); assert.deepEqual(pv.skippedHolidays, ['2030-01-14']); assert.deepEqual(pv.conflicts, []);
  assert.equal((await rows()).length, 0, 'preview creates nothing');
  const r = await T.createTimetable(db, as('ah'), 'b1', pat(), {}, NOW);
  rule = r.ruleId; assert.equal(r.created, 11); assert.deepEqual(r.skippedHolidays, ['2030-01-14']);
  const cs = await rows(); assert.equal(cs.length, 11);
  assert.ok(cs.every(c => c.trainer_id === 't1' && c.room_id === 'r1' && c.rule_id === rule && c.status === 'scheduled' && Number(c.modified) === 0));
  assert.ok(!cs.some(c => c.series_date === '2030-01-14'));
  assert.equal((await T.listTimetables(db, as('ah'), 'b1'))[0].classes, 11);
  await assert.rejects(pg.exec(`INSERT INTO batch_sessions(id,batch_id,trainer_id,room_id,starts,ends,rule_id,series_date) VALUES ('dup','b2','t2','r2',1,2,'${rule}','2030-01-07')`), /one_class_per_rule_date/);
});

test('notifications go to the trainer and active members only', async () => {
  const who = (await pg.query("SELECT user_id FROM notifications WHERE kind='timetable.changed'")).rows.map(r => r.user_id).sort();
  assert.deepEqual(who, ['l1', 't1']);
});

test('clashes are reported by date and block everything unless skipping is chosen', async () => {
  const pv = await T.previewTimetable(db, as('ah'), 'b2', pat({roomId: 'r1'}), NOW);            // same room, different trainer
  assert.equal(pv.conflicts.length, 11); assert.ok(pv.conflicts.every(c => c.kind === 'room'));
  const e = await T.createTimetable(db, as('ah'), 'b2', pat({roomId: 'r1'}), {}, NOW).catch(x => x);
  assert.equal(e.status, 409); assert.equal(e.conflicts.length, 11);
  assert.equal((await rows("batch_id='b2'")).length, 0, 'nothing was created');
  const half = await T.createTimetable(db, as('ah'), 'b2', pat({roomId: 'r2', startMinute: 18 * 60 + 60}), {}, NOW);   // other room: no clash
  assert.equal(half.created, 11);
  await denied(T.createTimetable(db, as('ah'), 'bo', pat({roomId: null, startMinute: 18 * 60 + 30}), {}, NOW), 409);     // online batch, SAME trainer t1 overlaps B1 classes
  const part = await T.createTimetable(db, as('ah'), 'bo', pat({roomId: null, weekdays: [1, 2], startMinute: 18 * 60 + 30}), {skipConflicts: true}, NOW);
  assert.ok(part.created > 0 && part.skippedConflicts.length > 0, 'clashing Mondays skipped, Tuesdays created');
  assert.ok((await rows("batch_id='bo'")).every(c => ops.istDay(Number(c.starts)) && new Date(Number(c.starts) + 19_800_000).getUTCDay() === 2));
});

test('single-class edits are protected from later pattern changes', async () => {
  const cs = await rows(`rule_id='${rule}'`);
  const edited = cs.find(c => c.series_date === '2030-01-21');
  await ops.cancelSession(db, as('ah'), edited.id, 'Trainer unwell');
  const moved = cs.find(c => c.series_date === '2030-01-23');
  await ops.rescheduleSession(db, as('ah'), moved.id, Number(moved.starts) + 3600_000, Number(moved.ends) + 3600_000);
  const held = cs.find(c => c.series_date === '2030-01-25');
  await pg.exec(`INSERT INTO attendance(session_id,student_id,status,marked_by,marked_at) VALUES ('${held.id}','l1','present','t1',1)`);
  assert.equal(Number((await rows(`id='${moved.id}'`))[0].modified), 1);
});

test('changing the pattern from a date replaces only plain future classes', async () => {
  await denied(T.changeTimetable(db, as('ah'), rule, '2030-01-01', pat(), {}, NOW + 40 * 86400_000), 400);
  await denied(T.changeTimetable(db, as('ah'), rule, '2029-12-01', {...pat()}, {}, NOW), 400);   // before the timetable starts
  await denied(T.changeTimetable(db, as('t1'), rule, '2030-01-21', pat(), {}, NOW), 403);
  const r = await T.changeTimetable(db, as('ah'), rule, '2030-01-21', {weekdays: [2, 4], startMinute: 17 * 60, durationMinutes: 90, roomId: 'r1', topic: 'New slot'}, {}, NOW);
  assert.deepEqual(r.keptEditedClasses.sort(), ['2030-01-21', '2030-01-23', '2030-01-25'], 'cancelled, moved and attended classes are kept');
  const old = await rows(`rule_id='${rule}'`);
  assert.ok(old.every(c => c.series_date < '2030-01-21' || ['2030-01-21', '2030-01-23', '2030-01-25'].includes(c.series_date)), 'no plain old class remains after the change date');
  assert.ok(old.filter(c => c.series_date < '2030-01-21').length >= 5, 'earlier classes untouched');
  const fresh = await rows(`rule_id='${r.ruleId}'`);
  assert.ok(fresh.length > 0 && fresh.every(c => c.series_date >= '2030-01-21' && [2, 4].includes(new Date(Number(c.starts) + 19_800_000).getUTCDay())));
  assert.equal((await T.listTimetables(db, as('ah'), 'b1')).find(x => x.id === rule).status, 'superseded');
  assert.equal(Number((await pg.query("SELECT count(*)::int AS n FROM attendance")).rows[0].n), 1, 'attendance untouched');
  rule = r.ruleId;
});

test('a change that would clash fails as a whole and leaves the old timetable intact', async () => {
  const before = (await rows(`rule_id='${rule}'`)).length;
  await denied(T.changeTimetable(db, as('ah'), rule, '2030-01-29', {weekdays: [1, 3, 5], startMinute: 18 * 60 + 60, durationMinutes: 60, roomId: 'r2'}, {}, NOW), 409);   // B2 uses r2 at that time
  assert.equal((await rows(`rule_id='${rule}'`)).length, before);
  assert.equal((await T.listTimetables(db, as('ah'), 'b1')).find(x => x.id === rule).status, 'active');
});

test('ending a timetable removes only future plain classes', async () => {
  const r = await T.endTimetable(db, as('ah'), rule, '2030-01-29', NOW);
  assert.ok(r.removed >= 1);
  assert.ok((await rows(`rule_id='${rule}'`)).every(c => c.series_date < '2030-01-29'));
  await denied(T.endTimetable(db, as('ah'), rule, '2030-01-29', NOW), 404);                  // already ended
  await denied(T.endTimetable(db, as('ah'), 'nope', '2030-01-29', NOW), 404);
});

test('classes that later fall on a new holiday are listed for staff', async () => {
  await pg.exec("INSERT INTO holidays(day,name,created) VALUES ('2030-01-16','Added later',1)");
  const h = await T.holidayConflicts(db, as('ah'), NOW);
  assert.ok(h.some(x => x.day === '2030-01-16') && h.every(x => x.day === '2030-01-16' || x.day === '2030-01-14'));
  await denied(T.holidayConflicts(db, as('t1'), NOW), 403);
});

test('classes that have already started today are never removed', async () => {
  const r = await T.createTimetable(db, as('ah'), 'b3', pat({weekdays: [4], startMinute: 10 * 60, roomId: 'r1', from: '2030-01-10', to: '2030-01-31'}), {}, NOW);   // Thursdays 10:00 IST
  assert.equal(r.created, 4);
  const later = Date.parse('2030-01-17T11:00:00+05:30');                                   // 11:00 IST on the second Thursday: its 10:00 class has begun
  const e = await T.endTimetable(db, as('ah'), r.ruleId, '2030-01-17', later);
  assert.equal(e.removed, 2, 'only the two later Thursdays are removed');
  assert.deepEqual((await rows(`rule_id='${r.ruleId}'`)).map(c => c.series_date), ['2030-01-10', '2030-01-17']);
});
