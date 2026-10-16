import test from 'node:test';
import assert from 'node:assert/strict';
import {SMTPServer} from 'smtp-server';
import {simpleParser} from 'mailparser';
import {loadLib} from './load-ts.mjs';
import {newDb} from './pg-adapter.mjs';

const load = await loadLib(['rbac', 'mailer', 'outbox']);
const M = await load('mailer'), O = await load('outbox');
const inbox = [];
const server = new SMTPServer({
  authOptional: false, disabledCommands: ['STARTTLS'], allowInsecureAuth: true,
  onAuth(auth, session, cb) { return auth.username === 'sender@example.test' && auth.password === 'correct-horse' ? cb(null, {user: 1}) : cb(new Error('Invalid login')); },
  onData(stream, session, cb) { simpleParser(stream).then(m => { inbox.push(m); cb(); }, cb); },
});
await new Promise(r => server.listen(0, '127.0.0.1', r));
const port = server.server.address().port;
const env = (o = {}) => Object.assign(process.env, {MAIL_PROVIDER: 'smtp', SMTP_HOST: '127.0.0.1', SMTP_PORT: String(port), SMTP_USER: 'sender@example.test', SMTP_PASSWORD: 'correct-horse', MAIL_FROM: 'ADIVAS <contact@techadivas.com>', SMTP_INSECURE_LOCAL: '1', ...o});
test.after(() => { server.close(); for (const k of ['MAIL_PROVIDER', 'SMTP_HOST', 'SMTP_PORT', 'SMTP_USER', 'SMTP_PASSWORD', 'MAIL_FROM', 'SMTP_INSECURE_LOCAL']) delete process.env[k]; });

test('the SMTP provider delivers a real message over the SMTP protocol with authentication', async () => {
  env();
  assert.equal(await M.sendMail({to: 'learner@example.test', subject: 'Welcome | ADIVAS', text: 'Hello there'}), true);
  assert.equal(inbox.length, 1);
  assert.equal(inbox[0].subject, 'Welcome | ADIVAS'); assert.equal(inbox[0].to.value[0].address, 'learner@example.test');
  assert.equal(inbox[0].from.value[0].address, 'contact@techadivas.com'); assert.match(inbox[0].text, /Hello there/);
});

test('wrong credentials, an unreachable server and missing settings all report failure instead of pretending', async () => {
  env({SMTP_PASSWORD: 'wrong'}); assert.equal(await M.sendMail({to: 'a@example.test', subject: 's', text: 't'}), false);
  env({SMTP_PORT: '1'}); assert.equal(await M.sendMail({to: 'a@example.test', subject: 's', text: 't'}), false);
  env(); delete process.env.SMTP_PASSWORD; assert.equal(await M.sendMail({to: 'a@example.test', subject: 's', text: 't'}), false);
  assert.equal(inbox.length, 1, 'nothing was delivered by the failing attempts');
});

test('the outbox delivers through SMTP, records the status, and retries after an outage', async () => {
  const {db, pg} = await newDb();
  await pg.exec('DELETE FROM email_outbox');
  const id = await O.queueEmail(db, {kind: 'enquiry-confirm', to: 'visitor@example.test', subject: 'We received your message', body: 'Thank you'});
  env({SMTP_PORT: '1'});                                              // provider down
  let r = await O.flushOutbox(db); assert.equal(r.retry, 1);
  assert.equal((await pg.query('SELECT status,attempts FROM email_outbox WHERE id=$1', [id])).rows[0].status, 'pending');
  env();                                                              // provider back
  r = await O.flushOutbox(db); assert.equal(r.sent, 1);
  assert.equal((await pg.query('SELECT status FROM email_outbox WHERE id=$1', [id])).rows[0].status, 'sent');
  assert.equal(inbox.at(-1).to.value[0].address, 'visitor@example.test');
});

import http from 'node:http';
test('the Gmail API provider signs a delegated token without a password, sends a proper message, and reports failures', async () => {
  const seen = {iam: 0, token: 0, sent: []}; let failToken = false, mode = 'ok';
  const srv = http.createServer((req, res) => {
    let body = ''; req.on('data', c => body += c); req.on('end', () => {
      const j = o => { res.setHeader('Content-Type', 'application/json'); res.end(JSON.stringify(o)); };
      if (req.url === '/meta') return j({access_token: 'runtime-tok'});
      if (req.url.startsWith('/iam/v1/projects/-/serviceAccounts/')) { seen.iam++; const c = JSON.parse(JSON.parse(body).payload); seen.claims = c; return j({signedJwt: 'signed.jwt.value'}); }
      if (req.url === '/token') { seen.token++; if (failToken) { res.statusCode = 400; return j({error: 'unauthorized_client'}); } return j({access_token: 'gmail-tok', expires_in: 3599}); }
      if (req.url === '/send') { if (mode === 'deny') { res.statusCode = 403; return j({}); } seen.sent.push({auth: req.headers.authorization, raw: JSON.parse(body).raw}); return j({id: 'm1'}); }
      res.statusCode = 404; res.end();
    });
  });
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  Object.assign(process.env, {MAIL_PROVIDER: 'gmail', GMAIL_TEST_BASE: `http://127.0.0.1:${srv.address().port}`, GMAIL_SENDER: 'contact@techadivas.com', GMAIL_SIGNER_SA: 'adivas-mailer@tech-adivas.iam.gserviceaccount.com', MAIL_FROM: 'ADIVAS <contact@techadivas.com>'});
  try {
    assert.equal(await M.sendMail({to: 'x@example.test', subject: 'Welcome | ADIVAS ✓', text: 'Hello'}), true);
    assert.equal(seen.claims.sub, 'contact@techadivas.com'); assert.equal(seen.claims.scope, 'https://www.googleapis.com/auth/gmail.send'); assert.equal(seen.claims.iss, 'adivas-mailer@tech-adivas.iam.gserviceaccount.com');
    const mime = Buffer.from(seen.sent[0].raw.replace(/-/g, '+').replace(/_/g, '/'), 'base64').toString();
    assert.match(mime, /To: x@example\.test/); assert.match(mime, /From: ADIVAS <contact@techadivas\.com>/); assert.match(mime, /Hello/); assert.equal(seen.sent[0].auth, 'Bearer gmail-tok');
    await M.sendMail({to: 'y@example.test', subject: 's', text: 't'}); assert.equal(seen.token, 1, 'the access token is reused');
    mode = 'deny'; assert.equal(await M.sendMail({to: 'z@example.test', subject: 's', text: 't'}), false, 'an API refusal is a failure');
    delete process.env.GMAIL_SIGNER_SA; assert.equal(await M.sendMail({to: 'z@example.test', subject: 's', text: 't'}), false, 'missing settings are a failure');
  } finally { srv.close(); for (const k of ['GMAIL_TEST_BASE', 'GMAIL_SENDER', 'GMAIL_SIGNER_SA']) delete process.env[k]; }
});
