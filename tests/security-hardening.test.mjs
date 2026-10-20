import test from 'node:test';
import assert from 'node:assert/strict';
import {loadLib} from './load-ts.mjs';
import {newDb} from './pg-adapter.mjs';

// 2026-10-20 hardening: archive instead of delete, a tamper-resistant audit log, strong sign-in for Super admin and Finance,
// and academic-head approval of course content and questions.
const load = await loadLib(['rbac', 'ops', 'audit-chain', 'passwords', 'mfa', 'quiz']);
const rbac = await load('rbac'), ops = await load('ops'), chain = await load('audit-chain'), pw = await load('passwords'), mfa = await load('mfa');
const {db, pg} = await newDb();
const now = Date.now();
const users = {sa: 'super_admin', ia: 'institute_admin', ah: 'academic_head', t1: 'trainer'};
for (const [id, role] of Object.entries(users)) await db.prepare('INSERT INTO students(id,name,email,phone,place,password_hash,salt,created,role) VALUES(?,?,?,?,?,?,?,?,?)').bind(id, 'Name ' + id, id + '@x.in', '9000000000', 'Madurai', 'h', 's', now, role).run();
await pg.exec("INSERT INTO courses(id,title,category,summary,duration,fee,weeks) VALUES ('c1','Course One','x','s','8w',0,8)");
const as = id => ({id, role: users[id]});

test('a deleted batch and a removed holiday are archived first, with who did it', async () => {
  const id = (await ops.createBatch(db, as('ia'), {code: 'ARC-1', courseId: 'c1', mode: 'online', trainerId: 't1', capacity: 10, startsOn: Date.UTC(2031, 0, 6)})).id;
  await ops.deleteBatch(db, as('ia'), id);
  assert.equal((await pg.query('SELECT count(*)::int AS n FROM batches WHERE id=$1', [id])).rows[0].n, 0);
  const a = (await pg.query("SELECT * FROM archived_records WHERE kind='batch' AND record_id=$1", [id])).rows[0];
  assert.ok(a && a.archived_by === 'ia' && a.snapshot.batch.code === 'ARC-1' && Array.isArray(a.snapshot.sessions));
  await ops.setHoliday(db, as('ia'), '2031-01-14', 'Pongal'); await ops.removeHoliday(db, as('ia'), '2031-01-14');
  const h = (await pg.query("SELECT * FROM archived_records WHERE kind='holiday' AND record_id='2031-01-14'")).rows[0];
  assert.equal(h.snapshot.name, 'Pongal');
  const log = (await pg.query("SELECT action,detail FROM audit WHERE action IN ('batch-delete','holiday-remove') ORDER BY seq")).rows;
  assert.deepEqual(log.map(r => r.action), ['batch-delete', 'holiday-remove']);
  assert.equal(log[0].detail.archived, true); assert.equal(log[1].detail.name, 'Pongal');
});

test('the audit log is chained by hash, verifies cleanly, and refuses edits, deletions and truncation', async () => {
  await rbac.audit(db, as('sa'), 'test-action', 'r1', {from: 'a', to: 'b'});
  const v = await chain.verifyAuditChain(db, as('sa'));
  assert.equal(v.ok, true); assert.ok(v.checked >= 3);
  const rows = (await pg.query('SELECT seq,prev_hash,hash FROM audit ORDER BY seq')).rows;
  for (let i = 1; i < rows.length; i++) assert.equal(rows[i].prev_hash, rows[i - 1].hash, 'each row points at the one before');
  await assert.rejects(pg.query("UPDATE audit SET action='forged' WHERE resource='r1'"), /cannot be changed/);
  await assert.rejects(pg.query("DELETE FROM audit WHERE resource='r1'"), /cannot be changed/);
  await assert.rejects(pg.query('TRUNCATE audit'), /cannot be changed/);
  await assert.rejects(chain.verifyAuditChain(db, as('t1')), e => e instanceof rbac.Denied, 'only staff with audit access can run the check');
});

test('Super admin and Finance need an authenticator and a 12+ character password; others keep the 8-character rule', () => {
  delete process.env.MFA_REQUIRED;
  for (const r of ['super_admin', 'finance_admin']) { assert.equal(mfa.needsMfa(r), true); assert.equal(mfa.mfaApplies(r), true); }
  for (const r of ['institute_admin', 'trainer', 'learner']) assert.equal(mfa.needsMfa(r), false);
  assert.ok(pw.passwordProblem('Short-pass1', 'super_admin'), '11 characters is too short for a super administrator');
  assert.ok(pw.passwordProblem('Short-pass1', 'finance_admin'));
  assert.equal(pw.passwordProblem('Long-enough-pass1', 'super_admin'), null);
  assert.equal(pw.passwordProblem('Short-pass1', 'trainer'), null, 'other roles keep the 8-character minimum');
  assert.ok(pw.passwordProblem('adivas@123', 'trainer'), 'the demo password is refused for everyone');
});

test('only the academic head (or the super administrator) approves course content and questions', () => {
  assert.doesNotThrow(() => rbac.requireAcademicApprover(as('ah')));
  assert.doesNotThrow(() => rbac.requireAcademicApprover(as('sa')));
  for (const id of ['ia', 't1']) assert.throws(() => rbac.requireAcademicApprover(as(id)), /academic head/);
});

test('a quiz holding public practice questions cannot be approved or published', async () => {
  const quiz = await load('quiz');
  await pg.query("INSERT INTO questions(id,course_id,week,module_ref,outcome,skill,tier,type,difficulty,marks,body,source,review_status,created_by,created) VALUES('pp1','c1',1,'m1','','s','college','mcq',1,1,'{}','public_practice','draft','content-import',$1)", [now]);
  await pg.query("INSERT INTO quizzes(id,course_id,title,kind,duration_minutes,pool_size,created_by,created,state) VALUES('qz1','c1','Week 1 check','weekly',20,1,'t1',$1,'under_review')", [now]);
  await pg.query("INSERT INTO quiz_pool(quiz_id,question_id) VALUES('qz1','pp1')");
  assert.equal(await quiz.publicPracticeInPool(db, 'qz1'), 1);
  await assert.rejects(quiz.approveQuiz(db, as('ah'), 'qz1'), e => e instanceof rbac.Denied && e.status === 409 && /public practice/.test(e.message));
});
