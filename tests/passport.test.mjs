import test from 'node:test';
import assert from 'node:assert/strict';
import {loadLib} from './load-ts.mjs';
import {newDb} from './pg-adapter.mjs';

const load = await loadLib(['rbac', 'course-content', 'course-content-server', 'passport']);
const rbac = await load('rbac'), P = await load('passport'), srv = await load('course-content-server');
const {db, pg} = await newDb();
const denied = (p, status) => assert.rejects(p, e => e instanceof rbac.Denied && (status === undefined || e.status === status));
const users = {l1: 'learner', l2: 'learner', t1: 'trainer', ah: 'academic_head'};
for (const [id, role] of Object.entries(users)) await db.prepare('INSERT INTO students(id,name,email,phone,place,password_hash,salt,created,role) VALUES(?,?,?,?,?,?,?,?,?)').bind(id, 'Name ' + id, id + '@x.test', '9' + id.length, 'p', 'h', 's', 1, role).run();
await pg.exec("INSERT INTO courses(id,title,category,summary,duration,fee,weeks) VALUES ('computer-basics','Computer Basics','x','s','6w',0,6),('dca','DCA','x','s','24w',0,24)");
await pg.exec("INSERT INTO enrolments(student_id,course_id,starts,active) VALUES ('l1','computer-basics',1,1),('l1','dca',1,1),('l2','computer-basics',1,1)");
const content = async id => srv.loadCourseContent(id);
const as = id => ({id, role: users[id]});
const C = srv.loadCourseContent('computer-basics');
const outcome = C.outcomes[0].id, week = C.weeks.find(w => w.outcomes.includes(outcome)).n;
const lvl = async (u = 'l1', o = outcome) => (await P.myPassport(db, as(u), content)).courses.find(c => c.courseId === 'computer-basics').skills.find(s => s.id === o);
let aid = 0;
const addWork = async (status, wk = week, student = 'l1') => { const id = 'a' + ++aid; await pg.exec(`INSERT INTO assignments(id,course_id,week,title,brief,state,created,created_by,approved_by) VALUES ('${id}','computer-basics',${wk},'T','B','published',1,'t1','ah')`); await pg.exec(`INSERT INTO assignment_submissions(id,assignment_id,assignment_version,student_id,attempt,content,status,created) VALUES ('s${id}','${id}',1,'${student}',1,'x','${status}',1)`); };

test('levels follow the evidence, step by step', async () => {
  assert.equal((await lvl()).level, 'none');
  await pg.exec(`INSERT INTO progress(student_id,lesson_id,completed) VALUES ('l1','wk:computer-basics:${week}',1)`);
  assert.equal((await lvl()).level, 'explored');
  await addWork('submitted');
  assert.equal((await lvl()).level, 'practising');
  await addWork('needs_resubmission');
  assert.equal((await lvl()).level, 'practising', 'asking for changes is not acceptance');
  await addWork('accepted');
  const s = await lvl(); assert.equal(s.level, 'proficient'); assert.equal(s.evidence.workAccepted, 1);
  await pg.exec("INSERT INTO certificates(id,student_id,course_id,verify_code,issued_by,issued_at) VALUES ('c1','l1','computer-basics','ADV-TEST-0001','ah',5)");
  assert.equal((await lvl()).level, 'proven');
  await pg.exec("UPDATE certificates SET revoked_at=9 WHERE id='c1'");
  assert.equal((await lvl()).level, 'proficient', 'a revoked certificate no longer proves anything');
  await pg.exec('UPDATE certificates SET revoked_at=NULL WHERE id=\'c1\'');
});

test('evidence is per learner and per outcome: other learners and unrelated weeks do not count', async () => {
  assert.equal((await lvl('l2')).level, 'none', "another learner's work is not counted");
  const other = C.outcomes.find(o => !C.weeks.find(w => w.n === week).outcomes.includes(o.id));
  assert.equal((await lvl('l1', other.id)).level, 'none', 'an outcome from a different week is unaffected');
  const p = await P.myPassport(db, as('l1'), content);
  assert.equal(p.courses.find(c => c.courseId === 'dca').skills.every(s => s.level === 'none'), true);
  assert.equal(p.courses.find(c => c.courseId === 'computer-basics').certificate.code, 'ADV-TEST-0001');
  assert.ok(!JSON.stringify(p).match(/score|percent|rank/i), 'no scores or rankings');
});

test('only learners have a passport', async () => {
  for (const u of ['t1', 'ah']) await denied(P.myPassport(db, as(u), content), 403);
  await denied(P.myPassport(db, null, content), 403); await denied(P.createShare(db, as('t1'), ['dca'], false, 10), 403);
});

let link;
test('share links: only chosen enrolled courses, name opt-in, limits and validation', async () => {
  await denied(P.createShare(db, as('l1'), [], false, 30), 400);
  await denied(P.createShare(db, as('l2'), ['dca'], false, 30), 400);                     // not enrolled in dca
  await denied(P.createShare(db, as('l1'), ['dca'], false, 0), 400);
  await denied(P.createShare(db, as('l1'), ['dca'], false, 400), 400);
  link = await P.createShare(db, as('l1'), ['computer-basics'], false, 30);
  const row = (await pg.query('SELECT token_hash FROM passport_shares')).rows[0];
  assert.ok(!JSON.stringify(row).includes(link.token) && row.token_hash.length === 64, 'only a hash of the token is stored');
  const v = await P.publicPassport(db, link.token, content);
  assert.equal(v.name, null, 'the name is hidden unless the learner opts in');
  assert.deepEqual(v.courses.map(c => c.courseId), ['computer-basics'], 'only the chosen course is shown');
  assert.ok(!JSON.stringify(v).match(/@x\.test|"place"|"email"|"phone"|"user_id"/), 'no contact details');
  const named = await P.createShare(db, as('l1'), ['computer-basics', 'dca'], true, 30);
  assert.equal((await P.publicPassport(db, named.token, content)).name, 'Name l1');
  await P.createShare(db, as('l1'), ['dca'], false, 30);
  await denied(P.createShare(db, as('l1'), ['dca'], false, 30), 409);                      // max 3 active
});

test('links stop working when withdrawn or expired; unknown tokens look identical', async () => {
  assert.equal(await P.publicPassport(db, 'x'.repeat(32), content), null);
  assert.equal(await P.publicPassport(db, '', content), null); assert.equal(await P.publicPassport(db, "' OR 1=1 --", content), null);
  assert.equal(await P.publicPassport(db, link.token, content, link.expires + 1), null, 'expired');
  const shares = await P.myShares(db, as('l1'));
  await denied(P.revokeShare(db, as('l2'), shares[0].id), 404);                           // not yours
  await P.revokeShare(db, as('l1'), shares.find(s => s.courseIds.length === 1 && s.courseIds[0] === 'computer-basics').id);
  assert.equal(await P.publicPassport(db, link.token, content), null, 'withdrawn');
  assert.equal((await P.myShares(db, as('l2'))).length, 0, "you never see someone else's links");
});

test('a shared passport reflects current evidence and an inactive account disappears', async () => {
  const s = await P.createShare(db, as('l2'), ['computer-basics'], false, 30);
  assert.equal((await P.publicPassport(db, s.token, content)).courses[0].skills.find(x => x.id === outcome).level, 'none');
  await addWork('accepted', week, 'l2');
  assert.equal((await P.publicPassport(db, s.token, content)).courses[0].skills.find(x => x.id === outcome).level, 'proficient');
  await pg.exec("UPDATE students SET active=0 WHERE id='l2'");
  assert.equal(await P.publicPassport(db, s.token, content), null);
});
