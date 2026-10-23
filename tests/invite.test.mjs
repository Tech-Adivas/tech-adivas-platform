process.env.STAFF_EMAIL_DOMAINS = 'x.in,x.test,bulk.test,adivas.test,example.com';   // fixtures use their own domains; the default rule is tested below
import test from 'node:test';
import assert from 'node:assert/strict';
import {loadLib} from './load-ts.mjs';
import {newDb} from './pg-adapter.mjs';

const load = await loadLib(['rbac', 'passwords', 'mailer', 'site', 'outbox', 'validate', 'invalid', 'invite', 'reset', 'enquiry', 'notifications', 'verify', 'leads']);
const rbac = await load('rbac'), I = await load('invite'), R = await load('reset'), O = await load('outbox'), E = await load('enquiry'), L = await load('leads'), pw = await load('passwords');
const {db, pg} = await newDb();
const denied = (p, status) => assert.rejects(p, e => e instanceof rbac.Denied && (status === undefined || e.status === status));
const BASE = 'https://school.example';
const mk = async (id, role) => db.prepare('INSERT INTO students(id,name,email,phone,place,password_hash,salt,created,role) VALUES(?,?,?,?,?,?,?,?,?)').bind(id, 'Name ' + id, id + '@x.test', '9000000000', 'p', 'h', 's', 1, role).run();
for (const [id, role] of [['sa', 'super_admin'], ['ia', 'institute_admin'], ['ow', 'admin'], ['t1', 'trainer'], ['l1', 'learner']]) await mk(id, role);
const as = id => ({id, role: {sa: 'super_admin', ia: 'institute_admin', ow: 'admin', t1: 'trainer', l1: 'learner'}[id]});
const person = (o = {}) => ({name: 'Meena Raj', email: 'meena.raj@x.test', phone: '9876543210', place: 'Madurai', role: 'learner', audience: 'college', ...o});
const tokenOf = url => new URL(url).searchParams.get('token');
let inv, tok;

test('only administrators invite, and administrator-level roles only a super administrator or the owner account', async () => {
  for (const u of ['t1', 'l1']) await denied(I.inviteUser(db, as(u), person(), BASE), 403);
  await denied(I.inviteUser(db, null, person(), BASE), 403);
  await denied(I.inviteUser(db, as('ia'), person({email: 'a1@x.test', role: 'super_admin'}), BASE), 403);
  await denied(I.inviteUser(db, as('ia'), person({email: 'a2@x.test', role: 'institute_admin'}), BASE), 403);
  await denied(I.inviteUser(db, as('ia'), person({email: 'a3@x.test', role: 'admin'}), BASE), 403);
  for (const bad of [{name: ''}, {email: 'nope'}, {phone: 'x'}, {role: 'wizard'}, {audience: 'alien'}, {place: ''}]) await denied(I.inviteUser(db, as('ia'), person({email: 'v@x.test', ...bad}), BASE), 400);
  assert.ok((await I.inviteUser(db, as('sa'), person({email: 'boss@x.test', role: 'institute_admin'}), BASE)).id);
  assert.ok((await I.inviteUser(db, as('ow'), person({email: 'boss2@x.test', role: 'super_admin'}), BASE)).id);
  for (const r of ['trainer', 'counsellor', 'academic_head', 'learner']) assert.ok((await I.inviteUser(db, as('ia'), person({email: r + '@x.test', role: r}), BASE)).id, r);
  await assert.rejects(I.inviteUser(db, as('ia'), person({email: 'fin@x.test', role: 'finance_admin'}), BASE), e => e.status === 403);   // Finance is protected like the administrator roles
  assert.ok((await I.inviteUser(db, as('sa'), person({email: 'fin2@x.test', role: 'finance_admin'}), BASE)).id);
});

test('an invitation creates an inactive-until-accepted account, a unique link, a stored (hashed) token and a queued email', async () => {
  inv = await I.inviteUser(db, as('ia'), person(), BASE);
  tok = tokenOf(inv.inviteUrl);
  assert.match(inv.inviteUrl, /^https:\/\/school\.example\/learn\/reset\?token=[0-9a-f]{64}&invite=1$/);
  const u = (await pg.query("SELECT must_change,invited_at,activated_at,password_hash FROM students WHERE email='meena.raj@x.test'")).rows[0];
  assert.equal(Number(u.must_change), 1); assert.ok(u.invited_at && !u.activated_at);
  assert.ok(!JSON.stringify((await pg.query('SELECT * FROM password_resets')).rows).includes(tok), 'the token itself is never stored');
  assert.equal(I.accountStatus({active: 1, invited_at: 1, activated_at: null}), 'invited');
  const mail = (await pg.query("SELECT to_email,body,status FROM email_outbox WHERE kind='invite' AND to_email='meena.raj@x.test'")).rows[0];
  assert.ok(mail.body.includes(tok) && mail.status === 'pending');
  await denied(I.inviteUser(db, as('ia'), person(), BASE), 409);                                           // duplicate email
  const second = await I.inviteUser(db, as('ia'), person({email: 'second@x.test'}), BASE);
  assert.notEqual(tokenOf(second.inviteUrl), tok, 'every link is unique');
});

test('accepting an invitation: strong password, single use, expiry, and the account becomes active', async () => {
  await denied(R.completeReset(db, tok, 'short'), 400);
  await denied(R.completeReset(db, 'not-a-token', 'a-long-enough-password-1'), 400);
  await denied(R.completeReset(db, tok, 'a-long-enough-password-1', Date.now() + I.INVITE_TTL_MS + 1000), 400);      // expired
  const done = await R.completeReset(db, tok, 'My-Own-Password-2026');
  assert.equal(done.activated, true);
  const u = (await pg.query("SELECT must_change,activated_at FROM students WHERE email='meena.raj@x.test'")).rows[0];
  assert.equal(Number(u.must_change), 0); assert.ok(u.activated_at);
  await denied(R.completeReset(db, tok, 'Another-Password-2026'), 400);                                      // already used
  assert.equal(I.accountStatus({active: 1, invited_at: 1, activated_at: u.activated_at}), 'active');
});

test('resending replaces the old link; activated and deactivated accounts cannot be re-invited; deactivated accounts cannot accept', async () => {
  const x = await I.inviteUser(db, as('ia'), person({email: 'late@x.test', name: 'Late Joiner'}), BASE);
  const t1 = tokenOf(x.inviteUrl);
  const again = await I.resendInvite(db, as('ia'), x.id, BASE), t2 = tokenOf(again.inviteUrl);
  await denied(R.completeReset(db, t1, 'My-Own-Password-2026'), 400);                                          // the first link no longer works
  await denied(I.resendInvite(db, as('t1'), x.id, BASE), 403);
  await denied(I.resendInvite(db, as('ia'), inv.id, BASE), 409);                                              // already active
  await pg.exec(`UPDATE students SET active=0 WHERE id='${x.id}'`);
  await denied(R.completeReset(db, t2, 'My-Own-Password-2026'), 400);                                          // deactivated
  await denied(I.resendInvite(db, as('ia'), x.id, BASE), 409);
  await denied(I.resendInvite(db, as('ia'), 'nope', BASE), 404);
});

test('an administrator reset kills the old password and sessions, and mails a one-time link; no password is shown', async () => {
  const victim = (await pg.query("SELECT id,password_hash FROM students WHERE email='meena.raj@x.test'")).rows[0];
  await pg.exec(`INSERT INTO sessions(hash,student_id,expires,mfa_ok,last_seen) VALUES ('h1','${victim.id}',${Date.now() + 99999},1,1)`);
  await denied(I.adminResetLink(db, as('l1'), victim.id, BASE), 403);
  await denied(I.adminResetLink(db, as('ia'), as('ia').id, BASE), 400);                                       // not yourself
  await denied(I.adminResetLink(db, as('ia'), 'sa', BASE), 403);                                               // institute admins cannot touch a super administrator
  const r = await I.adminResetLink(db, as('ia'), victim.id, BASE);
  assert.ok(!('password' in r));
  const after = (await pg.query(`SELECT password_hash,must_change FROM students WHERE id='${victim.id}'`)).rows[0];
  assert.notEqual(after.password_hash, victim.password_hash, 'the previous password stops working at once'); assert.equal(Number(after.must_change), 1);
  assert.equal(Number((await pg.query(`SELECT count(*)::int AS n FROM sessions WHERE student_id='${victim.id}'`)).rows[0].n), 0);
  await R.completeReset(db, tokenOf(r.inviteUrl), 'Brand-New-Password-2026');
});

test('outbox: stored first, deduplicated, retried, capped, and never claims a send that did not happen', async () => {
  await pg.exec('DELETE FROM email_outbox');
  assert.equal(await O.queueEmail(db, {kind: 't', to: 'bad address', subject: 's', body: 'b'}), null);
  const id = await O.queueEmail(db, {kind: 't', to: 'A@X.test', subject: 's', body: 'b', dedupeKey: 'k1'});
  assert.ok(id); assert.equal(await O.queueEmail(db, {kind: 't', to: 'a@x.test', subject: 's', body: 'b', dedupeKey: 'k1'}), null);
  delete process.env.MAIL_PROVIDER;
  assert.equal((await O.flushOutbox(db)).blocked, true, 'no provider: nothing is sent and nothing is lost');
  assert.equal((await pg.query("SELECT status FROM email_outbox WHERE id=$1", [id])).rows[0].status, 'pending');
  const sent = []; let mode = 'down';
  const send = async m => { sent.push(m.to); if (mode === 'throw') throw new Error('network'); return mode === 'ok'; };
  assert.deepEqual(await O.flushOutbox(db, 25, Date.now(), send, true), {sent: 0, failed: 0, retry: 1, skipped: 0, blocked: false});
  mode = 'throw'; await O.flushOutbox(db, 25, Date.now(), send, true);
  assert.match((await pg.query('SELECT last_error FROM email_outbox WHERE id=$1', [id])).rows[0].last_error, /could not be reached/);
  mode = 'ok'; const r = await O.flushOutbox(db, 25, Date.now(), send, true);
  assert.equal(r.sent, 1); assert.equal((await pg.query('SELECT status FROM email_outbox WHERE id=$1', [id])).rows[0].status, 'sent');
  assert.equal((await O.flushOutbox(db, 25, Date.now(), send, true)).sent, 0, 'never sent twice');
  const id2 = await O.queueEmail(db, {kind: 't', to: 'b@x.test', subject: 's', body: 'b'}); mode = 'down';
  for (let i = 0; i < 6; i++) await O.flushOutbox(db, 25, Date.now(), send, true);
  assert.equal((await pg.query('SELECT status,attempts FROM email_outbox WHERE id=$1', [id2])).rows[0].status, 'failed');
  const old = await O.queueEmail(db, {kind: 't', to: 'c@x.test', subject: 's', body: 'b'}, Date.now() - O.STALE_MS - 1000);
  await O.flushOutbox(db, 25, Date.now(), send, true);
  assert.equal((await pg.query('SELECT status FROM email_outbox WHERE id=$1', [old])).rows[0].status, 'skipped', 'a stale message is never sent late');
  await denied(O.outboxSummary(db, as('t1')), 403);
  const sum = await O.outboxSummary(db, as('ia'));
  assert.ok(sum.counts.sent >= 1 && sum.recent.every(x => !('body' in x)), 'no message bodies in the summary');
  assert.ok(sum.recent.every(x => /\*\*\*@/.test(x.to_masked)), 'addresses are masked');
});

test('enquiries are stored before any email, deduplicated, validated, and survive a mail outage', async () => {
  await pg.exec('DELETE FROM email_outbox'); await pg.exec('DELETE FROM enquiries');
  const good = {name: 'Ravi', email: 'ravi@x.test', phone: '9444400000', interest: 'Software project', message: 'We need a customer portal.'};
  for (const bad of [{name: ''}, {email: 'x'}, {phone: 'abc'}, {message: ''}, {interest: ''}]) await denied(E.saveEnquiry(db, {...good, ...bad}, false), 400);
  assert.equal((await pg.query('SELECT count(*)::int AS n FROM enquiries')).rows[0].n, 0);
  const a = await E.saveEnquiry(db, good, false, 1_000_000);
  assert.equal(a.duplicate, false);
  const b = await E.saveEnquiry(db, good, false, 1_000_000 + 60_000);
  assert.equal(b.duplicate, true, 'a double click within ten minutes is one request');
  assert.equal((await pg.query('SELECT count(*)::int AS n FROM enquiries')).rows[0].n, 1);
  await E.saveEnquiry(db, good, false, 1_000_000 + E.DEDUPE_WINDOW_MS + 1);
  assert.equal((await pg.query('SELECT count(*)::int AS n FROM enquiries')).rows[0].n, 2);
  const mails = (await pg.query("SELECT kind,to_email,status,body FROM email_outbox ORDER BY created,kind")).rows;
  assert.equal(mails.filter(m => m.kind === 'enquiry-staff').length, 2);
  assert.ok(mails.some(m => m.kind === 'enquiry-staff' && m.to_email === 'contact@techadivas.com' && m.body.includes('customer portal')));
  assert.ok(mails.some(m => m.kind === 'enquiry-confirm' && m.to_email === 'ravi@x.test' && !m.body.includes('customer portal')), 'the confirmation does not repeat the message');
  assert.ok(mails.every(m => m.status === 'pending'), 'with no provider configured nothing is reported as sent');
});

test('admissions leads queue a staff email and an applicant confirmation only for NEW leads', async () => {
  await pg.exec('DELETE FROM email_outbox');
  await pg.exec("INSERT INTO courses(id,title,category,summary,duration,fee,weeks) VALUES ('dca','DCA','x','s','24w',0,24)");
  const lead = {name: 'Priya', phone: '9876543210', email: 'priya@x.test', courseId: 'dca', requestType: 'demo', message: 'Weekend please', consent: true};
  await L.createLead(db, lead);
  let kinds = (await pg.query('SELECT kind FROM email_outbox ORDER BY kind')).rows.map(r => r.kind);
  assert.deepEqual(kinds, ['lead-confirm', 'lead-staff']);
  const staff = (await pg.query("SELECT subject,body FROM email_outbox WHERE kind='lead-staff'")).rows[0];
  assert.match(staff.subject, /demo class request: DCA/);
  await L.createLead(db, {...lead, message: 'Also evenings'});
  assert.equal((await pg.query('SELECT count(*)::int AS n FROM email_outbox')).rows[0].n, 2, 'a repeat of an open lead sends nothing new');
  await L.createLead(db, {name: 'No Email', phone: '9123456780', courseId: 'dca', consent: true});
  assert.equal((await pg.query("SELECT count(*)::int AS n FROM email_outbox WHERE kind='lead-confirm'")).rows[0].n, 1, 'no confirmation without an address');
});

test('role-based landing pages come from the verified role', async () => {
  const nav = await (await loadLib(['nav']))('nav');
  assert.deepEqual(['learner', 'parent', 'trainer', 'counsellor', 'finance_admin', 'academic_head', 'institute_admin', 'super_admin', 'admin'].map(r => nav.homeFor(r)),
    ['/learn/home', '/parent', '/trainer', '/admin/my-day', '/admin/collections', '/admin/batches', '/admin', '/admin', '/admin']);
});

test('the password rule is eight characters with a common-password blocklist, applied when an invitation is accepted', async () => {
  const pwl = await (await loadLib(['passwords']))('passwords');
  assert.equal(pwl.MIN_PASSWORD_LENGTH, 8);
  for (const bad of ['', 'short', '1234567', 'a'.repeat(129), 'password', 'Password', '12345678', 'adivas@123', 'AAAAAAAA', 42, null]) assert.ok(pwl.passwordProblem(bad), String(bad));
  for (const good of ['Madurai#42', 'blue-river-9', 'x'.repeat(8) + 'y', 'ab'.repeat(64)]) assert.equal(pwl.passwordProblem(good), null, good);
  const res = await I.inviteUser(db, as('sa'), person({email: 'eight@x.test'}), BASE), t = tokenOf(res.inviteUrl);
  await denied(R.completeReset(db, t, 'short'), 400); await denied(R.completeReset(db, t, 'adivas@123'), 400);
  assert.equal((await R.completeReset(db, t, 'Madurai#42')).ok, true, 'an eight-character password that is not common is accepted');
});

test('with the default company-email rule, staff invitations accept only the company domain and learners accept any address', async () => {
  const keep = process.env.STAFF_EMAIL_DOMAINS; delete process.env.STAFF_EMAIL_DOMAINS;
  try {
    for (const role of ['trainer', 'counsellor', 'finance_admin', 'academic_head']) await assert.rejects(I.inviteUser(db, as(role === 'finance_admin' ? 'sa' : 'ia'), person({email: 'p.' + role + '@gmail.com', role}), BASE), e => e.status === 400 && /company email/i.test(e.fields?.email || e.message), role);
    assert.ok((await I.inviteUser(db, as('ia'), person({email: 'asha.k@techadivas.com', role: 'academic_head'}), BASE)).id);
    assert.ok((await I.inviteUser(db, as('ia'), person({email: 'learner.personal@gmail.com', role: 'learner'}), BASE)).id);
    assert.equal((await pg.query("SELECT count(*)::int n FROM students WHERE email LIKE '%@gmail.com' AND role<>'learner'")).rows[0].n, 0, 'nothing is created for a refused address');
  } finally { process.env.STAFF_EMAIL_DOMAINS = keep; }
});
