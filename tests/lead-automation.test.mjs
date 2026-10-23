import test from 'node:test';
import assert from 'node:assert/strict';
import {loadLib} from './load-ts.mjs';
import {newDb} from './pg-adapter.mjs';

const load = await loadLib(['rbac', 'mailer', 'site', 'outbox', 'enquiry', 'notifications', 'verify', 'validate', 'invalid', 'leads']);
const L = await load('leads');
const {db, pg} = await newDb();
const mk = (id, role, name, active = 1) => db.prepare('INSERT INTO students(id,name,email,phone,place,password_hash,salt,created,role,active) VALUES(?,?,?,?,?,?,?,?,?,?)').bind(id, name, id + '@x.test', '9000000000', 'p', 'h', 's', 1, role, active).run();
for (const [id, role, name, active] of [['c1', 'counsellor', 'Anand', 1], ['c2', 'counsellor', 'Bhavani', 1], ['c3', 'counsellor', 'Chitra', 0], ['ad', 'institute_admin', 'Admin', 1]]) await mk(id, role, name, active);
await pg.query("INSERT INTO courses(id,title,category,summary,duration,fee,weeks,active) VALUES('dca','DCA','x','x','1',0,24,1) ON CONFLICT DO NOTHING");
const lead = (n, extra = {}) => L.createLead(db, {name: 'Prospect ' + String.fromCharCode(64 + n), phone: '9' + String(800000000 + n), consent: true, requestType: 'fee_request', courseId: 'dca', source: 'course-page', ...extra});
const row = async n => (await pg.query('SELECT * FROM leads WHERE name=$1', ['Prospect ' + String.fromCharCode(64 + n)])).rows[0];

test('priority follows intent', () => {
  assert.equal(L.priorityFor('fee_request', 'dca', ''), 'hot'); assert.equal(L.priorityFor('callback', null, ''), 'hot');
  assert.equal(L.priorityFor('enquiry', 'dca', ''), 'warm'); assert.equal(L.priorityFor('enquiry', null, 'career-guidance | utm'), 'warm');
  assert.equal(L.priorityFor('enquiry', null, 'website'), 'normal');
});

test('new leads are assigned to the least-loaded active counsellor, who is notified; inactive counsellors are skipped', async () => {
  await lead(1); await lead(2); await lead(3); await lead(4);
  const owners = (await Promise.all([1, 2, 3, 4].map(row))).map(r => r.owner_id);
  assert.deepEqual(owners.slice().sort(), ['c1', 'c1', 'c2', 'c2'], 'balanced between the two active counsellors');
  assert.ok(!owners.includes('c3'));
  const r1 = await row(1); assert.equal(r1.priority, 'hot'); assert.ok(r1.assigned_at > 0);
  assert.ok((await pg.query("SELECT count(*)::int n FROM notifications WHERE kind='lead.assigned'")).rows[0].n >= 4);
  await pg.query("UPDATE leads SET status='lost' WHERE name='Prospect A'");        // closing a lead frees capacity
  await lead(5); const r5 = await row(5); const closedOwner = r1.owner_id;
  assert.equal(r5.owner_id, closedOwner, 'the counsellor who closed a lead has the fewest open leads');
});

test('with no counsellor available, administrators are told instead and the lead is kept', async () => {
  await pg.query("UPDATE students SET active=0 WHERE role='counsellor'");
  await lead(6); const r = await row(6); assert.equal(r.owner_id, null);
  assert.ok((await pg.query("SELECT count(*)::int n FROM notifications WHERE kind='lead.unassigned' AND user_id='ad'")).rows[0].n >= 1);
  await pg.query("UPDATE students SET active=1 WHERE id IN ('c1','c2')");
});

test('a repeat request raises priority but never lowers it', async () => {
  await lead(7, {requestType: 'enquiry', courseId: null, source: 'website'}); assert.equal((await row(7)).priority, 'normal');
  await lead(7, {requestType: 'counselling', courseId: null, source: 'career-guidance'}); assert.equal((await row(7)).priority, 'hot');
  await lead(7, {requestType: 'enquiry', courseId: null, source: 'website'}); assert.equal((await row(7)).priority, 'hot');
});

test('reminders go out once when a lead waits past its response time, and when a follow-up falls due', async () => {
  const now = Date.now();
  await pg.query("UPDATE leads SET created=$1,assigned_at=$1 WHERE name='Prospect B'", [now - 5 * 3600_000]);     // hot, assigned 5 hours ago (the SLA clock starts at assignment), target 4
  const a = await L.leadReminders(db, now); assert.ok(a.late >= 1);
  const b = await L.leadReminders(db, now); assert.equal(b.late, 0, 'a reminder is sent only once per lead');
  const r2 = await row(2); await pg.query('UPDATE leads SET next_follow_up=$1 WHERE id=$2', [now - 1000, r2.id]);
  const c = await L.leadReminders(db, now); assert.equal(c.due, 1); const d = await L.leadReminders(db, now); assert.equal(d.due, 0);
  assert.ok(!(await pg.query("SELECT 1 FROM leads WHERE name='Prospect C' AND sla_notified>0")).rows.length, 'fresh leads are not reminded');
});

test('lists put hot leads first and expose priority and source; counsellors still see only their own', async () => {
  const admin = {id: 'ad', role: 'institute_admin'}, all = await L.listLeads(db, admin);
  assert.ok(all.length >= 6); assert.equal(all[0].priority, 'hot'); assert.ok(all.every(l => 'priority' in l && 'source_detail' in l));
  const mine = await L.listLeads(db, {id: 'c1', role: 'counsellor'}); assert.ok(mine.every(l => l.owner_id === 'c1'));
});

test('a second verified enquiry for the same course updates the lead (millisecond timestamps fit)', async () => {
  const token = async email => { const id = crypto.randomUUID(), now = Date.now(); await pg.query("INSERT INTO contact_verifications(id,channel,target,code_hash,expires,attempts,created,verified_at,consumed) VALUES($1,'email',$2,'x',$3,0,$3,$3,0)", [id, email, now]); return id; };
  const base = {name: 'Repeat Person', phone: '9876543299', email: 'repeat.person@example.test', organisation: 'Madura College', place: 'Madurai', consent: true, requestType: 'counselling', courseId: 'dca', source: 'career-guidance'};
  await L.createLead(db, {...base, emailToken: await token(base.email), message: 'first'});
  const again = await L.createLead(db, {...base, emailToken: await token(base.email), message: 'second'});
  assert.equal(again.ok, true);
  const r = (await pg.query("SELECT message,email_verified FROM leads WHERE phone_norm='9876543299'")).rows;
  assert.equal(r.length, 1); assert.match(r[0].message, /first[\s\S]*second/); assert.ok(Number(r[0].email_verified) > 1e12);
});

test('a TCPS lead with a TCPS course stores interest_course_id and the consent record; a school course id from TCPS is refused (and the reverse)', async () => {
  await pg.query("INSERT INTO courses(id,title,category,summary,duration,fee,weeks,active) VALUES('python-full-stack-genai','Py','x','x','1',0,24,1) ON CONFLICT DO NOTHING");
  await L.createLead(db, {name: 'Tcps Person', phone: '9811111111', consent: true, courseId: 'dca', source: 'tcps-contact'}, {site: 'tcps'});
  const r = (await pg.query("SELECT interest_course_id,site,consent_site,consent_version,consent_at FROM leads WHERE name='Tcps Person'")).rows[0];
  assert.equal(r.interest_course_id, 'dca'); assert.equal(r.site, 'tcps'); assert.equal(r.consent_site, 'tcps'); assert.equal(r.consent_version, '2026-10-23-draft'); assert.ok(Number(r.consent_at) > 0);
  await assert.rejects(L.createLead(db, {name: 'Cross One', phone: '9822222222', consent: true, courseId: 'python-full-stack-genai'}, {site: 'tcps'}), /Unknown course/);
  await assert.rejects(L.createLead(db, {name: 'Cross Two', phone: '9833333333', consent: true, courseId: 'dca'}, {site: 'school'}), /Unknown course/);
  await L.createLead(db, {name: 'School Person', phone: '9844444444', consent: true, courseId: 'python-full-stack-genai'}, {site: 'school'});
  const s = (await pg.query("SELECT consent_site,consent_version FROM leads WHERE name='School Person'")).rows[0];
  assert.deepEqual([s.consent_site, s.consent_version], ['school', '2026-10-23']);
});
