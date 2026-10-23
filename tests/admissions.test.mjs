process.env.STAFF_EMAIL_DOMAINS = 'x.in,x.test';
import test from 'node:test';
import assert from 'node:assert/strict';
import {loadLib} from './load-ts.mjs';
import {newDb} from './pg-adapter.mjs';

// Admissions: lead -> application -> decision by someone else -> enrolment (account + batch seat) -> Finance bills.
const load = await loadLib(['rbac', 'passwords', 'mailer', 'site', 'outbox', 'validate', 'invalid', 'invite', 'reset', 'notifications', 'fees', 'ops', 'desk', 'admissions']);
const rbac = await load('rbac'), A = await load('admissions'), D = await load('desk');
const {db, pg} = await newDb();
const BASE = 'https://school.example', now = Date.now(), DAY = 86400_000;
const users = {c1: 'counsellor', c2: 'counsellor', ia: 'institute_admin', ia2: 'institute_admin', sa: 'super_admin', f1: 'finance_admin', ah: 'academic_head', t1: 'trainer', l9: 'learner'};
for (const [id, role] of Object.entries(users)) await db.prepare('INSERT INTO students(id,name,email,phone,place,password_hash,salt,created,role,audience) VALUES(?,?,?,?,?,?,?,?,?,?)').bind(id, 'Name ' + id, id + '@x.in', '9000000000', 'Madurai', 'h', 's', now, role, 'college').run();
await pg.exec(`INSERT INTO courses(id,title,category,summary,duration,fee,weeks) VALUES ('cb','Computer Basics','x','s','6w',0,6),('dca','DCA','x','s','24w',0,24);
 INSERT INTO course_fees(course_id,amount,updated_by,updated) VALUES ('cb',6000,'sa',${now});
 INSERT INTO batches(id,code,course_id,mode,trainer_id,capacity,starts_on,status,created) VALUES ('b1','CB-1','cb','offline','t1',1,${now + DAY},'open',${now}),('b2','CB-2','cb','online','t1',5,${now + 2 * DAY},'planned',${now}),('bd','DCA-1','dca','offline','t1',5,${now},'open',${now}),('bx','CB-OLD','cb','offline','t1',5,${now},'completed',${now})`);
let n = 0;
const lead = async (owner = 'c1', extra = {}) => { const id = 'ld' + ++n; await pg.query("INSERT INTO leads(id,name,email,phone,phone_norm,status,created,updated,owner_id,assigned_at,interest_course_id) VALUES($1,$2,$3,$4,$5,$6,1,1,$7,1,$8)", [id, extra.name || 'Applicant ' + n, extra.email || `app${n}@x.test`, '98765000' + String(10 + n), '98765000' + String(10 + n), extra.status || 'qualified', owner, extra.course === undefined ? 'cb' : extra.course]); return id; };
const as = id => ({id, role: users[id]});
const denied = (p, status, re) => assert.rejects(p, e => e instanceof rbac.Denied && (status === undefined || e.status === status) && (!re || re.test(e.message)), 'expected Denied ' + (status ?? ''));
const row = async id => (await pg.query('SELECT * FROM applications WHERE id=$1', [id])).rows[0];
const leadRow = async id => (await pg.query('SELECT status,won_course_id FROM leads WHERE id=$1', [id])).rows[0];
let app1, l1;

test('a counsellor starts an application for their own lead; others cannot, and it is not duplicated', async () => {
  l1 = await lead('c1');
  await denied(A.createApplication(db, as('c2'), {leadId: l1}), 404);                    // someone else's lead looks missing
  await denied(A.createApplication(db, as('t1'), {leadId: l1}), 403);
  await denied(A.createApplication(db, null, {leadId: l1}), 403);
  await denied(A.createApplication(db, as('c1'), {leadId: l1, courseId: 'nope'}), 404);
  await denied(A.createApplication(db, as('c1'), {leadId: l1, preferredBatchId: 'bd'}), 400);    // a batch of another course
  await denied(A.createApplication(db, as('c1'), {leadId: l1, preferredBatchId: 'bx'}), 400);    // a closed batch
  const r = await A.createApplication(db, as('c1'), {leadId: l1, preferredBatchId: 'b1', audience: 'school', note: 'Parent called twice'});
  app1 = r.id; assert.match(r.reference, /^AD-\d{4}-[A-Z2-9]{5}$/);
  const a = await row(app1); assert.equal(a.status, 'submitted'); assert.equal(Number(a.fee_amount), 6000); assert.equal(a.audience, 'school');
  await denied(A.createApplication(db, as('c1'), {leadId: l1}), 409, /already has an open application/);
  await denied(A.createApplication(db, as('c1'), {leadId: await lead('c1', {status: 'lost'})}), 409, /lost/);
  await denied(A.createApplication(db, as('c1'), {leadId: await lead('c1', {course: null})}), 400, /Choose the course/);
});
test('the pipeline view is scoped: a counsellor sees their own applications, administrators see all', async () => {
  const mine = await A.listApplications(db, as('c1')); assert.equal(mine.applications.length, 1); assert.equal(mine.counts.submitted, 1); assert.equal(mine.canDecide, false);
  assert.equal((await A.listApplications(db, as('c2'))).applications.length, 0);
  const all = await A.listApplications(db, as('ia')); assert.equal(all.applications.length, 1); assert.equal(all.canDecide, true);
  assert.equal((await A.listApplications(db, as('ia'), {q: 'applicant'})).applications.length, 1); assert.equal((await A.listApplications(db, as('ia'), {q: 'zzz'})).applications.length, 0);
  await denied(A.listApplications(db, as('l9')), 403); await denied(A.listApplications(db, null), 403);
  await denied(A.getApplication(db, as('c2'), app1), 404);
  const d = await A.getApplication(db, as('c1'), app1); assert.equal(d.events.length, 1); assert.deepEqual(d.batches.map(b => b.code), ['CB-1', 'CB-2']); assert.equal(d.course_fee, 6000);
});
test('a decision needs the right role, a different person from the author, a fee, and a reason to reject', async () => {
  await denied(A.decideApplication(db, as('c1'), app1, true), 403);                      // counsellors cannot decide
  const own = (await A.createApplication(db, as('ia'), {leadId: await lead('ia')})).id;
  await denied(A.decideApplication(db, as('ia'), own, true), 403, /Another administrator/);   // maker-checker
  await denied(A.decideApplication(db, as('ia'), app1, false, {reason: 'no'}), 400);
  await denied(A.decideApplication(db, as('ia'), app1, true, {feeAmount: -5}), 400);
  const nofee = (await A.createApplication(db, as('c1'), {leadId: await lead('c1', {course: 'dca'})})).id;
  await denied(A.decideApplication(db, as('ia'), nofee, true), 400, /agreed with the applicant/);   // no approved fee on file for DCA
  await A.decideApplication(db, as('ia'), nofee, false, {reason: 'Not eligible for the programme'});
  assert.equal((await row(nofee)).status, 'rejected');
  await denied(A.decideApplication(db, as('ia2'), nofee, true), 409, /already rejected/);
  const r = await A.decideApplication(db, as('ia2'), app1, true, {feeAmount: 5500});
  assert.equal(r.status, 'approved'); const a = await row(app1); assert.equal(Number(a.fee_amount), 5500); assert.equal(Number(a.fee_confirmed), 1); assert.equal(a.decided_by, 'ia2');
  assert.equal((await leadRow(l1)).status, 'admission_offered');
  await denied(A.decideApplication(db, as('sa'), app1, true), 409);
});
test('Finance sees an approved applicant waiting for an invoice', async () => {
  const toBill = (await D.financeDesk(db, as('f1'))).toBill; assert.ok(toBill.some(t => t.id === app1 && t.fee === 6000));
});
test('enrolment is for administrators, needs an open batch of the course with a free seat, and creates the account', async () => {
  await denied(A.enrolApplication(db, as('c1'), app1, {batchId: 'b1'}, BASE), 403); await denied(A.enrolApplication(db, as('ah'), app1, {batchId: 'b1'}, BASE), 403); await denied(A.enrolApplication(db, as('f1'), app1, {batchId: 'b1'}, BASE), 403);
  await denied(A.enrolApplication(db, as('ia'), app1, {batchId: 'bd'}, BASE), 400); await denied(A.enrolApplication(db, as('ia'), app1, {batchId: 'bx'}, BASE), 400); await denied(A.enrolApplication(db, as('ia'), app1, {}, BASE), 400);
  await denied(A.enrolApplication(db, as('ia'), 'nope', {batchId: 'b1'}, BASE), 404);
  const r = await A.enrolApplication(db, as('ia'), app1, {batchId: 'b1'}, BASE);
  assert.equal(r.batch, 'CB-1'); assert.ok(r.studentId); assert.match(r.inviteUrl, /\/learn\/reset\?token=/, 'a learner invitation link is shown to the administrator as well as e-mailed');
  const a = await row(app1); assert.equal(a.status, 'enrolled'); assert.equal(a.student_id, r.studentId); assert.equal(a.batch_id, 'b1');
  const s = (await pg.query('SELECT role,audience,email FROM students WHERE id=$1', [r.studentId])).rows[0]; assert.equal(s.role, 'learner'); assert.equal(s.audience, 'school');
  assert.equal((await pg.query("SELECT count(*)::int n FROM batch_members WHERE batch_id='b1' AND student_id=$1 AND status='active' AND application_id=$2", [r.studentId, app1])).rows[0].n, 1);
  assert.equal((await pg.query('SELECT count(*)::int n FROM enrolments WHERE student_id=$1 AND course_id=\'cb\' AND active=1', [r.studentId])).rows[0].n, 1);
  assert.deepEqual(await leadRow(l1), {status: 'enrolled', won_course_id: 'cb'});
  assert.equal((await pg.query("SELECT count(*)::int n FROM notifications WHERE kind='admissions.enrolled'")).rows[0].n >= 1, true, 'Finance is told to raise the invoice');
  await denied(A.enrolApplication(db, as('ia'), app1, {batchId: 'b1'}, BASE), 409, /already enrolled/);
  await denied(A.withdrawApplication(db, as('ia'), app1, 'Changed my mind about it'), 409);
  assert.ok((await D.financeDesk(db, as('f1'))).toBill.some(t => t.id === app1), 'still waiting for an invoice after enrolment');
});
test('a full batch is refused without losing the account; the retry with another batch works, and an existing learner account is reused', async () => {
  const full = await lead('c1', {email: 'again@x.test'}), a2 = (await A.createApplication(db, as('c1'), {leadId: full})).id;
  await A.decideApplication(db, as('ia'), a2, true, {feeAmount: 6000});
  await denied(A.enrolApplication(db, as('ia'), a2, {batchId: 'b1'}, BASE), 409, /full/);          // capacity 1, taken
  assert.equal((await pg.query("SELECT count(*)::int n FROM students WHERE email='again@x.test'")).rows[0].n, 0, 'no account is created for a full batch');
  const r = await A.enrolApplication(db, as('ia'), a2, {batchId: 'b2'}, BASE); assert.equal(r.batch, 'CB-2');
  // the same person applies to another course with the same email: the existing learner account is reused
  const again = await lead('c1', {email: 'again@x.test', course: 'dca'}), a3 = (await A.createApplication(db, as('c1'), {leadId: again})).id;
  await A.decideApplication(db, as('ia'), a3, true, {feeAmount: 9000});
  const r3 = await A.enrolApplication(db, as('sa'), a3, {batchId: 'bd'}, BASE); assert.equal(r3.studentId, r.studentId); assert.equal(r3.inviteUrl, '');
});
test('withdrawing: the owner or an administrator, with a reason, before enrolment only', async () => {
  const w = (await A.createApplication(db, as('c1'), {leadId: await lead('c1')})).id;
  await denied(A.withdrawApplication(db, as('c2'), w, 'Applicant moved away'), 404); await denied(A.withdrawApplication(db, as('c1'), w, 'x'), 400);
  await A.withdrawApplication(db, as('c1'), w, 'Applicant moved away'); assert.equal((await row(w)).status, 'withdrawn');
  await denied(A.withdrawApplication(db, as('ia'), w, 'Applicant moved away'), 409);
  const again = (await A.createApplication(db, as('c1'), {leadId: (await row(w)).lead_id})).id; assert.ok(again, 'a new application can follow a withdrawn one');
});
test('every step is on the timeline and in the audit log', async () => {
  const d = await A.getApplication(db, as('ia'), app1); assert.deepEqual(d.events.map(e => e.kind), ['submitted', 'approved', 'enrolled']);
  const acts = (await pg.query("SELECT action FROM audit WHERE resource=$1 ORDER BY seq", [app1])).rows.map(r => r.action); assert.deepEqual(acts, ['application-create', 'application-approve', 'application-enrol']);
});
