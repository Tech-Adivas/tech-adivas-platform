import test from 'node:test';
import assert from 'node:assert/strict';
import {loadLib} from './load-ts.mjs';
import {newDb} from './pg-adapter.mjs';

// SMS and WhatsApp reminders: off by default, opt-in only, quiet hours, expiry, caps, and the provider request formats (network mocked; no real provider was contacted).
const load = await loadLib(['rbac', 'mailer', 'notifications', 'log', 'messaging', 'reminders']);
const rbac = await load('rbac'), M = await load('messaging'), R = await load('reminders');
const {db, pg} = await newDb();
const H = 3600_000, now = Date.UTC(2026, 9, 21, 6, 0, 0);          // 11:30 IST: inside the sending hours
const users = {l1: ['learner', '9876543210'], l2: ['learner', '+91 98765 43211'], l3: ['learner', '12345'], t1: ['trainer', '9876543212']};
for (const [id, [role, phone]] of Object.entries(users)) await db.prepare('INSERT INTO students(id,name,email,phone,place,password_hash,salt,created,role,audience) VALUES(?,?,?,?,?,?,?,?,?,?)').bind(id, 'Name ' + id, id + '@x.in', phone, 'Madurai', 'h', 's', now, role, 'college').run();
const as = id => ({id, role: users[id][0]});
const denied = (p, status, re) => assert.rejects(p, e => e instanceof rbac.Denied && (status === undefined || e.status === status) && (!re || re.test(e.message)));
const ENV = ['MESSAGING_ENABLED', 'SMS_PROVIDER', 'WHATSAPP_PROVIDER', 'MSG91_AUTHKEY', 'MSG91_TEMPLATE_CLASS', 'WHATSAPP_TOKEN', 'WHATSAPP_PHONE_NUMBER_ID', 'WHATSAPP_TEMPLATE_CLASS'];
const reset = () => { for (const k of ENV) delete process.env[k]; };
const on = (o = {}) => { reset(); Object.assign(process.env, {MESSAGING_ENABLED: '1', SMS_PROVIDER: 'log', WHATSAPP_PROVIDER: 'log', ...o}); };
const out = async (where = '1=1') => (await pg.query(`SELECT student_id,channel,template,status,attempts,error,params FROM message_outbox WHERE ${where} ORDER BY created`)).rows;

test('everything is off by default: nothing can be switched on, queued or sent', async () => {
  reset();
  assert.deepEqual(M.enabledChannels(), {sms: false, whatsapp: false}); assert.equal(M.messagingEnabled(), false);
  assert.equal((await M.getPrefs(db, as('l1'))).enabled.sms, false);
  await denied(M.savePrefs(db, as('l1'), {sms: true, confirm: true}), 409, /not switched on/);
  await denied(M.savePrefs(db, as('l1'), {whatsapp: true, confirm: true}), 409, /not switched on/);
  assert.deepEqual(await M.savePrefs(db, as('l1'), {sms: false, whatsapp: false}), {ok: true}, 'opting out always works');
  assert.equal(await M.queueMessages(db, ['l1'], 'class', ['tomorrow at 6:00 PM', 'Excel'], 'k1', now), 0);
  assert.deepEqual(await M.deliverMessages(db, 50, now), {sent: 0, failed: 0, expired: 0, skipped: 0, held: 0});
  assert.equal(Number((await pg.query('SELECT count(*)::int n FROM message_outbox')).rows[0].n), 0);
  process.env.MESSAGING_ENABLED = '1'; assert.equal(M.messagingEnabled(), false, 'the master switch alone is not enough: a provider is needed too');
  process.env.SMS_PROVIDER = 'twilio'; assert.equal(M.messagingEnabled(), false, 'unknown providers are ignored'); reset();
});
test('Indian mobile numbers are recognised, others are not', () => {
  for (const [v, want] of [['9876543210', '9876543210'], ['+91 98765 43210', '9876543210'], ['09876543210', '9876543210'], ['919876543210', '9876543210'], ['5876543210', ''], ['12345', ''], ['', ''], ['98765432100', '']]) assert.equal(M.tenDigits(v), want, v);
});
test('opting in needs the channel on, a valid number, a confirmation, and a learner; a changed number needs a new opt-in', async () => {
  on();
  await denied(M.savePrefs(db, as('t1'), {sms: true, confirm: true}), 403); await denied(M.savePrefs(db, null, {sms: true, confirm: true}), 403);
  await denied(M.savePrefs(db, as('l3'), {sms: true, confirm: true}), 400, /valid 10-digit/);
  await denied(M.savePrefs(db, as('l1'), {sms: true}), 400, /confirm/);
  await M.savePrefs(db, as('l1'), {sms: true, whatsapp: true, confirm: true});
  let p = (await M.getPrefs(db, as('l1'))).prefs; assert.deepEqual([p.sms, p.whatsapp, p.phoneOnFile], [true, true, '••••••3210']); assert.ok(p.consentedAt > 0);
  await M.savePrefs(db, as('l1'), {sms: true, whatsapp: true});                                           // saving again without a new confirmation keeps the existing consent
  await pg.exec("UPDATE students SET phone='9123456789' WHERE id='l1'");
  p = (await M.getPrefs(db, as('l1'))).prefs; assert.deepEqual([p.sms, p.whatsapp], [false, false], 'a new number is not covered by the old consent');
  await denied(M.savePrefs(db, as('l1'), {sms: true}), 400, /confirm/);
  await pg.exec("UPDATE students SET phone='9876543210' WHERE id='l1'"); await M.savePrefs(db, as('l1'), {sms: true, whatsapp: true, confirm: true});
  assert.ok((await pg.query("SELECT 1 FROM audit WHERE action='messaging-prefs'")).rows.length >= 2);
  await M.savePrefs(db, as('l2'), {sms: true, confirm: true});
});
test('only opted-in learners on enabled channels get a message, once per reminder, at most six a day', async () => {
  on({WHATSAPP_PROVIDER: ''});                                                                            // SMS only
  assert.equal(await M.queueMessages(db, ['l1', 'l2', 'l3', 't1', 'nobody'], 'class', ['tomorrow at 6:00 PM', 'Excel basics'], 'k-class', now), 2, 'l1 and l2 on SMS; WhatsApp is off; l3 and t1 never opted in');
  assert.equal(await M.queueMessages(db, ['l1', 'l2'], 'class', ['tomorrow at 6:00 PM', 'Excel basics'], 'k-class', now), 0, 'the same reminder is not queued twice');
  assert.deepEqual((await out()).map(r => [r.student_id, r.channel, r.status]), [['l1', 'sms', 'pending'], ['l2', 'sms', 'pending']]);
  on();
  assert.equal(await M.queueMessages(db, ['l1'], 'quiz', ['today at 5:00 PM', 'Week 2 quiz'], 'k-quiz', now), 2, 'SMS and WhatsApp both');
  for (let i = 0; i < 5; i++) await M.queueMessages(db, ['l2'], 'work', ['tomorrow', 'Project ' + i], 'cap-' + i, now);
  assert.equal(Number((await pg.query("SELECT count(*)::int n FROM message_outbox WHERE student_id='l2' AND channel='sms'")).rows[0].n) <= M.DAILY_CAP, true);
  const capped = await M.queueMessages(db, ['l1'], 'work', ['tomorrow', 'x'], 'beyond', now); assert.ok(capped <= 2);
  for (let i = 0; i < 10; i++) await M.queueMessages(db, ['l1'], 'work', ['tomorrow', 'n' + i], 'many-' + i, now);
  assert.ok(Number((await pg.query("SELECT count(*)::int n FROM message_outbox WHERE student_id='l1'")).rows[0].n) <= M.DAILY_CAP, 'a person never gets more than the daily cap');
});
test('delivery: held at night and sent in the morning while the class is still ahead, dropped once it has passed, opted-out people skipped', async () => {
  on(); await pg.exec('DELETE FROM message_outbox');
  const night = Date.UTC(2026, 9, 21, 17, 0, 0), morning = Date.UTC(2026, 9, 22, 2, 0, 0);                  // 22:30 IST, then 07:30 IST next day
  assert.equal(M.withinSendHours(night), false); assert.equal(M.withinSendHours(morning), true); assert.equal(M.withinSendHours(now), true);
  await M.queueMessages(db, ['l1'], 'class', ['today at 6:00 PM', 'Excel basics'], 'd1', night, morning + 10 * H);   // queued at night for a class tomorrow evening
  let r = await M.deliverMessages(db, 50, night); assert.deepEqual([r.sent, r.held, r.expired], [0, 2, 0]); assert.equal((await out()).every(x => x.status === 'pending'), true, 'held, not lost');
  r = await M.deliverMessages(db, 50, morning); assert.equal(r.sent, 2, 'sent when the sending hours open (SMS and WhatsApp through the log provider)'); assert.equal((await out()).every(x => x.status === 'sent'), true);
  await pg.exec('DELETE FROM message_outbox'); await M.queueMessages(db, ['l1'], 'class', ['tomorrow', 'Word'], 'd2', now, now + H);
  r = await M.deliverMessages(db, 50, now + 2 * H); assert.deepEqual([r.sent, r.expired], [0, 2], 'the class has already started: too late to be useful');
  await pg.exec('DELETE FROM message_outbox'); await M.queueMessages(db, ['l1'], 'class', ['tomorrow', 'Excel'], 'd3', now, now + 20 * H);
  await M.savePrefs(db, as('l1'), {sms: false, whatsapp: true}); r = await M.deliverMessages(db, 50, now); assert.deepEqual([r.sent, r.skipped], [1, 1], 'the SMS was skipped after the learner turned SMS off; WhatsApp still went');
  await M.savePrefs(db, as('l1'), {sms: true, whatsapp: true, confirm: true});
  await pg.exec('DELETE FROM message_outbox'); await M.queueMessages(db, ['l2'], 'class', ['tomorrow', 'Excel'], 'd4', now, now + 20 * H); await pg.exec("UPDATE students SET active=0 WHERE id='l2'");
  r = await M.deliverMessages(db, 50, now); assert.equal(r.sent, 0); assert.equal((await out())[0].status, 'expired'); await pg.exec("UPDATE students SET active=1 WHERE id='l2'");
});
test('SMS goes to MSG91 and WhatsApp to the Cloud API in the documented format; failures are retried three times; two runs never send one message twice', async () => {
  on({SMS_PROVIDER: 'msg91', WHATSAPP_PROVIDER: 'cloud', MSG91_AUTHKEY: 'KEY123', MSG91_TEMPLATE_CLASS: 'tpl_class_1', WHATSAPP_TOKEN: 'WTOKEN', WHATSAPP_PHONE_NUMBER_ID: '555', WHATSAPP_TEMPLATE_CLASS: 'adivas_class'});
  await pg.exec('DELETE FROM message_outbox'); await M.queueMessages(db, ['l1'], 'class', ['tomorrow at 6:00 PM', 'Excel basics'], 'p1', now, now + 20 * H);
  const calls = []; const ok = async (url, init) => { calls.push({url, init}); return {ok: true, status: 200}; };
  const r = await M.deliverMessages(db, 50, now, ok); assert.equal(r.sent, 2);
  const sms = calls.find(c => c.url.includes('msg91')), wa = calls.find(c => c.url.includes('graph.facebook.com'));
  assert.equal(sms.init.headers.authkey, 'KEY123'); assert.deepEqual(JSON.parse(sms.init.body), {template_id: 'tpl_class_1', short_url: '0', recipients: [{mobiles: '919876543210', var1: 'tomorrow at 6:00 PM', var2: 'Excel basics'}]});
  assert.equal(wa.url, 'https://graph.facebook.com/v20.0/555/messages'); assert.equal(wa.init.headers.Authorization, 'Bearer WTOKEN');
  assert.deepEqual(JSON.parse(wa.init.body), {messaging_product: 'whatsapp', to: '919876543210', type: 'template', template: {name: 'adivas_class', language: {code: 'en'}, components: [{type: 'body', parameters: [{type: 'text', text: 'tomorrow at 6:00 PM'}, {type: 'text', text: 'Excel basics'}]}]}});
  await pg.exec('DELETE FROM message_outbox'); await M.queueMessages(db, ['l1'], 'class', ['tomorrow', 'Word'], 'p2', now, now + 20 * H);
  const bad = async () => ({ok: false, status: 500}); let n = 0; const counted = async (u, i) => { n++; return bad(); };
  await M.deliverMessages(db, 50, now, counted); await M.deliverMessages(db, 50, now, counted); const last = await M.deliverMessages(db, 50, now, counted); await M.deliverMessages(db, 50, now, counted);
  assert.equal(n, 6, 'three attempts for each of the two channels, then no more'); assert.deepEqual((await out()).map(x => [x.status, x.attempts]), [['failed', 3], ['failed', 3]]); assert.match((await out())[0].error, /answered 500/);
  await pg.exec('DELETE FROM message_outbox'); await M.queueMessages(db, ['l1'], 'class', ['tomorrow', 'Excel'], 'p3', now, now + 20 * H);
  let sends = 0; const slow = async () => { sends++; await new Promise(r => setTimeout(r, 30)); return {ok: true, status: 200}; };
  await Promise.all([M.deliverMessages(db, 50, now, slow), M.deliverMessages(db, 50, now, slow)]); assert.equal(sends, 2, 'each message is sent once even when two runs overlap');
  on({SMS_PROVIDER: 'msg91'}); delete process.env.MSG91_AUTHKEY; await pg.exec('DELETE FROM message_outbox'); await M.queueMessages(db, ['l1'], 'class', ['tomorrow', 'x'], 'p4', now, now + 20 * H);
  await M.deliverMessages(db, 50, now, ok); assert.match((await out("channel='sms'"))[0].error, /not fully configured/, 'a half-configured provider fails safely');
});
test('reminders queue messages only for opted-in learners, and only while messaging is on', async () => {
  await pg.exec(`INSERT INTO courses(id,title,category,summary,duration,fee,weeks) VALUES ('cb','Computer Basics','x','s','6w',0,6);
   INSERT INTO batches(id,code,course_id,mode,trainer_id,capacity,starts_on,status,created) VALUES ('b1','CB-1','cb','offline','t1',20,${now},'running',${now});
   INSERT INTO batch_members(batch_id,student_id,status,joined) VALUES ('b1','l1','active',${now}),('b1','l3','active',${now});
   INSERT INTO batch_sessions(id,batch_id,trainer_id,starts,ends,topic,status) VALUES ('rs1','b1','t1',${now + 20 * H},${now + 21 * H},'Excel basics','scheduled')`);
  reset(); await pg.exec('DELETE FROM message_outbox');
  let r = await R.sendReminders(db, now); assert.equal(r.messages, 0); assert.equal(Number((await pg.query('SELECT count(*)::int n FROM message_outbox')).rows[0].n), 0, 'off: no messages, in-app reminders still work'); assert.ok(r.classes >= 1);
  await pg.exec("DELETE FROM notifications WHERE dedupe_key LIKE 'class-upcoming:%'");
  on({WHATSAPP_PROVIDER: ''}); r = await R.sendReminders(db, now);
  assert.equal(r.messages, 1, 'only l1 opted in (l3 did not)'); const rows = await out(); assert.deepEqual([rows[0].student_id, rows[0].channel, rows[0].template], ['l1', 'sms', 'class']); assert.match(rows[0].params, /Excel basics/); reset();
});
