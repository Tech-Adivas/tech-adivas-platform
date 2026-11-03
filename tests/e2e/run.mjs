// HTTP-level end-to-end checks against a RUNNING app and database (not part of `npm test`).
//   BASE=http://localhost:3112 ADMIN_EMAIL=... ADMIN_PASSWORD=... node tests/e2e/run.mjs
// The admin account must already exist (npm run bootstrap). The script creates throw-away accounts with random passwords.
import {randomBytes} from 'node:crypto';
import {execFileSync} from 'node:child_process';

const BASE = process.env.BASE || 'http://localhost:3112';
const tag = randomBytes(3).toString('hex');
let passed = 0, failed = 0;
const ok = (cond, name, extra = '') => { if (cond) { passed++; console.log('  ok   ' + name); } else { failed++; console.log('  FAIL ' + name + (extra ? ' -> ' + extra : '')); } };

class Client {
  jar = '';
  async req(method, path, body) {
    const r = await fetch(BASE + path, {method, redirect: 'manual', headers: {'Content-Type': 'application/json', Origin: BASE, ...(this.jar ? {Cookie: this.jar} : {})}, body: body ? JSON.stringify(body) : undefined});
    const sc = r.headers.get('set-cookie'); if (sc) { const v = sc.split(';')[0]; this.jar = v.endsWith('=') ? '' : v; }
    let json = null; try { json = await r.json(); } catch {}
    return {status: r.status, json};
  }
  get = p => this.req('GET', p);
  post = (p, b) => this.req('POST', p, b);
}
const pw = () => randomBytes(9).toString('hex') + 'Aa1';
async function signIn(email, password, newPassword) {
  const c = new Client();
  const r = await c.post('/api/portal', {action: 'login', email, password});
  if (r.status !== 200) throw new Error('login failed for ' + email + ': ' + JSON.stringify(r.json));
  if (newPassword) { const p = await c.post('/api/portal', {action: 'password', password: newPassword}); if (p.status !== 200) throw new Error('password set failed: ' + JSON.stringify(p.json)); }
  return c;
}

const admin = await signIn(process.env.ADMIN_EMAIL, process.env.ADMIN_PASSWORD, process.env.ADMIN_NEW_PASSWORD || undefined).catch(async () => signIn(process.env.ADMIN_EMAIL, process.env.ADMIN_NEW_PASSWORD));
console.log('Setup');
ok((await admin.post('/api/lms', {action: 'seed-catalogue'})).status === 200, 'administrator can initialise the 55-course catalogue');

async function makeUser(role, name) {
  const email = `${role}.${name}.${tag}@adivas.test`;
  const created = await admin.post('/api/portal', {action: 'admin-create', name: `${name} ${role}`, email, phone: '9000000000', place: 'Madurai', role, audience: 'college'});
  if (created.status !== 200) throw new Error('create ' + role + ' failed: ' + JSON.stringify(created.json));
  const password = pw();
  const c = await signIn(email, created.json.password, password);
  return {c, id: created.json.id, email};
}
const U = {};
for (const [k, role] of [['trainer', 'trainer'], ['counsellor1', 'counsellor'], ['counsellor2', 'counsellor'], ['finance', 'finance_admin'], ['admin2', 'institute_admin'], ['learner1', 'learner'], ['learner2', 'learner'], ['academic', 'academic_head']]) U[k] = await makeUser(role, k);
const anon = new Client();

console.log('Pricing security');
for (const [name, who] of [['anonymous', anon], ['learner', U.learner1.c], ['trainer', U.trainer.c], ['academic head', U.academic.c], ['counsellor without grant', U.counsellor1.c]]) {
  ok([401, 403].includes((await who.get('/api/fees?op=schedule')).status), `${name}: fee schedule refused`);
  ok([401, 403].includes((await who.get('/api/fees?op=quote&id=cloud-devops')).status), `${name}: fee quotation refused`);
}
const sched = await admin.get('/api/fees?op=schedule');
ok(sched.status === 200 && sched.json.fees.length === 55, 'administrator can read the 55-course fee schedule');
ok(sched.json.fees.find(f => f.course_id === 'cloud-devops')?.amount === 34900, 'Cloud & DevOps fee is preserved at 34,900');
ok((await U.finance.c.get('/api/fees?op=schedule')).status === 200, 'finance administrator can read the schedule');

const staffView = await U.trainer.c.get('/api/lms?op=staff');
ok(staffView.status === 200 && !JSON.stringify(staffView.json).match(/"fee"|34900|"amount"/), 'trainer workspace data contains no fee fields', JSON.stringify(staffView.json).slice(0, 120));
const adminView = await admin.get('/api/lms?op=staff');
ok(adminView.status === 200 && !JSON.stringify(adminView.json).match(/"fee"\s*:\s*[1-9]/), 'administrator workspace data carries no fee amounts (fees only via the fee API)');

console.log('Fee approval (maker-checker)');
const prop = await U.finance.c.post('/api/fees', {action: 'propose', courseId: 'dca', amount: 13900, reason: 'Market review for the diploma'});
ok(prop.status === 200, 'finance administrator can propose a fee change');
ok((await U.finance.c.post('/api/fees', {action: 'decide', proposalId: prop.json.id, approve: true})).status === 403, 'proposer (finance) cannot approve');
ok((await U.learner1.c.post('/api/fees', {action: 'decide', proposalId: prop.json.id, approve: true})).status === 403, 'learner cannot approve');
ok((await anon.post('/api/fees', {action: 'decide', proposalId: prop.json.id, approve: true})).status === 403, 'anonymous cannot approve');
const own = await admin.post('/api/fees', {action: 'propose', courseId: 'dcad', amount: 18900, reason: 'Admin proposal for approval by peer'});
ok((await admin.post('/api/fees', {action: 'decide', proposalId: own.json.id, approve: true})).status === 403, 'administrator cannot approve their own proposal');
ok((await admin.post('/api/fees', {action: 'decide', proposalId: prop.json.id, approve: true})).status === 200, 'a different administrator approves the finance proposal');
ok((await admin.get('/api/fees?op=schedule')).json.fees.find(f => f.course_id === 'dca').amount === 13900, 'approved fee is applied');
ok((await U.admin2.c.post('/api/fees', {action: 'decide', proposalId: own.json.id, approve: false})).status === 200, 'second administrator rejects the other proposal');

console.log('Counsellor quote grant');
ok((await U.counsellor1.c.post('/api/fees', {action: 'grant-quote', userId: U.counsellor1.id})).status === 403, 'counsellor cannot grant themselves access');
ok((await admin.post('/api/fees', {action: 'grant-quote', userId: U.counsellor1.id})).status === 200, 'administrator grants quote access to one counsellor');
ok((await U.counsellor1.c.get('/api/fees?op=quote&id=cloud-devops')).json?.amount === 34900, 'granted counsellor can quote an approved fee');
ok((await U.counsellor1.c.get('/api/fees?op=schedule')).status === 403, 'granted counsellor still cannot read the whole schedule');
ok((await U.counsellor2.c.get('/api/fees?op=quote&id=cloud-devops')).status === 403, 'another counsellor remains refused');

console.log('Invoices');
const inv = await U.finance.c.post('/api/fees', {action: 'create-invoice', studentId: U.learner1.id, courseId: 'dca', amount: 13900});
ok(inv.status === 200, 'finance administrator issues an invoice');
ok((await U.learner1.c.get('/api/fees?op=invoice&id=' + inv.json.id)).json?.invoice?.amount === 13900, 'learner reads their own invoice');
ok((await U.learner2.c.get('/api/fees?op=invoice&id=' + inv.json.id)).status === 404, "another learner cannot read it (IDOR)");
ok((await U.trainer.c.get('/api/fees?op=invoice&id=' + inv.json.id)).status === 404, 'trainer cannot read it');
ok((await U.learner1.c.get('/api/fees?op=invoices')).json.invoices.length === 1, 'learner lists only their own invoices');
ok((await U.learner2.c.get('/api/fees?op=invoices')).json.invoices.length === 0, "other learner's list is empty");
ok((await U.learner1.c.post('/api/fees', {action: 'create-invoice', studentId: U.learner1.id, courseId: 'dca', amount: 1})).status === 403, 'learner cannot create invoices');

console.log('Admission journey: visitor -> lead -> counsellor');
const phone = '9' + String(Math.floor(Math.random() * 1e9)).padStart(9, '0');
const lead = {action: 'create', name: 'Priya Selvam', phone, email: 'priya@example.com', courseId: 'cloud-devops', requestType: 'fee_request', consent: true, source: 'instagram/oct'};
ok((await anon.post('/api/leads', {...lead, consent: false})).status === 400, 'lead without consent is rejected');
ok((await anon.post('/api/leads', {...lead, phone: '123'})).status === 400, 'lead with invalid phone is rejected');
const l1 = await anon.post('/api/leads', lead), l2 = await anon.post('/api/leads', {...lead, message: 'Evening batch please'});
ok(l1.status === 200 && JSON.stringify(l1.json) === JSON.stringify(l2.json) && !JSON.stringify(l1.json).includes('34900'), 'public response is identical for duplicates and contains no fee');
const all = (await admin.get('/api/leads')).json.leads, mine = all.filter(l => l.phone === lead.phone.replace(/\D/g, '').slice(-10) || l.phone.endsWith(phone.slice(-10)));
ok(mine.length === 1 && /Evening batch/.test(mine[0].message), 'duplicate enquiries merge into one open lead');
ok((await U.learner1.c.get('/api/leads')).status === 403 && (await anon.get('/api/leads')).status === 403, 'learners and anonymous users cannot list leads');
ok((await U.counsellor1.c.get('/api/leads')).json.leads.length === 0, 'counsellor sees no unassigned leads');
ok((await U.counsellor1.c.post('/api/leads', {action: 'assign', id: mine[0].id, counsellorId: U.counsellor1.id})).status === 403, 'counsellor cannot assign leads');
ok((await admin.post('/api/leads', {action: 'assign', id: mine[0].id, counsellorId: U.counsellor1.id})).status === 200, 'administrator assigns the lead');
ok((await U.counsellor1.c.get('/api/leads')).json.leads.length === 1, 'assigned counsellor now sees the lead');
ok((await U.counsellor2.c.get('/api/leads')).json.leads.length === 0, 'other counsellor does not');
ok((await U.counsellor2.c.post('/api/leads', {action: 'update', id: mine[0].id, status: 'contacted'})).status === 404, "other counsellor cannot update it");
ok((await U.counsellor1.c.post('/api/leads', {action: 'update', id: mine[0].id, status: 'demo_scheduled', nextFollowUp: Date.now() + 864e5})).status === 200, 'counsellor moves the lead to Demo scheduled with a follow-up');
ok((await U.counsellor1.c.post('/api/leads', {action: 'update', id: mine[0].id, status: 'enrolled'})).status === 403, 'only administrators mark a lead enrolled');

console.log('Assessment journey: import -> review -> publish -> attempt -> result');
const imp = execFileSync('node', ['scripts/import-questions.mjs', 'computer-basics'], {env: process.env}).toString();
ok(/Imported \d+ draft questions|already present/.test(imp), 'question importer loads the drafted questions', imp.slice(0, 100));
await admin.post('/api/lms', {action: 'assign', id: U.trainer.id, kind: 'trainer', target: 'computer-basics'});
await admin.post('/api/lms', {action: 'assign', id: U.learner1.id, kind: 'enrol', target: 'computer-basics', starts: Date.now() - 1000});
const bank = (await U.trainer.c.get('/api/quiz?op=questions&course=computer-basics')).json?.questions || [];
ok(bank.length === 12 && bank.every(q => q.review_status === 'draft' && q.source === 'ai_assisted_draft'), 'imported questions arrive as AI-assisted drafts, not approved');
ok((await U.learner2.c.get('/api/quiz?op=questions&course=computer-basics')).status === 403 && (await anon.get('/api/quiz?op=questions&course=computer-basics')).status === 403, 'learners and anonymous users cannot read the question bank');
ok((await U.counsellor1.c.get('/api/quiz?op=questions&course=computer-basics')).status === 403, 'counsellors cannot read the question bank');
for (const q of bank) await U.trainer.c.post('/api/quiz', {action: 'submit-question', id: q.id});
ok((await U.trainer.c.post('/api/quiz', {action: 'review-question', id: bank[0].id, approve: true})).status === 403, 'a trainer cannot approve questions');
ok((await U.learner1.c.post('/api/quiz', {action: 'review-question', id: bank[0].id, approve: true})).status === 403, 'a learner cannot approve questions');
for (const q of bank) await U.academic.c.post('/api/quiz', {action: 'review-question', id: q.id, approve: true});
const approvedCount = ((await U.academic.c.get('/api/quiz?op=questions&course=computer-basics')).json?.questions || []).filter(q => q.review_status === 'approved').length;
ok(approvedCount === 12, 'academic head approves all 12 questions');
const qz = await U.trainer.c.post('/api/quiz', {action: 'create-quiz', courseId: 'computer-basics', title: 'Week 1 checkpoint', kind: 'weekly', durationMinutes: 15, poolSize: 5, maxAttempts: 2, passPercent: 50, resultsRelease: 'immediate'});
ok(qz.status === 200, 'trainer creates a quiz');
ok((await U.counsellor1.c.post('/api/quiz', {action: 'create-quiz', courseId: 'computer-basics', title: 'Nope quiz', kind: 'weekly', durationMinutes: 15, poolSize: 5})).status === 403, 'counsellor cannot create quizzes');
ok((await U.trainer.c.post('/api/quiz', {action: 'set-pool', quizId: qz.json.id, questionIds: bank.map(q => q.id)})).status === 200, 'trainer fills the pool with approved questions');
ok((await U.learner1.c.get('/api/quiz?op=available')).json.quizzes.length === 0, 'an unpublished quiz is invisible to learners');
ok((await U.trainer.c.post('/api/quiz', {action: 'submit-quiz', quizId: qz.json.id})).status === 200, 'quiz is sent for review');
ok((await U.trainer.c.post('/api/quiz', {action: 'approve-quiz', quizId: qz.json.id})).status === 403, 'creator cannot approve their own quiz');
ok((await U.academic.c.post('/api/quiz', {action: 'approve-quiz', quizId: qz.json.id})).status === 200, 'academic head approves the quiz');
ok((await U.trainer.c.post('/api/quiz', {action: 'publish-quiz', quizId: qz.json.id})).status === 200, 'trainer publishes the approved quiz');
const avail = (await U.learner1.c.get('/api/quiz?op=available')).json.quizzes;
ok(avail.length === 1 && avail[0].id === qz.json.id, 'the enrolled learner now sees the quiz');
ok((await U.learner2.c.get('/api/quiz?op=available')).json.quizzes.length === 0, 'a learner who is not enrolled does not');
ok((await U.learner2.c.post('/api/quiz', {action: 'start', quizId: qz.json.id})).status === 404, 'not-enrolled learner cannot start it');
ok((await U.trainer.c.post('/api/quiz', {action: 'start', quizId: qz.json.id})).status === 403, 'staff accounts cannot take quizzes');
const st = await U.learner1.c.post('/api/quiz', {action: 'start', quizId: qz.json.id});
const dump = JSON.stringify(st.json);
ok(st.status === 200 && st.json.questions.length === 5, 'learner starts an attempt with 5 randomly drawn questions');
ok(!/"explain"|"answer"|"perm"|"key"|"correct"/.test(dump), 'the attempt payload contains no answer keys or explanations');
ok(st.json.questions.every(q => q.en && q.ta), 'every question carries both Tamil and English');
const resumed = await U.learner1.c.post('/api/quiz', {action: 'start', quizId: qz.json.id});
ok(resumed.json.attemptId === st.json.attemptId, 'starting again resumes the same attempt');
const ans = Object.fromEntries(st.json.questions.map(q => [q.id, q.type === 'multi' ? [0, 1] : q.type === 'mcq' ? 0 : q.type === 'sequence' ? q.en.items.map((_, i) => i) : q.en.lefts.map((_, i) => i)]));
ok((await U.learner1.c.post('/api/quiz', {action: 'save', attemptId: st.json.attemptId, answers: ans})).status === 200, 'progress autosaves');
ok((await U.learner2.c.post('/api/quiz', {action: 'save', attemptId: st.json.attemptId, answers: ans})).status === 404, "another learner cannot touch the attempt");
ok((await U.learner2.c.get('/api/quiz?op=result&id=' + st.json.attemptId)).status === 404, "another learner cannot read the result");
const s1 = await U.learner1.c.post('/api/quiz', {action: 'submit', attemptId: st.json.attemptId, answers: ans, score: 100});
const s2 = await U.learner1.c.post('/api/quiz', {action: 'submit', attemptId: st.json.attemptId, answers: {}});
ok(s1.status === 200 && JSON.stringify(s1.json) === JSON.stringify(s2.json), 'submission is idempotent (a retry returns the same receipt)');
const res = await U.learner1.c.get('/api/quiz?op=result&id=' + st.json.attemptId);
ok(res.json.resultsAvailable === true && Number.isInteger(res.json.score) && res.json.maxScore > 0 && res.json.questions.every(q => q.explanation.ta && q.correctAnswer.en), 'results with bilingual explanations appear after submission');
ok((await U.learner1.c.post('/api/quiz', {action: 'save', attemptId: st.json.attemptId, answers: ans})).status === 409, 'a submitted attempt cannot be changed');
const anl = await U.trainer.c.get('/api/quiz?op=analytics&id=' + qz.json.id);
ok(anl.status === 200 && anl.json.attempts === 1, 'trainer sees question analytics for their course');
ok((await U.learner1.c.get('/api/quiz?op=analytics&id=' + qz.json.id)).status === 403, 'learner cannot see analytics');
const ov = await U.trainer.c.post('/api/quiz', {action: 'override', attemptId: st.json.attemptId, questionId: res.json.questions[0].id, marks: 0, reason: 'Re-marked after reviewing the practical'});
ok(ov.status === 200, 'trainer overrides marks with a reason');
ok((await U.learner1.c.post('/api/quiz', {action: 'override', attemptId: st.json.attemptId, questionId: res.json.questions[0].id, marks: 5, reason: 'learner tries to raise own score'})).status === 403, 'learner cannot override marks');

console.log('Session handling');
ok((await U.learner1.c.post('/api/portal', {action: 'logout'})).status === 200, 'logout succeeds');
ok((await U.learner1.c.get('/api/fees?op=invoices')).status === 403, 'session is revoked after logout');

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
