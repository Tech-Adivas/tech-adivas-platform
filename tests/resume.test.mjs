import test from 'node:test';
import assert from 'node:assert/strict';
import {loadLib} from './load-ts.mjs';
import {newDb} from './pg-adapter.mjs';

const load = await loadLib(['rbac', 'invalid', 'validate', 'course-content', 'course-content-server', 'passport', 'resume']);
const rbac = await load('rbac'), R = await load('resume'), srv = await load('course-content-server'), inv = await load('invalid');
const {db, pg} = await newDb();
const users = {l1: 'learner', l2: 'learner', t1: 'trainer', ah: 'academic_head'};
for (const [id, role] of Object.entries(users)) await db.prepare('INSERT INTO students(id,name,email,phone,place,password_hash,salt,created,role) VALUES(?,?,?,?,?,?,?,?,?)').bind(id, 'Name ' + id, id + '@x.test', '9000000000', 'Madurai', 'h', 's', 1, role).run();
await pg.exec("INSERT INTO courses(id,title,category,summary,duration,fee,weeks) VALUES ('computer-basics','Computer Basics','x','s','6w',0,6)");
await pg.exec("INSERT INTO enrolments(student_id,course_id,starts,active) VALUES ('l1','computer-basics',1,1)");
const content = async id => srv.loadCourseContent(id);
const as = id => ({id, role: users[id]});
const denied = (p, status) => assert.rejects(p, e => e instanceof rbac.Denied && (status === undefined || e.status === status));
const fields = async p => { try { await p; return null; } catch (e) { assert.ok(e instanceof inv.Invalid, String(e)); return e.fields; } };

test('only learners can use the resume builder', async () => {
  await denied(R.getResume(db, null, content), 403);
  await denied(R.getResume(db, as('t1'), content), 403);
  await denied(R.saveResume(db, as('t1'), {}), 403);
});

test('a new learner starts with an empty resume and their own details', async () => {
  const g = await R.getResume(db, as('l1'), content);
  assert.deepEqual(g.data, R.emptyResume()); assert.equal(g.updated, null);
  assert.equal(g.profile.name, 'Name l1'); assert.equal(g.profile.email, 'l1@x.test');
  assert.deepEqual(g.certificates, []); assert.equal(g.learning[0].course, 'Computer Basics');
});

test('what the learner writes is saved, trimmed and returned', async () => {
  const input = {headline: '  Computer basics graduate  ', summary: 'I can use a computer for office work and email.', education: [{school: 'Govt Higher Secondary School', qualification: 'Class 12', period: '2023 to 2025'}, {school: '', qualification: '', period: ''}],
    experience: [{title: 'Class project', where: 'ADIVAS', period: 'Oct 2026', text: 'Organised files and wrote a short note.'}], skills: ['Typing', ' typing ', 'Excel basics'], languages: ['Tamil', 'English'], links: [{label: 'Portfolio', url: 'https://example.org/me'}]};
  const s = await R.saveResume(db, as('l1'), input, 100);
  assert.equal(s.data.headline, 'Computer basics graduate'); assert.equal(s.data.education.length, 1, 'an empty row is dropped');
  assert.deepEqual(s.data.skills, ['Typing', 'Excel basics'], 'duplicates are dropped ignoring case');
  const g = await R.getResume(db, as('l1'), content);
  assert.equal(g.updated, 100); assert.equal(g.data.links[0].url, 'https://example.org/me');
  assert.equal((await R.getResume(db, as('l2'), content)).data.headline, '', "another learner's resume is not visible");
});

test('bad input is refused with a message for each field', async () => {
  const f = await fields(R.saveResume(db, as('l1'), {headline: 'x', summary: 'short', experience: [{title: '', where: 'Somewhere', period: '', text: ''}], links: [{label: 'Site', url: 'http://insecure.example'}, {label: '', url: 'https://example.org'}], skills: ['a']}));
  assert.ok(f.headline && f.summary && f['experience.0.title'] && f['links.0.url'] && f['links.1.label'] && f['skills.0'], JSON.stringify(f));
  const many = await fields(R.saveResume(db, as('l1'), {education: Array.from({length: 5}, () => ({school: 'Some school'}))}));
  assert.ok(many.education, 'too many rows are refused');
  assert.equal((await R.getResume(db, as('l1'), content)).data.headline, 'Computer basics graduate', 'a refused save changes nothing');
  assert.ok(await fields(R.saveResume(db, as('l1'), {summary: '<script>alert(1)</script> hello there', headline: 'ok headline'})) === null, 'markup is kept as plain text (it is only ever drawn as text)');
});

test('what ADIVAS can vouch for is read live and cannot be written by the learner', async () => {
  await pg.exec("INSERT INTO certificates(id,student_id,course_id,verify_code,issued_by,issued_at) VALUES ('c1','l1','computer-basics','ADV-TEST-0001','t1',5)");
  const C = srv.loadCourseContent('computer-basics'), outcome = C.outcomes[0].id, week = C.weeks.find(w => w.outcomes.includes(outcome)).n;
  await pg.exec(`INSERT INTO assignments(id,course_id,week,title,brief,state,created,created_by,approved_by) VALUES ('a1','computer-basics',${week},'W','b','published',1,'t1','ah')`);
  await pg.exec("INSERT INTO assignment_submissions(id,assignment_id,assignment_version,student_id,content,status,created) VALUES ('s1','a1',1,'l1','x','accepted',2)");
  const g = await R.getResume(db, as('l1'), content);
  assert.equal(g.certificates[0].code, 'ADV-TEST-0001');
  assert.ok(g.vouched.length && g.vouched[0].skills.length, 'skills with accepted work are listed');
  assert.equal(g.learning.length, 0, 'a course with a certificate is no longer "learning"');
  await R.saveResume(db, as('l1'), {headline: 'Verified: all of it', summary: 'Self written text here.'}, 200);
  const raw = JSON.parse((await pg.query("SELECT data FROM resumes WHERE student_id='l1'")).rows[0].data);
  assert.deepEqual(Object.keys(raw).sort(), ['education', 'experience', 'headline', 'languages', 'links', 'skills', 'summary'], 'only the learner-written parts are stored');
  await pg.exec("UPDATE certificates SET revoked_at=9 WHERE id='c1'");
  assert.deepEqual((await R.getResume(db, as('l1'), content)).certificates, [], 'a revoked certificate disappears from the resume');
});
