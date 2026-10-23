process.env.QUIZ_QUESTIONS = '4';
import test from 'node:test';
import assert from 'node:assert/strict';
import {loadLib} from './load-ts.mjs';
import {newDb} from './pg-adapter.mjs';

// Races and role limits found in the validation review (fee approval, content publish, who can manage Finance).
const load = await loadLib(['rbac', 'mailer', 'notifications', 'fees', 'invite']);
const rbac = await load('rbac'), F = await load('fees'), I = await load('invite');
const {db, pg} = await newDb();
const users = {sa: 'super_admin', f1: 'finance_admin', f2: 'finance_admin', ia: 'institute_admin', ad: 'admin'};
for (const [id, role] of Object.entries(users)) await db.prepare('INSERT INTO students(id,name,email,phone,place,password_hash,salt,created,role,audience) VALUES(?,?,?,?,?,?,?,?,?,?)').bind(id, 'Name ' + id, id + '@x.in', '9000000000', 'Madurai', 'h', 's', Date.now(), role, 'college').run();
await pg.exec("INSERT INTO courses(id,title,category,summary,duration,fee,weeks) VALUES ('cb','Computer Basics','x','s','6w',0,6)");
const as = id => ({id, role: users[id]});
const denied = (p, status) => assert.rejects(p, e => e instanceof rbac.Denied && (status === undefined || e.status === status));
const fee = async () => (await pg.query("SELECT amount FROM course_fees WHERE course_id='cb'")).rows[0]?.amount;

test('a fee approval that loses a race to a withdrawal changes nothing', async () => {
  const {id} = await F.proposeFee(db, as('f1'), 'cb', 4000, 'Revised for the new batch year');
  const racing = {...db, batch: async list => { await F.withdrawFeeProposal(db, as('f1'), id); return db.batch(list); }};   // the proposer withdraws just before the write
  await denied(F.decideFee(racing, as('sa'), id, true), 409);
  assert.equal(await fee(), undefined, 'the course fee was not written');
  assert.equal((await pg.query('SELECT status FROM fee_proposals WHERE id=$1', [id])).rows[0].status, 'withdrawn');
});
test('a normal fee approval still writes the fee', async () => {
  const {id} = await F.proposeFee(db, as('f1'), 'cb', 4500, 'Second proposal for the batch year');
  await F.decideFee(db, as('sa'), id, true);
  assert.equal(Number(await fee()), 4500);
});
test('an institute administrator cannot manage Finance or administrator accounts; super administrators can', () => {
  for (const t of ['finance_admin', 'admin', 'institute_admin', 'super_admin']) assert.equal(I.mayCreateRole('institute_admin', t), false, t);
  for (const t of ['trainer', 'academic_head', 'learner', 'counsellor']) assert.equal(I.mayCreateRole('institute_admin', t), true, t);
  for (const t of ['finance_admin', 'super_admin', 'trainer']) { assert.equal(I.mayCreateRole('super_admin', t), true, t); assert.equal(I.mayCreateRole('admin', t), true, t); }
});
test('a one-time link for a staff account is shown on screen only to a super administrator', () => {
  assert.equal(I.showLink('institute_admin', 'academic_head', 'https://x/t'), '');
  assert.equal(I.showLink('institute_admin', 'trainer', 'https://x/t'), '');
  assert.equal(I.showLink('institute_admin', 'learner', 'https://x/t'), 'https://x/t');
  assert.equal(I.showLink('super_admin', 'finance_admin', 'https://x/t'), 'https://x/t');
});
