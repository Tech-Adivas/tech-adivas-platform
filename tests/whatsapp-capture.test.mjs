import test from 'node:test';
import assert from 'node:assert/strict';
import {createHmac} from 'node:crypto';
import {loadLib} from './load-ts.mjs';
import {newDb} from './pg-adapter.mjs';

const load = await loadLib(['rbac', 'mailer', 'notifications', 'leads', 'followup-centre', 'whatsapp-capture']);
const wa = await load('whatsapp-capture'), fc = await load('followup-centre');
const {db, pg} = await newDb();
const NOW = Date.UTC(2031, 5, 10, 6, 0), H = 36e5, DAY = 24 * H;
for (const [i, [id, role]] of [['a1', 'admin'], ['c1', 'counsellor'], ['c2', 'counsellor']].entries()) await db.prepare('INSERT INTO students(id,name,email,phone,place,password_hash,salt,created,role,audience) VALUES(?,?,?,?,?,?,?,?,?,?)').bind(id, id.toUpperCase(), id + '@x.in', '900000000' + i, 'x', 'h', 's', 1, role, 'college').run();
const as = id => ({id, role: id === 'a1' ? 'admin' : 'counsellor'});
const env = {WHATSAPP_CAPTURE: 'on', WHATSAPP_APP_SECRET: 'shh', WHATSAPP_VERIFY_TOKEN: 'tok', WHATSAPP_NUMBER_TRACKS: 'N-SCHOOL:school,N-BIZ:business'};
const msg = (from, id, body, o = {}) => ({entry: [{changes: [{value: {metadata: {phone_number_id: o.number ?? 'N-SCHOOL'}, contacts: o.name === null ? [] : [{wa_id: from, profile: {name: o.name ?? 'Asha Devi'}}], messages: [{from, id, timestamp: String(Math.floor(NOW / 1000)), type: o.type ?? 'text', ...(o.type && o.type !== 'text' ? {} : {text: {body}})}]}}]}]});

test('the endpoint only trusts signed bodies and answers Meta\'s verification only with the right token', () => {
  const raw = JSON.stringify(msg('919876543210', 'w1', 'hello')), sig = 'sha256=' + createHmac('sha256', 'shh').update(raw).digest('hex');
  assert.equal(wa.validSignature(raw, sig, 'shh'), true);
  assert.equal(wa.validSignature(raw + ' ', sig, 'shh'), false);                  // body changed
  assert.equal(wa.validSignature(raw, sig, 'other'), false);
  assert.equal(wa.validSignature(raw, null, 'shh'), false);
  assert.equal(wa.validSignature(raw, 'sha256=zz', 'shh'), false);
  assert.equal(wa.validSignature(raw, sig, undefined), false);                    // no secret configured: refuse everything
  const q = o => new URLSearchParams({'hub.mode': 'subscribe', 'hub.verify_token': 'tok', 'hub.challenge': '12345', ...o});
  assert.equal(wa.verifyChallenge(q({}), 'tok'), '12345');
  assert.equal(wa.verifyChallenge(q({'hub.verify_token': 'bad'}), 'tok'), null);
  assert.equal(wa.verifyChallenge(q({}), undefined), null);
  assert.equal(wa.captureConfigured(env), true); assert.equal(wa.captureConfigured({}), false);
  assert.equal(wa.captureConfigured({...env, WHATSAPP_CAPTURE: undefined}), false);   // off unless switched on, even with every secret present
  assert.equal(wa.captureConfigured({...env, WHATSAPP_CAPTURE: 'off'}), false);
  assert.equal(wa.numberTracks({WHATSAPP_PHONE_NUMBER_ID: 'X'}).get('X'), 'school');
});
test('a message from a new number opens an enquiry owned by a counsellor and asks for a reply', async () => {
  const r = await wa.captureWhatsApp(db, msg('919876543210', 'w1', 'Hi, I want to join the AI course. Evening batch?'), NOW, env);
  assert.deepEqual([r.created, r.appended, r.duplicates], [1, 0, 0]);
  const e = (await pg.query("SELECT * FROM fc_enquiries WHERE phone='9876543210'")).rows[0];
  assert.equal(e.track, 'school'); assert.equal(e.name, 'Asha Devi'); assert.equal(e.source, 'whatsapp'); assert.equal(e.needs_reply, 1); assert.ok(['c1', 'c2'].includes(e.owner_id));
  assert.match(e.requirement, /AI course/); assert.equal(Number(e.next_action_due), NOW);
  assert.equal((await pg.query("SELECT 1 FROM notifications WHERE user_id=$1 AND kind='fc.whatsapp.new'", [e.owner_id])).rows.length, 1);
  const v = await fc.listEnquiries(db, as(e.owner_id), {track: 'school', view: 'reply', now: NOW + H});
  assert.equal(v.enquiries.length, 1); assert.equal(v.counts.reply, 1); assert.equal(v.enquiries[0].flags.reply, true);
});
test('the same delivery twice changes nothing', async () => {
  const r = await wa.captureWhatsApp(db, msg('919876543210', 'w1', 'Hi, I want to join the AI course. Evening batch?'), NOW + 5000, env);
  assert.deepEqual([r.created, r.appended, r.duplicates], [0, 0, 1]);
  assert.equal((await pg.query("SELECT count(*)::int n FROM fc_enquiries WHERE phone='9876543210'")).rows[0].n, 1);
  assert.equal((await pg.query("SELECT count(*)::int n FROM fc_notes WHERE kind='whatsapp'")).rows[0].n, 1);
});
test('a later message from the same number is added to that enquiry, once, with one reply follow-up', async () => {
  const id = (await pg.query("SELECT id,owner_id FROM fc_enquiries WHERE phone='9876543210'")).rows[0];
  await wa.captureWhatsApp(db, msg('919876543210', 'w2', 'Also, what are the timings?'), NOW + 20 * 60_000, env);
  await wa.captureWhatsApp(db, msg('919876543210', 'w3', 'Hello?'), NOW + 21 * 60_000, env);
  assert.equal((await pg.query("SELECT count(*)::int n FROM fc_enquiries WHERE phone='9876543210'")).rows[0].n, 1);
  assert.equal((await pg.query("SELECT count(*)::int n FROM fc_notes WHERE enquiry_id=$1 AND kind='whatsapp'", [id.id])).rows[0].n, 3);
  assert.equal((await pg.query("SELECT count(*)::int n FROM fc_followups WHERE enquiry_id=$1 AND done_at IS NULL", [id.id])).rows[0].n, 1);   // not one per message
  assert.equal((await pg.query("SELECT count(*)::int n FROM notifications WHERE user_id=$1 AND kind='fc.whatsapp'", [id.owner_id])).rows[0].n, 1);   // one alert per ten minutes
});
test('answering clears "customer replied"; a reply from the customer sets it again', async () => {
  const e = (await pg.query("SELECT id,owner_id FROM fc_enquiries WHERE phone='9876543210'")).rows[0];
  await fc.addNote(db, as(e.owner_id), e.id, 'Replied on WhatsApp with batch timings', true, NOW + 30 * 60_000);
  assert.equal((await pg.query('SELECT needs_reply FROM fc_enquiries WHERE id=$1', [e.id])).rows[0].needs_reply, 0);
  await wa.captureWhatsApp(db, msg('919876543210', 'w4', 'Thanks, please book me'), NOW + 2 * H, env);
  assert.equal((await pg.query('SELECT needs_reply FROM fc_enquiries WHERE id=$1', [e.id])).rows[0].needs_reply, 1);
});
test('a customer who writes is not stale, however long since staff last called', async () => {
  const e = (await fc.listEnquiries(db, as('a1'), {track: 'school', view: 'all', now: NOW + 6 * DAY})).enquiries[0];
  assert.equal(e.flags.stale, true);                                              // last inbound was at NOW + 2h; six days later it is stale again
  assert.equal((await fc.listEnquiries(db, as('a1'), {track: 'school', view: 'stale', now: NOW + 2 * DAY})).enquiries.length, 0);
});
test('business numbers feed the business workspace unassigned and tell the administrators', async () => {
  await wa.captureWhatsApp(db, msg('919000011122', 'b1', 'We need GenAI training for 40 engineers', {number: 'N-BIZ', name: 'Priya (Acme)'}), NOW, env);
  const e = (await pg.query("SELECT * FROM fc_enquiries WHERE phone='9000011122'")).rows[0];
  assert.equal(e.track, 'business'); assert.equal(e.owner_id, null);
  assert.equal((await pg.query("SELECT 1 FROM notifications WHERE user_id='a1' AND kind='fc.whatsapp.new'")).rows.length, 1);
});
test('unknown numbers, receipts, and odd messages are handled without inventing data', async () => {
  const ign = await wa.captureWhatsApp(db, msg('919111111111', 'x1', 'hi', {number: 'OTHER'}), NOW, env);
  assert.equal(ign.ignored, 1); assert.equal((await pg.query("SELECT count(*)::int n FROM fc_enquiries WHERE phone='9111111111'")).rows[0].n, 0);
  const receipt = {entry: [{changes: [{value: {metadata: {phone_number_id: 'N-SCHOOL'}, statuses: [{id: 's1', status: 'read'}]}}]}]};
  assert.equal((await wa.captureWhatsApp(db, receipt, NOW, env)).received, 0);
  assert.equal((await wa.captureWhatsApp(db, {entry: 'bad'}, NOW, env)).received, 0);
  assert.equal((await wa.captureWhatsApp(db, null, NOW, env)).received, 0);
  await wa.captureWhatsApp(db, msg('919222233344', 'p1', '', {type: 'image', name: null}), NOW, env);
  const e = (await pg.query("SELECT name,requirement FROM fc_enquiries WHERE phone='9222233344'")).rows[0];
  assert.equal(e.name, 'WhatsApp enquiry …3344'); assert.equal(e.requirement, '');
  assert.equal((await pg.query("SELECT note FROM fc_notes WHERE note LIKE '%image received%'")).rows.length, 1);
  await wa.captureWhatsApp(db, msg('919333344455', 'l1', 'x'.repeat(5000)), NOW, env);
  assert.ok((await pg.query("SELECT length(requirement) n FROM fc_enquiries WHERE phone='9333344455'")).rows[0].n <= 1000);
});
test('a closed enquiry is never re-opened by a message; its owner is told', async () => {
  const e = (await pg.query("SELECT id,owner_id FROM fc_enquiries WHERE phone='9333344455'")).rows[0];
  await fc.moveStage(db, as(e.owner_id), e.id, 'lost', {reason: 'no_response'}, NOW);
  await wa.captureWhatsApp(db, msg('919333344455', 'l2', 'Sorry, I am interested now'), NOW + H, env);
  const r = (await pg.query('SELECT outcome,needs_reply FROM fc_enquiries WHERE id=$1', [e.id])).rows[0];
  assert.equal(r.outcome, 'lost'); assert.equal(r.needs_reply, 0);
  assert.equal((await pg.query("SELECT 1 FROM notifications WHERE user_id=$1 AND kind='fc.whatsapp.closed'", [e.owner_id])).rows.length, 1);
  assert.equal((await pg.query('SELECT count(*)::int n FROM fc_notes WHERE enquiry_id=$1 AND kind=$2', [e.id, 'whatsapp'])).rows[0].n, 2);
});
test('a failure while storing a message lets the retry through', async () => {
  const broken = {...db, prepare: sql => { if (/INSERT INTO fc_enquiries/.test(sql)) throw new Error('db down'); return db.prepare(sql); }};
  await assert.rejects(wa.captureWhatsApp(broken, msg('919444455566', 'f1', 'hello'), NOW, env), /db down/);
  assert.equal((await pg.query("SELECT count(*)::int n FROM fc_wa_messages WHERE wamid='f1'")).rows[0].n, 0);
  assert.equal((await wa.captureWhatsApp(db, msg('919444455566', 'f1', 'hello'), NOW, env)).created, 1);
});
