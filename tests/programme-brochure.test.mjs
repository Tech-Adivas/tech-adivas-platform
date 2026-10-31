// Programme brochures uploaded from the Content studio: who may, what is accepted, replace, remove, and what visitors get.
import test from 'node:test';
import assert from 'node:assert/strict';
import {loadLib} from './load-ts.mjs';
import {newDb} from './pg-adapter.mjs';

const load = await loadLib(['rbac', 'mailer', 'notifications', 'grading', 'course-content', 'quiz', 'ops', 'learning', 'storage', 'scan', 'uploads', 'programmes', 'programme-content', 'brochure', 'brochure-store']);
const rbac = await load('rbac'), B = await load('brochure-store'), St = await load('storage');
const {db, pg} = await newDb();
const denied = (p, status) => assert.rejects(p, e => e instanceof rbac.Denied && (status === undefined || e.status === status), 'expected Denied' + (status ? ' ' + status : ''));
const users = {ah: 'academic_head', a1: 'admin', t1: 'trainer', l1: 'learner', c1: 'counsellor'};
for (const [id, role] of Object.entries(users)) await db.prepare('INSERT INTO students(id,name,email,phone,place,password_hash,salt,created,role) VALUES(?,?,?,?,?,?,?,?,?)').bind(id, 'Name ' + id, id + '@x.in', '9000000000', 'Madurai', 'h', 's', 1, role).run();
const as = id => ({id, role: users[id]});
const P = 'FS-MSE-AI', pdf = (n, c = 65) => ({name: 'brochure.pdf', bytes: new Uint8Array(Buffer.concat([Buffer.from('%PDF-1.4\n'), Buffer.alloc(n, c)]))});

test('only the academic head (or super administrator) manages brochures', async () => {
  const mem = new St.MemoryStorage();
  for (const u of ['t1', 'l1', 'c1']) { await denied(B.uploadProgrammeBrochure(db, mem, as(u), P, pdf(50)), 403); await denied(B.brochureInfo(db, as(u), P), 403); }
  await denied(B.uploadProgrammeBrochure(db, mem, as('a1'), P, pdf(50)), 403);                   // the legacy administrator is not an academic approver
  await denied(B.uploadProgrammeBrochure(db, null, as('ah'), P, pdf(50)), 503);
  await denied(B.uploadProgrammeBrochure(db, mem, as('ah'), 'NOPE', pdf(50)), 404);
  await denied(B.removeProgrammeBrochure(db, mem, as('ah'), P), 404);                           // nothing uploaded yet
});

test('only real PDFs are accepted', async () => {
  const mem = new St.MemoryStorage();
  await denied(B.uploadProgrammeBrochure(db, mem, as('ah'), P, {name: 'brochure.png', bytes: new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1])}), 400);
  await denied(B.uploadProgrammeBrochure(db, mem, as('ah'), P, {name: 'brochure.pdf', bytes: new Uint8Array(Buffer.from('MZ not a pdf'))}), 400);
  await denied(B.uploadProgrammeBrochure(db, mem, as('ah'), P, {name: 'brochure.pdf', bytes: new Uint8Array(0)}), 400);
  assert.equal(mem.objects.size, 0, 'a refused file stores nothing');
});

test('upload, replace and remove; visitors get the upload first, then the built-in file', async () => {
  const mem = new St.MemoryStorage();
  const info0 = await B.brochureInfo(db, as('ah'), P); assert.equal(info0.source, 'built-in'); assert.equal(info0.builtIn, true);
  const r1 = await B.uploadProgrammeBrochure(db, mem, as('ah'), P, pdf(100, 65));
  assert.equal(r1.name, 'brochure.pdf'); assert.equal(mem.objects.size, 1);
  const info1 = await B.brochureInfo(db, as('ah'), P); assert.equal(info1.source, 'upload'); assert.equal(info1.by, 'Name ah');
  assert.equal((await B.brochureBytes(db, mem, P, () => Buffer.from('built-in'))).length, 109, 'the upload is served');
  const r2 = await B.uploadProgrammeBrochure(db, mem, as('ah'), P, pdf(200, 66));
  assert.equal(mem.objects.size, 1, 'the replaced object is removed');
  assert.equal((await pg.query("SELECT count(*)::int n FROM files WHERE context='programme_brochure' AND deleted_at IS NULL")).rows[0].n, 1);
  assert.equal((await B.brochureBytes(db, mem, P, () => null)).length, 209);
  assert.equal(await B.brochureAvailable(db, P, 'fs-mse-ai'), true);
  assert.deepEqual(await B.removeProgrammeBrochure(db, mem, as('ah'), P, 9), {ok: true, objectRemoved: true});
  assert.equal(mem.objects.size, 0); assert.equal((await B.brochureInfo(db, as('ah'), P)).source, 'built-in');
  assert.equal(Buffer.from(await B.brochureBytes(db, mem, P, () => Buffer.from('built-in'))).toString(), 'built-in', 'the built-in file is served again');
  assert.equal(await B.brochureBytes(db, mem, P, () => null), null, 'nothing to serve');
  const log = (await pg.query("SELECT action FROM audit WHERE action LIKE 'programme-brochure-%'")).rows.map(x => x.action);
  assert.ok(log.includes('programme-brochure-upload') && log.includes('programme-brochure-remove'));
});

test('a storage failure keeps the previous brochure', async () => {
  const mem = new St.MemoryStorage();
  await B.uploadProgrammeBrochure(db, mem, as('ah'), P, pdf(60, 67));
  const put = mem.put.bind(mem); mem.put = async () => { throw new Error('disk full'); };
  await denied(B.uploadProgrammeBrochure(db, mem, as('ah'), P, pdf(70, 68)), 503);
  mem.put = put;
  assert.equal((await B.brochureBytes(db, mem, P, () => null)).length, 69);
});
