// Negative-first authorization tests against a real PostgreSQL engine (PGlite) with all migrations applied.
import test from 'node:test';
import assert from 'node:assert/strict';
import {loadLib} from './load-ts.mjs';
import {newDb} from './pg-adapter.mjs';

const load = await loadLib(['rbac', 'mailer', 'notifications', 'site', 'outbox', 'enquiry', 'fees', 'verify', 'validate', 'invalid', 'leads']);
const rbac = await load('rbac'), fees = await load('fees'), leads = await load('leads');
const {db, pg} = await newDb();
const now = Date.now();

const users = {sa: 'super_admin', sb: 'super_admin', a1: 'admin', a2: 'institute_admin', f1: 'finance_admin', f2: 'finance_admin', ah: 'academic_head', t1: 'trainer', c1: 'counsellor', c2: 'counsellor', l1: 'learner', l2: 'learner', p1: 'parent'};
for (const [id, role] of Object.entries(users)) await db.prepare('INSERT INTO students(id,name,email,phone,place,password_hash,salt,created,role) VALUES(?,?,?,?,?,?,?,?,?)').bind(id, id, id + '@x.in', '9000000000', 'Madurai', 'h', 's', now, role).run();
await pg.exec(`INSERT INTO courses(id,title,category,summary,duration,fee,weeks) VALUES ('cloud-devops','Cloud & DevOps','Other','s','24w',0,24),('dca','DCA','Diploma','s','24w',0,24);
 INSERT INTO course_fees(course_id,amount,updated_by,updated) VALUES ('cloud-devops',34900,'seed',${now}),('dca',12900,'seed',${now});`);
const as = id => ({id, role: users[id]});
const denied = async (p, status = 403) => assert.rejects(p, e => e instanceof rbac.Denied && e.status === status, `expected Denied ${status}`);

test('anonymous visitors cannot read the fee schedule or a quotation', async () => {
  await denied(fees.feeSchedule(db, null));
  await denied(fees.quoteFee(db, null, 'cloud-devops'));
  await denied(fees.myInvoices(db, null));
});

test('learners, parents and trainers cannot read fee data; the academic head can, to check fee changes', async () => {
  for (const u of ['l1', 'p1', 't1']) { await denied(fees.feeSchedule(db, as(u))); await denied(fees.quoteFee(db, as(u), 'cloud-devops')); }
  await fees.feeSchedule(db, as('ah'));                                   // the academic head checks fee changes, so can read the schedule
  assert.equal((await fees.quoteFee(db, as('ah'), 'cloud-devops')).amount, 34900);
});

test('only finance, academic head and super-admin roles have fee permissions in the matrix', () => {
  for (const [role, perms] of Object.entries(rbac.roleMatrix)) {
    const hasFee = perms.some(p => p.startsWith('fees.read') || p === 'fees.approve' || p === 'fees.propose');
    assert.equal(hasFee, ['super_admin', 'finance_admin', 'academic_head'].includes(role), role);
  }
  assert.ok(!rbac.roleMatrix.counsellor.includes('fees.quote'), 'counsellors need an explicit grant');
});

test('counsellor fee quotation needs an explicit, revocable grant', async () => {
  await denied(fees.quoteFee(db, as('c1'), 'cloud-devops'));
  await denied(fees.grantQuotePermission(db, as('c1'), 'c1'));        // cannot self-grant
  await denied(fees.grantQuotePermission(db, as('f1'), 'c1'));        // finance cannot grant
  await denied(fees.grantQuotePermission(db, as('a1'), 'l1'), 400);   // only counsellors
  await fees.grantQuotePermission(db, as('a1'), 'c1');
  const q = await fees.quoteFee(db, as('c1'), 'cloud-devops');
  assert.equal(q.amount, 34900);
  await denied(fees.feeSchedule(db, as('c1')));                       // quote grant does not expose the schedule
  await denied(fees.quoteFee(db, as('c2'), 'cloud-devops'));          // another counsellor still has none
  await fees.revokeQuotePermission(db, as('a1'), 'c1');
  await denied(fees.quoteFee(db, as('c1'), 'cloud-devops'));
});

test('finance and super-admin roles can read the schedule; institute administrators cannot', async () => {
  for (const u of ['a1', 'a2']) await denied(fees.feeSchedule(db, as(u)));
  for (const u of ['f1', 'sa']) { const s = await fees.feeSchedule(db, as(u)); assert.equal(s.fees.find(f => f.course_id === 'cloud-devops').amount, 34900); }
});

test('fee changes use maker-checker: proposer cannot approve; learners, trainers and institute administrators cannot; a second approver can', async () => {
  await denied(fees.proposeFee(db, as('l1'), 'dca', 13900, 'learner should not propose'));
  await denied(fees.proposeFee(db, as('f1'), 'dca', -1, 'negative amount invalid'), 400);
  await denied(fees.proposeFee(db, as('f1'), 'dca', 13900, 'short'), 400);
  const {id} = await fees.proposeFee(db, as('f1'), 'dca', 13900, 'Market review: align with similar diplomas');
  await denied(fees.proposeFee(db, as('f2'), 'dca', 14000, 'second pending proposal for same course'), 409);
  await denied(fees.decideFee(db, as('f1'), id, true));               // the proposer cannot approve their own change
  await denied(fees.decideFee(db, as('t1'), id, true));
  await denied(fees.decideFee(db, as('a1'), id, true));               // institute administrators no longer approve fees
  assert.equal((await fees.quoteFee(db, as('f1'), 'dca')).amount, 12900, 'unchanged until approved');
  await fees.decideFee(db, as('sa'), id, true);
  assert.equal((await fees.quoteFee(db, as('f1'), 'dca')).amount, 13900);
  await denied(fees.decideFee(db, as('sb'), id, true), 409);          // already decided
});

test('finance and the academic head check each other; neither approves their own change', async () => {
  await pg.exec("INSERT INTO courses(id,title,category,summary,duration,fee,weeks) VALUES ('doa-coa','DOA','Diploma','s','24w',0,24)");
  const a = await fees.proposeFee(db, as('f1'), 'doa-coa', 9900, 'Finance proposes; the academic head decides');
  await denied(fees.decideFee(db, as('f1'), a.id, true));
  await fees.decideFee(db, as('ah'), a.id, true);
  assert.equal((await fees.feeSchedule(db, as('f1'))).fees.find(f => f.course_id === 'doa-coa').amount, 9900);
  const b = await fees.proposeFee(db, as('ah'), 'doa-coa', 10400, 'The academic head proposes; finance decides');
  assert.equal((await fees.feeSchedule(db, as('ah'))).canApprove, true);
  await denied(fees.decideFee(db, as('ah'), b.id, true));
  await fees.decideFee(db, as('f1'), b.id, true);
  assert.equal((await fees.feeSchedule(db, as('f2'))).fees.find(f => f.course_id === 'doa-coa').amount, 10400);
  for (const u of ['t1', 'a1', 'l1']) await denied(fees.proposeFee(db, as(u), 'doa-coa', 11000, 'not allowed to propose'));
});

test('an approver cannot approve their own proposal, in the service or directly in the database', async () => {
  const {id} = await fees.proposeFee(db, as('sa'), 'cloud-devops', 36900, 'Proposed by a super admin; must be approved by someone else');
  await denied(fees.decideFee(db, as('sa'), id, true));
  await assert.rejects(() => pg.query("UPDATE fee_proposals SET status='approved',decided_by='sa',decided_at=1 WHERE id=$1", [id]), /proposal_decision_check/);
  assert.equal((await fees.quoteFee(db, as('sa'), 'cloud-devops')).amount, 34900, 'Cloud & DevOps fee preserved');
  await fees.decideFee(db, as('sb'), id, false);                      // rejection leaves the fee untouched
  assert.equal((await fees.quoteFee(db, as('sb'), 'cloud-devops')).amount, 34900);
});

test('invoices: a learner cannot read another learner\'s invoice (IDOR); missing and foreign look identical', async () => {
  await denied(fees.createInvoice(db, as('l1'), 'l1', 'dca', 1000));
  await denied(fees.createInvoice(db, as('t1'), 'l1', 'dca', 1000));
  const {id: inv1} = await fees.createInvoice(db, as('f1'), 'l1', 'dca', 13900);
  const {id: inv2} = await fees.createInvoice(db, as('f1'), 'l2', 'cloud-devops', 34900);
  assert.equal((await fees.getInvoice(db, as('l1'), inv1)).amount, 13900);
  await denied(fees.getInvoice(db, as('l1'), inv2), 404);
  await denied(fees.getInvoice(db, as('l1'), 'no-such-id'), 404);
  await denied(fees.getInvoice(db, as('t1'), inv1), 404);
  await denied(fees.getInvoice(db, as('c1'), inv1), 404);
  assert.deepEqual((await fees.myInvoices(db, as('l1'))).map(i => i.id), [inv1]);
  assert.equal((await fees.getInvoice(db, as('f2'), inv2)).student_id, 'l2');   // finance may read any
  await denied(fees.createInvoice(db, as('f1'), 'a1', 'dca', 100), 404);        // invoices only for learners
});

test('sensitive operations are written to the audit log', async () => {
  const actions = (await pg.query('SELECT DISTINCT action FROM audit')).rows.map(r => r.action);
  for (const a of ['fees-read', 'fee-quote', 'fee-propose', 'fee-approve', 'fee-reject', 'permission-grant', 'permission-revoke', 'invoice-create', 'invoice-read']) assert.ok(actions.includes(a), a);
});

// ---- Leads ----------------------------------------------------------------------------------------------------------------
const good = {name: 'Ravi Kumar', phone: '+91 98765 43210', email: 'ravi@example.com', courseId: 'dca', requestType: 'fee_request', consent: true};
const count = async () => (await pg.query('SELECT count(*)::int n FROM leads')).rows[0].n;

test('lead capture requires consent and a valid Indian mobile number', async () => {
  await denied(leads.createLead(db, {...good, consent: false}), 400);
  await denied(leads.createLead(db, {...good, consent: 'yes'}), 400);
  await denied(leads.createLead(db, {...good, phone: '12345'}), 400);
  await denied(leads.createLead(db, {...good, phone: '5876543210'}), 400);
  await denied(leads.createLead(db, {...good, email: 'not-an-email'}), 400);
  await denied(leads.createLead(db, {...good, courseId: 'made-up'}), 400);
  assert.equal(await count(), 0);
});

test('duplicate open leads for the same phone and course are merged, with an identical public response', async () => {
  const r1 = await leads.createLead(db, good);
  const r2 = await leads.createLead(db, {...good, phone: '098765-43210', message: 'Please call after 5 pm'});
  assert.deepEqual(r1, r2);
  assert.equal(await count(), 1);
  await leads.createLead(db, {...good, courseId: 'cloud-devops'});     // different course is a separate lead
  assert.equal(await count(), 2);
  assert.match((await pg.query("SELECT message FROM leads WHERE interest_course_id='dca'")).rows[0].message, /after 5 pm/);
  assert.equal((await pg.query("SELECT consent_at FROM leads LIMIT 1")).rows[0].consent_at > 0, true);
});

test('the database itself refuses a second open lead for the same phone and course', async () => {
  await assert.rejects(() => pg.query("INSERT INTO leads(id,name,email,phone,phone_norm,interest_course_id,created,updated) VALUES('dup','x','','9876543210','9876543210','dca',1,1)"), /lead_open_unique/);
});

test('hostile input: markup in free text is stored as data; a hostile name is refused', async () => {
  await leads.createLead(db, {...good, phone: '9444411111', name: 'Robert Tables', message: "<script>alert(1)</script>'); DROP TABLE leads;--"});
  assert.ok((await count()) >= 3);
  assert.equal((await pg.query("SELECT message FROM leads WHERE phone_norm='9444411111'")).rows[0].message, "<script>alert(1)</script>'); DROP TABLE leads;--");
  await denied(leads.createLead(db, {...good, phone: '9444422222', name: "Robert'); DROP TABLE leads;--"}), 400);
  await denied(leads.createLead(db, {...good, phone: '9444433333', name: '<script>alert(1)</script>'}), 400);
  assert.equal((await pg.query("SELECT count(*)::int n FROM leads WHERE phone_norm IN ('9444422222','9444433333')")).rows[0].n, 0, 'nothing is stored for a refused submission');
});

test('lead data is scoped: counsellors only see and change their own leads', async () => {
  const [{id: dcaLead}, {id: cloudLead}] = [(await pg.query("SELECT id FROM leads WHERE interest_course_id='dca' AND phone_norm='9876543210'")).rows[0], (await pg.query("SELECT id FROM leads WHERE interest_course_id='cloud-devops'")).rows[0]];
  await denied(leads.listLeads(db, null));
  for (const u of ['l1', 't1', 'p1', 'f1', 'ah']) await denied(leads.listLeads(db, as(u)));
  await pg.query('UPDATE leads SET owner_id=NULL');                      // new leads are auto-assigned (see lead-automation.test.mjs); start this check from unassigned
  assert.deepEqual(await leads.listLeads(db, as('c1')), []);            // nothing assigned yet
  await denied(leads.assignLead(db, as('c1'), dcaLead, 'c1'));          // a counsellor cannot self-assign
  await denied(leads.assignLead(db, as('a1'), dcaLead, 'l1'), 400);     // only to counsellors
  await leads.assignLead(db, as('a1'), dcaLead, 'c1');
  assert.deepEqual((await leads.listLeads(db, as('c1'))).map(l => l.id), [dcaLead]);
  assert.deepEqual(await leads.listLeads(db, as('c2')), []);
  await denied(leads.updateLead(db, as('c2'), dcaLead, {status: 'contacted'}), 404);   // another counsellor's lead
  await denied(leads.updateLead(db, as('c1'), cloudLead, {status: 'contacted'}), 404); // unassigned lead
  await leads.updateLead(db, as('c1'), dcaLead, {status: 'contacted', nextFollowUp: now + 86400000});
  await denied(leads.updateLead(db, as('c1'), dcaLead, {status: 'bogus'}), 400);
  await denied(leads.updateLead(db, as('c1'), dcaLead, {status: 'enrolled'}));         // only admins mark enrolled
  // Transition table (2026-10-21): enrolment must follow an admission offer.
  for (const st of ['qualified', 'admission_offered']) await leads.updateLead(db, as('a1'), dcaLead, {status: st});
  await leads.updateLead(db, as('a1'), dcaLead, {status: 'enrolled'});
  assert.equal((await leads.listLeads(db, as('a1'))).length >= 3, true);
  // an enrolled lead is closed: the same phone can enquire again and creates a fresh open lead
  const before = await count(); await leads.createLead(db, good); assert.equal(await count(), before + 1);
});

test('migration 003 moves existing fees out of the courses table without losing them', async () => {
  const old = await newDb({upTo: '002_admissions_batches_academics.sql'});
  await old.pg.exec("INSERT INTO courses(id,title,category,summary,duration,fee,weeks) VALUES ('cloud-devops','Cloud & DevOps','Other','s','24w',34900,24)");
  await old.pg.exec(await (await import('node:fs/promises')).readFile('gcp/migrations/003_fees_rbac_leads.sql', 'utf8'));
  assert.equal((await old.pg.query("SELECT amount FROM course_fees WHERE course_id='cloud-devops'")).rows[0].amount, 34900);
  assert.equal((await old.pg.query("SELECT fee FROM courses WHERE id='cloud-devops'")).rows[0].fee, 0);
});
