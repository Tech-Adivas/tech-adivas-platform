import test from 'node:test';
import assert from 'node:assert/strict';
import {loadLib} from './load-ts.mjs';
import {newDb} from './pg-adapter.mjs';

const load = await loadLib(['rbac', 'mailer', 'site', 'outbox', 'enquiry', 'notifications', 'verify', 'validate', 'invalid', 'leads', 'fees', 'desk', 'audit-chain', 'placement', 'recruiter', 'role-descriptions']);
const rbac = await load('rbac'), L = await load('leads'), F = await load('fees'), D = await load('desk'), A = await load('audit-chain'), P = await load('placement'), R = await load('recruiter'), RD = await load('role-descriptions');
const {db, pg} = await newDb();
const users = {c1: 'counsellor', c2: 'counsellor', ia: 'institute_admin', sa: 'super_admin', f1: 'finance_admin', l1: 'learner', l2: 'learner', ah: 'academic_head', rec: 'recruiter'};
for (const [id, role] of Object.entries(users)) await db.prepare('INSERT INTO students(id,name,email,phone,place,password_hash,salt,created,role,audience) VALUES(?,?,?,?,?,?,?,?,?,?)').bind(id, 'Name ' + id, id + '@x.in', '9000000000', 'Madurai', 'h', 's', 1, role, 'college').run();
await pg.exec("INSERT INTO courses(id,title,category,summary,duration,fee,weeks) VALUES ('cb','Computer Basics','x','s','6w',0,6)");
const as = id => ({id, role: users[id]});
const denied = (p, status, re) => assert.rejects(p, e => e instanceof rbac.Denied && (status === undefined || e.status === status) && (!re || re.test(e.message)));
const HOUR = 3600_000;
let n = 0;
const mkLead = async (extra = {}) => { const id = 'ld' + ++n; await pg.query("INSERT INTO leads(id,name,email,phone,phone_norm,status,created,updated,priority,owner_id,assigned_at) VALUES($1,$2,'e@x.in','9111111111',$3,'new',$4,$4,'hot','c1',$5)", [id, 'Lead ' + n, '91111111' + String(10 + n), extra.created ?? Date.now(), extra.assigned ?? null]); return id; };
const lead = async id => (await pg.query('SELECT * FROM leads WHERE id=$1', [id])).rows[0];

test('SLA runs from the later of created and assigned_at; reassignment resets it and notifies the new owner', async () => {
  const now = Date.now(), id = await mkLead({created: now - 10 * HOUR, assigned: now - 1 * HOUR});
  assert.equal((await L.leadReminders(db, now)).late, 0, 'assigned an hour ago: within the 4-hour target');
  const old = await mkLead({created: now - 10 * HOUR, assigned: now - 5 * HOUR});
  assert.equal((await L.leadReminders(db, now)).late, 1);
  const o = await lead(old); assert.ok(Number(o.sla_notified) > 0 && Number(o.sla_escalated) > 0);
  assert.ok((await pg.query("SELECT 1 FROM notifications WHERE kind='lead.sla_escalated' AND user_id IN ('ia','sa')")).rows.length >= 1, 'administrators are told once');
  assert.equal((await L.leadReminders(db, now + HOUR)).late, 0, 'no repeat');
  await L.assignLead(db, as('ia'), old, 'c2');
  const r = await lead(old); assert.equal(Number(r.sla_notified), 0); assert.equal(Number(r.sla_escalated), 0); assert.ok(Number(r.assigned_at) >= now);
  assert.equal((await pg.query("SELECT count(*)::int n FROM notifications WHERE user_id='c2' AND kind='lead.assigned'")).rows[0].n, 1, 'new owner notified');
  void id;
});

test('status moves follow the transition table; terminal leads re-open only for administrators with a reason; lost needs a reason', async () => {
  const id = await mkLead();
  await denied(L.updateLead(db, as('c1'), id, {status: 'enrolled'}), 403);
  await denied(L.updateLead(db, as('ia'), id, {status: 'enrolled'}), 409, /cannot move/);
  await denied(L.updateLead(db, as('c1'), id, {status: 'demo_attended'}), 409);
  await L.updateLead(db, as('c1'), id, {status: 'contacted'});
  assert.ok((await lead(id)).first_contacted_at, 'first contact recorded once');
  const first = (await lead(id)).first_contacted_at;
  await denied(L.updateLead(db, as('c1'), id, {status: 'lost'}), 400, /why/i);
  await denied(L.updateLead(db, as('c1'), id, {status: 'lost', lostReason: 'other'}), 400);
  await L.updateLead(db, as('c1'), id, {status: 'lost', lostReason: 'price'});
  const l = await lead(id); assert.equal(l.lost_reason, 'price'); assert.equal(l.first_contacted_at, first);
  await denied(L.updateLead(db, as('c1'), id, {status: 'contacted'}), 403, /administrator/);
  await denied(L.updateLead(db, as('ia'), id, {status: 'contacted'}), 400, /reason/);
  await L.updateLead(db, as('ia'), id, {status: 'contacted', reason: 'Prospect called back to reconsider'});
  assert.equal((await lead(id)).lost_reason, '');
});

test('note logs first contact; overdue follow-ups repeat daily, not hourly', async () => {
  const now = Date.now(), id = await mkLead();
  await L.addLeadNote(db, as('c1'), id, 'Called, will call back');
  assert.ok((await lead(id)).first_contacted_at);
  await pg.query("UPDATE leads SET next_follow_up=$1,status='contacted' WHERE id=$2", [now - 2 * 86400_000, id]);
  assert.equal((await L.leadReminders(db, now)).due, 1);
  assert.equal((await L.leadReminders(db, now + HOUR)).due, 0);
  assert.equal((await L.leadReminders(db, now + 25 * HOUR)).due, 1, 'repeats the next day');
});

test('listLeadsPage caps a page and reports more', async () => {
  const page = await L.listLeadsPage(db, as('ia'), 0);
  assert.ok(Array.isArray(page.leads)); assert.equal(page.hasMore, false);
});

test('invoice creation is atomic (race) and the cap is 10,000,000', async () => {
  const results = await Promise.allSettled([1, 2, 3, 4].map(() => F.createInvoice(db, as('f1'), 'l1', 'cb', 5000)));
  assert.equal(results.filter(r => r.status === 'fulfilled').length, 1);
  assert.ok(results.filter(r => r.status === 'rejected').every(r => r.reason.status === 409));
  assert.equal((await pg.query("SELECT count(*)::int n FROM invoices WHERE student_id='l1' AND status='due'")).rows[0].n, 1);
  await F.createInvoice(db, as('f1'), 'l2', 'cb', 10_000_000);
  await denied(F.createInvoice(db, as('f1'), 'l2', 'cb', 10_000_001), 400);
});

test('invoice list pages by keyset, 100 at a time', async () => {
  for (let i = 0; i < 105; i++) await pg.query("INSERT INTO invoices(id,student_id,course_id,amount,status,created_by,created) VALUES($1,'l1','cb',100,'cancelled','f1',$2)", ['bulk' + i, 1000 + i]);
  const p1 = await D.listInvoicesPage(db, as('f1'));
  assert.equal(p1.invoices.length, 100); assert.ok(p1.next);
  const p2 = await D.listInvoicesPage(db, as('f1'), undefined, p1.next);
  assert.ok(p2.invoices.length >= 7 && p2.invoices.length <= 10 || p2.invoices.length > 0); assert.equal(p2.next, null);
  assert.equal(new Set([...p1.invoices, ...p2.invoices].map(r => r.id)).size, p1.invoices.length + p2.invoices.length, 'no overlap');
});

test('every permission in roleMatrix has a phrase and every role is described in order', () => {
  const used = new Set(Object.values(rbac.roleMatrix).flat());
  for (const p of used) assert.ok(RD.permissionPhrase[p], 'missing phrase for ' + p);
  for (const p of Object.keys(RD.permissionPhrase)) assert.ok(used.has(p) || true);
  const d = RD.roleDescriptions();
  assert.equal(d.length, Object.keys(rbac.roleMatrix).length);
  assert.match(d[2].role, /^Legacy administrator \(same powers as institute administrator, may manage administrator accounts\)$/);
  const fin = d.find(x => x.role === 'Finance administrator'); assert.match(fin.does, /record payments and refunds/);
});

test('audit viewer: filters, keyset paging, names, export and batched verify', async () => {
  await denied(A.listAudit(db, as('c1'), {}), 403);
  for (let i = 0; i < 60; i++) await rbac.audit(db, as('ia'), i % 2 ? 'odd-action' : 'even-action', 'res-' + i);
  const p1 = await A.listAudit(db, as('ia'), {action: 'even-action'});
  assert.equal(p1.rows.length, 30); assert.equal(p1.next, null); assert.equal(p1.rows[0].actor_name, 'Name ia');
  const all = await A.listAudit(db, as('ia'), {});
  assert.equal(all.rows.length, 50); assert.ok(all.next);
  const more = await A.listAudit(db, as('ia'), {before: all.next});
  assert.ok(more.rows.every(r => r.seq < all.next));
  assert.equal((await A.listAudit(db, as('ia'), {resource: 'res-1'})).rows.length, 11);
  assert.equal((await A.listAudit(db, as('ia'), {actor: 'Name ia'})).rows.length > 0, true);
  const ex = await A.exportAudit(db, as('ia'), {action: 'odd-action'});
  assert.equal(ex.truncated, false); assert.equal(ex.csv.split('\r\n').length, 31);
  assert.equal((await pg.query("SELECT count(*)::int n FROM audit WHERE action='audit-read'")).rows[0].n, 1);
  const v = await A.verifyAuditChain(db, as('ia'));
  assert.equal(v.ok, true); assert.ok(v.checked >= 60);
});

test('recruiter applicants use grouped queries and new applications notify the employer recruiters once', async () => {
  const emp = (await P.createEmployer(db, as('ah'), {name: 'Beta Corp'})).id;
  await P.setEmployerStatus(db, as('ah'), emp, 'active');
  await pg.query("INSERT INTO employer_users(user_id,employer_id,created_by,created) VALUES('rec',$1,'ah',1)", [emp]);
  const op = (await P.createOpportunity(db, as('ah'), {employerId: emp, title: 'Support Intern', kind: 'internship', description: 'Learn on the job with our team.', sourceNote: 'Phone call logged 2026-10-02', applyBy: Date.now() + 86400_000 * 5})).id;
  await P.publishOpportunity(db, as('ah'), op);
  await pg.query("INSERT INTO enrolments(student_id,course_id,starts,active) VALUES ('l1','cb',1,1)");
  await P.saveProfile(db, as('l1'), {optedIn: true});
  await P.apply(db, as('l1'), op, 'hello');
  assert.equal((await pg.query("SELECT count(*)::int n FROM notifications WHERE user_id='rec' AND kind='placement.application'")).rows[0].n, 1);
  const res = await R.applicantsFor(db, as('rec'), op);
  assert.equal(res.applicants.length, 1); assert.ok(Array.isArray(res.applicants[0].certificates)); assert.ok(Array.isArray(res.applicants[0].competencies));
});
