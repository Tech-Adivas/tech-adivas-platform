import test from 'node:test';
import assert from 'node:assert/strict';
import {loadLib} from './load-ts.mjs';
import {newDb} from './pg-adapter.mjs';
import {MemoryStorage} from './work-storage.mjs';
import {createServer} from 'node:net';

// Student work: set by a trainer, submitted by a learner, marked or returned with feedback. Files only with a working scanner.
const load = await loadLib(['rbac', 'mailer', 'notifications', 'uploads', 'storage', 'scan', 'work']);
const rbac = await load('rbac'), W = await load('work');
const {db, pg} = await newDb();
const now = Date.now(), DAY = 86400_000;
const users = {t1: 'trainer', t2: 'trainer', ah: 'academic_head', ia: 'institute_admin', c1: 'counsellor', l1: 'learner', l2: 'learner', l3: 'learner', l4: 'learner'};
for (const [id, role] of Object.entries(users)) await db.prepare('INSERT INTO students(id,name,email,phone,place,password_hash,salt,created,role,audience) VALUES(?,?,?,?,?,?,?,?,?,?)').bind(id, 'Name ' + id, id + '@x.in', '9000000000', 'Madurai', 'h', 's', now, role, 'college').run();
await pg.exec(`INSERT INTO courses(id,title,category,summary,duration,fee,weeks) VALUES ('cb','Computer Basics','x','s','6w',0,6),('dca','DCA','x','s','24w',0,24);
 INSERT INTO teaching(staff_id,course_id) VALUES ('t1','cb'),('t2','dca');
 INSERT INTO batches(id,code,course_id,mode,trainer_id,capacity,starts_on,status,created) VALUES ('b1','CB-1','cb','offline','t1',20,${now},'running',${now}),('b2','CB-2','cb','offline','t2',20,${now},'running',${now}),('bd','DCA-1','dca','offline','t2',20,${now},'running',${now});
 INSERT INTO enrolments(student_id,course_id,starts,active) VALUES ('l1','cb',${now},1),('l2','cb',${now},1),('l3','cb',${now},1),('l4','dca',${now},1);
 INSERT INTO batch_members(batch_id,student_id,status,joined) VALUES ('b1','l1','active',${now}),('b1','l2','active',${now}),('b2','l3','active',${now}),('bd','l4','active',${now});`);
const as = id => ({id, role: users[id]});
const denied = (p, status, re) => assert.rejects(p, e => e instanceof rbac.Denied && (status === undefined || e.status === status) && (!re || re.test(e.message)), 'expected Denied ' + (status ?? ''));
const BRIEF = 'Build a one-page résumé in Word and save it as PDF. Marks: layout 40, content 40, file name 20.';
let w1;

test('only trainers of the course (or academic and administrator roles) can set work; the brief and options are validated', async () => {
  for (const u of ['l1', 'c1']) await denied(W.createWork(db, as(u), {courseId: 'cb', title: 'Résumé', brief: BRIEF}), 403);
  await denied(W.createWork(db, null, {courseId: 'cb', title: 'Résumé', brief: BRIEF}), 403);
  await denied(W.createWork(db, as('t2'), {courseId: 'cb', title: 'Résumé', brief: BRIEF}), 403);                   // not their course
  await denied(W.createWork(db, as('t1'), {courseId: 'cb', batchId: 'b2', title: 'Résumé', brief: BRIEF}), 403);    // another trainer's batch
  await denied(W.createWork(db, as('t1'), {courseId: 'cb', batchId: 'bd', title: 'Résumé', brief: BRIEF}), 400);    // a batch of another course
  await denied(W.createWork(db, as('t1'), {courseId: 'cb', title: 'x', brief: BRIEF}), 400);
  await denied(W.createWork(db, as('t1'), {courseId: 'cb', title: 'Résumé', brief: 'short'}), 400);
  await denied(W.createWork(db, as('t1'), {courseId: 'cb', title: 'Résumé', brief: BRIEF, allowText: false, allowLink: false}), 400);
  await denied(W.createWork(db, as('t1'), {courseId: 'nope', title: 'Résumé', brief: BRIEF}), 404);
  w1 = (await W.createWork(db, as('t1'), {courseId: 'cb', title: 'Résumé project', brief: BRIEF, due: now + 3 * DAY, maxAttempts: 2, maxScore: 50, week: 2})).id;
  assert.ok((await W.createWork(db, as('ah'), {courseId: 'dca', title: 'Database lab', brief: BRIEF, kind: 'lab'})).id);
  const n = Number((await pg.query("SELECT count(*)::int n FROM notifications WHERE kind='work.new'")).rows[0].n); assert.ok(n >= 3, 'enrolled learners are told');
});
test('learners see only work for their own course (and batch)', async () => {
  const batchWork = (await W.createWork(db, as('t1'), {courseId: 'cb', batchId: 'b1', title: 'Batch one only', brief: BRIEF})).id;
  assert.deepEqual((await W.myWork(db, as('l1'))).map(x => x.title).sort(), ['Batch one only', 'Résumé project']);
  assert.deepEqual((await W.myWork(db, as('l3'))).map(x => x.title), ['Résumé project'], 'l3 is in another batch of the course');
  assert.deepEqual((await W.myWork(db, as('l4'))).map(x => x.title), ['Database lab']);
  await denied(W.getWork(db, as('l3'), batchWork), 404); await denied(W.getWork(db, as('l4'), w1), 404);
  await denied(W.myWork(db, as('t1')), 403); await denied(W.myWork(db, null), 403);
});
test('submitting: text or a link, one waiting at a time, attempts limited, links must be https, files need the scanner', async () => {
  await denied(W.submitWork(db, null, as('l1'), w1, {}), 400, /Write your answer/);
  await denied(W.submitWork(db, null, as('l4'), w1, {body: 'hello'}), 404);                               // not enrolled
  await denied(W.submitWork(db, null, as('t1'), w1, {body: 'hello'}), 403);
  await denied(W.submitWork(db, null, as('l1'), w1, {link: 'http://insecure.example/x'}), 400, /https/);
  await denied(W.submitWork(db, null, as('l1'), w1, {link: 'not a link'}), 400);
  await denied(W.submitWork(db, null, as('l1'), w1, {body: 'x'}, [{name: 'cv.pdf', bytes: new Uint8Array([37, 80, 68, 70])}]), 400, /does not take a file/);   // files not allowed for this work
  const r = await W.submitWork(db, null, as('l1'), w1, {body: 'My résumé is attached as a link.', link: 'https://drive.example/cv'});
  assert.equal(r.attempt, 1); assert.equal(r.late, false);
  await denied(W.submitWork(db, null, as('l1'), w1, {body: 'again'}), 409, /still waiting/);
  assert.ok(Number((await pg.query("SELECT count(*)::int n FROM notifications WHERE kind='work.submitted' AND user_id='t1'")).rows[0].n) >= 1, 'the batch trainer is told');
  const view = await W.getWork(db, as('l1'), w1); assert.equal(view.submissions.length, 1); assert.equal(view.canSubmit, false);
});
test('a file submission is refused unless storage and the scanner are configured, and unscanned files are never accepted', async () => {
  const f = (await W.createWork(db, as('t1'), {courseId: 'cb', title: 'Portfolio file', brief: BRIEF, allowFile: true})).id;
  const pdf = [{name: 'cv.pdf', bytes: new TextEncoder().encode('%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF')}];
  delete process.env.CLAMAV_HOST;
  await denied(W.submitWork(db, new MemoryStorage(), as('l1'), f, {body: 'see file'}, pdf), 503, /not switched on/);
  assert.equal((await W.getWork(db, as('l1'), f, new MemoryStorage())).filesEnabled, false);
  process.env.CLAMAV_HOST = '127.0.0.1'; process.env.CLAMAV_PORT = '1';                                  // a scanner address nobody listens on: files come back unscanned
  await denied(W.submitWork(db, new MemoryStorage(), as('l1'), f, {body: 'see file'}, pdf), 503, /scanner/);
  assert.equal((await W.getWork(db, as('l1'), f, new MemoryStorage())).filesEnabled, true);
  assert.equal(Number((await pg.query("SELECT count(*)::int n FROM files WHERE context='work_submission'")).rows[0].n), 0, 'nothing was stored');
  delete process.env.CLAMAV_HOST; delete process.env.CLAMAV_PORT;
});
test('review: only the learner\'s own trainer (or academic/admin roles); a score within the maximum, or feedback to return it', async () => {
  const sub = (await pg.query("SELECT id FROM work_submissions WHERE item_id=$1 AND student_id='l1'", [w1])).rows[0].id;
  for (const u of ['l1', 'c1']) await denied(W.reviewWork(db, as(u), sub, {score: 40, outcome: 'reviewed'}), 403);
  await denied(W.reviewWork(db, as('t2'), sub, {score: 40}), 404);                                         // another trainer
  await denied(W.getWork(db, as('t2'), w1), 404);
  await denied(W.reviewWork(db, as('t1'), sub, {score: 51}), 400, /0 to 50/); await denied(W.reviewWork(db, as('t1'), sub, {}), 400);
  await denied(W.reviewWork(db, as('t1'), sub, {outcome: 'returned', feedback: 'short'}), 400);
  const staffView = await W.getWork(db, as('t1'), w1); assert.equal(staffView.submissions.length, 1); assert.equal(staffView.submissions[0].student, 'Name l1');
  await W.reviewWork(db, as('t1'), sub, {outcome: 'returned', feedback: 'Add your contact details and use one font.'});
  await denied(W.reviewWork(db, as('t1'), sub, {score: 30}), 409, /already been reviewed/);
  const back = await W.getWork(db, as('l1'), w1); assert.equal(back.canSubmit, true); assert.match(back.submissions[0].feedback, /contact details/);
  const r2 = await W.submitWork(db, null, as('l1'), w1, {body: 'Fixed the details.'}); assert.equal(r2.attempt, 2);
  const sub2 = (await pg.query("SELECT id FROM work_submissions WHERE item_id=$1 AND student_id='l1' AND attempt=2", [w1])).rows[0].id;
  await denied(W.reviewWork(db, as('t1'), sub2, {outcome: 'returned', feedback: 'No attempts are left now.'}), 409, /no attempts left/);
  await W.reviewWork(db, as('ah'), sub2, {score: 44, feedback: 'Much better.', outcome: 'reviewed'});
  const done = await W.getWork(db, as('l1'), w1); assert.equal(done.canSubmit, false); assert.deepEqual(done.submissions.map(s => [s.status, s.score]), [['returned', null], ['reviewed', 44]]);
  await denied(W.submitWork(db, null, as('l1'), w1, {body: 'one more'}), 409);
  assert.ok(Number((await pg.query("SELECT count(*)::int n FROM notifications WHERE kind='work.reviewed' AND user_id='l1'")).rows[0].n) >= 2, 'the learner is told');
  const acts = (await pg.query("SELECT action FROM audit WHERE action LIKE 'work-%' ORDER BY seq")).rows.map(r => r.action); for (const a of ['work-create', 'work-submit', 'work-return', 'work-review']) assert.ok(acts.includes(a), a);
});
test('late work is marked late; closed work takes nothing; staff scope follows the course', async () => {
  const lateId = (await W.createWork(db, as('t1'), {courseId: 'cb', title: 'Late test', brief: BRIEF, due: now + 1000})).id;
  const r = await W.submitWork(db, null, as('l2'), lateId, {body: 'After the deadline'}, [], now + 5000); assert.equal(r.late, true);
  const closed = (await W.createWork(db, as('t1'), {courseId: 'cb', title: 'Closing', brief: BRIEF})).id;
  await denied(W.updateWork(db, as('t2'), closed, {status: 'closed'}), 404);
  await W.updateWork(db, as('t1'), closed, {status: 'closed'});
  await denied(W.submitWork(db, null, as('l2'), closed, {body: 'too late'}), 409, /closed/);
  await W.updateWork(db, as('t1'), closed, {status: 'open'}); assert.ok((await W.submitWork(db, null, as('l2'), closed, {body: 'reopened'})).id);
  const mine = await W.staffWork(db, as('t1')); assert.ok(mine.items.every(i => i.course_id === 'cb')); assert.deepEqual(mine.courses.map(c => c.id), ['cb']); assert.ok(mine.items.find(i => i.id === lateId).waiting === 1);
  assert.ok((await W.staffWork(db, as('ah'))).items.some(i => i.course_id === 'dca'));
  await denied(W.staffWork(db, as('l1')), 403);
  await W.updateWork(db, as('t1'), w1, {title: 'Résumé project v2', brief: BRIEF + ' Updated.', due: now + 9 * DAY});
  await denied(W.updateWork(db, as('t1'), w1, {maxScore: 80}), 409, /cannot change/);
});

// A stand-in for clamd (the virus scanner): replies OK to a stream, or FOUND when the content contains the EICAR marker.
const fakeClam = () => new Promise(resolve => {
  const srv = createServer(sock => { const parts = []; sock.on('data', d => { parts.push(d); const all = Buffer.concat(parts); if (all.length > 14 && all.subarray(all.length - 4).equals(Buffer.alloc(4))) { sock.end(all.includes('EICAR') ? 'stream: Eicar-Test-Signature FOUND\0' : 'stream: OK\0'); } }); });
  srv.listen(0, '127.0.0.1', () => resolve(srv));
});
test('with a working scanner one clean file is accepted, stored, and opened only by its owner and the learner\'s own reviewers; infected files are refused', async () => {
  const srv = await fakeClam(); process.env.CLAMAV_HOST = '127.0.0.1'; process.env.CLAMAV_PORT = String(srv.address().port);
  try {
    const store = new MemoryStorage(), up = await load('uploads');
    const f = (await W.createWork(db, as('t1'), {courseId: 'cb', title: 'File work', brief: BRIEF, allowFile: true})).id;
    const pdf = name => [{name, bytes: new TextEncoder().encode('%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF')}];
    await denied(W.submitWork(db, store, as('l2'), f, {body: 'x'}, [...pdf('a.pdf'), ...pdf('b.pdf')]), 400, /one file/);
    await denied(W.submitWork(db, store, as('l2'), f, {}, [{name: 'virus.pdf', bytes: new TextEncoder().encode('%PDF-1.4 EICAR')}]), 400, /scanner/);
    const r = await W.submitWork(db, store, as('l2'), f, {body: 'My file'}, pdf('cv.pdf')); assert.ok(r.id);
    const view = await W.getWork(db, as('l2'), f, store); assert.equal(view.submissions[0].files.length, 1); const fid = view.submissions[0].files[0].id;
    assert.equal((await pg.query('SELECT scan FROM files WHERE id=$1', [fid])).rows[0].scan, 'clean'); assert.equal(store.m.size, 1);
    assert.ok((await up.openFile(db, store, as('l2'), fid)).bytes.length > 10, 'the owner opens it');
    assert.ok((await up.openFile(db, store, as('t1'), fid)).bytes.length > 10, "the learner's trainer opens it");
    assert.ok((await up.openFile(db, store, as('ah'), fid)).bytes.length > 10, 'the academic head opens it');
    for (const u of ['t2', 'l1', 'l3', 'c1']) await denied(up.openFile(db, store, as(u), fid), 404);
    assert.ok(Number((await pg.query("SELECT count(*)::int n FROM audit WHERE action='file-download'")).rows[0].n) >= 2, 'staff downloads are audited');
  } finally { srv.close(); delete process.env.CLAMAV_HOST; delete process.env.CLAMAV_PORT; }
});
