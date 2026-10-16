process.env.STAFF_EMAIL_DOMAINS = 'x.in,bulk.test,adivas.test,example.com';   // fixtures use their own domains; the default rule is tested below
import test from 'node:test';
import assert from 'node:assert/strict';
import {loadLib} from './load-ts.mjs';
import {newDb} from './pg-adapter.mjs';

const load = await loadLib(['rbac', 'bulk-invite']);
const rbac = await load('rbac'), BI = await load('bulk-invite');
const {db, pg} = await newDb();
for (const [id, role] of [['sa', 'super_admin'], ['ia', 'institute_admin'], ['ah', 'academic_head'], ['l1', 'learner']]) await db.prepare('INSERT INTO students(id,name,email,phone,place,password_hash,salt,created,role) VALUES(?,?,?,?,?,?,?,?,?)').bind(id, 'Name ' + id, id + '@x.in', '9000000000', 'Madurai', 'h', 's', 1, role).run();
const as = (id, role) => ({id, role});
const denied = (p, status, re) => assert.rejects(p, e => e instanceof rbac.Denied && (status === undefined || e.status === status) && (!re || re.test(e.message)));
const H = 'name,email,phone,place,role,audience\r\n', URL = 'https://school.techadivas.com';
const count = async () => (await pg.query("SELECT count(*)::int n FROM students WHERE email LIKE '%@bulk.test'")).rows[0].n;

test('only administrators; an empty, oversized or wrong-header file is refused with instructions', async () => {
  for (const [id, role] of [['ah', 'academic_head'], ['l1', 'learner']]) await denied(BI.bulkInvite(db, as(id, role), H, URL, false), 403); await denied(BI.bulkInvite(db, null, H, URL, false), 403);
  await denied(BI.bulkInvite(db, as('ia', 'institute_admin'), '  ', URL, false), 400, /empty/); await denied(BI.bulkInvite(db, as('ia', 'institute_admin'), 'name,email\r\nA,b', URL, false), 400, /missing: phone, place, role, audience/);
  await denied(BI.bulkInvite(db, as('ia', 'institute_admin'), H + Array.from({length: 101}, (_, i) => `Person ${i},p${i}@bulk.test,9876543210,Madurai,learner,college`).join('\r\n'), URL, false), 400, /at most 100/);
  await denied(BI.bulkInvite(db, as('ia', 'institute_admin'), 'x'.repeat(200_001), URL, false), 400, /too large/); await denied(BI.bulkInvite(db, as('ia', 'institute_admin'), 'name,"unterminated', URL, false), 400, /not closed/);
});

test('a dry run lists every problem by row and creates nothing', async () => {
  const file = H + [
    'Meena Kumar,meena@bulk.test,9876543210,Madurai,learner,college', 'Arun Prakash,arun@bulk.test,98765 43211,Trichy,learner,school', 'Bad Phone,badphone@bulk.test,123,Madurai,learner,college', 'R2D2,robot@bulk.test,9876543212,Madurai,learner,college',
    'No Email,nope,9876543213,Madurai,learner,college', 'Wrong Role,role@bulk.test,9876543214,Madurai,emperor,college', 'Meena Again,meena@bulk.test,9876543215,Madurai,learner,college', 'Already Here,l1@x.in,9876543216,Madurai,learner,college',
    'Boss Wanted,boss@bulk.test,9876543217,Madurai,admin,college', 'Tamil Name தமிழ்,x@bulk.test,9876543218,Madurai,learner,college'].join('\r\n');
  const r = await BI.bulkInvite(db, as('ia', 'institute_admin'), file, URL, false);
  assert.equal(r.committed, false); assert.deepEqual(r.summary, {total: 10, valid: 3, exists: 1, errors: 6}); assert.equal(await count(), 0);
  const by = n => r.rows.find(x => x.line === n);
  assert.equal(by(2).status, 'ok'); assert.equal(by(3).status, 'ok'); assert.match(by(4).errors.join(), /10-digit mobile/); assert.match(by(5).errors.join(), /letters, spaces/); assert.match(by(6).errors.join(), /valid email/); assert.match(by(7).errors.join(), /account role/i);
  assert.match(by(8).errors.join(), /more than once/); assert.equal(by(9).status, 'exists'); assert.match(by(10).errors.join(), /super administrator/); assert.equal(by(11).status, 'ok', 'Tamil letters in a name are fine');
  const sa = await BI.bulkInvite(db, as('sa', 'super_admin'), H + 'Boss Wanted,boss@bulk.test,9876543217,Madurai,admin,college', URL, false); assert.equal(sa.rows[0].status, 'ok', 'a super administrator may invite administrators');
});

test('committing invites only the valid rows, each as an inactive account with an invitation and an email', async () => {
  const file = H + ['Meena Kumar,meena@bulk.test,9876543210,Madurai,learner,college', 'Arun Prakash,arun@bulk.test,98765 43211,Trichy,learner,school', 'Bad Phone,badphone@bulk.test,123,Madurai,learner,college'].join('\r\n');
  const r = await BI.bulkInvite(db, as('ia', 'institute_admin'), file, URL, true);
  assert.equal(r.invited, 2); assert.equal(r.failed, 0); assert.deepEqual(r.rows.map(x => x.status), ['invited', 'invited', 'error']); assert.equal(await count(), 2);
  const u = (await pg.query("SELECT role,audience,phone,must_change,invited_at,activated_at FROM students WHERE email='arun@bulk.test'")).rows[0]; assert.deepEqual([u.role, u.audience, u.phone], ['learner', 'school', '9876543211']); assert.ok(Number(u.invited_at) > 0 && !u.activated_at);
  assert.equal((await pg.query("SELECT count(*)::int n FROM password_resets r JOIN students s ON s.id=r.user_id WHERE s.email LIKE '%@bulk.test' AND r.purpose='invite'")).rows[0].n, 2);
  assert.equal((await pg.query("SELECT count(*)::int n FROM email_outbox WHERE kind='invite' AND to_email LIKE '%@bulk.test'")).rows[0].n, 2);
  assert.ok(!JSON.stringify(r).includes('token='), 'no invitation link is returned to the browser');
  const again = await BI.bulkInvite(db, as('ia', 'institute_admin'), file, URL, false); assert.equal(again.summary.exists, 2);
  await denied(BI.bulkInvite(db, as('ia', 'institute_admin'), H + 'Meena Kumar,meena@bulk.test,9876543210,Madurai,learner,college', URL, true), 400, /nothing valid/);
});
