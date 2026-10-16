// Career Launchpad: facts from the learner's own records, honest states, school pathway excluded from placement, nobody else's data.
import test from 'node:test';
import assert from 'node:assert/strict';
import {loadLib} from './load-ts.mjs';
import {newDb} from './pg-adapter.mjs';
const load = await loadLib(['rbac', 'launchpad']), rbac = await load('rbac'), LP = await load('launchpad');
const {db, pg} = await newDb(), now = Date.now();
for (const [id, role, aud] of [['l1', 'learner', 'college'], ['l2', 'learner', 'school'], ['l3', 'learner', 'college'], ['t1', 'trainer', 'professional'], ['p1', 'parent', 'professional']]) await db.prepare('INSERT INTO students(id,name,email,phone,place,password_hash,salt,created,role,audience) VALUES(?,?,?,?,?,?,?,?,?,?)').bind(id, 'Name ' + id, id + '@x.in', '90000' + id.charCodeAt(1), 'Madurai', 'h', 's', now, role, aud).run();
await pg.exec("INSERT INTO courses(id,title,category,summary,duration,fee,weeks) VALUES ('c1','Course','x','s','6w',0,6),('soft-skills-career-development','Soft skills','x','s','8w',0,8)");
const as = (id, role) => ({id, role}), denied = (p, s) => assert.rejects(p, e => e instanceof rbac.Denied && (s === undefined || e.status === s));
const stage = (r, id) => r.stages.find(s => s.id === id);

test('a new learner has everything still to do, and one clear next action', async () => {
  const r = await LP.launchpad(db, as('l1', 'learner')); assert.equal(r.stages.length, 8);
  assert.ok(['skills', 'portfolio', 'resume', 'share', 'interview', 'placement', 'applications'].every(id => stage(r, id).status === 'todo')); assert.equal(stage(r, 'soft').status, 'na');
  assert.equal(r.next.id, 'skills'); assert.match(r.next.href, /^\/learn\//);
});
test('only trainer-verified skills and accepted work move the first stages', async () => {
  await pg.exec("INSERT INTO assignments(id,course_id,week,title,brief,rubric,state,version,created,created_by,approved_by,kind,code,component) VALUES ('a1','c1',1,'Lab one','x','[]','published',1,1,'t1','t1x','lab','L1',''),('a2','c1',1,'Capstone','x','[]','published',1,1,'t1','t1x','assignment','CAP','capstone')").catch(async () => {});
  await pg.exec("INSERT INTO students(id,name,email,phone,place,password_hash,salt,created,role) VALUES ('ah','AH','ah@x.in','9111111111','M','h','s',1,'academic_head') ON CONFLICT DO NOTHING");
  await pg.exec("DELETE FROM assignments WHERE id IN ('a1','a2')");
  await pg.exec("INSERT INTO assignments(id,course_id,week,title,brief,rubric,state,version,created,created_by,approved_by,kind,code,component) VALUES ('a1','c1',1,'Lab one','x','[]','published',1,1,'t1','ah','lab','L1',''),('a2','c1',1,'Capstone','x','[]','published',1,1,'t1','ah','assignment','CAP','capstone')");
  await pg.exec("INSERT INTO assignment_submissions(id,assignment_id,assignment_version,student_id,attempt,content,status,score,reviewed_by,reviewed_at,created) VALUES ('s1','a1',1,'l1',1,'work','accepted',82,'t1',5,1)");
  let r = await LP.launchpad(db, as('l1', 'learner')); assert.equal(stage(r, 'skills').status, 'started', 'accepted work alone is not a verified skill'); assert.equal(stage(r, 'portfolio').status, 'started'); assert.match(stage(r, 'portfolio').facts[0], /Lab one \(82\/100\)/);
  await pg.exec("INSERT INTO competency_records(id,student_id,course_id,assignment_id,submission_id,competency,verified_by,verified_at) VALUES ('k1','l1','c1','a1','s1','Organises files correctly','t1',6)");
  await pg.exec("INSERT INTO assignment_submissions(id,assignment_id,assignment_version,student_id,attempt,content,status,score,reviewed_by,reviewed_at,created) VALUES ('s2','a2',1,'l1',1,'cap','accepted',70,'t1',7,1)");
  r = await LP.launchpad(db, as('l1', 'learner')); assert.equal(stage(r, 'skills').status, 'done'); assert.equal(stage(r, 'portfolio').status, 'done'); assert.equal(r.next.id, 'resume');
});
test('resume, sharing, soft skills, interviews and placement read from the real records', async () => {
  await pg.exec("INSERT INTO resumes(student_id,data,updated) VALUES ('l1','{\"headline\":\"Aspiring analyst\"}',1)");
  await pg.exec("INSERT INTO enrolments(student_id,course_id,starts,active) VALUES ('l1','soft-skills-career-development',1,1)");
  await pg.exec("INSERT INTO progress(student_id,lesson_id,completed) VALUES ('l1','wk:soft-skills-career-development:1',1)");
  await pg.exec("INSERT INTO placement_profiles(user_id,opted_in,updated) VALUES ('l1',1,1)");
  const r = await LP.launchpad(db, as('l1', 'learner'));
  assert.equal(stage(r, 'resume').status, 'done'); assert.equal(stage(r, 'soft').status, 'started'); assert.match(stage(r, 'soft').facts[0], /1 week completed/); assert.equal(stage(r, 'placement').status, 'done'); assert.equal(stage(r, 'share').status, 'todo');
});
test('school-pathway learners are not offered interviews, placement or applications', async () => {
  const r = await LP.launchpad(db, as('l2', 'learner')); for (const id of ['interview', 'placement', 'applications']) assert.equal(stage(r, id).status, 'na', id);
  assert.notEqual(r.next, null);
});
test('each learner sees only their own records; other roles and signed-out visitors are refused', async () => {
  const other = await LP.launchpad(db, as('l3', 'learner')); assert.equal(stage(other, 'skills').status, 'todo'); assert.equal(stage(other, 'resume').status, 'todo');
  for (const [id, role] of [['t1', 'trainer'], ['p1', 'parent']]) await denied(LP.launchpad(db, as(id, role)), 403); await denied(LP.launchpad(db, null), 403);
});
test('the wording makes no readiness or outcome claims', async () => {
  const text = JSON.stringify(await LP.launchpad(db, as('l1', 'learner')));
  assert.ok(!/guarantee|job[- ]ready|employab|will get|score of readiness|assured/i.test(text.replace(/Placement support \(optional\)/g, '')), text.match(/guarantee|job[- ]ready|employab|will get|assured/i)?.[0]);
});
