import test from 'node:test';
import assert from 'node:assert/strict';
import {loadLib} from './load-ts.mjs';
import {newDb} from './pg-adapter.mjs';

// Editing and deleting batches, room types (classroom / lab / both) and hybrid batches.
const load = await loadLib(['rbac', 'ops']);
const rbac = await load('rbac'), ops = await load('ops');
const {db, pg} = await newDb();
const now = Date.now(), H = 3600_000;
const users = {sa: 'super_admin', ia: 'institute_admin', ah: 'academic_head', t1: 'trainer', t2: 'trainer', l1: 'learner', l2: 'learner'};
for (const [id, role] of Object.entries(users)) await db.prepare('INSERT INTO students(id,name,email,phone,place,password_hash,salt,created,role) VALUES(?,?,?,?,?,?,?,?,?)').bind(id, 'Name ' + id, id + '@x.in', '9000000000', 'Madurai', 'h', 's', now, role).run();
await pg.exec("INSERT INTO courses(id,title,category,summary,duration,fee,weeks) VALUES ('c1','Course One','x','s','8w',0,8),('c2','Course Two','x','s','8w',0,8)");
const as = id => ({id, role: users[id]});
const denied = (p, status, re) => assert.rejects(p, e => e instanceof rbac.Denied && (status === undefined || e.status === status) && (!re || re.test(e.message)), 'expected Denied ' + (status ?? ''));
const monday10 = Date.UTC(2031, 0, 6, 4, 30);
const base = {code: 'B-ONE', courseId: 'c1', mode: 'offline', trainerId: 't1', capacity: 10, startsOn: monday10};
const row = async id => (await pg.query('SELECT * FROM batches WHERE id=$1', [id])).rows[0];

let both, lab, b1, b2;
test('rooms: "both" is a room type; rooms can be edited and taken out of use', async () => {
  both = (await ops.createRoom(db, as('sa'), {name: 'Hall', kind: 'both', capacity: 30})).id;
  lab = (await ops.createRoom(db, as('sa'), {name: 'Lab', kind: 'lab', capacity: 12})).id;
  await denied(ops.createRoom(db, as('sa'), {name: 'Odd', kind: 'garage', capacity: 5}), 400);
  await ops.updateRoom(db, as('ah'), {id: lab, name: 'Lab A', kind: 'both', capacity: 15, active: true});
  const r = (await pg.query('SELECT name,kind,capacity,active FROM rooms WHERE id=$1', [lab])).rows[0];
  assert.deepEqual([r.name, r.kind, Number(r.capacity), Number(r.active)], ['Lab A', 'both', 15, 1]);
  await denied(ops.updateRoom(db, as('sa'), {id: lab, name: 'Hall', kind: 'lab', capacity: 15}), 409, /already exists/);
  await denied(ops.updateRoom(db, as('t1'), {id: lab, name: 'Lab B', kind: 'lab', capacity: 15}), 403);
});

test('hybrid batches: a room is optional; offline still needs one', async () => {
  b1 = (await ops.createBatch(db, as('sa'), base)).id;
  const h = (await ops.createBatch(db, as('sa'), {...base, code: 'B-HYB', mode: 'hybrid', trainerId: 't2'})).id;
  await ops.scheduleSession(db, as('sa'), {batchId: h, starts: monday10, ends: monday10 + 2 * H});                       // online class
  await ops.scheduleSession(db, as('sa'), {batchId: h, starts: monday10 + 24 * H, ends: monday10 + 26 * H, roomId: both}); // classroom class
  await denied(ops.scheduleSession(db, as('sa'), {batchId: b1, starts: monday10 + 48 * H, ends: monday10 + 50 * H}), 400);
  const rooms = (await pg.query('SELECT room_id FROM batch_sessions WHERE batch_id=$1 ORDER BY starts', [h])).rows.map(x => x.room_id);
  assert.deepEqual(rooms, [null, both]);
});

test('editing a batch: code, mode, trainer, capacity and start date change; the rules hold', async () => {
  await ops.addMember(db, as('sa'), b1, 'l1'); await ops.addMember(db, as('sa'), b1, 'l2');
  await ops.scheduleSession(db, as('sa'), {batchId: b1, starts: monday10 + 72 * H, ends: monday10 + 74 * H, roomId: both});
  await ops.updateBatch(db, as('ah'), b1, {...base, code: 'B-ONE-X', mode: 'hybrid', trainerId: 't2', capacity: 5, startsOn: monday10 + 24 * H});
  const b = await row(b1);
  assert.deepEqual([b.code, b.mode, b.trainer_id, Number(b.capacity), Number(b.starts_on)], ['B-ONE-X', 'hybrid', 't2', 5, monday10 + 24 * H]);
  assert.equal((await pg.query("SELECT trainer_id FROM batch_sessions WHERE batch_id=$1 AND status='scheduled'", [b1])).rows[0].trainer_id, 't2', 'the new trainer takes the upcoming classes');
  await denied(ops.updateBatch(db, as('sa'), b1, {...base, code: 'B-ONE-X', capacity: 1}), 409, /2 learners/);
  await denied(ops.updateBatch(db, as('sa'), b1, {...base, code: 'B-ONE-X', courseId: 'c2'}), 409, /course cannot change/);
  await denied(ops.updateBatch(db, as('sa'), b1, {...base, code: 'B-HYB'}), 409, /already exists/);
  await denied(ops.updateBatch(db, as('t1'), b1, base), 403);
  await denied(ops.updateBatch(db, as('sa'), b1, {...base, code: 'B-ONE-X', trainerId: ''}), 409, /need a trainer/);
  const h = (await pg.query("SELECT id FROM batches WHERE code='B-HYB'")).rows[0].id;
  await denied(ops.updateBatch(db, as('sa'), h, {...base, code: 'B-HYB', mode: 'offline', trainerId: 't2'}), 409, /no room/);
});

test('deleting: administrators only; a batch with history is cancelled instead', async () => {
  b2 = (await ops.createBatch(db, as('sa'), {...base, code: 'B-EMPTY', courseId: 'c2', trainerId: 't1'})).id;
  await ops.scheduleSession(db, as('sa'), {batchId: b2, starts: monday10 + 200 * H, ends: monday10 + 202 * H, roomId: both});
  await denied(ops.deleteBatch(db, as('ah'), b2), 403, /administrator/);
  await denied(ops.deleteBatch(db, as('sa'), b1), 409, /learner record/);
  assert.ok((await ops.batchDeleteBlockers(db, b1)).length);
  assert.deepEqual(await ops.batchDeleteBlockers(db, b2), []);
  await ops.deleteBatch(db, as('ia'), b2);
  assert.equal(await row(b2), undefined);
  assert.equal((await pg.query('SELECT count(*)::int n FROM batch_sessions WHERE batch_id=$1', [b2])).rows[0].n, 0);
  assert.equal((await pg.query("SELECT count(*)::int n FROM audit WHERE action='batch-delete'")).rows[0].n, 1);
});

test('a closed batch cannot be edited', async () => {
  await ops.setBatchStatus(db, as('sa'), b1, 'cancelled');
  await denied(ops.updateBatch(db, as('sa'), b1, {...base, code: 'B-ONE-X'}), 409, /closed/);
});

test('rooms: an unused room can be deleted; a room that classes used is kept; only operations staff may delete', async () => {
  const spare = (await ops.createRoom(db, as('sa'), {name: 'Spare', kind: 'classroom', capacity: 8})).id;
  await denied(ops.deleteRoom(db, as('t1'), {id: spare}), 403); await denied(ops.deleteRoom(db, as('sa'), {id: 'nope'}), 404);
  await denied(ops.deleteRoom(db, as('sa'), {id: both}), 409, /kept for the records/);
  await ops.deleteRoom(db, as('sa'), {id: spare});
  assert.equal((await pg.query('SELECT count(*)::int n FROM rooms WHERE id=$1', [spare])).rows[0].n, 0);
  assert.equal((await pg.query('SELECT count(*)::int n FROM rooms WHERE id=$1', [both])).rows[0].n, 1);
});
