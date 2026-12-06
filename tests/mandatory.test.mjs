// Announcements, CSV exports and privacy (profile, data export, erasure).
import test from 'node:test';
import assert from 'node:assert/strict';
import {loadLib} from './load-ts.mjs';
import {newDb} from './pg-adapter.mjs';

const load = await loadLib(['rbac', 'announcements', 'exports', 'privacy', 'storage']);
const rbac = await load('rbac'), AN = await load('announcements'), EX = await load('exports'), PR = await load('privacy'), {MemoryStorage} = await load('storage'), {Invalid} = await load('invalid');
const {db, pg} = await newDb();
const now = Date.now(), H = 3600_000, D = 24 * H;
const users = {a1: 'admin', a2: 'institute_admin', ah: 'academic_head', t1: 'trainer', t2: 'trainer', c1: 'counsellor', l1: 'learner', l2: 'learner', l3: 'learner', p1: 'parent'};
for (const [id, role] of Object.entries(users)) await db.prepare('INSERT INTO students(id,name,email,phone,place,password_hash,salt,created,role) VALUES(?,?,?,?,?,?,?,?,?)').bind(id, id === 'l2' ? '=HYPERLINK("http://evil")' : 'Name ' + id.toUpperCase(), id + '@x.in', '9000000000', 'Madurai', 'secret-hash', 'salt', 1, role).run();
await pg.exec(`INSERT INTO courses(id,title,category,summary,duration,fee,weeks) VALUES ('c1','Course One','x','s','8w',0,4);
 INSERT INTO teaching(staff_id,course_id) VALUES ('t1','c1');
 INSERT INTO enrolments(student_id,course_id,starts,active) VALUES ('l1','c1',${now - 9 * D},1),('l2','c1',${now - 9 * D},1),('l3','c1',${now},1);
 INSERT INTO batches(id,code,course_id,mode,trainer_id,capacity,starts_on,status,created) VALUES ('b1','CB-1','c1','online','t1',10,${now - 9 * D},'running',1),('b2','CB-2','c1','online','t2',10,${now},'running',1);
 INSERT INTO batch_members(batch_id,student_id,status,joined) VALUES ('b1','l1','active',${now}),('b1','l2','active',${now}),('b2','l3','active',${now});
 INSERT INTO batch_sessions(id,batch_id,trainer_id,starts,ends,topic,status) VALUES ('s1','b1','t1',${now - 5 * D},${now - 5 * D + H},'Folders, files','held'),('s2','b1','t1',${now - 4 * D},${now - 4 * D + H},'Safe browsing','held');
 INSERT INTO attendance(session_id,student_id,status,marked_by,marked_at) VALUES ('s1','l1','present','t1',1),('s2','l1','absent','t1',1),('s1','l2','late','t1',1);
 INSERT INTO progress(student_id,lesson_id,completed) VALUES ('l1','wk:c1:1',1),('l1','wk:c1:2',1);
 INSERT INTO quizzes(id,course_id,title,kind,week,duration_minutes,pass_percent,max_attempts,pool_size,state,created_by,approved_by,results_release,created) VALUES ('q1','c1','Week 1 quiz','weekly',1,20,50,2,1,'published','ah','a1','immediate',1);
 INSERT INTO quiz_attempts(id,quiz_id,student_id,attempt_no,started,deadline,status,served,graded,score,max_score,released,submitted_at) VALUES ('a1','q1','l1',1,1,1,'submitted','{}','{}',8,10,0,2),('a2','q1','l1',2,3,3,'submitted','{}','{}',4,10,0,4);
 INSERT INTO assignments(id,course_id,week,title,brief,rubric,state,created_by,approved_by,created) VALUES ('as1','c1',1,'Poster','brief','[]','published','t1','ah',1);
 INSERT INTO assignment_submissions(id,assignment_id,assignment_version,student_id,attempt,content,status,score,feedback,created) VALUES ('sub1','as1',1,'l1',1,'My private poster notes','accepted',90,'Well done',1);
 INSERT INTO tutor_messages(id,user_id,course_id,role,content,created) VALUES ('m1','l1','c1','user','a private question about my weakness',1);
 INSERT INTO certificates(id,student_id,course_id,verify_code,issued_by,issued_at) VALUES ('ce1','l1','c1','ADV-TESTCODE1234','ah',1);
 INSERT INTO invoices(id,student_id,course_id,amount,created_by,created) VALUES ('i1','l1','c1',5000,'a1',1);
 INSERT INTO notifications(id,user_id,kind,title,body,link,dedupe_key,created) VALUES ('n1','l1','x','Hello','b','/','k1',1);`);
const as = id => ({id, role: users[id]});
const denied = (p, status, re) => assert.rejects(p, e => e instanceof rbac.Denied && (status === undefined || e.status === status) && (!re || re.test(e.message)));
const n = async (sql, args = []) => (await pg.query(sql, args)).rows[0].n;

test('trainers write to their own batches only; operations staff to any batch or everyone; learners cannot post', async () => {
  const ok = await AN.postAnnouncement(db, as('t1'), {batchId: 'b1', title: 'Class moved', body: 'Tomorrow\'s class is at 11 am.\nBring your notes.'}); assert.equal(ok.notified, 2);
  await denied(AN.postAnnouncement(db, as('t1'), {batchId: 'b2', title: 'Not mine', body: 'x'}), 403); await denied(AN.postAnnouncement(db, as('t1'), {title: 'To all', body: 'x'}), 403, /operations staff/);
  for (const id of ['l1', 'c1', 'p1']) await denied(AN.postAnnouncement(db, as(id), {batchId: 'b1', title: 'Nope', body: 'x'}), 403);
  await denied(AN.postAnnouncement(db, null, {batchId: 'b1', title: 'Nope', body: 'x'}), 403); await denied(AN.postAnnouncement(db, as('t1'), {batchId: 'zzz', title: 'Nope', body: 'x'}), 404);
  assert.equal((await AN.postAnnouncement(db, as('ah'), {batchId: 'b2', title: 'Academic notice', body: 'For batch two.'})).notified, 1);
  assert.equal((await AN.postAnnouncement(db, as('a1'), {title: 'Holiday notice', body: 'The institute is closed on Monday.'})).notified, 3, 'every active learner');
});

test('announcement fields are validated and refused ones are not saved', async () => {
  const before = await n('SELECT count(*)::int n FROM announcements');
  for (const patch of [{title: 'ab'}, {title: 'x'.repeat(151)}, {body: ''}, {body: '   '}, {body: 'x'.repeat(3001)}, {title: 'bad\u0000title'}, {body: 12}]) await assert.rejects(AN.postAnnouncement(db, as('t1'), {batchId: 'b1', title: 'Fine title', body: 'Fine body', ...patch}), e => e instanceof Invalid && e.status === 400, JSON.stringify(patch).slice(0, 40));
  assert.equal(await n('SELECT count(*)::int n FROM announcements'), before);
});

test('learners read only their batch\'s and the all-learner announcements; removal hides one; only the author or operations staff remove', async () => {
  const mine = await AN.learnerAnnouncements(db, as('l1')); assert.deepEqual(mine.map(a => a.title).sort(), ['Class moved', 'Holiday notice']);
  const other = await AN.learnerAnnouncements(db, as('l3')); assert.deepEqual(other.map(a => a.title).sort(), ['Academic notice', 'Holiday notice']);
  await denied(AN.learnerAnnouncements(db, as('t1')), 403); await denied(AN.learnerAnnouncements(db, null), 403);
  const id = (await pg.query("SELECT id FROM announcements WHERE title='Class moved'")).rows[0].id;
  await denied(AN.removeAnnouncement(db, as('t2'), id), 403); await denied(AN.removeAnnouncement(db, as('l1'), id), 403); await denied(AN.removeAnnouncement(db, as('t1'), 'nope'), 404);
  await AN.removeAnnouncement(db, as('t1'), id); await denied(AN.removeAnnouncement(db, as('t1'), id), 409);
  assert.ok(!(await AN.learnerAnnouncements(db, as('l1'))).some(a => a.title === 'Class moved'), 'a removed announcement disappears for learners');
  assert.equal(await n("SELECT count(*)::int n FROM announcements WHERE id=$1", [id]), 1, 'it is kept for the audit trail');
});

test('an announcement can be edited by its author or operations staff; the audience stays, removed ones cannot be edited, learners see the corrected wording', async () => {
  const {id} = await AN.postAnnouncement(db, as('t1'), {batchId: 'b1', title: 'Class at 10', body: 'Bring your laptop.'});
  await denied(AN.editAnnouncement(db, as('t2'), id, {title: 'Class at 11', body: 'Bring your laptop.'}), 403); await denied(AN.editAnnouncement(db, as('l1'), id, {title: 'Class at 11', body: 'x'}), 403);
  await denied(AN.editAnnouncement(db, as('t1'), 'nope', {title: 'Class at 11', body: 'x'}), 404);
  await assert.rejects(AN.editAnnouncement(db, as('t1'), id, {title: 'ab', body: 'x'}));
  await AN.editAnnouncement(db, as('t1'), id, {title: 'Class at 11', body: 'Bring your laptop and charger.'});
  const seen = (await AN.learnerAnnouncements(db, as('l1'))).find(a => a.id === id); assert.equal(seen.title, 'Class at 11'); assert.equal(seen.body, 'Bring your laptop and charger.');
  assert.equal((await pg.query("SELECT batch_id FROM announcements WHERE id=$1", [id])).rows[0].batch_id, 'b1', 'the audience does not change');
  assert.equal((await pg.query("SELECT count(*)::int n FROM notifications WHERE dedupe_key=$1 AND title='Class at 11'", [`announcement:${id}`])).rows[0].n > 0, true, 'the notification shows the corrected title');
  await AN.removeAnnouncement(db, as('t1'), id); await denied(AN.editAnnouncement(db, as('t1'), id, {title: 'Class at 12', body: 'x'}), 409);
});

test('staff view: a trainer sees their batches and posts; operations staff see everything and can broadcast', async () => {
  const t = await AN.staffAnnouncements(db, as('t1')); assert.deepEqual(t.batches.map(b => b.code), ['CB-1']); assert.equal(t.canBroadcast, false); assert.ok(t.posted.every(p => p.author === 'Name T1'));
  const a = await AN.staffAnnouncements(db, as('a1')); assert.deepEqual(a.batches.map(b => b.code), ['CB-1', 'CB-2']); assert.equal(a.canBroadcast, true);
  await denied(AN.staffAnnouncements(db, as('l1')), 403);
});

test('exports: access follows the screens, content is right, and formulas cannot run in a spreadsheet', async () => {
  assert.equal(EX.csvCell('=1+1'), "'=1+1"); assert.equal(EX.csvCell('@SUM(A1)'), "'@SUM(A1)"); assert.equal(EX.csvCell('-5'), "'-5"); assert.equal(EX.csvCell('a,b'), '"a,b"'); assert.equal(EX.csvCell('say "hi"'), '"say ""hi"""'); assert.equal(EX.csvCell(null), ''); assert.equal(EX.csvCell(0), '0');
  const roster = await EX.exportRoster(db, as('t1'), 'b1'); assert.equal(roster.filename, 'roster-cb-1.csv'); assert.ok(roster.csv.startsWith('﻿'));
  const lines = roster.csv.replace('﻿', '').trim().split('\r\n'); assert.equal(lines.length, 3);
  assert.match(lines[2], /^Name L1,l1@x\.in,9000000000,active,\d{4}-\d\d-\d\d,2,1,2,50$/); assert.match(lines[1], /^"'=HYPERLINK/, 'a name that starts with = is neutralised');
  await denied(EX.exportRoster(db, as('t2'), 'b1'), 404); await denied(EX.exportRoster(db, as('l1'), 'b1'), 403); await denied(EX.exportRoster(db, as('c1'), 'b1'), 403); await denied(EX.exportRoster(db, null, 'b1'), 403); await denied(EX.exportRoster(db, as('t1'), 'nope'), 404);
  assert.ok((await EX.exportRoster(db, as('ah'), 'b2')).csv.includes('Name L3'));
  const att = (await EX.exportAttendance(db, as('t1'), 'b1')).csv; assert.match(att, /Folders, files|"Folders, files"/); assert.match(att, /Name L1,l1@x\.in,present/); assert.match(att, /Name L1,l1@x\.in,absent/);
  const res = (await EX.exportResults(db, as('t1'), 'b1')).csv; assert.match(res, /Name L1,l1@x\.in,Quiz,Week 1 quiz,weekly,2,80,100,Passed,Yes/, 'best attempt, 80% of two attempts'); assert.match(res, /Assignment,Poster,Week 1,,90,100,accepted,Yes/);
  await denied(EX.exportResults(db, as('t2'), 'b1'), 404);
});

test('leads export: all for administrators, own for counsellors, nobody else', async () => {
  await pg.exec(`INSERT INTO leads(id,name,email,phone,phone_norm,place,status,request_type,contact_pref,message,consent_at,created,updated,owner_id,source,source_detail,priority) VALUES
    ('ld1','Lead One','one@x.in','9111111111','9111111111','Trichy','new','callback','phone','',1,${now},${now},'c1','website','skill-challenge','hot'),('ld2','=cmd|calc','two@x.in','9222222222','9222222222','Madurai','new','enquiry','phone','',1,${now},${now},NULL,'website','x','normal')`);
  const all = (await EX.exportLeads(db, as('a1'))).csv; assert.match(all, /Lead One/); assert.match(all, /'=cmd\|calc/);
  const mine = (await EX.exportLeads(db, as('c1'))).csv; assert.match(mine, /Lead One/); assert.ok(!/two@x\.in/.test(mine));
  for (const id of ['l1', 't1', 'p1']) await denied(EX.exportLeads(db, as(id)), 403); await denied(EX.exportLeads(db, null), 403);
});

test('profile: contact details are validated and only the signed-in person\'s own are changed', async () => {
  for (const patch of [{phone: '12'}, {phone: ''}, {place: '<b>'}, {place: 'x'}]) await assert.rejects(PR.updateMyContact(db, as('l1'), {phone: '9876543210', place: 'Trichy', ...patch}), e => e instanceof Invalid);
  const r = await PR.updateMyContact(db, as('l1'), {phone: '+91 98765 43210', place: 'Trichy'}); assert.equal(r.phone, '9876543210');
  assert.equal((await pg.query("SELECT place FROM students WHERE id='l1'")).rows[0].place, 'Trichy'); assert.equal((await pg.query("SELECT place FROM students WHERE id='l2'")).rows[0].place, 'Madurai');
  await denied(PR.updateMyContact(db, null, {phone: '9876543210', place: 'Trichy'}), 403);
  const p = await PR.myProfile(db, as('l1')); assert.equal(p.profile.email, 'l1@x.in'); assert.ok(!('password_hash' in p.profile)); assert.equal(p.canRequestErasure, true); assert.equal((await PR.myProfile(db, as('t1'))).canRequestErasure, false);
});

test('data export contains the person\'s own records and never password material or other people\'s data', async () => {
  await pg.exec(`INSERT INTO employers(id,name,created_by,created,updated) VALUES ('em1','Retired Employer','a1',1,1);
    INSERT INTO opportunities(id,employer_id,title,kind,description,source_note,apply_by,created_by,created) VALUES ('op1','em1','Retired role','job','d','s',1,'a1',1);
    INSERT INTO job_applications(id,opportunity_id,user_id,created,updated) VALUES ('ja1','op1','l1',1,1),('ja2','op1','l2',1,1);
    INSERT INTO placement_outcomes(id,user_id,employer_id,application_id,role_title,kind,start_date,evidence,recorded_by,created) VALUES ('po1','l1','em1','ja1','Retired role','job','2026-01-01','offer letter seen by staff','a1',1),('po2','l2','em1','ja2','Retired role','job','2026-01-01','offer letter seen by staff','a1',1)`);   // records of the retired placement feature stay exportable and erasable
  const d = await PR.exportMyData(db, as('l1')); const text = JSON.stringify(d);
  assert.equal(d.placementOutcomes.length, 1, 'the retired placement records are exported'); assert.equal(d.placementOutcomes[0].role_title, 'Retired role'); assert.equal(d.jobApplications.length, 1);
  assert.equal(d.account.email, 'l1@x.in'); assert.ok(!/secret-hash|password_hash|"salt"/.test(text)); assert.ok(!/l2@x\.in|l3@x\.in/.test(text), 'nobody else\'s details');
  assert.equal(d.batches[0].code, 'CB-1'); assert.equal(d.attendance.length, 2); assert.equal(d.quizAttempts.length, 2); assert.equal(d.assignments[0].content, 'My private poster notes'); assert.equal(d.certificates[0].verify_code, 'ADV-TESTCODE1234');
  assert.equal(d.tutorConversations[0].content, 'a private question about my weakness'); assert.ok(d.notifications.some(x => x.title === 'Hello'));
  await denied(PR.exportMyData(db, null), 403);
});

test('erasure: requested by the person, reviewed by another administrator, then anonymised; records stay, details go', async () => {
  await denied(PR.requestErasure(db, as('t1'), 'x'), 403, /administrator/); await denied(PR.requestErasure(db, null, 'x'), 403); await assert.rejects(PR.requestErasure(db, as('l1'), 'x'.repeat(501)), e => e instanceof rbac.Denied && e.status === 400);
  const req = await PR.requestErasure(db, as('l1'), 'I am leaving the course'); assert.ok(req.id);
  await denied(PR.requestErasure(db, as('l1'), 'again'), 409, /already/);
  assert.ok(await n("SELECT count(*)::int n FROM notifications WHERE kind='privacy.erasure_requested'") >= 2, 'administrators are told');
  for (const id of ['l1', 't1', 'ah', 'c1']) await denied(PR.listDataRequests(db, as(id)), 403);
  const list = await PR.listDataRequests(db, as('a1')); assert.equal(list[0].status, 'open'); assert.equal(list[0].name, 'Name L1');
  for (const id of ['l1', 't1', 'ah']) await denied(PR.resolveDataRequest(db, as(id), req.id, 'complete', ''), 403);
  await denied(PR.resolveDataRequest(db, as('a1'), req.id, 'maybe', ''), 400); await denied(PR.resolveDataRequest(db, as('a1'), req.id, 'decline', 'no'), 400); await denied(PR.resolveDataRequest(db, as('a1'), 'nope', 'complete', ''), 404);
  const storage = new MemoryStorage(); await pg.exec("INSERT INTO files(id,owner_id,context,context_id,name,mime,size,sha256,storage_key,created) VALUES ('f1','l1','assignment_submission','sub1','poster.png','image/png',10,'abc','submissions/l1/f1',1)"); await storage.put('submissions/l1/f1', new Uint8Array([1, 2, 3]), 'image/png');
  const done = await PR.resolveDataRequest(db, as('a1'), req.id, 'complete', 'Verified by phone', storage); assert.equal(done.objectsRemoved, 1); assert.equal(await storage.get('submissions/l1/f1'), null, 'the stored file is deleted');
  const u = (await pg.query("SELECT * FROM students WHERE id='l1'")).rows[0]; assert.equal(u.name, 'Former user'); assert.equal(u.email, 'erased-l1@erased.invalid'); assert.equal(u.phone, ''); assert.equal(u.place, ''); assert.equal(Number(u.active), 0); assert.notEqual(u.password_hash, 'secret-hash');
  for (const t of ['notifications|user_id', 'tutor_messages|user_id', 'sessions|student_id']) { const [tbl, col] = t.split('|'); assert.equal(await n(`SELECT count(*)::int n FROM ${tbl} WHERE ${col}='l1'`), 0, tbl); }
  assert.equal((await pg.query("SELECT content FROM assignment_submissions WHERE id='sub1'")).rows[0].content, '[erased]');
  assert.equal(await n("SELECT count(*)::int n FROM placement_outcomes WHERE user_id='l1'"), 0, 'placement records are erased'); assert.equal(await n("SELECT count(*)::int n FROM job_applications WHERE user_id='l1'"), 0); assert.equal(await n("SELECT count(*)::int n FROM placement_outcomes WHERE user_id='l2'"), 1, "nobody else's placement record is touched");
  assert.equal(await n("SELECT count(*)::int n FROM certificates WHERE student_id='l1'"), 1, 'the certificate is kept'); assert.equal(await n("SELECT count(*)::int n FROM invoices WHERE student_id='l1'"), 1, 'the invoice is kept');
  assert.equal(await n("SELECT count(*)::int n FROM attendance WHERE student_id='l1'"), 2); assert.equal(await n("SELECT count(*)::int n FROM quiz_attempts WHERE student_id='l1'"), 2, 'attendance and marks are kept');
  await denied(PR.resolveDataRequest(db, as('a1'), req.id, 'complete', ''), 409, /already handled/);
  assert.ok(await n("SELECT count(*)::int n FROM audit WHERE action='erasure-complete'") === 1);
  assert.ok(!JSON.stringify(await pg.query("SELECT * FROM audit WHERE action IN ('erasure-complete','erasure-request')")).includes('l1@x.in'), 'the audit trail holds no personal details');
});

test('erasure rules: decline needs a reason; you cannot handle your own request; staff accounts and unknown requests are refused; a request can be withdrawn', async () => {
  const req = await PR.requestErasure(db, as('l3'), ''); await PR.withdrawErasureRequest(db, as('l3')); await denied(PR.withdrawErasureRequest(db, as('l3')), 404);
  const req2 = await PR.requestErasure(db, as('l3'), 'Changed my mind later'); await PR.resolveDataRequest(db, as('a1'), req2.id, 'decline', 'We could not verify your identity.');
  assert.equal(Number((await pg.query("SELECT active FROM students WHERE id='l3'")).rows[0].active), 1, 'a declined request changes nothing');
  await denied(PR.anonymiseAccount(db, 't1'), 409, /Only learner and parent/); await denied(PR.anonymiseAccount(db, 'nope'), 404);
  await pg.exec("UPDATE students SET role='parent' WHERE id='l2'");   // an administrator cannot close their own account through their own request
  await pg.exec("INSERT INTO data_requests(id,user_id,kind,created) VALUES ('self','a1','erasure',1)");
  await denied(PR.resolveDataRequest(db, as('a1'), 'self', 'complete', ''), 403, /Another administrator/);
});
