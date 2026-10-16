import test from 'node:test';
import assert from 'node:assert/strict';
import {loadLib} from './load-ts.mjs';
import {newDb} from './pg-adapter.mjs';

const load = await loadLib(['rbac', 'mailer', 'site', 'outbox', 'enquiry', 'notifications', 'verify', 'validate', 'invalid', 'leads']);
const V = await load('verify'), L = await load('leads'), {Denied} = await load('rbac');
const {db, pg} = await newDb();
const denied = (p, status) => assert.rejects(p, e => e instanceof Denied && (status === undefined || e.status === status));
const codeFor = async email => { const r = (await pg.query("SELECT body FROM email_outbox WHERE kind='verify-code' AND to_email=$1 ORDER BY created DESC LIMIT 1", [email])).rows[0]; return r?.body.match(/code is (\d{6})/)[1]; };
let t0 = 1_800_000_000_000;

test('a code is e-mailed, only the hash is stored, and the right code gives a token', async () => {
  await V.sendEmailCode(db, 'Asha@Example.com', t0);
  const code = await codeFor('asha@example.com'); assert.match(code, /^\d{6}$/);
  const row = (await pg.query("SELECT * FROM contact_verifications WHERE target='asha@example.com'")).rows[0];
  assert.ok(!JSON.stringify(row).includes(code), 'the code itself is never stored');
  const ok = await V.checkEmailCode(db, 'asha@example.com', code, t0 + 1000); assert.ok(ok.token);
});

test('wrong codes are counted and lock the code after five tries, even for the right code', async () => {
  const e = 'lock@example.com'; await V.sendEmailCode(db, e, t0);
  const code = await codeFor(e), wrong = code === '000000' ? '111111' : '000000';
  for (let i = 0; i < 5; i++) await denied(V.checkEmailCode(db, e, wrong, t0 + 1000), 400);
  await denied(V.checkEmailCode(db, e, code, t0 + 2000), 429);
});

test('a code expires after 10 minutes; malformed input is refused', async () => {
  const e = 'late@example.com'; await V.sendEmailCode(db, e, t0);
  await denied(V.checkEmailCode(db, e, await codeFor(e), t0 + 11 * 60_000), 400);
  await denied(V.checkEmailCode(db, e, '12ab56', t0), 400); await denied(V.sendEmailCode(db, 'not-an-email', t0), 400);
});

test('sending is rate-limited: a 30-second gap and five a hour per address', async () => {
  const e = 'busy@example.com'; await V.sendEmailCode(db, e, t0);
  await denied(V.sendEmailCode(db, e, t0 + 5000), 429);
  for (let i = 1; i < 5; i++) await V.sendEmailCode(db, e, t0 + i * 40_000);
  await denied(V.sendEmailCode(db, e, t0 + 5 * 40_000), 429);
});

test('a token works once, only for the address it proved, and only for 30 minutes', async () => {
  const e = 'once@example.com'; await V.sendEmailCode(db, e, t0);
  const {token} = await V.checkEmailCode(db, e, await codeFor(e), t0 + 1000);
  assert.equal(await V.consumeEmailToken(db, 'other@example.com', token, t0 + 2000), false, 'not for another address');
  assert.equal(await V.consumeEmailToken(db, e, token, t0 + 2000), true);
  assert.equal(await V.consumeEmailToken(db, e, token, t0 + 3000), false, 'not twice');
  await V.sendEmailCode(db, 'old@example.com', t0); const old = await V.checkEmailCode(db, 'old@example.com', await codeFor('old@example.com'), t0 + 1000);
  assert.equal(await V.consumeEmailToken(db, 'old@example.com', old.token, t0 + 31 * 60_000), false, 'not after 30 minutes');
  assert.equal(await V.consumeEmailToken(db, e, 'nope', t0), false); assert.equal(await V.consumeEmailToken(db, e, undefined, t0), false);
});

test('phone verification is honestly reported as not available', () => assert.equal(V.phoneVerificationEnabled(), false));

test('a lead with a valid token is stored with the verified email, organisation and place; phone stays unverified', async () => {
  const e = 'lead@example.com'; await V.sendEmailCode(db, e, Date.now());
  const {token} = await V.checkEmailCode(db, e, await codeFor(e), Date.now());
  await L.createLead(db, {name: 'Meena K', phone: '9876500001', email: e, place: 'Madurai', organisation: 'Govt Higher Sec School', emailToken: token, consent: true, requestType: 'counselling', source: 'career-guidance'});
  const r = (await pg.query("SELECT * FROM leads WHERE phone_norm='9876500001'")).rows[0];
  assert.equal(r.organisation, 'Govt Higher Sec School'); assert.equal(r.place, 'Madurai'); assert.ok(Number(r.email_verified) > 0); assert.equal(Number(r.phone_verified), 0);
});

test('a bad, reused or other-address token is refused and saves no lead; without a token the email is stored as not verified', async () => {
  const e = 'refuse@example.com'; await V.sendEmailCode(db, e, Date.now());
  const {token} = await V.checkEmailCode(db, e, await codeFor(e), Date.now());
  const base = {name: 'Ravi', phone: '9876500002', consent: true, requestType: 'counselling', source: 'skill-challenge'};
  await denied(L.createLead(db, {...base, email: 'someone-else@example.com', emailToken: token}), 400);
  await denied(L.createLead(db, {...base, email: e, emailToken: 'forged'}), 400);
  assert.equal((await pg.query("SELECT count(*)::int n FROM leads WHERE phone_norm='9876500002'")).rows[0].n, 0);
  await L.createLead(db, {...base, email: e});
  const r = (await pg.query("SELECT email_verified FROM leads WHERE phone_norm='9876500002'")).rows[0]; assert.equal(Number(r.email_verified), 0);
});
