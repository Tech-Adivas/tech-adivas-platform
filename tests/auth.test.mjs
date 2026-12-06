import test from 'node:test';
import assert from 'node:assert/strict';
import {randomBytes} from 'node:crypto';
import {loadLib} from './load-ts.mjs';
import {newDb} from './pg-adapter.mjs';

const load = await loadLib(['rbac', 'passwords', 'mfa', 'reset']);
const mfa = await load('mfa'), reset = await load('reset'), pw = await load('passwords'), rbac = await load('rbac');
const {db, pg} = await newDb();
const key = randomBytes(32), now = 1_800_000_000_000;
for (const [id, role] of [['u1', 'admin'], ['u2', 'learner']]) await db.prepare('INSERT INTO students(id,name,email,phone,place,password_hash,salt,created,role) VALUES(?,?,?,?,?,?,?,?,?)').bind(id, id, id + '@x.in', '9000000000', 'Madurai', 'old-hash', 'old-salt', 1, role).run();
const denied = async (p, status) => assert.rejects(p, e => e instanceof rbac.Denied && (status === undefined || e.status === status));

test('TOTP matches the RFC 6238 test vectors (SHA-1, 6 digits)', () => {
  const secret = Buffer.from('12345678901234567890');
  for (const [t, code] of [[59, '287082'], [1111111109, '081804'], [1111111111, '050471'], [1234567890, '005924'], [2000000000, '279037'], [20000000000, '353130']])
    assert.equal(mfa.hotp(secret, Math.floor(t / 30)), code, 'T=' + t);
});

test('base32 round-trips and rejects junk', () => {
  const b = randomBytes(20); assert.deepEqual(mfa.base32Decode(mfa.base32Encode(b)), b);
  assert.throws(() => mfa.base32Decode('not*base32'));
});

test('verification accepts +-1 step of clock drift, rejects further drift and bad formats', () => {
  const s = randomBytes(20), step = mfa.timeStep(now);
  for (const d of [-1, 0, 1]) assert.equal(mfa.verifyTotp(s, mfa.hotp(s, step + d), now, 0), step + d);
  assert.equal(mfa.verifyTotp(s, mfa.hotp(s, step + 3), now, 0), null);
  assert.equal(mfa.verifyTotp(s, mfa.hotp(s, step - 3), now, 0), null);
  for (const bad of ['12345', '1234567', 'abcdef', '', ' 123456']) assert.equal(mfa.verifyTotp(s, bad, now, 0), null);
});

test('secrets are encrypted at rest and tampering or a wrong key is detected', () => {
  const s = randomBytes(20), blob = mfa.encryptSecret(s, key);
  assert.ok(!blob.includes(s.toString('base64')));
  assert.deepEqual(mfa.decryptSecret(blob, key), s);
  assert.throws(() => mfa.decryptSecret(blob, randomBytes(32)));
  const parts = blob.split(':'); parts[2] = Buffer.from('tampered-data-xx').toString('base64');
  assert.throws(() => mfa.decryptSecret(parts.join(':'), key));
});

test('MFA fails closed when no encryption key is configured', () => {
  const saved = process.env.MFA_ENCRYPTION_KEY; delete process.env.MFA_ENCRYPTION_KEY;
  assert.throws(() => mfa.keyFromEnv(), e => e instanceof rbac.Denied);
  process.env.MFA_ENCRYPTION_KEY = 'short'; assert.throws(() => mfa.keyFromEnv());
  if (saved) process.env.MFA_ENCRYPTION_KEY = saved; else delete process.env.MFA_ENCRYPTION_KEY;
});

test('privileged roles require MFA; learners and counsellors do not', () => {
  assert.equal(mfa.mfaPolicyOn(), false, 'two-step sign-in is off unless MFA_REQUIRED=1');
  // Super administrator and Finance always use an authenticator (2026-10-20); other administrator roles only when MFA_REQUIRED=1.
  for (const r of ['super_admin', 'finance_admin']) assert.equal(mfa.needsMfa(r), true, r + ' always needs an authenticator');
  for (const r of ['institute_admin', 'admin', 'academic_head']) assert.equal(mfa.needsMfa(r), false, r + ' needs no authenticator while the policy is off');
  process.env.MFA_REQUIRED = '1';
  for (const r of ['super_admin', 'institute_admin', 'admin', 'finance_admin', 'academic_head']) assert.equal(mfa.needsMfa(r), true, r);
  for (const r of ['learner', 'parent', 'counsellor', 'trainer']) assert.equal(mfa.needsMfa(r), false, r);
  delete process.env.MFA_REQUIRED;
});

let secretB32, recovery;
test('enrolment: secret stored encrypted and disabled until a valid code confirms it', async () => {
  const s = await mfa.startSetup(db, 'u1', 'u1@x.in', key);
  secretB32 = s.secret;
  assert.match(s.uri, /^otpauth:\/\/totp\/ADIVAS:u1%40x\.in\?secret=[A-Z2-7]+&issuer=ADIVAS/);
  const row = (await pg.query("SELECT secret_enc,enabled FROM mfa_secrets WHERE user_id='u1'")).rows[0];
  assert.equal(row.enabled, 0); assert.ok(!row.secret_enc.includes(secretB32));
  await denied(mfa.confirmSetup(db, 'u1', '000000', key, now), 400);
  await denied(mfa.verifyLogin(db, 'u1', '123456', key, now), 409);                      // not enabled yet
  const code = mfa.hotp(mfa.base32Decode(secretB32), mfa.timeStep(now));
  const r = await mfa.confirmSetup(db, 'u1', code, key, now);
  recovery = r.recoveryCodes;
  assert.equal(recovery.length, 8); assert.ok(recovery.every(c => /^[0-9a-f]{5}-[0-9a-f]{5}$/.test(c)));
  assert.equal(await mfa.mfaEnabled(db, 'u1'), true);
  assert.equal(await mfa.recoveryCodesLeft(db, 'u1'), 8);
  const stored = (await pg.query("SELECT code_hash FROM mfa_recovery WHERE user_id='u1'")).rows.map(r => r.code_hash);
  assert.ok(stored.every(h => !recovery.includes(h) && h.length === 64), 'recovery codes are stored only as hashes');
  await denied(mfa.startSetup(db, 'u1', 'u1@x.in', key), 409);                           // cannot silently replace an active secret
});

test('login codes work once: a replayed code and an older code are rejected', async () => {
  const s = mfa.base32Decode(secretB32), later = now + 60_000;
  const c = mfa.hotp(s, mfa.timeStep(later));
  assert.deepEqual(await mfa.verifyLogin(db, 'u1', c, key, later), {ok: true, recovery: false});
  assert.deepEqual(await mfa.verifyLogin(db, 'u1', c, key, later), {ok: false, recovery: false, reason: 'used'}, 'replay');
  assert.equal((await mfa.verifyLogin(db, 'u1', mfa.hotp(s, mfa.timeStep(later) - 1), key, later)).ok, false, 'older step');
  assert.equal((await mfa.verifyLogin(db, 'u1', '000000', key, later)).ok, false);
  await denied(mfa.verifyLogin(db, 'u2', '123456', key, later), 409);                    // account without MFA
});

test('recovery codes work exactly once and are case/space tolerant', async () => {
  const c = recovery[0].toUpperCase();
  assert.deepEqual(await mfa.verifyLogin(db, 'u1', ' ' + c + ' ', key, now), {ok: true, recovery: true});
  assert.equal((await mfa.verifyLogin(db, 'u1', recovery[0], key, now)).ok, false);
  assert.equal(await mfa.recoveryCodesLeft(db, 'u1'), 7);
  assert.equal((await mfa.verifyLogin(db, 'u1', 'aaaaa-bbbbb', key, now)).ok, false);
});

test('MFA reset removes the secret and signs the user out everywhere, with an audit entry', async () => {
  await pg.exec("INSERT INTO sessions(hash,student_id,expires) VALUES('s1','u1',9999999999999)");
  await mfa.resetMfa(db, 'u2', 'super_admin', 'u1');
  assert.equal(await mfa.mfaEnabled(db, 'u1'), false);
  assert.equal((await pg.query("SELECT count(*)::int n FROM sessions WHERE student_id='u1'")).rows[0].n, 0);
  assert.ok((await pg.query("SELECT 1 FROM audit WHERE action='mfa-reset'")).rows.length === 1);
});

// ---- password reset ---------------------------------------------------------------------------------------------------------
test('reset: unknown or disabled accounts get no token; a token is stored only as a hash', async () => {
  assert.equal(await reset.createResetToken(db, 'nobody@x.in', now), null);
  await pg.exec("UPDATE students SET active=0 WHERE id='u2'"); assert.equal(await reset.createResetToken(db, 'u2@x.in', now), null); await pg.exec("UPDATE students SET active=1 WHERE id='u2'");
  const r = await reset.createResetToken(db, 'U1@X.IN', now);
  assert.match(r.token, /^[0-9a-f]{64}$/);
  const rows = (await pg.query('SELECT token_hash FROM password_resets')).rows.map(x => x.token_hash);
  assert.ok(!rows.includes(r.token) && rows.includes(await pw.digest(r.token)));
});

test('reset: a token works once, changes the password, ends every session and clears must-change', async () => {
  const r = await reset.createResetToken(db, 'u1@x.in', now);
  await pg.exec("INSERT INTO sessions(hash,student_id,expires) VALUES('s2','u1',9999999999999)");
  await denied(reset.completeReset(db, r.token, 'short', now), 400);
  await denied(reset.completeReset(db, 'not-a-token', 'a-long-enough-password', now), 400);
  await reset.completeReset(db, r.token, 'a-long-enough-password', now + 1000);
  const u = (await pg.query("SELECT password_hash,salt,must_change FROM students WHERE id='u1'")).rows[0];
  assert.equal(u.password_hash, await pw.passwordHash('a-long-enough-password', u.salt)); assert.equal(u.must_change, 0);
  assert.equal((await pg.query("SELECT count(*)::int n FROM sessions WHERE student_id='u1'")).rows[0].n, 0);
  await denied(reset.completeReset(db, r.token, 'another-long-password', now + 2000), 400);   // already used
});

test('reset: tokens expire after 30 minutes and a newer request cancels older links', async () => {
  const a = await reset.createResetToken(db, 'u1@x.in', now);
  await denied(reset.completeReset(db, a.token, 'a-long-enough-password', now + reset.RESET_TTL_MS + 1), 400);
  const b = await reset.createResetToken(db, 'u1@x.in', now), c = await reset.createResetToken(db, 'u1@x.in', now);
  await denied(reset.completeReset(db, b.token, 'a-long-enough-password', now + 1000), 400);
  await reset.completeReset(db, c.token, 'a-long-enough-password', now + 1000);
});

test('reset: two simultaneous attempts with the same token cannot both succeed', async () => {
  const r = await reset.createResetToken(db, 'u1@x.in', now);
  const results = await Promise.allSettled([reset.completeReset(db, r.token, 'a-long-enough-password-1', now + 1000), reset.completeReset(db, r.token, 'a-long-enough-password-2', now + 1000)]);
  assert.equal(results.filter(x => x.status === 'fulfilled').length, 1);
});

test('setup shows the same key again within a few minutes, so a refresh or a second tab cannot leave the app with a discarded key', async () => {
  await pg.exec("INSERT INTO students(id,name,email,phone,place,password_hash,salt,created,role) VALUES ('u9','U Nine','u9@x.in','9','x','h','s',1,'finance_admin')");
  const a = await mfa.startSetup(db, 'u9', 'u9@x.in', key), b = await mfa.startSetup(db, 'u9', 'u9@x.in', key);
  assert.equal(b.secret, a.secret); assert.equal(b.uri, a.uri);
  await pg.exec("UPDATE mfa_secrets SET created=1 WHERE user_id='u9'");                                         // an old unconfirmed key is replaced
  assert.notEqual((await mfa.startSetup(db, 'u9', 'u9@x.in', key)).secret, a.secret);
});

test('a wrong code is explained: already used (including the setup code), phone clock out of step, or simply not right', async () => {
  await pg.exec("INSERT INTO students(id,name,email,phone,place,password_hash,salt,created,role) VALUES ('u8','U Eight','u8@x.in','8','x','h','s',1,'finance_admin')");
  const set = await mfa.startSetup(db, 'u8', 'u8@x.in', key), sec = mfa.base32Decode(set.secret), t = now + 600_000, step = mfa.timeStep(t);
  await mfa.confirmSetup(db, 'u8', mfa.hotp(sec, step), key, t);
  const same = await mfa.verifyLogin(db, 'u8', mfa.hotp(sec, step), key, t);                                    // signing in straight after setup with the same code
  assert.equal(same.ok, false); assert.equal(same.reason, 'used');
  const drift = await mfa.verifyLogin(db, 'u8', mfa.hotp(sec, step + 8), key, t);
  assert.equal(drift.ok, false); assert.equal(drift.reason, 'drift');
  assert.equal((await mfa.verifyLogin(db, 'u8', '000000', key, t)).reason ?? null, null);
  assert.match(mfa.wrongCodeMessage('used'), /already used/); assert.match(mfa.wrongCodeMessage('drift'), /clock/); assert.match(mfa.wrongCodeMessage(null), /not correct/);
  assert.equal((await mfa.verifyLogin(db, 'u8', mfa.hotp(sec, step + 1), key, t)).ok, true);                  // the next code works
});
