import test from 'node:test';
import assert from 'node:assert/strict';
import {loadLib} from './load-ts.mjs';
import {newDb} from './pg-adapter.mjs';

const load = await loadLib(['rbac', 'mailer', 'notifications', 'catalogue', 'taxonomy', 'course-content', 'course-content-server', 'content-store', 'grading', 'challenge', 'studio', 'storage', 'scan', 'learning', 'quiz', 'ops', 'uploads']);
const rbac = await load('rbac'), S = await load('studio'), store = await load('content-store'), ch = await load('challenge'), U = await load('uploads'), St = await load('storage');
const {db, pg} = await newDb();
const denied = (p, status) => assert.rejects(p, e => e instanceof rbac.Denied && (status === undefined || e.status === status));
const users = {ah: 'academic_head', ah2: 'academic_head', t1: 'trainer', t2: 'trainer', l1: 'learner', l2: 'learner', p1: 'parent'};
for (const [id, role] of Object.entries(users)) await db.prepare('INSERT INTO students(id,name,email,phone,place,password_hash,salt,created,role) VALUES(?,?,?,?,?,?,?,?,?)').bind(id, 'Name ' + id, id + '@x.test', '9' + id.length, 'p', 'h', 's', 1, role).run();
await pg.exec("INSERT INTO courses(id,title,category,summary,duration,fee,weeks) VALUES ('computer-basics','Computer Basics','x','s','6w',0,6),('dca','DCA','x','s','24w',0,24)");
await pg.exec("INSERT INTO teaching(staff_id,course_id) VALUES ('t1','computer-basics'),('t2','dca')");
await pg.exec("INSERT INTO enrolments(student_id,course_id,starts,active) VALUES ('l1','computer-basics',1,1)");
const as = id => ({id, role: users[id]});
const CB = 'computer-basics';
const baseline = id => store.baselineContent(id);
const sources = [{title: 'ADIVAS review notes', url: 'https://example.org/n', checked: '2026-10-12'}];

test('with nothing published, the baseline file is served', async () => {
  store.clearContentCache();
  const c = await store.getContent(CB, db);
  assert.equal(c.id, CB); assert.equal(c.status, 'draft');
});

let published;
test('a published studio version replaces the baseline; old content returns when withdrawn', async () => {
  const d = await S.startDraft(db, as('t1'), CB, baseline);
  const v = await S.getVersion(db, as('t1'), d.id), body = structuredClone(v.body);
  body.oneLineOutcome = 'A NEW LINE FROM THE STUDIO';
  await S.saveDraft(db, as('t1'), d.id, {body, changeSummary: 'Reworded the outcome line', sources, expectedUpdated: v.updated});
  await S.submitForReview(db, as('t1'), d.id);
  await S.reviewVersion(db, as('ah'), d.id, true);
  const before = await store.getContent(CB, db);
  assert.notEqual(before.oneLineOutcome, 'A NEW LINE FROM THE STUDIO', 'unpublished edits are never served');
  await S.publishVersion(db, as('ah2'), d.id);
  store.clearContentCache();
  const c = await store.getContent(CB, db);
  assert.equal(c.oneLineOutcome, 'A NEW LINE FROM THE STUDIO'); assert.equal(c.status, 'approved');
  assert.equal((await store.getContent('dca', db)).id, 'dca', 'other courses unaffected');
  published = d.id;
  await S.archiveVersion(db, as('ah'), d.id, true);
  store.clearContentCache();
  assert.notEqual((await store.getContent(CB, db)).oneLineOutcome, 'A NEW LINE FROM THE STUDIO');
});

test('the overlay is cached briefly, and a database failure keeps the last known content', async () => {
  store.clearContentCache();
  await store.getContent(CB, db);
  let calls = 0;
  const flaky = {prepare: () => { calls++; throw new Error('db down'); }};
  const t = Date.now();
  await store.liveOverlay(flaky, t + 31_000);                                // expired -> tries the database, fails, keeps the old map
  assert.equal(calls, 1);
  assert.equal((await store.getContent(CB, flaky)).id, CB, 'still served');
  await store.liveOverlay(flaky, t + 32_000);
  assert.equal(calls, 1, 'no hammering of a failing database within the window');
});

test('the Skill Challenge uses the provided content, defaulting to the files', async () => {
  const fake = id => { const c = structuredClone(baseline(id)); if (c) for (const q of c.questions) q.en.q = 'PROVIDED: ' + q.en.q; return c; };
  const a = ch.startChallenge('programming', 'college', 'seed', Date.now(), fake);
  assert.ok(a.questions.every(q => JSON.stringify(q).includes('PROVIDED:')));
  const b = ch.startChallenge('programming', 'college', 'seed');
  assert.ok(!JSON.stringify(b).includes('PROVIDED:'));
});

test('course teaching files: staff upload is scoped, downloads are limited to enrolled learners and course staff', async () => {
  const storage = new St.MemoryStorage();
  const pdf = new Uint8Array(Buffer.concat([Buffer.from('%PDF-1.4\n'), Buffer.alloc(50, 65)]));
  await denied(U.uploadCourseAsset(db, storage, as('l1'), CB, {name: 'w.pdf', bytes: pdf}), 403);
  await denied(U.uploadCourseAsset(db, storage, as('t2'), CB, {name: 'w.pdf', bytes: pdf}), 403);
  await denied(U.uploadCourseAsset(db, storage, as('t1'), CB, {name: 'w.exe', bytes: pdf}), 400);
  await denied(U.uploadCourseAsset(db, null, as('t1'), CB, {name: 'w.pdf', bytes: pdf}), 503);
  const f = await U.uploadCourseAsset(db, storage, as('t1'), CB, {name: 'worksheet.pdf', bytes: pdf});
  assert.equal((await U.openFile(db, storage, as('t1'), f.id)).name, 'worksheet.pdf');       // the uploader
  assert.equal((await U.openFile(db, storage, as('ah'), f.id)).name, 'worksheet.pdf');       // academic staff
  assert.equal((await U.openFile(db, storage, as('l1'), f.id)).name, 'worksheet.pdf');       // enrolled learner
  await denied(U.openFile(db, storage, as('l2'), f.id), 404);                                // learner not enrolled
  await denied(U.openFile(db, storage, as('t2'), f.id), 404);                                // trainer of another course
  await denied(U.openFile(db, storage, as('p1'), f.id), 404);                                // parent
  await denied(U.openFile(db, storage, null, f.id), 403);
});
