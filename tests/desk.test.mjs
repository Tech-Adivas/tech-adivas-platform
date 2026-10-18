import test from 'node:test';
import assert from 'node:assert/strict';
import {loadLib} from './load-ts.mjs';
import {newDb} from './pg-adapter.mjs';

// Counsellor "My day" and Finance "Collections": who sees what, and that the figures come from the records.
const load = await loadLib(['rbac', 'leads', 'desk']);
const rbac = await load('rbac'), desk = await load('desk');
const {db, pg} = await newDb();
const now = Date.now(), H = 3600_000, D = 24 * H;
const users = {sa: 'super_admin', ia: 'institute_admin', fin: 'finance_admin', c1: 'counsellor', c2: 'counsellor', l1: 'learner', l2: 'learner'};
for (const [id, role] of Object.entries(users)) await db.prepare('INSERT INTO students(id,name,email,phone,place,password_hash,salt,created,role) VALUES(?,?,?,?,?,?,?,?,?)').bind(id, 'Name ' + id, id + '@x.in', '9000000000', 'Madurai', 'h', 's', now, role).run();
await pg.exec("INSERT INTO courses(id,title,category,summary,duration,fee,weeks) VALUES ('c1','Course One','x','s','8w',0,8),('c2','Course Two','x','s','8w',0,8)");
const as = id => ({id, role: users[id]});
const lead = (id, owner, status, extra = {}) => pg.query('INSERT INTO leads(id,name,email,phone,source,status,owner_id,priority,request_type,next_follow_up,created,updated) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$11)',
  [id, 'Lead ' + id, id + '@x.in', '9000000001', extra.source || 'website', status, owner, extra.priority || 'normal', 'enquiry', extra.follow ?? null, extra.created ?? now]);
await lead('a', 'c1', 'new', {priority: 'hot', created: now - 5 * H});          // hot lead past its 4-hour target
await lead('b', 'c1', 'contacted', {follow: now - 2 * D});                       // overdue follow-up
await lead('c', 'c1', 'enrolled', {source: 'skill-challenge'});
await lead('d', 'c1', 'lost');
await lead('e', 'c2', 'new');                                                     // another counsellor's lead
await pg.query("INSERT INTO batches(id,code,course_id,mode,capacity,starts_on,status,created) VALUES('b1','B-1','c1','online',10,$1,'open',$2)", [now + 10 * D, now]);
await pg.query("INSERT INTO applications(id,lead_id,student_id,course_id,status,decided_by,decided_at,created) VALUES('ap1','c','l1','c1','approved','ia',$1,$1),('ap2','b','l2','c2','approved','ia',$1,$1)", [now]);
await pg.query("INSERT INTO invoices(id,student_id,course_id,amount,status,created_by,created) VALUES('i1','l1','c1',12000,'due','fin',$1),('i2','l1','c2',5000,'paid','fin',$1)", [now]);
const denied = (p, status) => assert.rejects(p, e => e instanceof rbac.Denied && e.status === status);

test('a counsellor sees only their own leads, with overdue calls and late hot leads first', async () => {
  const d = await desk.counsellorDesk(db, as('c1'), now);
  assert.equal(d.scope, 'mine');
  assert.deepEqual(d.due.map(l => [l.id, l.overdue]), [['b', true]]);
  assert.deepEqual(d.fresh.map(l => [l.id, l.late]), [['a', true]]);
  assert.equal(d.total, 4); assert.equal(d.open, 2); assert.equal(d.conversion, 50);
  assert.deepEqual(d.seats.map(b => [b.code, b.seats_left]), [['B-1', 10]]);
  assert.equal(d.applications.length, 2);
  assert.ok(d.sources.some(s => s.source === 'skill-challenge' && s.enrolled === 1));
});

test('an administrator sees the whole team; Finance and learners cannot open My day', async () => {
  const d = await desk.counsellorDesk(db, as('ia'), now);
  assert.equal(d.scope, 'team'); assert.equal(d.total, 5);
  await denied(desk.counsellorDesk(db, as('fin'), now), 403);
  await denied(desk.counsellorDesk(db, as('l1'), now), 403);
});

test('Finance sees what is owed and who still needs an invoice; counsellors and institute admins cannot', async () => {
  const d = await desk.financeDesk(db, as('fin'), now);
  assert.equal(d.owed, 12000); assert.equal(d.owedCount, 1); assert.equal(d.monthCount, 2);
  assert.deepEqual(d.toBill.map(a => a.id), ['ap2']);             // l1 already has an invoice for c1; l2 has none for c2
  assert.equal((await desk.listInvoices(db, as('fin'), 'due')).length, 1);
  assert.equal((await desk.listInvoices(db, as('sa'))).length, 2);
  await denied(desk.financeDesk(db, as('c1'), now), 403);
  await denied(desk.financeDesk(db, as('ia'), now), 403);
});
