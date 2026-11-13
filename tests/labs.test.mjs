import test from 'node:test';
import assert from 'node:assert/strict';
import {loadLib} from './load-ts.mjs';
import {newDb} from './pg-adapter.mjs';

const load = await loadLib(['rbac', 'learning', 'results']);
const L = await load('learning'), R = await load('results'), rbac = await load('rbac'), {Invalid} = await load('invalid');
const {db, pg} = await newDb();
const now = Date.now(), D = 864e5;
for (const [id, role] of [['t1', 'trainer'], ['t2', 'trainer'], ['ah', 'academic_head'], ['l1', 'learner'], ['l2', 'learner']]) await db.prepare('INSERT INTO students(id,name,email,phone,place,password_hash,salt,created,role) VALUES(?,?,?,?,?,?,?,?,?)').bind(id, 'Name ' + id, id + '@x.in', '9000000000', 'Madurai', 'h', 's', 1, role).run();
await pg.exec(`INSERT INTO courses(id,title,category,summary,duration,fee,weeks) VALUES ('c1','Tally Prime','x','s','10w',0,10),('c2','Other','x','s','4w',0,4);
 INSERT INTO teaching(staff_id,course_id) VALUES ('t1','c1');
 INSERT INTO batches(id,code,course_id,mode,trainer_id,capacity,starts_on,created) VALUES ('b1','LAB-1','c1','online','t1',10,${now - 20 * D},1);
 INSERT INTO batch_members(batch_id,student_id,status,joined) VALUES ('b1','l1','active',1);   -- a trainer sees the learners in their own batches
 INSERT INTO enrolments(student_id,course_id,starts,active) VALUES ('l1','c1',${now - 20 * D},1),('l2','c2',${now - 20 * D},1);
 INSERT INTO files(id,owner_id,context,context_id,name,mime,size,sha256,storage_key,created) VALUES ('ex1','t1','course_asset','c1','company-data.xlsx','application/vnd.ms-excel',10,'a','course/c1/ex1',1),('ex2','t1','course_asset','c1','answer-key.pdf','application/pdf',10,'b','course/c1/ex2',1),('other','t1','course_asset','c2','elsewhere.pdf','application/pdf',10,'c','course/c2/other',1);`);
const as = (id, role) => ({id, role}), t1 = as('t1', 'trainer'), l1 = as('l1', 'learner');
const denied = (p, status, re) => assert.rejects(p, e => e instanceof rbac.Denied && (status === undefined || e.status === status) && (!re || re.test(e.message)));
const base = {courseId: 'c1', week: 2, title: 'Sales voucher practice', brief: 'Record the ten supplied sales invoices in TallyPrime with the correct GST ledgers.', rubric: [{criterion: 'Accuracy', weight: 60}, {criterion: 'GST treatment', weight: 40}], maxAttempts: 3};
const lab = {...base, kind: 'lab', labArea: 'tally', expectedOutcome: 'Ten sales vouchers posted and the GST summary agrees with the control totals.', competencies: ['Posts a sales voucher with the correct GST', 'Reads the GST summary report'], exerciseFiles: ['ex1']};
const publish = async id => { await pg.query("UPDATE assignments SET state='published',approved_by='ah' WHERE id=$1", [id]); };
const submit = async (id, sid = 'l1', n = 1) => { const sub = 'sub-' + id + sid + n; await pg.query("INSERT INTO assignment_submissions(id,assignment_id,assignment_version,student_id,attempt,content,status,created) VALUES ($1,$2,1,$3,$4,'My work','submitted',1)", [sub, id, sid, n]); return sub; };

test('a plain assignment stays plain; a lab needs an area, an outcome and 1 to 8 competencies, and refuses files from other courses', async () => {
  const a = await L.createAssignment(db, t1, base); assert.equal((await pg.query('SELECT kind,competencies,exercise_files FROM assignments WHERE id=$1', [a.id])).rows[0].kind, 'assignment');
  const bad = [[{labArea: 'cooking'}, /area/i], [{labArea: undefined}, /area/i], [{expectedOutcome: 'short'}, /expected outcome/i], [{competencies: []}, /1 to 8/], [{competencies: Array(9).fill('A competency name')}, /1 to 8/], [{competencies: ['ab']}, /1 to 8/], [{competencies: ['Same skill here', 'same SKILL here']}, /different/], [{exerciseFiles: ['other']}, /not found for this course/], [{exerciseFiles: ['nope']}, /not found/], [{exerciseFiles: Array(6).fill('ex1')}, /up to 5/], [{kind: 'exam'}, /type/i]];
  for (const [patch, re] of bad) await assert.rejects(L.createAssignment(db, t1, {...lab, ...patch}), e => (e instanceof Invalid || e instanceof rbac.Denied) && e.status === 400 && re.test(e.message + Object.values(e.fields || {}).join(' ')), JSON.stringify(patch).slice(0, 60));
  const ok = await L.createAssignment(db, t1, lab); const row = (await pg.query('SELECT kind,lab_area,expected_outcome,competencies,exercise_files FROM assignments WHERE id=$1', [ok.id])).rows[0];
  assert.deepEqual([row.kind, row.lab_area], ['lab', 'tally']); assert.equal(JSON.parse(row.competencies).length, 2); assert.deepEqual(JSON.parse(row.exercise_files), ['ex1']);
  await denied(L.createAssignment(db, as('t2', 'trainer'), lab), 403); await denied(L.createAssignment(db, l1, lab), 403);
});

test('learners see the lab with its expected outcome, competencies and exercise files (names only, no keys)', async () => {
  const id = (await L.createAssignment(db, t1, {...lab, title: 'Visible lab'})).id; await publish(id);
  const mine = (await L.availableAssignments(db, l1, now)).find(a => a.id === id);
  assert.equal(mine.kind, 'lab'); assert.equal(mine.labArea, 'tally'); assert.match(mine.expectedOutcome, /control totals/); assert.equal(mine.competencies.length, 2); assert.deepEqual(mine.exerciseFiles.map(f => f.name), ['company-data.xlsx']);
  assert.ok(!JSON.stringify(mine).includes('storage_key') && !JSON.stringify(mine).includes('course/c1/ex1'));
  assert.ok(!(await L.availableAssignments(db, as('l2', 'learner'), now)).some(a => a.id === id), 'a learner of another course does not see it');
});

test('accepting lab work can verify competencies from the lab\'s own list; the evaluator and time are recorded; resubmission updates, not duplicates', async () => {
  const id = (await L.createAssignment(db, t1, {...lab, title: 'Verify lab'})).id; await publish(id); const sub = await submit(id);
  await denied(L.reviewSubmission(db, t1, sub, {status: 'accepted', score: 80, feedback: 'Good work overall.', competencies: ['Not in the list']}, now), 400, /lab's own list/);
  await denied(L.reviewSubmission(db, t1, sub, {status: 'needs_resubmission', score: 40, feedback: 'Please redo the GST step.', competencies: ['Posts a sales voucher with the correct GST']}, now), 400, /only when the work is accepted/);
  await denied(L.reviewSubmission(db, t1, sub, {status: 'accepted', score: 80, feedback: 'Good work overall.', competencies: 'x'}, now), 400);
  assert.equal((await pg.query('SELECT status FROM assignment_submissions WHERE id=$1', [sub])).rows[0].status, 'submitted', 'refused reviews change nothing');
  await L.reviewSubmission(db, t1, sub, {status: 'accepted', score: 85, feedback: 'Well done, the totals agree.', competencies: ['Posts a sales voucher with the correct GST']}, now);
  const rec = (await pg.query("SELECT * FROM competency_records WHERE student_id='l1' AND assignment_id=$1", [id])).rows; assert.equal(rec.length, 1); assert.deepEqual([rec[0].competency, rec[0].verified_by, Number(rec[0].verified_at), rec[0].course_id], ['Posts a sales voucher with the correct GST', 't1', now, 'c1']);
  const plain = (await L.createAssignment(db, t1, {...base, title: 'Plain work'})).id; await publish(plain); const ps = await submit(plain);
  await denied(L.reviewSubmission(db, t1, ps, {status: 'accepted', score: 70, feedback: 'Fine work, thank you.', competencies: ['Anything at all']}, now), 400, /only on a practical lab/);
  const lab2 = (await L.createAssignment(db, t1, {...lab, title: 'Second lab', exerciseFiles: []})).id; await publish(lab2); const s1 = await submit(lab2);
  await L.reviewSubmission(db, t1, s1, {status: 'needs_resubmission', score: 50, feedback: 'Redo the second part please.'}, now); const s2 = await submit(lab2, 'l1', 2);
  await L.reviewSubmission(db, t1, s2, {status: 'accepted', score: 90, feedback: 'Now it is correct and complete.', competencies: ['Reads the GST summary report', 'Reads the GST summary report']}, now + 1000);
  assert.equal((await pg.query("SELECT count(*)::int n FROM competency_records WHERE assignment_id=$1", [lab2])).rows[0].n, 1, 'duplicates in the request make one record');
});

test('the learner sees verified skills on their results; the trainer sees them on the learner; nobody else\'s', async () => {
  const r = (await R.myResults(db, l1, now + 5000)).courses.find(c => c.courseId === 'c1'); assert.ok(r.competencies.length >= 2); assert.ok(r.competencies.every(c => c.verifiedBy === 'Name t1' && c.verifiedAt > 0));
  assert.ok(r.competencies.some(c => c.competency === 'Posts a sales voucher with the correct GST' && c.lab === 'Verify lab'));
  assert.deepEqual((await R.myResults(db, as('l2', 'learner'), now)).courses[0].competencies, []);
  const v = await L.learnerProgressForStaff(db, t1, 'l1', now); assert.ok(v.competencies.length >= 2 && v.competencies.every(c => c.verifier === 'Name t1'));
  await denied(L.learnerProgressForStaff(db, as('t2', 'trainer'), 'l1', now), 404);
});
