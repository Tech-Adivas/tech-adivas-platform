import test from 'node:test';
import assert from 'node:assert/strict';
import {loadLib} from './load-ts.mjs';
import {newDb} from './pg-adapter.mjs';

const load = await loadLib(['rbac', 'mailer', 'notifications', 'leads', 'admissions', 'crm-link']);
const rbac = await load('rbac'), leads = await load('leads'), link = await load('crm-link');
const {db, pg} = await newDb();
const SECRET = 's'.repeat(40), BACK = 'b'.repeat(40), NOW = Date.UTC(2031, 5, 10, 6, 0), H = 36e5;
const ON = {CRM_LINK_URL: 'https://crm.techadivas.com/api/link/school', SCHOOL_TO_CRM_SECRET: SECRET, CRM_TO_SCHOOL_SECRET: BACK};
const denied = (p, status) => assert.rejects(p, e => e instanceof rbac.Denied && e.status === status);
for (const [i, [id, role]] of [['c1', 'counsellor'], ['a1', 'admin'], ['l1', 'learner']].entries()) await db.prepare('INSERT INTO students(id,name,email,phone,place,password_hash,salt,created,role,audience) VALUES(?,?,?,?,?,?,?,?,?,?)').bind(id, id.toUpperCase(), id + '@techadivas.com', '900000000' + i, 'x', 'h', 's', 1, role, 'college').run();
await pg.exec("UPDATE courses SET fee=0 WHERE true");
await pg.exec("INSERT INTO courses(id,title,category,summary,duration,fee,weeks) VALUES ('generative-ai','Applied Generative AI','AI','s','10 weeks',16900,10) ON CONFLICT(id) DO UPDATE SET fee=16900");
await pg.exec("INSERT INTO course_fees(course_id,amount,updated) VALUES ('generative-ai',16900,1) ON CONFLICT DO NOTHING").catch(() => {});
await leads.createLead(db, {name: 'Asha Devi', phone: '9876543210', email: 'asha@x.in', courseId: 'generative-ai', requestType: 'demo', message: 'Evening batch please', consent: true}, {emails: false, site: 'school'});
const leadId = (await pg.query("SELECT id FROM leads WHERE phone='9876543210'")).rows[0].id;
await pg.query("UPDATE leads SET owner_id='c1' WHERE id=$1", [leadId]);

test('signature vector (the CRM must produce the same value)', () => {
  assert.equal(link.sign('k'.repeat(32), 'id-12345678', 1700000000000, '{"v":1}'), 'fa5bac6d54543515e3d6a7faf9c5007810fdcd33c39918e21dd107f5a75b9bc3');
});
test('everything is inert until the CRM address and both secrets are set', async () => {
  assert.equal(link.linkEnabled({}), false); assert.equal(link.linkEnabled({CRM_LINK_URL: 'x', SCHOOL_TO_CRM_SECRET: SECRET}), false); assert.equal(link.linkEnabled({...ON, SCHOOL_TO_CRM_SECRET: 'short'}), false);
  assert.equal(link.linkEnabled(ON), true);
  assert.equal(await link.enqueue(db, 'x', {}, NOW, {}), null); assert.deepEqual(await link.publishLeads(db, {env: {}}), {queued: 0}); assert.deepEqual(await link.publishSnapshots(db, NOW, {}), {queued: 0}); assert.deepEqual(await link.flush(db, {env: {}}), {skipped: true});
  assert.equal((await pg.query('SELECT count(*)::int n FROM crm_link_outbox')).rows[0].n, 0);
});
test('a lead is sent once, and again only when its message grows or it changes; no fee goes with it', async () => {
  assert.deepEqual(await link.publishLeads(db, {env: ON, now: NOW}), {queued: 1});
  assert.deepEqual(await link.publishLeads(db, {env: ON, now: NOW}), {queued: 0});
  const m = JSON.parse((await pg.query("SELECT payload FROM crm_link_outbox WHERE type='lead.upsert'")).rows[0].payload);
  assert.equal(m.v, 1); assert.deepEqual([m.data.leadId, m.data.name, m.data.ownerEmail, m.data.course.id, m.data.priority], [leadId, 'Asha Devi', 'c1@techadivas.com', 'generative-ai', 'hot']);
  assert.equal(JSON.stringify(m).match(/fee|price|amount|16900/i), null);
  await pg.query("UPDATE leads SET message=message||E'\\n---\\nAlso weekend?',updated=$2 WHERE id=$1", [leadId, NOW + 5000]);
  assert.deepEqual(await link.publishLeads(db, {env: ON, now: NOW + H}), {queued: 1});
});
test('snapshots carry courses, batches with seats and staff, and never a fee', async () => {
  await pg.exec("INSERT INTO batches(id,code,course_id,mode,capacity,starts_on,status,created) VALUES ('b1','GA-1','generative-ai','online',20,1,'open',1)");
  await pg.exec("INSERT INTO batch_members(batch_id,student_id,status,joined) VALUES ('b1','l1','active',1)");
  assert.deepEqual(await link.publishSnapshots(db, NOW, ON), {queued: 3});
  const get = async t => JSON.parse((await pg.query("SELECT payload FROM crm_link_outbox WHERE type=$1 ORDER BY created DESC LIMIT 1", [t])).rows[0].payload).data;
  const c = await get('snapshot.courses'), b = await get('snapshot.batches'), s = await get('snapshot.staff');
  assert.equal(c.full, true); assert.ok(c.items.some(x => x.id === 'generative-ai' && x.title === 'Applied Generative AI'));
  assert.equal(JSON.stringify(c).match(/fee|price|amount|16900/i), null);
  assert.deepEqual([b.items[0].seatsLeft, b.items[0].capacity], [19, 20]);
  assert.deepEqual(s.items.map(x => x.role).sort(), ['admin', 'counsellor']);                                           // learners are not staff
});
test('the outbox signs what it sends, backs off, and parks messages that never get through', async () => {
  const seen = []; let mode = 'down';
  const f = async (url, init) => { seen.push({url, h: init.headers, body: init.body}); if (mode === 'down') throw new Error('refused'); return new Response('{}', {status: 200}); };
  const before = (await pg.query("SELECT count(*)::int n FROM crm_link_outbox WHERE state='pending'")).rows[0].n;
  let r = await link.flush(db, {fetch: f, now: NOW + 10 * H, env: ON, limit: 3}); assert.deepEqual(r, {sent: 0, failed: 3, dead: 0});
  assert.equal(Number((await pg.query("SELECT next_try FROM crm_link_outbox WHERE attempts=1 LIMIT 1")).rows[0].next_try), NOW + 10 * H + 30_000);
  mode = 'ok'; r = await link.flush(db, {fetch: f, now: NOW + 11 * H, env: ON, limit: 50}); assert.equal(r.failed, 0); assert.equal(r.sent, before);
  const x = seen.at(-1); assert.equal(x.url, ON.CRM_LINK_URL); assert.equal(x.h['x-link-signature'], link.sign(SECRET, x.h['x-link-id'], x.h['x-link-timestamp'], x.body));
  assert.deepEqual([1, 2, 6, 30].map(link.backoff), [30_000, 60_000, 960_000, 3_600_000]);
  await link.enqueue(db, 'x', {}, NOW, ON); await pg.query("UPDATE crm_link_outbox SET attempts=24 WHERE type='x'");
  mode = 'down'; assert.equal((await link.flush(db, {fetch: f, now: NOW + 12 * H, env: ON})).dead, 1);
  assert.equal((await link.linkStatus(db, NOW + 12 * H)).dead, 1);
});
const signed = (b, id, ts = NOW, secret = BACK) => ({id, ts: String(ts), sig: link.sign(secret, id, ts, b)});
const req = (o = {}) => JSON.stringify({v: 1, type: 'application.request', data: {requestId: 'r1', leadId, courseId: 'generative-ai', audience: 'college', note: 'Parent keen', requestedByEmail: 'c1@techadivas.com', ...o}});
const statusFor = async rid => (await statusMsgs()).filter(m => m.requestId === rid).at(-1);
const statusMsgs = async () => (await pg.query("SELECT payload FROM crm_link_outbox WHERE type='application.status' ORDER BY created, id")).rows.map(r => JSON.parse(r.payload).data);
test('only signed, fresh, once-only messages from the CRM are accepted', async () => {
  const b = req();
  await denied(link.receive(db, signed(b, 'm-aaaaaaaa'), b, NOW, {}), 503);
  await denied(link.receive(db, {id: 'm-aaaaaaaa', ts: String(NOW), sig: 'bad'}, b, NOW, ON), 403);
  await denied(link.receive(db, signed(b + ' ', 'm-aaaaaaaa'), b, NOW, ON), 403);
  await denied(link.receive(db, signed(b, 'm-aaaaaaaa', NOW - 6 * 60_000), b, NOW, ON), 403);
  await denied(link.receive(db, signed(b, 'm-aaaaaaaa', NOW, SECRET), b, NOW, ON), 403);                     // the other direction's secret does not work
  await denied(link.receive(db, signed('nope', 'm-aaaaaaaa'), 'nope', NOW, ON), 400);
});
test('a request to start an application is created through the normal rules and answered', async () => {
  const b = req(), s = signed(b, 'm-request01');
  assert.deepEqual(await link.receive(db, s, b, NOW, ON), {ok: true});
  assert.deepEqual(await link.receive(db, s, b, NOW, ON), {ok: true, duplicate: true});
  const a = (await pg.query('SELECT id,status,created_by,audience FROM applications WHERE lead_id=$1', [leadId])).rows;
  assert.equal(a.length, 1); assert.deepEqual([a[0].status, a[0].created_by, a[0].audience], ['submitted', 'c1', 'college']);
  const m = await statusFor('r1'); assert.deepEqual([m.requestId, m.status, m.leadId], ['r1', 'submitted', leadId]); assert.match(m.reference, /\w+/);
  assert.equal(JSON.stringify(m).match(/fee|price|amount|16900/i), null);
  const again = req({requestId: 'r2'}); await link.receive(db, signed(again, 'm-request02'), again, NOW, ON);        // a second ask for the same course: the existing application is reported
  assert.equal((await pg.query('SELECT count(*)::int n FROM applications WHERE lead_id=$1', [leadId])).rows[0].n, 1);
  const m2 = await statusFor('r2'); assert.deepEqual([m2.requestId, m2.status], ['r2', 'submitted']);
});
test('a request that cannot be done is answered with a reason, never lost', async () => {
  let b = req({requestId: 'r3', requestedByEmail: 'ghost@techadivas.com'}); await link.receive(db, signed(b, 'm-ghost0001'), b, NOW, ON);
  let m = await statusFor('r3'); assert.deepEqual([m.requestId, m.status], ['r3', 'rejected']); assert.match(m.reason, /staff/);
  b = req({requestId: 'r4', courseId: 'no-such-course'}); await link.receive(db, signed(b, 'm-nocourse1'), b, NOW, ON);
  m = await statusFor('r4'); assert.deepEqual([m.requestId, m.status], ['r4', 'rejected']);
  b = req({requestId: 'r5', requestedByEmail: 'l1@techadivas.com'}); await link.receive(db, signed(b, 'm-learner01'), b, NOW, ON);          // a learner is not staff
  assert.equal((await statusFor('r5')).status, 'rejected');
  const bad = JSON.stringify({v: 1, type: 'application.request', data: {}}); assert.equal((await link.receive(db, signed(bad, 'm-empty0001'), bad, NOW, ON)).dead, true);
  const unk = JSON.stringify({v: 1, type: 'whatever', data: {}}); assert.equal((await link.receive(db, signed(unk, 'm-unknown01'), unk, NOW, ON)).dead, true);
});
test('a decision at the school is published as a status without any fee', async () => {
  const id = (await pg.query('SELECT id FROM applications WHERE lead_id=$1', [leadId])).rows[0].id;
  await pg.query("UPDATE applications SET status='approved',decision_reason='Welcome',fee_amount=16900,decided_by='a1',decided_at=1 WHERE id=$1", [id]);
  await link.publishApplication(db, id, 'approved', undefined, NOW, ON);
  const m = (await statusMsgs()).find(x => x.applicationId === id && x.status === 'approved'); assert.deepEqual([m.applicationId, m.status, m.reason], [id, 'approved', 'Welcome']);
  assert.equal(JSON.stringify(m).match(/fee|price|amount|16900/i), null);
  assert.equal(await link.publishApplication(db, id, 'approved', undefined, NOW, {}), null);
});
