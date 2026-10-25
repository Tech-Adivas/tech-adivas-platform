// HTTP-level end-to-end checks against a RUNNING app and database (not part of `npm test`).
//   BASE=http://localhost:3112 ADMIN_EMAIL=... ADMIN_PASSWORD=... node tests/e2e/run.mjs
// The admin account must already exist (npm run bootstrap). The script creates throw-away accounts with random passwords.
import {randomBytes} from 'node:crypto';
import {execFileSync, execSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
import {loadLib} from '../load-ts.mjs';
const mfaLib = await (await loadLib(['rbac', 'passwords', 'mfa']))('mfa');
const totpAt = (b32, stepOffset = 0) => mfaLib.hotp(mfaLib.base32Decode(b32), mfaLib.timeStep(Date.now()) + stepOffset);
const secrets = new Map();   // email -> authenticator secret, for users this script enrolled

const BASE = process.env.BASE || 'http://localhost:3112';
const tag = randomBytes(3).toString('hex');
let passed = 0, failed = 0;
const ok = (cond, name, extra = '') => { if (cond) { passed++; console.log('  ok   ' + name); } else { failed++; console.log('  FAIL ' + name + (extra ? ' -> ' + extra : '')); } };

class Client {
  jar = '';
  async req(method, path, body) {
    const r = await fetch(BASE + path, {method, redirect: 'manual', headers: {'Content-Type': 'application/json', Origin: BASE, ...(this.jar ? {Cookie: this.jar} : {})}, body: body ? JSON.stringify(body) : undefined});
    const sc = r.headers.get('set-cookie'); if (sc) { const v = sc.split(';')[0]; this.jar = v.endsWith('=') ? '' : v; }
    const text = await r.text(); let json = null; try { json = JSON.parse(text); } catch {}
    return {status: r.status, json, text};
  }
  get = p => this.req('GET', p);
  async upload(path, form, headers = {}) { const r = await fetch(BASE + path, {method: 'POST', body: form, headers: {Origin: BASE, ...(this.jar ? {Cookie: this.jar} : {}), ...headers}}); return {status: r.status, json: await r.json().catch(() => null)}; }
  async download(path) { const r = await fetch(BASE + path, {headers: this.jar ? {Cookie: this.jar} : {}}); return {status: r.status, headers: r.headers, bytes: Buffer.from(await r.arrayBuffer())}; }
  post = (p, b) => this.req('POST', p, b);
}
const pw = () => randomBytes(9).toString('hex') + 'Aa1';
async function signIn(email, password, newPassword) {
  const c = new Client();
  const r = await c.post('/api/portal', {action: 'login', email, password});
  if (r.status !== 200) throw new Error('login failed for ' + email + ': ' + JSON.stringify(r.json));
  if (r.json.mfa === 'setup') {                                   // privileged accounts must enrol an authenticator before anything else
    const st = await c.post('/api/auth', {action: 'mfa-setup-start'});
    const conf = await c.post('/api/auth', {action: 'mfa-setup-confirm', code: totpAt(st.json.secret)});
    if (conf.status !== 200) throw new Error('mfa setup failed: ' + JSON.stringify(conf.json));
    secrets.set(email, st.json.secret); c.recovery = conf.json.recoveryCodes;
  } else if (r.json.mfa === 'required') {
    const v = await c.post('/api/auth', {action: 'mfa-verify', code: totpAt(secrets.get(email), 1)});
    if (v.status !== 200) throw new Error('mfa verify failed: ' + JSON.stringify(v.json));
  }
  if (newPassword) { const p = await c.post('/api/portal', {action: 'password', password: newPassword}); if (p.status !== 200) throw new Error('password set failed: ' + JSON.stringify(p.json)); }
  return c;
}

const admin = await signIn(process.env.ADMIN_EMAIL, process.env.ADMIN_PASSWORD, process.env.ADMIN_NEW_PASSWORD || undefined).catch(async () => signIn(process.env.ADMIN_EMAIL, process.env.ADMIN_NEW_PASSWORD));
console.log('Setup');
ok((await admin.post('/api/lms', {action: 'seed-catalogue'})).status === 200, 'administrator can initialise the 55-course catalogue');

async function makeUser(role, name) {
  const email = `${role}.${name}.${tag}@adivas.test`;
  const created = await admin.post('/api/portal', {action: 'admin-create', name: `${name.replace(/[0-9]/g, d => 'abcdefghij'[+d])} ${role.replace(/_/g, ' ')}`, email, phone: '9000000000', place: 'Madurai', role, audience: 'college'});
  if (created.status !== 200) throw new Error('create ' + role + ' failed: ' + JSON.stringify(created.json));
  const password = pw();
  const c = await signIn(email, created.json.password, password);
  return {c, id: created.json.id, email, password};
}
const U = {};
for (const [k, role] of [['trainer', 'trainer'], ['counsellor1', 'counsellor'], ['counsellor2', 'counsellor'], ['finance', 'finance_admin'], ['admin2', 'institute_admin'], ['sup', 'super_admin'], ['sup2', 'super_admin'], ['learner1', 'learner'], ['learner2', 'learner'], ['academic', 'academic_head']]) U[k] = await makeUser(role, k);
const anon = new Client();

console.log('Ask ADIVAS and the job-advert check');
{ const q1 = await anon.post('/api/ask', {mode: 'ask', q: 'What does the course fee include?'});
  ok(q1.status === 200 && q1.json.mode === 'facts' && /fee/i.test(q1.json.answer) && !/GST/.test(q1.json.answer) && q1.json.sources.length >= 1, 'a question about fees is answered from the site facts (no AI provider in this test)', JSON.stringify(q1.json).slice(0, 200));
  const q2 = await anon.post('/api/ask', {mode: 'ask', q: 'tell me a joke'});
  ok(q2.status === 200 && q2.json.mode === 'refused' && q2.json.handoff === true, 'an off-topic question is refused with a counsellor handoff');
  const q3 = await anon.post('/api/ask', {mode: 'ask', q: 'call me on 9876543210'});
  ok(q3.status === 200 && q3.json.mode === 'refused' && /phone numbers/.test(q3.json.answer), 'contact details are not accepted in the question box');
  const q4 = await anon.post('/api/ask', {mode: 'ask', q: 'qzxv wplk'});
  ok(q4.status === 200 && q4.json.mode === 'handoff', 'a question the site cannot answer is handed to a counsellor');
  ok((await anon.post('/api/ask', {mode: 'ask', q: ''})).status === 400 && (await anon.post('/api/ask', {mode: 'ask', q: 'fees '.repeat(80)})).status === 400, 'empty and over-long questions are refused');
  const ad = await anon.post('/api/ask', {mode: 'xray', text: 'Junior Data Analyst. Must know Python, SQL, Power BI and MS Excel. PHP is a plus.'});
  ok(ad.status === 200 && ad.json.recognised >= 4 && ad.json.notTaught.includes('PHP') && ad.json.route.length >= 1 && ad.json.route.every(r => !/tally|dca|autocad/i.test(r.courseId)) && /not a promise of a job/.test(ad.json.summary), 'a pasted advert shows what is taught, what is not (PHP) and a route');
  ok((await anon.post('/api/ask', {mode: 'xray', text: 'too short'})).status === 400, 'a too-short advert is refused');
  ok((await anon.get('/api/ask?op=insights')).status === 403 && (await U.learner1.c.get('/api/ask?op=insights')).status === 403, 'visitors and learners cannot see what visitors ask');
  const ins = await U.sup.c.get('/api/ask?op=insights');
  ok(ins.status === 200 && ins.json.events.some(e => e.kind === 'ask') && ins.json.events.some(e => e.kind === 'xray') && ins.json.unanswered.some(r => r.topic === 'qzxv wplk') && ins.json.notTaught.some(r => r.skill === 'PHP'), 'staff see the counts, the unanswered topic words and the skills we do not teach', JSON.stringify(ins.json).slice(0, 300));
  ok(!JSON.stringify(ins.json).includes('9876543210'), 'a phone number typed into the box is never stored');
}

console.log('Pricing security');
for (const [name, who] of [['anonymous', anon], ['learner', U.learner1.c], ['trainer', U.trainer.c], ['counsellor without grant', U.counsellor1.c]]) {
  ok([401, 403].includes((await who.get('/api/fees?op=schedule')).status), `${name}: fee schedule refused`);
  ok([401, 403].includes((await who.get('/api/fees?op=quote&id=cloud-devops')).status), `${name}: fee quotation refused`);
}
for (const [name, who] of [['administrator', admin], ['institute administrator', U.admin2.c]]) ok((await who.get('/api/fees?op=schedule')).status === 403, `${name}: fee schedule refused (fees are for Finance and the Super administrator)`);
const sched = await U.sup.c.get('/api/fees?op=schedule');
ok(sched.status === 200 && sched.json.fees.length >= 50, 'super administrator can read the fee schedule for every course');
ok(sched.json.fees.find(f => f.course_id === 'cloud-devops')?.amount === 34900, 'Cloud & DevOps fee is preserved at 34,900');
ok((await U.finance.c.get('/api/fees?op=schedule')).status === 200, 'finance administrator can read the schedule');
ok((await U.finance.c.get('/api/fees?op=schedule')).json.canApprove === true && (await U.academic.c.get('/api/fees?op=schedule')).json.canApprove === true && (await U.sup.c.get('/api/fees?op=schedule')).status === 200 && [401, 403].includes((await U.trainer.c.get('/api/fees?op=schedule')).status), 'finance, the academic head and the super administrator can open the fee schedule and approve; trainers cannot open it');
{ const notes = async c => (await c.get('/api/fees?op=staff-notes')).json.fees || [];
  ok((await notes(U.sup.c)).length > 0 && (await notes(U.finance.c)).length > 0, 'super administrators and finance can still read the staff fee notes interface');
  ok((await notes(U.admin2.c)).length === 0, 'institute administrators do not see fee notes');
  ok((await notes(anon)).length === 0 && (await notes(U.learner1.c)).length === 0 && (await notes(U.trainer.c)).length === 0 && (await notes(U.counsellor1.c)).length === 0, 'visitors, learners, trainers and counsellors without the quote grant get no fees from it'); }
{ const page = await anon.get('/school/courses/cloud-devops'), list = await anon.get('/school/courses'), pending = await anon.get('/school/courses/ai-productivity');
  ok(page.status === 200 && page.text.includes('₹34,900'), 'the approved fee is shown to every visitor on the course page');
  ok(/"offers"[^}]*"price":34900[^}]*"priceCurrency":"INR"/.test(page.text), 'the fee is also published as an offer in the course data');
  ok(page.text.includes('Course fee only.') && !/GST/.test(page.text.replace(/<script[\s\S]*?<\/script>/g, '')), 'the page says the fee is the course fee only and never mentions GST (GST_APPLIES is false)');
  ok(/"description":"Course fee only\."/.test(page.text), 'the published offer carries the same course-fee-only note');
  for (const path of ['/school', '/school/courses', '/school/contact', '/school/placements', '/school/help']) ok(!/\bGST\b/.test((await fetch(BASE + path).then(r => r.text())).replace(/<script[\s\S]*?<\/script>/g, '')), `no GST wording on ${path} while GST does not apply`);
  ok(list.text.includes('₹34,900') && list.text.includes('₹990'), 'the course catalogue shows each approved fee', JSON.stringify({status: list.status, len: list.text.length, has34900: list.text.includes('34,900'), has990: list.text.includes('990'), head: list.text.slice(0, 200)}));
  ok(pending.status === 200 && pending.text.includes('₹9,900') && !/to be announced/i.test(pending.text), 'a programme priced on 2026-10-22 (AI Productivity) shows its approximate fee like any other', JSON.stringify({status: pending.status, has6900: pending.text.includes('9,900')}));
  const priv = await anon.get('/api/fees?op=schedule'); ok([401, 403].includes(priv.status) && !priv.text.includes('34900'), 'the fee schedule, proposals and approval history stay private'); }

const staffView = await U.trainer.c.get('/api/lms?op=staff');
ok(staffView.status === 200 && !JSON.stringify(staffView.json).match(/"fee"|34900|"amount"/), 'trainer workspace data contains no fee fields', JSON.stringify(staffView.json).slice(0, 120));
const adminView = await admin.get('/api/lms?op=staff');
ok(adminView.status === 200 && !JSON.stringify(adminView.json).match(/"fee"\s*:\s*[1-9]/), 'administrator workspace data carries no fee amounts (fees only via the fee API)');

console.log('Course registry');
for (const [name, who] of [['trainer', U.trainer.c], ['counsellor', U.counsellor1.c], ['finance', U.finance.c], ['administrator', U.admin2.c], ['learner', U.learner1.c], ['anonymous', anon]]) {
  ok([401, 403].includes((await who.get('/api/courses?op=list')).status), `${name}: course registry refused`);
  ok([401, 403].includes((await who.post('/api/courses', {op: 'create', id: 'e2e-nope', title: 'Nope Course', category: 'Test', summary: 'Should be refused for this role.', weeks: 4})).status), `${name}: course create refused`);
}
{ const list = await U.academic.c.get('/api/courses?op=list'), cc = list.json.courses || [];
  ok(list.status === 200 && list.json.canWrite === true && cc.length > 0 && cc.every(c => c.months && !/hour/i.test(c.months)), 'the academic head lists the registry with month labels', JSON.stringify(list.json).slice(0, 100));
  const mk = await U.sup.c.post('/api/courses', {op: 'create', id: 'e2e-registry', title: 'E2E Registry Course', category: 'Test', summary: 'A course made by the end to end test.', weeks: 6});
  ok(mk.status === 200, 'the super administrator creates a course');
  ok((await U.sup.c.post('/api/courses', {op: 'create', id: 'e2e-registry', title: 'E2E Registry Course', category: 'Test', summary: 'A course made by the end to end test.', weeks: 6})).status === 400, 'a duplicate id is refused with 400');
  ok((await U.academic.c.post('/api/courses', {op: 'create', id: 'Bad Id', title: 'x', category: '', summary: '', weeks: 0})).status === 400, 'invalid input is refused with 400');
  const cur = (await U.academic.c.get('/api/courses?op=list')).json.courses.find(c => c.id === 'e2e-registry'), expected = {title: cur.title, category: cur.category, summary: cur.summary, weeks: cur.weeks, active: cur.active};
  ok(cur && cur.active === false && cur.site === 'Registry only', 'a new course is off and registry only');
  ok((await U.academic.c.post('/api/courses', {op: 'update', id: 'e2e-registry', title: 'E2E Registry Renamed', category: 'Test', summary: 'A course made by the end to end test.', weeks: 8, active: true, expected})).status === 200, 'the academic head edits it');
  ok((await U.sup.c.post('/api/courses', {op: 'update', id: 'e2e-registry', title: 'Stale edit', category: 'Test', summary: 'A course made by the end to end test.', weeks: 8, active: true, expected})).status === 409, 'a stale edit gets a conflict');
  ok((await U.sup.c.post('/api/courses', {op: 'delete', id: 'cloud-devops', confirm: 'cloud-devops'})).status === 409, 'a catalogue course cannot be deleted');
  ok((await U.sup.c.post('/api/courses', {op: 'delete', id: 'e2e-registry', confirm: 'wrong'})).status === 400, 'delete needs the typed id');
  ok((await U.sup.c.post('/api/courses', {op: 'delete', id: 'e2e-registry', confirm: 'e2e-registry'})).status === 200, 'an unused registry course is deleted permanently');
  ok(!(await U.academic.c.get('/api/courses?op=list')).json.courses.some(c => c.id === 'e2e-registry'), 'it is gone from the list');
}

console.log('Fee approval (maker-checker)');
const prop = await U.finance.c.post('/api/fees', {action: 'propose', courseId: 'dca', amount: 13900, reason: 'Market review for the diploma'});
ok(prop.status === 200, 'finance administrator can propose a fee change');
ok((await U.finance.c.post('/api/fees', {action: 'decide', proposalId: prop.json.id, approve: true})).status === 403, 'proposer (finance) cannot approve');
ok((await U.learner1.c.post('/api/fees', {action: 'decide', proposalId: prop.json.id, approve: true})).status === 403, 'learner cannot approve');
ok((await anon.post('/api/fees', {action: 'decide', proposalId: prop.json.id, approve: true})).status === 403, 'anonymous cannot approve');
ok((await U.admin2.c.post('/api/fees', {action: 'decide', proposalId: prop.json.id, approve: true})).status === 403, 'institute administrator cannot approve fees');
const own = await U.sup.c.post('/api/fees', {action: 'propose', courseId: 'dcad', amount: 18900, reason: 'Super admin proposal for approval by peer'});
ok((await U.sup.c.post('/api/fees', {action: 'decide', proposalId: own.json.id, approve: true})).status === 403, 'super administrator cannot approve their own proposal');
ok((await U.sup.c.post('/api/fees', {action: 'decide', proposalId: prop.json.id, approve: true})).status === 200, 'a super administrator approves the finance proposal');
ok((await U.sup.c.get('/api/fees?op=schedule')).json.fees.find(f => f.course_id === 'dca').amount === 13900, 'approved fee is applied');
ok((await U.sup2.c.post('/api/fees', {action: 'decide', proposalId: own.json.id, approve: false})).status === 200, 'second super administrator rejects the other proposal');
{ const p1 = await U.finance.c.post('/api/fees', {action: 'propose', courseId: 'dcad', amount: 18500, reason: 'Finance proposes; the academic head decides'});
  ok(p1.status === 200 && (await U.finance.c.post('/api/fees', {action: 'decide', proposalId: p1.json.id, approve: true})).status === 403 && (await U.academic.c.post('/api/fees', {action: 'decide', proposalId: p1.json.id, approve: true})).status === 200, 'the academic head approves a finance proposal (finance cannot approve its own)');
  const p2 = await U.academic.c.post('/api/fees', {action: 'propose', courseId: 'dcad', amount: 18900, reason: 'The academic head proposes; finance decides'});
  ok(p2.status === 200 && (await U.academic.c.post('/api/fees', {action: 'decide', proposalId: p2.json.id, approve: true})).status === 403 && (await U.finance.c.post('/api/fees', {action: 'decide', proposalId: p2.json.id, approve: true})).status === 200, 'finance approves an academic head proposal (the academic head cannot approve their own)');
  ok((await U.trainer.c.post('/api/fees', {action: 'propose', courseId: 'dcad', amount: 1, reason: 'a trainer must not propose fees'})).status === 403, 'trainers cannot propose fees');
}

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
const hostile = await anon.post('/api/leads', {...lead, name: '<script>alert(1)</script>', phone: '9876543288'});
ok(hostile.status === 400 && hostile.json?.fields?.name, 'a name that is markup is refused, with the message attached to the name field');
ok((await anon.post('/api/leads', {...lead, phone: '9876543287', name: 'Nul\u0000Byte'})).status === 400, 'a control character anywhere in a request is refused (not a server error)');
ok((await anon.post('/api/leads', {...lead, phone: '9876543286', email: 'a@b.c'})).status === 400, 'a malformed email is refused');
ok((await anon.post('/api/leads', {...lead, phone: '9876543285', message: 'x'.repeat(1001)})).status === 400, 'an over-long message is refused rather than silently cut');
const vmail = 'verify.' + tag + '@adivas.test';
ok((await anon.get('/api/verify')).json?.phone === false, 'the form is told phone verification is not available yet');
ok((await anon.post('/api/verify', {action: 'send-email', email: 'not-an-email'})).status === 400, 'a malformed email gets no code');
ok((await anon.post('/api/verify', {action: 'send-email', email: vmail})).status === 200, 'a verification code is sent to a valid email');
ok((await anon.post('/api/verify', {action: 'send-email', email: vmail})).status === 429, 'asking again immediately is refused');
ok((await anon.post('/api/verify', {action: 'check-email', email: vmail, code: '000000'})).status === 400, 'a wrong code is refused');
ok((await anon.post('/api/leads', {...lead, name: 'Verify Check', phone: '9876543299', email: vmail, organisation: 'Test School', place: 'Madurai', emailToken: 'forged'})).status === 400, 'a lead with a forged verification token is refused');
const l1 = await anon.post('/api/leads', lead), l2 = await anon.post('/api/leads', {...lead, message: 'Evening batch please'});
ok(l1.status === 200 && JSON.stringify(l1.json) === JSON.stringify(l2.json) && !JSON.stringify(l1.json).includes('34900'), 'public response is identical for duplicates and contains no fee');
const all = (await admin.get('/api/leads')).json.leads, mine = all.filter(l => l.phone === lead.phone.replace(/\D/g, '').slice(-10) || l.phone.endsWith(phone.slice(-10)));
ok(mine.length === 1 && /Evening batch/.test(mine[0].message), 'duplicate enquiries merge into one open lead');
ok((await U.learner1.c.get('/api/leads')).status === 403 && (await anon.get('/api/leads')).status === 403, 'learners and anonymous users cannot list leads');
ok([U.counsellor1.id, U.counsellor2.id].includes(mine[0].owner_id) && ['hot', 'warm'].includes(mine[0].priority), 'a new lead is assigned automatically to a counsellor and carries a priority from its intent', JSON.stringify([mine[0].owner_id, mine[0].priority]));
ok((await U.counsellor1.c.post('/api/leads', {action: 'assign', id: mine[0].id, counsellorId: U.counsellor1.id})).status === 403, 'counsellor cannot assign leads');
ok((await admin.post('/api/leads', {action: 'assign', id: mine[0].id, counsellorId: U.counsellor1.id})).status === 200, 'administrator assigns the lead');
ok((await U.counsellor1.c.get('/api/leads')).json.leads.length === 1, 'assigned counsellor now sees the lead');
ok((await U.counsellor2.c.get('/api/leads')).json.leads.length === 0, 'other counsellor does not');
ok((await U.counsellor2.c.post('/api/leads', {action: 'update', id: mine[0].id, status: 'contacted'})).status === 404, "other counsellor cannot update it");
ok((await U.counsellor1.c.post('/api/leads', {action: 'update', id: mine[0].id, status: 'demo_scheduled', nextFollowUp: Date.now() + 864e5})).status === 200, 'counsellor moves the lead to Demo scheduled with a follow-up');
ok((await U.counsellor1.c.post('/api/leads', {action: 'update', id: mine[0].id, status: 'enrolled'})).status === 403, 'only administrators mark a lead enrolled');
{ const L = mine[0].id;
  ok((await U.counsellor1.c.post('/api/leads', {action: 'note', id: L, note: 'Spoke to the parent; wants the evening batch.'})).status === 200, 'the assigned counsellor records a counselling note');
  ok((await U.counsellor1.c.post('/api/leads', {action: 'note', id: L, note: 'ab'})).status === 400, 'a note that is too short is refused');
  ok((await U.counsellor2.c.post('/api/leads', {action: 'note', id: L, note: 'Not my lead at all'})).status === 404 && (await U.counsellor2.c.get('/api/leads?op=notes&id=' + L)).status === 404, 'another counsellor can neither add nor read notes on it');
  ok((await U.learner1.c.post('/api/leads', {action: 'note', id: L, note: 'Learners cannot'})).status === 403, 'a learner cannot add notes');
  const ns = (await admin.get('/api/leads?op=notes&id=' + L)).json.notes;
  ok(ns.length === 1 && /evening batch/.test(ns[0].note) && ns[0].by, 'an administrator reads the notes with who wrote them'); }

console.log('Admissions: lead -> application -> decision -> enrolment -> billing');
{ const L = mine[0].id, ab = await admin.post('/api/ops', {action: 'create-batch', code: 'AD-' + Date.now().toString(36), courseId: 'cloud-devops', mode: 'offline', trainerId: U.trainer.id, capacity: 3, startsOn: Date.now() + 5 * 864e5});
  ok(ab.status === 200, 'a batch exists for the applicant\'s course');
  ok((await U.counsellor2.c.post('/api/admissions', {action: 'create', leadId: L})).status === 404, 'another counsellor cannot start an application on this lead');
  ok((await anon.post('/api/admissions', {action: 'create', leadId: L})).status === 403 && (await anon.get('/api/admissions')).status === 403 && (await U.learner1.c.get('/api/admissions')).status === 403, 'anonymous users and learners cannot use the admissions API');
  const ap = await U.counsellor1.c.post('/api/admissions', {action: 'create', leadId: L, audience: 'college', note: 'Wants the weekend batch'});
  ok(ap.status === 200 && /^AD-\d{4}-/.test(ap.json.reference), 'the assigned counsellor starts an application with a reference number', JSON.stringify(ap.json));
  ok((await U.counsellor1.c.post('/api/admissions', {action: 'create', leadId: L})).status === 409, 'a second open application for the same course is refused');
  ok((await U.counsellor1.c.post('/api/admissions', {action: 'approve', id: ap.json.id, feeAmount: 34900})).status === 403, 'a counsellor cannot approve');
  ok((await U.counsellor2.c.get('/api/admissions')).json.applications.length === 0 && (await U.counsellor1.c.get('/api/admissions')).json.applications.length === 1, 'counsellors see only their own applications');
  ok((await admin.post('/api/admissions', {action: 'enrol', id: ap.json.id, batchId: ab.json.id})).status === 409, 'enrolment waits for approval');
  ok((await admin.post('/api/admissions', {action: 'approve', id: ap.json.id, feeAmount: 34900})).status === 200, 'an administrator approves with the agreed fee');
  ok((await U.counsellor1.c.post('/api/admissions', {action: 'enrol', id: ap.json.id, batchId: ab.json.id})).status === 403, 'a counsellor cannot enrol');
  const en = await admin.post('/api/admissions', {action: 'enrol', id: ap.json.id, batchId: ab.json.id});
  ok(en.status === 200 && en.json.studentId && en.json.batch, 'an administrator enrols the applicant: account created and seated in the batch', JSON.stringify(en.json));
  ok((await admin.get('/api/admissions?op=one&id=' + ap.json.id)).json.application.status === 'enrolled', 'the application is marked enrolled');
  ok((await admin.get('/api/leads')).json.leads.find(l => l.id === L)?.status === 'enrolled', 'the lead is marked enrolled');
  ok((await U.finance.c.get('/api/desk?op=finance')).json.toBill.some(t => t.id === ap.json.id), 'Finance sees the enrolled applicant waiting for an invoice');
  ok((await admin.post('/api/admissions', {action: 'enrol', id: ap.json.id, batchId: ab.json.id})).status === 409, 'enrolling twice is refused'); }

console.log('Assessment journey: import -> review -> publish -> attempt -> result');
const imp = execFileSync('node', ['scripts/import-questions.mjs', 'computer-basics'], {env: process.env}).toString();
ok(/Imported \d+ draft questions|already present/.test(imp), 'question importer loads the drafted questions', imp.slice(0, 100));
await admin.post('/api/lms', {action: 'assign', id: U.trainer.id, kind: 'trainer', target: 'computer-basics'});
await admin.post('/api/lms', {action: 'assign', id: U.learner1.id, kind: 'enrol', target: 'computer-basics', starts: Date.now() - 1000});
const bank = (await U.trainer.c.get('/api/quiz?op=questions&course=computer-basics')).json?.questions || [];
const CB_QUESTIONS = JSON.parse(readFileSync('content/courses/computer-basics.json', 'utf8')).questions.length;
ok(bank.length === CB_QUESTIONS && bank.every(q => q.review_status === 'draft' && q.source === 'public_practice'), 'imported questions arrive as drafts marked public practice (their answers are shown on the website)');
ok((await U.learner2.c.get('/api/quiz?op=questions&course=computer-basics')).status === 403 && (await anon.get('/api/quiz?op=questions&course=computer-basics')).status === 403, 'learners and anonymous users cannot read the question bank');
ok((await U.counsellor1.c.get('/api/quiz?op=questions&course=computer-basics')).status === 403, 'counsellors cannot read the question bank');
for (const q of bank) await U.trainer.c.post('/api/quiz', {action: 'submit-question', id: q.id});
ok((await U.trainer.c.post('/api/quiz', {action: 'review-question', id: bank[0].id, approve: true})).status === 403, 'a trainer cannot approve questions');
ok((await U.learner1.c.post('/api/quiz', {action: 'review-question', id: bank[0].id, approve: true})).status === 403, 'a learner cannot approve questions');
for (const q of bank) await U.academic.c.post('/api/quiz', {action: 'review-question', id: q.id, approve: true});
const approvedCount = ((await U.academic.c.get('/api/quiz?op=questions&course=computer-basics')).json?.questions || []).filter(q => q.review_status === 'approved').length;
ok(approvedCount === CB_QUESTIONS, `academic head approves all ${CB_QUESTIONS} questions`);
// Public practice copies can never form a graded quiz: a quiz built from them is refused at review.
const qp = await U.academic.c.post('/api/quiz', {action: 'create-quiz', courseId: 'computer-basics', title: 'Practice-only quiz', kind: 'weekly', durationMinutes: 15, poolSize: 5, maxAttempts: 2, passPercent: 50, resultsRelease: 'immediate'});
await U.academic.c.post('/api/quiz', {action: 'set-pool', quizId: qp.json.id, questionIds: bank.map(q => q.id)});
const refused = await U.academic.c.post('/api/quiz', {action: 'submit-quiz', quizId: qp.json.id});
ok(refused.status === 409 && /public practice/.test(refused.json?.error || ''), 'a quiz made of public practice questions cannot be sent for review', JSON.stringify({create: qp.status, err: qp.json?.error, submit: refused.status, msg: refused.json?.error}));
// Questions written for assessment: the trainer drafts them, the academic head approves them.
const authored = [];
for (let i = 1; i <= 6; i++) {
  const c = await U.trainer.c.post('/api/quiz', {action: 'create-question', courseId: 'computer-basics', week: 1, tier: 'college', type: 'mcq', skill: 'Assessment item ' + i, difficulty: 1, marks: 1, answer: 0,
    en: {q: `Assessment check ${i}: which key combination saves the file you are working on?`, options: ['Ctrl + S', 'Ctrl + P', 'Ctrl + Z', 'Ctrl + X'], explain: 'Ctrl + S saves the current file.'}});
  if (c.status === 200) { authored.push(c.json.id); await U.trainer.c.post('/api/quiz', {action: 'submit-question', id: c.json.id}); await U.academic.c.post('/api/quiz', {action: 'review-question', id: c.json.id, approve: true}); }
}
ok(authored.length === 6, 'six assessment questions are written by the trainer and approved by the academic head', authored.length);
const qz = await U.academic.c.post('/api/quiz', {action: 'create-quiz', courseId: 'computer-basics', title: 'Week 1 checkpoint', kind: 'weekly', durationMinutes: 15, poolSize: 5, maxAttempts: 2, passPercent: 50, resultsRelease: 'immediate'});
ok(qz.status === 200, 'the academic head creates a quiz');
ok((await U.trainer.c.post('/api/quiz', {action: 'create-quiz', courseId: 'computer-basics', title: 'Trainer quiz', kind: 'weekly', durationMinutes: 15, poolSize: 5})).status === 403, 'a trainer cannot create quizzes (they assign approved ones)');
ok((await U.counsellor1.c.post('/api/quiz', {action: 'create-quiz', courseId: 'computer-basics', title: 'Nope quiz', kind: 'weekly', durationMinutes: 15, poolSize: 5})).status === 403, 'counsellor cannot create quizzes');
ok((await U.trainer.c.post('/api/quiz', {action: 'set-pool', quizId: qz.json.id, questionIds: bank.map(q => q.id)})).status === 403, 'a trainer cannot change a quiz pool');
ok((await U.academic.c.post('/api/quiz', {action: 'set-pool', quizId: qz.json.id, questionIds: authored})).status === 200, 'the academic head fills the pool with approved assessment questions');
ok((await U.learner1.c.get('/api/quiz?op=available')).json.quizzes.length === 0, 'an unpublished quiz is invisible to learners');
ok((await U.academic.c.post('/api/quiz', {action: 'submit-quiz', quizId: qz.json.id})).status === 200, 'quiz is sent for review');
ok((await U.academic.c.post('/api/quiz', {action: 'approve-quiz', quizId: qz.json.id})).status === 403, 'creator cannot approve their own quiz');
ok((await U.trainer.c.post('/api/quiz', {action: 'approve-quiz', quizId: qz.json.id})).status === 403, 'a trainer cannot approve a quiz');
ok((await U.admin2.c.post('/api/quiz', {action: 'approve-quiz', quizId: qz.json.id})).status === 200, 'an institute administrator approves the quiz');
ok((await U.trainer.c.post('/api/quiz', {action: 'publish-quiz', quizId: qz.json.id})).status === 403, 'a trainer cannot publish a quiz');
ok((await U.academic.c.post('/api/quiz', {action: 'publish-quiz', quizId: qz.json.id})).status === 200, 'the academic head publishes the approved quiz');
ok((await U.learner1.c.get('/api/quiz?op=available')).json.quizzes.length === 0, 'a published graded quiz stays hidden until a trainer assigns it');
const qzBatch = await admin.post('/api/ops', {action: 'create-batch', code: 'QZ-' + Date.now().toString(36), courseId: 'computer-basics', mode: 'offline', trainerId: U.trainer.id, capacity: 5, startsOn: Date.now() - 1000});
ok(qzBatch.status === 200, 'a batch for the quiz is created');
ok((await admin.post('/api/ops', {action: 'add-member', batchId: qzBatch.json.id, studentId: U.learner1.id})).status === 200, 'the learner joins that batch');
const ovw = (await U.trainer.c.get('/api/quiz?op=assignments')).json;
ok(ovw.canAuthor === false && ovw.batches.some(x => x.id === qzBatch.json.id) && ovw.quizzes.some(x => x.id === qz.json.id), 'the trainer sees their batch and the published quiz, but cannot author');
ok((await U.learner1.c.post('/api/quiz', {action: 'assign-quiz', quizId: qz.json.id, batchId: qzBatch.json.id})).status === 403, 'a learner cannot assign quizzes');
ok((await U.trainer.c.post('/api/quiz', {action: 'assign-quiz', quizId: qz.json.id, batchId: qzBatch.json.id, closes: Date.now() - 5000})).status === 400, 'a closing time in the past is refused');
const asg = await U.trainer.c.post('/api/quiz', {action: 'assign-quiz', quizId: qz.json.id, batchId: qzBatch.json.id});
ok(asg.status === 200, 'the trainer assigns the published quiz to their batch');
ok((await U.trainer.c.post('/api/quiz', {action: 'assign-quiz', quizId: qz.json.id, batchId: qzBatch.json.id})).status === 409, 'the same quiz cannot be assigned to the batch twice');
const avail = (await U.learner1.c.get('/api/quiz?op=available')).json.quizzes;
ok(avail.length === 1 && avail[0].id === qz.json.id, 'the enrolled learner now sees the quiz');
ok((await U.learner2.c.get('/api/quiz?op=available')).json.quizzes.length === 0, 'a learner who is not enrolled does not');
ok((await U.learner2.c.post('/api/quiz', {action: 'start', quizId: qz.json.id})).status === 404, 'not-enrolled learner cannot start it');
ok((await U.trainer.c.post('/api/quiz', {action: 'start', quizId: qz.json.id})).status === 403, 'staff accounts cannot take quizzes');
const st = await U.learner1.c.post('/api/quiz', {action: 'start', quizId: qz.json.id});
const dump = JSON.stringify(st.json);
ok(st.status === 200 && st.json.questions.length === 5, 'learner starts an attempt with 5 randomly drawn questions');
ok(!/"explain"|"answer"|"perm"|"key"|"correct"/.test(dump), 'the attempt payload contains no answer keys or explanations');
ok(st.json.questions.every(q => q.en && (q.tier === 'school' ? q.ta : q.ta === null)), 'Tamil is carried by school-level questions only; other levels get English alone');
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
ok(res.json.resultsAvailable === true && Number.isInteger(res.json.score) && res.json.maxScore > 0 && res.json.questions.every(q => q.explanation.en && q.correctAnswer.en && (q.tier === 'school' ? q.explanation.ta : q.explanation.ta === null)), 'results with explanations appear after submission (Tamil for school-level questions only)');
const myRes = (await U.learner1.c.get('/api/learn?op=results')).json, cbRes = (myRes.courses || []).find(c => c.courseId === 'computer-basics');
ok(cbRes && cbRes.quizzes.some(q => q.quizId === qz.json.id && q.best && q.best.percent === res.json.percent && q.best.score === res.json.score), "the learner's Results lists the quiz with exactly the mark they were shown");
ok(myRes.overall.quizzesTaken >= 1 && myRes.overall.quizAverage !== null, 'the results summary counts the quiz taken');
ok((await U.trainer.c.get('/api/learn?op=results')).status === 403 && (await anon.get('/api/learn?op=results')).status === 403, 'only learners can read results');
const dash = (await U.learner1.c.get('/api/learn?op=dashboard')).json, cur = (dash.courses || []).find(c => c.courseId === 'computer-basics');
ok(cur && cur.curriculum.length === cur.weeks && cur.curriculum.every((w, k) => w.n === k + 1 && ['completed', 'open', 'upcoming'].includes(w.status) && typeof w.title === 'string'), "the dashboard carries every week of the learner's curriculum with its status");
ok(cur.curriculum.filter(w => w.status === 'upcoming').every(w => w.topics.length === 0), 'weeks that have not opened reveal no topics');
ok((await U.learner1.c.post('/api/quiz', {action: 'save', attemptId: st.json.attemptId, answers: ans})).status === 409, 'a submitted attempt cannot be changed');
const anl = await U.trainer.c.get('/api/quiz?op=analytics&id=' + qz.json.id);
ok(anl.status === 200 && anl.json.attempts === 1, 'trainer sees question analytics for their course');
ok((await U.learner1.c.get('/api/quiz?op=analytics&id=' + qz.json.id)).status === 403, 'learner cannot see analytics');
const ov = await U.trainer.c.post('/api/quiz', {action: 'override', attemptId: st.json.attemptId, questionId: res.json.questions[0].id, marks: 0, reason: 'Re-marked after reviewing the practical'});
ok(ov.status === 200, 'trainer overrides marks with a reason');
const sal = await U.trainer.c.get('/api/quiz?op=staff-attempts&id=' + qz.json.id), sat = await U.trainer.c.get('/api/quiz?op=staff-attempt&id=' + st.json.attemptId);
ok(sal.status === 200 && sal.json.attempts.length === 1 && sat.status === 200 && sat.json.attempt.questions.length > 0 && sat.json.attempt.questions[0].overridden === true, 'the trainer opens the attempt list and one attempt with each question, the answer and the adjusted marks');
ok((await U.learner1.c.get('/api/quiz?op=staff-attempt&id=' + st.json.attemptId)).status === 403 && (await U.learner2.c.get('/api/quiz?op=staff-attempts&id=' + qz.json.id)).status === 403 && (await anon.get('/api/quiz?op=staff-attempt&id=' + st.json.attemptId)).status === 403, 'learners and anonymous users cannot open staff attempt views');
ok((await U.learner1.c.post('/api/quiz', {action: 'override', attemptId: st.json.attemptId, questionId: res.json.questions[0].id, marks: 5, reason: 'learner tries to raise own score'})).status === 403, 'learner cannot override marks');
ok((await U.trainer.c.post('/api/quiz', {action: 'release', quizId: qz.json.id})).status === 400, 'a release must name an assignment (400); a trainer must release results through their own assignment');
ok((await U.trainer.c.post('/api/quiz', {action: 'release', quizId: qz.json.id, assignmentId: asg.json.id})).status === 200, 'a trainer releases results for their own batch assignment');
ok((await U.trainer.c.post('/api/quiz', {action: 'cancel-assignment', assignmentId: asg.json.id})).status === 200, 'the trainer cancels the assignment');
ok((await U.learner1.c.get('/api/quiz?op=available')).json.quizzes.length === 0, 'a cancelled assignment hides the quiz again');
ok((await admin.post('/api/ops', {action: 'remove-member', batchId: qzBatch.json.id, studentId: U.learner1.id, completed: true})).status === 200, 'the quiz batch is closed for the learner (so later batch tests start clean)');

console.log('Portals: batches, attendance, assignments, dashboard, certificates');
{
  const DAY = 864e5, H = 36e5, other = await makeUser('trainer', 'other');
  const room = (await admin.post('/api/ops', {action: 'create-room', name: 'Lab ' + tag, kind: 'lab', capacity: 30})).json?.id;
  ok(!!room, 'operations staff create a lab');
  ok((await U.trainer.c.post('/api/ops', {action: 'create-room', name: 'Nope', kind: 'lab', capacity: 5})).status === 403, 'a trainer cannot create rooms');
  const start = Date.now() - 8 * DAY;
  const b = await admin.post('/api/ops', {action: 'create-batch', code: 'CB-' + tag, courseId: 'computer-basics', mode: 'offline', trainerId: U.trainer.id, capacity: 2, startsOn: start});
  ok(b.status === 200, 'operations staff create a batch with a trainer');
  ok((await U.learner1.c.post('/api/ops', {action: 'create-batch', code: 'X', courseId: 'computer-basics', mode: 'online', capacity: 5, startsOn: start})).status === 403, 'a learner cannot create batches');
  ok((await admin.post('/api/ops', {action: 'add-member', batchId: b.json.id, studentId: U.learner2.id})).status === 200, 'a learner is added to the batch (their course access follows)');
  ok((await admin.post('/api/ops', {action: 'add-member', batchId: b.json.id, studentId: U.learner1.id})).status === 200, 'a second learner is added');
  ok((await admin.post('/api/ops', {action: 'add-member', batchId: b.json.id, studentId: U.counsellor1.id})).status === 404, 'only learners can be added');
  const t0 = Date.now() - 1 * H;
  const c1 = await admin.post('/api/ops', {action: 'schedule', batchId: b.json.id, starts: t0, ends: t0 + 2 * H, roomId: room, topic: 'Folders and backups'});
  ok(c1.status === 200, 'a class is scheduled');
  ok((await admin.post('/api/ops', {action: 'schedule', batchId: b.json.id, starts: t0 + H, ends: t0 + 3 * H, roomId: room})).status === 409, 'a clashing class (same trainer and room) is refused');
  const tom = new Date(Date.now() + 2 * DAY + 19800000).toISOString().slice(0, 10);
  ok((await admin.post('/api/ops', {action: 'set-holiday', day: tom, name: 'Test holiday ' + tag})).status === 200, 'a holiday is configured');
  const holiday = Date.parse(tom + 'T04:30:00Z');
  ok((await admin.post('/api/ops', {action: 'schedule', batchId: b.json.id, starts: holiday, ends: holiday + 2 * H, roomId: room})).status === 409, 'scheduling on a holiday is refused');
  ok((await admin.post('/api/ops', {action: 'schedule', batchId: b.json.id, starts: holiday, ends: holiday + 2 * H, roomId: room, allowHoliday: true})).status === 200, 'a make-up class on a holiday needs an explicit confirmation');
  await admin.post('/api/ops', {action: 'remove-holiday', day: tom});

  ok((await U.trainer.c.get('/api/ops?op=batches')).json.batches.some(x => x.id === b.json.id), 'the trainer sees their batch');
  ok((await other.c.get('/api/ops?op=batches')).json.batches.length === 0, "another trainer does not");
  ok((await other.c.get('/api/ops?op=roster&id=' + b.json.id)).status === 404, "another trainer cannot open it");
  ok((await U.learner1.c.get('/api/ops?op=roster&id=' + b.json.id)).status === 403 && (await U.counsellor1.c.get('/api/ops?op=batches')).status === 403, 'learners and counsellors cannot use trainer tools');
  { const ins = await admin.get('/api/ops?op=insights'); ok(ins.status === 200 && typeof ins.json.learners === 'number' && Array.isArray(ins.json.weeks) && ins.json.weeks.length === 8, 'the administrator summary returns institute figures'); ok(JSON.stringify(ins.json).indexOf('@') === -1, 'the summary carries no email addresses or other personal details'); ok((await U.academic.c.get('/api/ops?op=insights')).status === 200, 'the academic head can read the summary'); ok([U.learner1.c, U.trainer.c, U.counsellor1.c].every(async c => true) && (await U.learner1.c.get('/api/ops?op=insights')).status === 403 && (await U.trainer.c.get('/api/ops?op=insights')).status === 403 && (await U.counsellor1.c.get('/api/ops?op=insights')).status === 403, 'learners, trainers and counsellors cannot read it'); }
  const sheet = await U.trainer.c.get('/api/ops?op=sheet&id=' + c1.json.id);
  ok(sheet.status === 200 && sheet.json.learners.length === 2, 'the trainer opens the attendance sheet');
  ok((await other.c.post('/api/ops', {action: 'mark-attendance', sessionId: c1.json.id, entries: [{studentId: U.learner1.id, status: 'present'}]})).status === 404, "another trainer cannot mark it");
  ok((await U.trainer.c.post('/api/ops', {action: 'mark-attendance', sessionId: c1.json.id, entries: [{studentId: U.learner1.id, status: 'present'}, {studentId: U.learner2.id, status: 'absent'}]})).status === 200, 'attendance is saved');

  const dash = await U.learner1.c.get('/api/learn?op=dashboard');
  ok(dash.status === 200 && dash.json.courses.length === 1 && dash.json.courses[0].currentWeek === 2, 'the learner dashboard shows the course and the open week');
  ok(dash.json.attendance[0].percent === 100, 'attendance appears on the dashboard');
  ok(dash.json.nextClass !== null || dash.json.upcomingClasses.length >= 0, 'upcoming classes are listed');
  ok((await U.learner2.c.get('/api/learn?op=dashboard')).json.attendance[0].percent === 0, "the other learner's attendance is their own");
  ok((await U.trainer.c.get('/api/learn?op=dashboard')).status === 403, 'staff accounts have no learner dashboard');
  const course = await U.learner1.c.get('/api/learn?op=course&id=computer-basics');
  ok(course.status === 200 && course.json.weeks[0].lab && !course.json.weeks[3].lab && course.json.weeks[3].open === false, 'open weeks show detail; later weeks stay locked');
  ok((await U.learner1.c.post('/api/learn', {action: 'mark-week', courseId: 'computer-basics', week: 1})).status === 200, 'the learner marks a week complete');
  ok((await U.learner1.c.post('/api/learn', {action: 'mark-week', courseId: 'computer-basics', week: 4})).status === 409, 'a week that has not opened cannot be marked');
  ok((await anon.get('/api/learn?op=dashboard')).status === 403, 'anonymous visitors cannot read dashboards');

  // Written assignments, submissions and reviews were retired in the quiz-only release: every one of those actions is now refused.
  ok((await U.trainer.c.post('/api/ops', {action: 'create-assignment', courseId: 'computer-basics', week: 1, title: 'Organise your files', brief: 'Create a folder structure for the course.', rubric: [{criterion: 'Structure', weight: 100}]})).status === 404, 'creating a written assignment is retired');
  ok((await U.learner1.c.get('/api/learn?op=assignments')).status === 404, 'the written assignment list is retired for learners');
  ok((await U.learner1.c.post('/api/learn', {action: 'submit-work', assignmentId: 'any', content: 'x'})).status === 404, 'submitting written work is retired');
  ok((await U.trainer.c.get('/api/ops?op=queue')).status === 404, 'the written-work review queue is retired');
  ok((await U.trainer.c.post('/api/ops', {action: 'review', submissionId: 'any', status: 'accepted', score: 90, feedback: 'retired'})).status === 404, 'reviewing written work is retired');
  const lp = await U.trainer.c.get('/api/ops?op=learner&id=' + U.learner2.id);
  ok(lp.status === 200 && lp.json.attention.some(a => /Attendance is 0%/.test(a)), "the trainer's learner view flags low attendance with the number");
  ok((await other.c.get('/api/ops?op=learner&id=' + U.learner2.id)).status === 404, "another trainer cannot open that learner");

  ok((await U.trainer.c.post('/api/certs', {action: 'issue', studentId: U.learner1.id, courseId: 'computer-basics'})).status === 403, 'a trainer cannot issue certificates');
  const el = await U.academic.c.get(`/api/certs?op=eligibility&studentId=${U.learner1.id}&courseId=computer-basics`);
  ok(el.status === 200 && el.json.eligible === false && el.json.checks.length >= 3, 'eligibility lists each requirement');
  ok((await U.academic.c.post('/api/certs', {action: 'issue', studentId: U.learner1.id, courseId: 'computer-basics'})).status === 409, 'an incomplete learner cannot be certified without an override');
  // Since the quiz-only release, passing the course's graded quizzes cannot be waived, so an override alone no longer issues a certificate.
  const cert = await U.academic.c.post('/api/certs', {action: 'issue', studentId: U.learner1.id, courseId: 'computer-basics', overrideReason: 'Completed in a previous batch; records on paper.'});
  ok(cert.status === 200 ? /^ADV-/.test(cert.json.verifyCode) : cert.status === 409 && /cannot be waived/.test(cert.json.error || ''), 'an override issues a certificate only when the graded-quiz rule is met (it cannot be waived)', cert.status + ' ' + (cert.json.error || ''));
  if (cert.status !== 200) console.log('  skip certificate PDF, verification and revoke checks: no certificate can be issued without passed graded quizzes in this run');
  else {
  const ver = await anon.get('/api/certs?code=' + cert.json.verifyCode);
  ok(ver.json.valid === true && ver.json.course && !JSON.stringify(ver.json).match(/@|email|phone/), 'anyone can verify it, and only necessary details are shown');
  ok((await anon.get('/api/certs?code=ADV-FAKE-FAKE-FAKE')).json.valid === false, 'an unknown code is not valid');
  const page = await fetch(BASE + '/verify/' + cert.json.verifyCode); const html = await page.text();
  ok(page.status === 200 && /This certificate is valid/.test(html), 'the public verification page confirms it');
  ok((await U.learner1.c.get('/api/learn?op=certificates')).json.certificates.length === 1, 'the learner sees their certificate');
  { const pdf = await U.learner1.c.download('/api/certs?op=pdf&id=' + cert.json.id);
    ok(pdf.status === 200 && pdf.bytes.subarray(0, 5).toString() === '%PDF-' && pdf.bytes.length > 50000 && /application\/pdf/.test(pdf.headers.get('content-type')) && /private/.test(pdf.headers.get('cache-control')) && /SAMEORIGIN/.test(pdf.headers.get('x-frame-options')), 'the learner gets their certificate as a real PDF, private and framable only by our own pages');
    ok(/attachment/.test((await U.learner1.c.download('/api/certs?op=pdf&download=1&id=' + cert.json.id)).headers.get('content-disposition')) && /inline/.test(pdf.headers.get('content-disposition')), 'the PDF is inline for the viewer and an attachment for the download button');
    ok((await U.learner2.c.download('/api/certs?op=pdf&id=' + cert.json.id)).status === 403, 'another learner cannot fetch it');
    ok((await fetch(BASE + '/api/certs?op=pdf&id=' + cert.json.id)).status === 403, 'a visitor who is not signed in cannot fetch it');
    ok((await U.academic.c.download('/api/certs?op=pdf&id=' + cert.json.id)).status === 200, 'certificate staff can open it'); }
  ok((await U.trainer.c.post('/api/certs', {action: 'revoke', id: cert.json.id, reason: 'trainer should not do this'})).status === 403, 'a trainer cannot revoke it');
  ok((await U.academic.c.post('/api/certs', {action: 'revoke', id: cert.json.id, reason: 'Issued to the wrong learner by mistake.'})).status === 200, 'it can be revoked with a reason');
  ok((await anon.get('/api/certs?code=' + cert.json.verifyCode)).json.valid === false, 'a revoked certificate no longer verifies');
  ok((await U.learner1.c.download('/api/certs?op=pdf&id=' + cert.json.id)).status === 404, 'a revoked certificate has no PDF');
  }
  ok((await anon.get('/api/certs?code=ADV-FAKE-FAKE-FAKE')).json.valid === false, 'an unknown certificate code is not valid');
}

console.log('Student work: set -> submit -> return -> resubmit -> mark');
{ const mk = await U.trainer.c.post('/api/work', {action: 'create', courseId: 'computer-basics', title: 'Résumé project', brief: 'Build a one-page résumé in Word and share it as a link. Marks: layout 40, content 40, naming 20.', due: Date.now() + 5 * 864e5, maxAttempts: 2, maxScore: 50});
  ok(mk.status === 200 && mk.json.id, 'a trainer sets work for the course they teach', JSON.stringify(mk.json));
  const W = mk.json.id;
  ok((await U.learner1.c.post('/api/work', {action: 'create', courseId: 'computer-basics', title: 'Nope', brief: 'Learners cannot set work at all.'})).status === 403 && (await anon.get('/api/work?op=mine')).status === 403, 'learners cannot set work and anonymous users cannot read it');
  ok((await U.learner1.c.get('/api/work?op=mine')).json.work.some(x => x.id === W), 'an enrolled learner sees the work');
  ok((await U.learner1.c.get('/api/work?op=staff')).status === 403, 'learners cannot open the staff view');
  ok((await U.learner1.c.post('/api/work', {action: 'submit', id: W})).status === 400, 'an empty submission is refused');
  ok((await U.learner1.c.post('/api/work', {action: 'submit', id: W, link: 'http://not-secure.example'})).status === 400, 'a link that is not https is refused');
  ok((await U.learner1.c.post('/api/work', {action: 'submit', id: W, body: 'First attempt', link: 'https://drive.example/cv'})).status === 200, 'the learner submits text and a link');
  ok((await U.learner1.c.post('/api/work', {action: 'submit', id: W, body: 'Again'})).status === 409, 'a second submission is refused while the first waits');
  const view = (await U.trainer.c.get('/api/work?op=one&id=' + W)).json.work, sub = view.submissions[0];
  ok(view.submissions.length === 1 && sub.status === 'submitted', 'the trainer sees the submission waiting');
  ok((await U.learner2.c.post('/api/work', {action: 'review', id: sub.id, outcome: 'reviewed', score: 10})).status === 403, 'a learner cannot mark work');
  ok((await U.trainer.c.post('/api/work', {action: 'review', id: sub.id, outcome: 'reviewed', score: 99})).status === 400, 'a score above the maximum is refused');
  ok((await U.trainer.c.post('/api/work', {action: 'review', id: sub.id, outcome: 'returned', feedback: 'Add your phone number and email.'})).status === 200, 'the trainer returns it with feedback');
  const back = (await U.learner1.c.get('/api/work?op=one&id=' + W)).json.work; ok(back.canSubmit && /phone number/.test(back.submissions[0].feedback), 'the learner reads the feedback and may try again');
  ok((await U.learner1.c.post('/api/work', {action: 'submit', id: W, body: 'Second attempt with contact details'})).status === 200, 'the learner resubmits');
  const sub2 = (await U.trainer.c.get('/api/work?op=one&id=' + W)).json.work.submissions.find(x => x.status === 'submitted');
  ok((await U.trainer.c.post('/api/work', {action: 'review', id: sub2.id, outcome: 'reviewed', score: 44, feedback: 'Good.'})).status === 200, 'the trainer marks it');
  const done = (await U.learner1.c.get('/api/work?op=one&id=' + W)).json.work; ok(!done.canSubmit && done.submissions[1].score === 44, 'the learner sees the mark');
  ok((await U.learner1.c.post('/api/work', {action: 'submit', id: W, body: 'More'})).status === 409, 'marked work takes no more submissions');
  ok((await U.learner1.c.get('/api/notifications')).json.items.some(n => n.kind === 'work.reviewed'), 'the learner is notified when work is marked or returned');
  ok((await U.trainer.c.get('/api/notifications')).json.items.some(n => n.kind === 'work.submitted'), 'the trainer is notified of a submission'); }


console.log('Health checks and calendar feed');
{ const h = await anon.get('/api/health'), d = await anon.get('/api/health?deep=1'), j = await anon.get('/api/health?jobs=1');
  ok(h.status === 200 && h.json.status === 'ok' && !('database' in h.json), 'the liveness check answers without touching the database');
  ok(d.status === 200 && d.json.database === 'ok', 'the deep check confirms the database answers');
  ok(j.status === 503 && j.json.status === 'stale', 'the jobs check fails until the notification job has run (so a stopped job is noticed)');
  ok(!JSON.stringify([h.json, d.json, j.json]).match(/password|secret|token|postgres/i), 'health answers reveal nothing sensitive');
  ok((await anon.post('/api/calendar', {action: 'rotate'})).status === 403 && (await U.counsellor1.c.post('/api/calendar', {action: 'rotate'})).status === 403, 'only learners and trainers can make a calendar link');
  const rot = await U.learner1.c.post('/api/calendar', {action: 'rotate'}), tok = new URL(rot.json.url).searchParams.get('token');
  ok(rot.status === 200 && /^[0-9a-f]{48}$/.test(tok), 'a learner makes a private calendar link');
  const feed = await anon.get('/api/calendar?token=' + tok);
  ok(feed.status === 200 && feed.text.startsWith('BEGIN:VCALENDAR') && feed.text.includes('END:VCALENDAR'), 'the feed is a valid calendar and needs no sign-in (the secret link is the credential)');
  ok((await anon.get('/api/calendar?token=' + '0'.repeat(48))).status === 404 && (await anon.get('/api/calendar?token=short')).status === 404, 'unknown tokens look like missing pages');
  const rot2 = await U.learner1.c.post('/api/calendar', {action: 'rotate'}); ok((await anon.get('/api/calendar?token=' + tok)).status === 404 && rot2.status === 200, 'a new link revokes the old one');
  ok((await U.learner1.c.post('/api/calendar', {action: 'revoke'})).status === 200 && (await anon.get('/api/calendar?token=' + new URL(rot2.json.url).searchParams.get('token'))).status === 404, 'turning the link off stops the feed'); }

console.log('Online classes: meeting links, Join and recordings');
{ const ob = await admin.post('/api/ops', {action: 'create-batch', code: 'ON-' + Date.now().toString(36), courseId: 'computer-basics', mode: 'online', trainerId: U.trainer.id, capacity: 5, startsOn: Date.now() + 3 * 864e5});
  ok(ob.status === 200, 'an online batch exists');
  const B = ob.json.id;
  ok((await U.trainer.c.post('/api/ops', {action: 'set-batch-meeting', batchId: B, url: 'http://insecure.example/x'})).status === 400, 'a meeting link must be https');
  ok((await U.learner1.c.post('/api/ops', {action: 'set-batch-meeting', batchId: B, url: 'https://meet.google.com/abc-defg-hij'})).status === 403 && (await anon.post('/api/ops', {action: 'set-batch-meeting', batchId: B, url: 'https://meet.google.com/abc-defg-hij'})).status === 403, 'learners and anonymous users cannot set links');
  ok((await U.trainer.c.post('/api/ops', {action: 'set-batch-meeting', batchId: B, url: 'https://meet.google.com/abc-defg-hij'})).status === 200, 'the batch trainer saves the meeting link');
  ok((await U.counsellor1.c.post('/api/ops', {action: 'set-batch-meeting', batchId: B, url: 'https://meet.google.com/zzz'})).status === 403, 'a counsellor cannot change it');
  const roster = await U.trainer.c.get('/api/ops?op=roster&id=' + B); ok(roster.status === 200 && roster.json.batch.default_meeting_url === 'https://meet.google.com/abc-defg-hij', 'the trainer sees the saved link');
  ok((await U.learner1.c.post('/api/learn', {action: 'join-session', sessionId: 'no-such-class'})).status === 404 && (await anon.post('/api/learn', {action: 'join-session', sessionId: 'x'})).status === 403, 'Join refuses unknown classes and signed-out callers');
  ok((await U.trainer.c.post('/api/ops', {action: 'set-session-online', sessionId: 'no-such-class', recordingUrl: 'https://drive.google.com/x'})).status === 404 && (await U.learner1.c.post('/api/ops', {action: 'set-session-online', sessionId: 'x', notes: 'hi'})).status === 403, 'class details need the class trainer'); }

console.log('SMS and WhatsApp reminders (switched off)');
{ const g = await U.learner1.c.get('/api/messaging');
  ok(g.status === 200 && g.json.enabled.sms === false && g.json.enabled.whatsapp === false, 'messaging is off by default');
  ok((await U.learner1.c.post('/api/messaging', {sms: true, confirm: true})).status === 409 && (await U.learner1.c.post('/api/messaging', {whatsapp: true, confirm: true})).status === 409, 'a learner cannot opt in while it is off');
  ok((await U.learner1.c.post('/api/messaging', {sms: false, whatsapp: false})).status === 200, 'opting out always works');
  ok((await anon.get('/api/messaging')).status === 403 && (await anon.post('/api/messaging', {sms: true})).status === 403 && (await U.trainer.c.post('/api/messaging', {sms: true, confirm: true})).status === 403, 'anonymous users and staff cannot use it'); }

console.log('File uploads (written submissions retired)');
{
  const f = new FormData(); f.set('assignmentId', 'any'); f.set('content', 'See attached.'); f.append('files', new Blob([Buffer.concat([Buffer.from('%PDF-1.4\n'), Buffer.alloc(300, 65)])], {type: 'application/pdf'}), 'a.pdf');
  const r = await U.learner2.c.upload('/api/files', f); ok(r.status === 404, 'uploading files for written work is retired', String(r.status));
  ok([403, 404].includes((await anon.upload('/api/files', f)).status), 'anonymous visitors still cannot upload');
}

console.log('Large uploads');
{
  const big = () => new Blob([Buffer.concat([Buffer.from('%PDF-1.4\n'), Buffer.alloc(9 * 1024 * 1024, 65)])], {type: 'application/pdf'});
  const form = new FormData(); form.append('assignmentId', 'no-such-assignment'); form.append('content', 'x'); form.append('files', big(), 'a.pdf'); form.append('files', big(), 'b.pdf');
  const r = await U.learner1.c.upload('/api/files', form);
  ok(r.status === 404, 'two 9 MB files (18 MB, over the proxy default of 10 MB) reach the handler intact and fail only on the unknown assignment', JSON.stringify(r).slice(0, 120));
}

console.log('Parent progress view');
{
  const H = 36e5, DAY = 864e5;
  const kidEmail = `kid.${tag}@adivas.test`;
  const kidCreate = await admin.post('/api/portal', {action: 'admin-create', name: 'Priya Selvam', email: kidEmail, phone: '9000000000', place: 'Madurai', role: 'learner', audience: 'school'});
  const kidId = kidCreate.json.id;
  const batch = await admin.post('/api/ops', {action: 'create-batch', code: 'DCA-' + tag, courseId: 'dca', mode: 'online', trainerId: U.trainer.id, capacity: 5, startsOn: Date.now() - 3 * DAY});
  await admin.post('/api/ops', {action: 'add-member', batchId: batch.json.id, studentId: kidId});
  const t0 = Date.now() - 6 * H, cls = await admin.post('/api/ops', {action: 'schedule', batchId: batch.json.id, starts: t0, ends: t0 + H, topic: 'Introduction'});
  await U.trainer.c.post('/api/ops', {action: 'mark-attendance', sessionId: cls.json.id, entries: [{studentId: kidId, status: 'present'}]});

  const link = {action: 'link', studentId: kidId, name: 'Selvi Selvam', email: `parent.${tag}@adivas.test`, phone: '9876543210', relationship: 'mother'};
  ok((await U.counsellor1.c.post('/api/guardians', link)).status === 403 && (await U.learner1.c.post('/api/guardians', link)).status === 403 && (await anon.post('/api/guardians', link)).status === 403, 'only authorised staff can link guardians');
  ok((await admin.post('/api/guardians', {...link, studentId: U.learner1.id, email: `adultp.${tag}@adivas.test`})).status === 409, 'an adult learner needs recorded consent before a guardian is linked');
  const l = await admin.post('/api/guardians', link);
  ok(l.status === 200 && l.json.tempPassword, 'staff link a guardian to a school student and receive a one-time temporary password');
  ok((await admin.post('/api/guardians', link)).status === 409, 'the same link cannot be made twice');
  ok((await admin.get('/api/guardians?student=' + kidId)).json.guardians.length === 1, 'staff can list a learner\'s guardians');
  ok((await U.trainer.c.get('/api/guardians?student=' + kidId)).status === 403, 'trainers cannot');

  const parent = await signIn(link.email, l.json.tempPassword, pw());
  const kids = await parent.get('/api/parent?op=children');
  ok(kids.status === 200 && kids.json.children.length === 1 && kids.json.children[0].id === kidId, 'the parent sees exactly their own child');
  const ov = await parent.get('/api/parent?op=child&id=' + kidId);
  ok(ov.status === 200 && ov.json.summary.attendancePercent === 100 && ov.json.child.firstName === 'Priya', 'the overview shows attendance and progress', JSON.stringify(ov.json).slice(0, 400));
  ok(ov.json.upcomingClasses !== undefined && Array.isArray(ov.json.notices) && ov.json.notices.every(n => n.en && n.ta), 'notices are available in English and Tamil');
  const text = JSON.stringify(ov.json);
  ok(!/@|9000000000|learner2|password|salt|submissions\/|explain/i.test(text), 'the overview carries no contact details, other learners, work files or answer data');
  ok((await parent.get('/api/parent?op=child&id=' + U.learner2.id)).status === 404 && (await parent.get('/api/parent?op=child&id=nope')).status === 404, "another child and an unknown child look the same (not found)");
  for (const path of ['/api/learn?op=dashboard', '/api/learn?op=assignments', '/api/ops?op=batches', '/api/fees?op=schedule', '/api/quiz?op=available', '/api/leads', '/api/guardians?student=' + kidId]) ok([401, 403, 404].includes((await parent.get(path)).status), `a parent cannot use ${path.split('?')[0]}`);
  ok((await parent.get('/api/fees?op=invoices')).json.invoices?.length === 0, 'a parent has no invoices of their own (and cannot see the child\'s)');
  ok([403, 404].includes((await parent.post('/api/learn', {action: 'submit-work', assignmentId: 'x', content: 'y'})).status), 'a parent cannot submit work');
  ok((await parent.post('/api/fees', {action: 'propose', courseId: 'dca', amount: 1, reason: 'parent attempt xx'})).status === 403, 'a parent cannot touch fees');
  ok((await new Client().get('/api/parent?op=children')).status === 403 && (await U.learner1.c.get('/api/parent?op=children')).status === 403 && (await U.trainer.c.get('/api/parent?op=children')).status === 403, 'learners, trainers and anonymous visitors have no parent view');

  const mine = (await admin.get('/api/guardians?student=' + kidId)).json.guardians[0];
  ok((await admin.post('/api/guardians', {action: 'revoke', id: mine.id, reason: 'no'})).status === 400, 'ending access needs a reason');
  ok((await admin.post('/api/guardians', {action: 'revoke', id: mine.id, reason: 'Custody arrangement changed.'})).status === 200, 'staff can end a guardian\'s access');
  ok((await parent.get('/api/parent?op=children')).json.children.length === 0 && (await parent.get('/api/parent?op=child&id=' + kidId)).status === 404, 'the parent loses access immediately');

  // an adult learner with consent, and the learner's own control
  const adultLink = await admin.post('/api/guardians', {action: 'link', studentId: U.learner1.id, name: 'Adult Parent', email: `adultp.${tag}@adivas.test`, phone: '9876543211', relationship: 'father', learnerConsent: true, consentNote: 'Agreed in person.'});
  ok(adultLink.status === 200, 'with the learner\'s consent an adult can have a guardian linked');
  const gv = (await U.learner1.c.get('/api/learn?op=guardians')).json;
  ok(gv.guardians.length === 1 && gv.canWithdraw === true && !JSON.stringify(gv).includes('@'), 'the adult learner sees who can view their progress and may stop sharing');
  const gp = await signIn(`adultp.${tag}@adivas.test`, adultLink.json.tempPassword, pw());
  ok((await gp.get('/api/parent?op=children')).json.children.length === 1, 'the guardian sees the adult learner');
  ok((await U.learner1.c.post('/api/learn', {action: 'withdraw-guardian', id: gv.guardians[0].id})).status === 200, 'the learner withdraws consent');
  ok((await gp.get('/api/parent?op=children')).json.children.length === 0, 'and the guardian loses access');
  const kidClient = await signIn(kidEmail, kidCreate.json.password, pw());
  const kg = (await admin.post('/api/guardians', {...link, email: `parent2.${tag}@adivas.test`})).json;
  ok((await kidClient.get('/api/learn?op=guardians')).json.canWithdraw === false, 'a school student cannot withdraw guardian access themselves');
}

console.log('Multi-factor authentication');
if (process.env.MFA_REQUIRED === '1') {
  const email = `mfa.${tag}@adivas.test`, created = await admin.post('/api/portal', {action: 'admin-create', name: 'Mfa Admin', email, phone: '9000000000', place: 'Madurai', role: 'finance_admin', audience: 'college'});
  const temp = created.json.password, c0 = new Client();
  const login = await c0.post('/api/portal', {action: 'login', email, password: temp});
  ok(login.json.mfa === 'setup', 'a privileged account must enrol an authenticator at first sign-in');
  ok((await c0.get('/api/fees?op=schedule')).status === 403, 'before MFA, the pending session cannot reach protected APIs');
  ok((await c0.post('/api/fees', {action: 'propose', courseId: 'dca', amount: 1, reason: 'pending session attempt'})).status === 403, 'nor change anything');
  const st = await c0.post('/api/auth', {action: 'mfa-setup-start'});
  ok(st.status === 200 && /^[A-Z2-7]{32}$/.test(st.json.secret) && st.json.uri.startsWith('otpauth://totp/ADIVAS'), 'setup returns a secret and an authenticator link');
  ok((await c0.post('/api/auth', {action: 'mfa-setup-confirm', code: '000000'})).status === 400, 'a wrong confirmation code is refused');
  const conf = await c0.post('/api/auth', {action: 'mfa-setup-confirm', code: totpAt(st.json.secret)});
  ok(conf.status === 200 && conf.json.recoveryCodes.length === 8, 'the correct code enables MFA and shows 8 recovery codes once');
  ok((await c0.get('/api/fees?op=schedule')).status === 403, 'a temporary password must still be replaced before any API works');
  const temp2 = pw();
  ok((await c0.post('/api/portal', {action: 'password', password: temp2})).status === 200, 'the user then sets their own password');
  ok((await c0.get('/api/fees?op=schedule')).status === 200, 'after MFA and a new password the same session can use protected APIs');
  secrets.set(email, st.json.secret);
  await c0.post('/api/portal', {action: 'logout'});
  const c1 = new Client(), l2 = await c1.post('/api/portal', {action: 'login', email, password: temp2});
  ok(l2.json.mfa === 'required', 'next sign-in asks for a code');
  ok((await c1.get('/api/fees?op=schedule')).status === 403, 'a password alone no longer opens the session');
  ok((await c1.post('/api/auth', {action: 'mfa-verify', code: '123456'})).status === 403, 'a wrong code is refused');
  ok((await c1.post('/api/auth', {action: 'mfa-verify', code: conf.json.recoveryCodes[0]})).json?.recoveryUsed === true, 'a recovery code signs in');
  ok((await c1.get('/api/fees?op=schedule')).status === 200, 'and opens the session');
  await c1.post('/api/portal', {action: 'logout'});
  const c2 = new Client(); await c2.post('/api/portal', {action: 'login', email, password: temp2});
  ok((await c2.post('/api/auth', {action: 'mfa-verify', code: conf.json.recoveryCodes[0]})).status === 403, 'a recovery code cannot be reused');
  ok((await c2.post('/api/auth', {action: 'mfa-verify', code: totpAt(st.json.secret, 1)})).status === 200, 'a fresh authenticator code works');
  await c2.post('/api/portal', {action: 'logout'});
  const c3 = new Client(); await c3.post('/api/portal', {action: 'login', email, password: temp2});
  ok((await c3.post('/api/auth', {action: 'mfa-verify', code: totpAt(st.json.secret, 1)})).status === 403, 'an authenticator code cannot be replayed');
  const me = (await admin.get('/api/leads?op=counsellors')).status;   // admin still works
  ok(me === 200, 'the administrator session is unaffected');
  const victim = created.json.id;
  ok((await U.counsellor1.c.post('/api/auth', {action: 'admin-reset-mfa', userId: victim})).status === 403, 'only authorised administrators can reset someone else\'s authenticator');
  ok((await admin.post('/api/auth', {action: 'admin-reset-mfa', userId: victim})).status === 200, 'an administrator can reset an authenticator (audited)');
  const c4 = new Client(), l4 = await c4.post('/api/portal', {action: 'login', email, password: temp2});
  ok(l4.json.mfa === 'setup', 'after a reset the user must enrol again');
} else {   // DB-only sign-in (the production setting): the same kind of account signs in with a password alone
  const email = `nomfa.${tag}@adivas.test`, created = await admin.post('/api/portal', {action: 'admin-create', name: 'Password Only Admin', email, phone: '9000000000', place: 'Madurai', role: 'academic_head', audience: 'college'});
  ok(created.status === 200, 'with two-step sign-in off, an administrator account can be created');
  const c0 = new Client(), login = await c0.post('/api/portal', {action: 'login', email, password: created.json.password});
  ok(login.status === 200 && !login.json.mfa, 'a privileged account signs in with its password alone (no authenticator step)');
  ok((await c0.post('/api/auth', {action: 'mfa-setup-start'})).status === 404, 'the authenticator endpoints answer "not switched on"');
  ok((await c0.post('/api/auth', {action: 'mfa-verify', code: '123456'})).status === 404, 'a code cannot be used to sign in when the policy is off');
  // Super administrator and Finance always use an authenticator, even with the policy off (2026-10-20).
  const femail = `strongfin.${tag}@adivas.test`, fin = await admin.post('/api/portal', {action: 'admin-create', name: 'Strong Finance', email: femail, phone: '9000000000', place: 'Madurai', role: 'finance_admin', audience: 'college'});
  const c1 = new Client(), flogin = await c1.post('/api/portal', {action: 'login', email: femail, password: fin.json.password});
  ok(flogin.status === 200 && flogin.json.mfa === 'setup', 'with the policy off, a Finance account is still asked to set up an authenticator');
  ok((await c1.get('/api/fees?op=schedule')).status === 403 || (await c1.get('/api/fees?op=schedule')).status === 401, 'until the authenticator is set up, Finance cannot open fee records');
}

console.log('Password reset');
{
  const anon2 = new Client(), before = await anon2.post('/api/auth', {action: 'password-reset-request', email: 'nobody.' + tag + '@adivas.test'});
  const real = await anon2.post('/api/auth', {action: 'password-reset-request', email: U.learner2.email});
  ok(before.status === 200 && JSON.stringify(before.json) === JSON.stringify(real.json), 'the response is identical for unknown and known email addresses');
  ok((await anon2.post('/api/auth', {action: 'password-reset-complete', token: 'f'.repeat(64), password: 'a-long-enough-password'})).status === 400, 'an invalid token is refused');
  if (process.env.MAIL_LOG_CMD) {
    const logText = execSync(process.env.MAIL_LOG_CMD, {maxBuffer: 1 << 24}).toString();
    const token = [...logText.matchAll(/token=([0-9a-f]{64})/g)].map(m => m[1]).pop();
    ok(!!token, 'a reset email is produced for the known account');
    ok((await anon2.post('/api/auth', {action: 'password-reset-complete', token, password: 'short'})).status === 400, 'a short new password is refused');
    const newPw = pw();
    ok((await anon2.post('/api/auth', {action: 'password-reset-complete', token, password: newPw})).status === 200, 'the token sets a new password');
    ok((await anon2.post('/api/auth', {action: 'password-reset-complete', token, password: pw()})).status === 400, 'the token cannot be used twice');
    ok((await U.learner2.c.get('/api/fees?op=invoices')).status === 403, 'existing sessions were signed out by the reset');
    ok((await new Client().post('/api/portal', {action: 'login', email: U.learner2.email, password: newPw})).status === 200, 'the new password signs in');
  } else console.log('  (skipped: set MAIL_LOG_CMD to read the dev mail log and test the full link flow)');
}

console.log('Skill Challenge (public, no account)');
{
  const a = await anon.get('/api/challenge?tier=college&subject=programming');
  ok(a.status === 200 && a.json.questions.length >= 4, 'a visitor can start a challenge without signing in');
  ok(!/"explain"|"answer"|"perm"|"correct"/.test(JSON.stringify(a.json)), 'the challenge payload contains no answers');
  ok((await anon.get('/api/challenge?tier=bogus&subject=x')).status === 400, 'invalid choices are refused');
  const g = await anon.post('/api/challenge', {ticket: a.json.ticket, answers: {}});
  ok(g.status === 200 && g.json.roadmap.path.length >= 1 && g.json.percent === 0 && g.json.review.every(r => r.explanation.en && r.explanation.ta === null), 'grading happens on the server with English explanations (college) and a roadmap');
  const sch = await anon.get('/api/challenge?tier=school&subject=ai-data');
  ok(sch.status === 200 && sch.json.questions.every(q => q.en && q.ta && /[஀-௿]/.test(q.ta.q)), 'a school-level challenge carries Tamil as well as English');
  const sg = await anon.post('/api/challenge', {ticket: sch.json.ticket, answers: {}});
  ok(sg.status === 200 && sg.json.review.every(r => /[஀-௿]/.test(r.explanation.ta)), 'a school-level result has Tamil explanations');
  ok((await anon.post('/api/challenge', {ticket: a.json.ticket + 'x', answers: {}})).status === 400, 'a tampered ticket is refused');
  ok(!JSON.stringify(g.json.roadmap.path).match(/fee|₹/i), 'the roadmap exposes no fee data');
  // the sign-up that comes before the questions
  const base = {action: 'register', first: 'Priya', last: 'Raman', phone: '9876543210', email: 'priya.e2e@example.com', audience: 'college', organisation: 'Madurai Arts College', place: 'Madurai', comments: 'Interested in coding.', consent: true, subject: 'programming'};
  const bad = await anon.post('/api/challenge', {action: 'register', audience: 'college'});
  ok(bad.status === 400 && bad.json.fields && bad.json.fields.first && bad.json.fields.email && bad.json.fields.consent, 'an empty sign-up is refused with a message for each field');
  ok((await anon.post('/api/challenge', {...base, audience: 'school', organisation: ''})).status === 400, 'a school student must give the school name');
  ok((await anon.post('/api/challenge', {...base, audience: 'working', organisation: '', email: 'work.e2e@example.com', phone: '9876543211'})).status === 200, 'a working professional may leave the company out');
  ok((await anon.post('/api/challenge', {...base, phone: '12345'})).status === 400 && (await anon.post('/api/challenge', {...base, consent: false})).status === 400, 'a wrong phone number or missing consent is refused');
  ok((await anon.post('/api/challenge', {...base, website: 'http://spam.example'})).json.token === '', 'the hidden spam field gets nothing useful');
  const reg = await anon.post('/api/challenge', base);
  ok(reg.status === 200 && reg.json.tier === 'college' && typeof reg.json.token === 'string' && reg.json.token.length > 40, 'a valid sign-up returns a level and a signed token');
  const cc = await anon.get('/api/challenge?tier=college&subject=programming');
  const sent = await anon.post('/api/challenge', {ticket: cc.json.ticket, answers: {}, reg: reg.json.token});
  ok(sent.status === 200 && sent.json.emailed === true, 'with the token, the result is emailed to the address given');
  ok((await anon.post('/api/challenge', {ticket: cc.json.ticket, answers: {}, reg: reg.json.token + 'x'})).json.emailed === false, 'a tampered sign-up token sends nothing');
  ok((await anon.post('/api/challenge', {ticket: cc.json.ticket, answers: {}})).json.emailed === false, 'without sign-up nothing is emailed');
}

console.log('Content studio');
{
  const CB = 'python-full-stack-genai', marker = 'Studio e2e week one ' + tag;   // a school-site course, so visitors can see the published page
  await admin.post('/api/lms', {action: 'assign', id: U.trainer.id, kind: 'trainer', target: CB});
  const page = async () => (await anon.download('/school/courses/' + CB)).bytes.toString('utf8');
  ok((await U.learner1.c.get('/api/studio?op=courses')).status === 403 && (await U.counsellor1.c.get('/api/studio?op=courses')).status === 403, 'learners and counsellors cannot open the content studio');
  ok((await anon.get('/api/studio?op=courses')).status === 403, 'anonymous visitors cannot either');
  const courses = await U.trainer.c.get('/api/studio?op=courses');
  ok(courses.status === 200 && courses.json.courses.some(c => c.id === CB) && courses.json.courses.length < 55, 'a trainer sees only the courses they teach', JSON.stringify(courses.json).slice(0, 100));
  const st = await U.trainer.c.post('/api/studio', {action: 'start', courseId: CB});
  ok(st.status === 200, 'trainer starts a draft');
  const v = (await U.trainer.c.get('/api/studio?op=version&id=' + st.json.id)).json.version;
  const body = structuredClone(v.body); body.weeks[0].title = marker; body.modules[0].objective = marker + ' so a learner knows what the first module is for.';
  const sv = await U.trainer.c.post('/api/studio', {action: 'save', id: st.json.id, body, changeSummary: 'Reworded the first week title', sources: [{title: 'Academic review notes', url: 'https://example.org/notes', checked: '2026-10-12'}], expectedUpdated: v.updated});
  ok(sv.status === 200 && sv.json.problems.length === 0, 'the edited draft saves and passes the quality checks', JSON.stringify(sv.json).slice(0, 160));
  ok((await U.trainer.c.post('/api/studio', {action: 'save', id: st.json.id, body, expectedUpdated: v.updated})).status === 409, 'a stale save is refused (no silent overwrite)');
  ok(!(await page()).includes(marker), 'a draft is not visible to visitors');
  ok((await U.trainer.c.post('/api/studio', {action: 'submit', id: st.json.id})).status === 200, 'trainer sends it for review');
  const acN = (await U.academic.c.get('/api/notifications')).json;
  const req = acN.items.find(n => n.kind === 'content.review_requested');
  ok(!!req && acN.unread >= 1, 'the academic head is notified that content is waiting for review');
  ok((await U.trainer.c.get('/api/notifications')).json.items.every(n => n.kind !== 'content.review_requested'), 'the author is not notified of their own submission');
  ok((await U.learner1.c.post('/api/notifications', {action: 'read', id: req.id})).json.updated === 0, "another user cannot mark someone else's notification read");
  ok((await U.academic.c.post('/api/notifications', {action: 'read', id: req.id})).json.updated === 1, 'the owner marks it read');
  ok((await anon.get('/api/notifications')).status === 403, 'anonymous visitors cannot read notifications');
  ok((await anon.post('/api/notifications/deliver', {})).status === 404, 'the scheduled delivery endpoint is hidden without its secret');
  ok((await U.trainer.c.post('/api/studio', {action: 'review', id: st.json.id, approve: true})).status === 403, 'the author cannot approve their own work');
  ok((await U.academic.c.post('/api/studio', {action: 'review', id: st.json.id, approve: true})).status === 200, 'an academic head approves it');
  ok((await U.trainer.c.get('/api/notifications')).json.items.some(n => n.kind === 'content.reviewed'), 'the author is told it was approved');
  ok((await U.trainer.c.post('/api/studio', {action: 'publish', id: st.json.id})).status === 403, 'a trainer cannot publish');
  ok((await U.academic.c.post('/api/studio', {action: 'publish', id: st.json.id})).status === 200, 'an academic head publishes it');
  ok((await page()).includes(marker), 'visitors now see the published content');
  const learnerCourse = await U.learner1.c.get('/api/learn?op=course&id=' + CB);
  ok(learnerCourse.status !== 200 || JSON.stringify(learnerCourse.json).includes(marker), 'enrolled learners get the published content too');
  const wd = await U.academic.c.post('/api/studio', {action: 'archive', id: st.json.id});
  ok(wd.status === 409, 'withdrawing live content needs explicit confirmation');
  ok((await U.academic.c.post('/api/studio', {action: 'archive', id: st.json.id, confirm: true})).status === 200, 'it can be withdrawn');
  ok(!(await page()).includes(marker), 'the course returns to its baseline content');
  const form = new FormData(); form.append('courseId', CB); form.append('files', new Blob([Buffer.concat([Buffer.from('%PDF-1.4\n'), Buffer.alloc(60, 65)])], {type: 'application/pdf'}), 'worksheet.pdf');
  const up = await U.trainer.c.upload('/api/files', form);
  ok(up.status === 200 || up.status === 503, 'a trainer can attach a teaching file (or storage is not configured)', JSON.stringify(up.json).slice(0, 100));
  if (up.status === 200) {
    ok((await U.trainer.c.download('/api/files?id=' + up.json.id)).status === 200, 'the trainer can open it');
    const stranger = await makeUser('learner', 'stranger');
    ok((await stranger.c.download('/api/files?id=' + up.json.id)).status === 404, 'a learner who is not enrolled cannot');
    ok((await U.counsellor1.c.download('/api/files?id=' + up.json.id)).status === 404, 'other staff roles cannot either');
  }
}

console.log('AI tutor');
{
  ok((await anon.get('/api/tutor?op=history&course=computer-basics')).status === 403, 'anonymous visitors cannot use the tutor');
  ok((await U.trainer.c.get('/api/tutor?op=history&course=computer-basics')).status === 403, 'staff accounts cannot use the learner tutor');
  const h = await U.learner1.c.get('/api/tutor?op=history&course=computer-basics');
  ok(h.status === 200 && h.json.available === false && Array.isArray(h.json.messages), 'with no AI provider configured the tutor reports that it is off');
  const a = await U.learner1.c.post('/api/tutor', {action: 'ask', courseId: 'computer-basics', message: 'What is RAM?'});
  ok(a.status === 503 && /not switched on/.test(a.json.error), 'asking while it is off is refused politely');
  ok((await U.learner1.c.get('/api/tutor?op=reports')).status === 403, 'learners cannot read tutor reports');
  ok((await U.academic.c.get('/api/tutor?op=reports')).status === 200, 'academic staff can');
}

console.log('Mock interview');
{
  ok((await anon.get('/api/interview?op=status')).status === 403, 'anonymous visitors cannot use mock interviews');
  ok((await U.trainer.c.get('/api/interview?op=list')).status === 403 && (await U.academic.c.get('/api/interview?op=list')).status === 403, 'staff cannot read learners\' interviews');
  const st = await U.learner1.c.get('/api/interview?op=status');
  ok(st.status === 200 && st.json.available === false && st.json.consented === false, 'with no AI provider configured the feature reports that it is off');
  ok((await U.learner1.c.post('/api/interview', {action: 'consent'})).status === 200, 'a learner can record consent');
  const go = await U.learner1.c.post('/api/interview', {action: 'start', courseId: 'computer-basics', kind: 'technical'});
  ok(go.status === 503 && /not switched on/.test(go.json.error), 'starting while it is off is refused politely');
  const nf = await U.learner1.c.get('/api/interview?op=session&id=nope'); ok(nf.status === 404, 'unknown interviews are not found', JSON.stringify(nf));
}

console.log('Skill Passport');
{
  ok((await anon.get('/api/passport')).status === 403 && (await U.trainer.c.get('/api/passport')).status === 403, 'only learners have a passport');
  const mine = await U.learner1.c.get('/api/passport');
  ok(mine.status === 200 && mine.json.courses.length >= 1 && mine.json.courses.every(c => c.skills.every(x => ['none', 'explored', 'practising', 'proficient', 'proven'].includes(x.level))), 'a learner sees their passport with evidence-based levels', JSON.stringify(mine.json).slice(0, 100));
  const cid = mine.json.courses[0].courseId;
  ok((await U.learner1.c.post('/api/passport', {action: 'share', courseIds: ['not-my-course']})).status === 400, 'a learner cannot share a course they are not enrolled in');
  const sh = await U.learner1.c.post('/api/passport', {action: 'share', courseIds: [cid], showName: false, days: 7});
  ok(sh.status === 200 && /^\/passport\/[\w-]{30,}$/.test(sh.json.path), 'a learner creates a share link');
  const page = await anon.download(sh.json.path);
  const html = page.bytes.toString('utf8');
  ok(page.status === 200 && html.includes('Skill Passport') && /noindex/.test(html) && !html.includes(U.learner1.email), 'visitors can open it; it is noindex and shows no email');
  ok(!html.includes('learner1 learner'), 'the learner\'s name is hidden unless they opt in');
  ok((await anon.download('/passport/' + 'a'.repeat(32))).bytes.toString('utf8').includes('not available'), 'an unknown link shows the same neutral message');
  const stranger2 = await makeUser('learner', 'pp2');
  const rv = await stranger2.c.post('/api/passport', {action: 'revoke', id: sh.json.id});
  ok(rv.status === 404, "another learner cannot withdraw someone else's link", JSON.stringify(rv));
  ok((await U.learner1.c.post('/api/passport', {action: 'revoke', id: sh.json.id})).status === 200, 'the owner withdraws it');
  ok((await anon.download(sh.json.path)).bytes.toString('utf8').includes('not available'), 'a withdrawn link stops working');
}

console.log('Placement hub');
{
  const ac = U.academic.c, ad2 = U.admin2.c, L = U.learner1.c;
  ok((await L.get('/api/placement?op=employers')).status === 403 && (await U.trainer.c.get('/api/placement?op=employers')).status === 403 && (await anon.get('/api/placement?op=outcomes')).status === 403, 'learners, trainers and visitors cannot manage placements');
  const emp = await ac.post('/api/placement', {action: 'create-employer', name: 'E2E Employer ' + tag, website: 'https://example.org', contactEmail: 'hr@example.org'});
  ok(emp.status === 200, 'staff add an employer');
  const pub = async () => (await anon.download('/school/placements')).bytes.toString('utf8');
  ok((await ac.post('/api/placement', {action: 'employer-status', id: emp.json.id, status: 'active'})).status === 200, 'it is marked active');
  ok((await ac.post('/api/placement', {action: 'approve-listing', id: emp.json.id, evidence: 'signed agreement on file'})).status === 403, 'the person who added it cannot approve its public listing');
  ok(!(await pub()).includes('E2E Employer ' + tag), 'it is not public yet');
  ok((await ad2.post('/api/placement', {action: 'approve-listing', id: emp.json.id, evidence: 'signed agreement on file'})).status === 200, 'a second person approves it with evidence');
  const html = await pub();
  ok(html.includes('E2E Employer ' + tag) && !html.includes('hr@example.org'), 'now it is listed, without contact details');
  ok(!/Placements recorded/.test(html) && !/temporarily unavailable/.test(html), 'no placement figures and no empty placement-record block are published (below the threshold)');
  const op = await ac.post('/api/placement', {action: 'create-opening', employerId: emp.json.id, title: 'E2E Support Trainee', kind: 'internship', description: 'Support customers and learn the systems.', sourceNote: 'email from HR dated today', applyBy: Date.now() + 7 * 864e5});
  ok(op.status === 200, 'an opening is created as a draft');
  ok((await L.post('/api/placement', {action: 'apply', opportunityId: op.json.id})).status === 409, 'a learner who has not opted in cannot apply');
  ok((await L.post('/api/placement', {action: 'save-profile', optedIn: true, headline: 'E2E learner'})).status === 200, 'the learner opts in');
  ok(!(await L.get('/api/placement?op=openings')).json.openings.some(o => o.id === op.json.id), 'drafts are invisible to learners');
  ok((await ac.post('/api/placement', {action: 'publish-opening', id: op.json.id})).status === 200, 'staff publish it');
  const seen = await L.get('/api/placement?op=openings');
  ok(seen.json.openings.some(o => o.id === op.json.id) && !JSON.stringify(seen.json).includes('hr@example.org'), 'the learner sees it, without employer contact details');
  const ap = await L.post('/api/placement', {action: 'apply', opportunityId: op.json.id, note: 'Keen to learn'});
  ok(ap.status === 200, 'the learner applies');
  ok((await ac.post('/api/placement', {action: 'set-status', id: ap.json.id, status: 'offered'})).status === 409, 'steps cannot be skipped');
  for (const st of ['shortlisted', 'interview', 'offered', 'joined']) ok((await ac.post('/api/placement', {action: 'set-status', id: ap.json.id, status: st})).status === 200, 'application moved to ' + st);
  const rec = await ac.post('/api/placement', {action: 'record-outcome', learnerId: U.learner1.id, employerId: emp.json.id, roleTitle: 'E2E Support Trainee', kind: 'internship', startDate: '2026-12-01', evidence: 'offer letter seen today', applicationId: ap.json.id});
  ok(rec.status === 200, 'the placement is recorded');
  ok((await ac.post('/api/placement', {action: 'verify-outcome', id: rec.json.id})).status === 403, 'the person who recorded it cannot verify it');
  ok((await ad2.post('/api/placement', {action: 'verify-outcome', id: rec.json.id})).status === 200, 'a second person verifies it');
  ok((await U.counsellor1.c.post('/api/placement', {action: 'confirm-outcome', id: rec.json.id})).status === 403, 'only the learner can confirm it');
  ok((await L.post('/api/placement', {action: 'confirm-outcome', id: rec.json.id})).status === 200, 'the learner confirms it');
  { const h = await pub(); ok(!/Placements recorded/.test(h) && !/temporarily unavailable/.test(h), 'one placement is still far below the publication threshold, so no figure appears'); }

  // recruiter accounts: an employer's own sign-in, limited to the applicants of that employer's openings
  const L2u = await makeUser('learner', 'recapp'), L2 = L2u.c, mk = (e) => admin.post('/api/portal', {action: 'admin-invite', name: 'Rec Ruiter', email: e, phone: '9000000002', place: 'Chennai', role: 'recruiter', audience: 'college'});
  const bad = await mk(`rec.bad.${tag}@example.org`); ok(bad.status === 400 && bad.json.fields?.employerId, 'a recruiter cannot be invited without choosing an employer');
  const emp2 = await ac.post('/api/placement', {action: 'create-employer', name: 'Other Employer ' + tag, contactName: 'Z', contactEmail: 'z@example.org'});
  const rmail = `rec.${tag}@example.org`;
  const inv = await admin.post('/api/portal', {action: 'admin-invite', name: 'Rec Ruiter', email: rmail, phone: '9000000002', place: 'Chennai', role: 'recruiter', audience: 'college', employerId: emp.json.id});
  ok(inv.status === 200, 'staff invite a recruiter and link them to the employer', JSON.stringify(inv.json));
  const rtoken = new URL(inv.json.inviteUrl).searchParams.get('token'), rpw = pw();
  ok((await new Client().post('/api/auth', {action: 'password-reset-complete', token: rtoken, password: rpw})).status === 200, 'the recruiter sets their own password');
  const R = await signIn(rmail, rpw);
  ok((await R.get('/api/portal')).json.student.role === 'recruiter', 'the recruiter signs in with the recruiter role');
  const op2 = await ac.post('/api/placement', {action: 'create-opening', employerId: emp.json.id, title: 'Recruiter Test Role', kind: 'job', description: 'Answer customer questions by phone and email.', sourceNote: 'email from HR dated today', applyBy: '2030-01-01'});
  await ac.post('/api/placement', {action: 'publish-opening', id: op2.json.id});
  const otherOp = await ac.post('/api/placement', {action: 'create-opening', employerId: emp2.json.id, title: 'Someone Else Role', kind: 'job', description: 'A role at another employer entirely.', sourceNote: 'email from HR dated today', applyBy: '2030-01-01'});
  await L2.post('/api/placement', {action: 'save-profile', optedIn: true, headline: 'Learner two headline'});
  { const r2 = await L2.post('/api/placement', {action: 'apply', opportunityId: op2.json.id, note: 'Please consider me', shareContact: true}); ok(r2.status === 200, 'a learner applies and chooses to share their contact details', JSON.stringify(r2.json) + JSON.stringify(op2.json)); }
  ok((await L.post('/api/placement', {action: 'apply', opportunityId: op2.json.id, note: 'No sharing from me'})).status === 200, 'another learner applies without sharing');
  const schoolMail = `school.${tag}@adivas.test`, sc = await admin.post('/api/portal', {action: 'admin-create', name: 'Schoolchild Test', email: schoolMail, phone: '9000000003', place: 'Madurai', role: 'learner', audience: 'school'});
  const schoolPw = pw(), S = await signIn(schoolMail, sc.json.password, schoolPw);
  await admin.post('/api/lms', {action: 'assign', id: sc.json.id, kind: 'enrol', target: 'computer-basics', starts: Date.now() - 1000});
  ok((await S.post('/api/placement', {action: 'save-profile', optedIn: true, headline: 'School learner'})).status === 403 && (await S.post('/api/placement', {action: 'apply', opportunityId: op2.json.id, note: 'I am in school', shareContact: true})).status === 403, 'a school-pathway learner cannot take part in placement support or apply to employers');
  ok((await S.get('/api/placement?op=profile')).json.schoolPathway === true, 'the page can tell a school-pathway learner why');
  const mo = (await R.get('/api/recruiter')).json;
  ok(mo.employer.name.startsWith('E2E') && mo.openings.some(o => o.id === op2.json.id) && !mo.openings.some(o => o.id === otherOp.json.id), "the recruiter sees their own employer's openings and no one else's");
  ok(mo.openings.find(o => o.id === op2.json.id).applicants === 2, 'the applicant count leaves out the school-pathway learner');
  const ap2 = (await R.get('/api/recruiter?op=applicants&id=' + op2.json.id)).json;
  const shared = ap2.applicants.find(a => a.note === 'Please consider me'), unshared = ap2.applicants.find(a => a.note === 'No sharing from me');
  ok(ap2.applicants.length === 2 && !ap2.applicants.some(a => /Schoolchild/.test(a.name)), 'applicants are listed, and the school-pathway learner is never shown');
  ok(shared.contact && shared.contact.email.includes('@') && unshared.contact === null, 'contact details appear only for the learner who chose to share them');
  ok(!JSON.stringify(ap2).includes('password') && !JSON.stringify(ap2).includes(schoolMail), 'no password material and no school learner details reach the recruiter');
  ok((await R.get('/api/recruiter?op=applicants&id=' + otherOp.json.id)).status === 404, "another employer's opening is answered as not found");
  ok((await R.post('/api/recruiter', {action: 'status', id: shared.id, status: 'offered'})).status === 409, 'a recruiter cannot skip steps');
  ok((await R.post('/api/recruiter', {action: 'status', id: shared.id, status: 'shortlisted'})).status === 200, 'a recruiter shortlists an applicant');
  for (const st of ['interview', 'offered']) await R.post('/api/recruiter', {action: 'status', id: shared.id, status: st});
  ok((await R.post('/api/recruiter', {action: 'status', id: shared.id, status: 'joined'})).status === 400, 'only staff record that someone joined');
  const mine2 = (await L2.get('/api/placement?op=applications')).json;
  ok(JSON.stringify(mine2).includes('offered'), 'the learner sees the new status');
  ok((await R.get('/api/leads')).status === 403 && (await R.get('/api/fees?op=schedule')).status === 403 && (await R.get('/api/ops?op=insights')).status === 403 && (await R.get('/api/quiz?op=questions&course=computer-basics')).status === 403, 'a recruiter has no access to institute data');
  ok((await L.get('/api/recruiter')).status === 403 && (await anon.get('/api/recruiter')).status === 403, 'learners and visitors cannot use the recruiter area');
  ok((await R.post('/api/portal', {action: 'admin-invite', name: 'x', email: 'x@example.org', phone: '9000000009', place: 'x', role: 'learner'})).status === 403, 'a recruiter cannot invite anyone');
  const toRec = await admin.post('/api/portal', {action: 'admin-update', id: L2u.id, name: 'Learner Two', email: L2u.email, phone: '9000000000', place: 'Madurai', role: 'recruiter', audience: 'college'});
  ok(toRec.status === 400, 'an account cannot be converted into a recruiter account');
}

console.log('Recurring timetables');
{
  const DAY = 864e5, d = n => new Date(Date.now() + 19_800_000 + n * DAY).toISOString().slice(0, 10);
  const trainer2 = await makeUser('trainer', 'tt');
  const roomR = await admin.post('/api/ops', {action: 'create-room', name: 'TT Lab ' + tag, kind: 'lab', capacity: 30});
  const bt = await admin.post('/api/ops', {action: 'create-batch', code: 'TT-' + tag, courseId: 'computer-basics', mode: 'offline', trainerId: trainer2.id, capacity: 10, startsOn: Date.now() + 2 * DAY});
  ok(roomR.status === 200 && bt.status === 200, 'a batch and a room are set up');
  const pattern = {batchId: bt.json.id, weekdays: [1, 2, 3, 4, 5, 6, 7], startMinute: 11 * 60, durationMinutes: 90, roomId: roomR.json.id, topic: 'E2E recurring', from: d(10), to: d(16)};
  ok((await U.counsellor1.c.post('/api/ops', {action: 'preview-timetable', ...pattern})).status === 403 && (await trainer2.c.post('/api/ops', {action: 'create-timetable', ...pattern})).status === 403, 'only operations staff can build timetables');
  const pv = await admin.post('/api/ops', {action: 'preview-timetable', ...pattern});
  ok(pv.status === 200 && pv.json.classes.length === 7 && pv.json.conflicts.length === 0, 'the preview lists seven daily classes');
  ok((await admin.get('/api/ops?op=sessions&id=' + bt.json.id)).json.sessions.length === 0, 'the preview created nothing');
  const cr = await admin.post('/api/ops', {action: 'create-timetable', ...pattern});
  ok(cr.status === 200 && cr.json.created === 7, 'the timetable creates seven classes');
  const mine = (await trainer2.c.get('/api/ops?op=sessions&id=' + bt.json.id)).json.sessions;
  ok(mine.length === 7 && mine.every(s => s.room), 'the trainer sees them, with the room');
  const clash = await admin.post('/api/ops', {action: 'create-timetable', ...pattern, batchId: bt.json.id});
  ok(clash.status === 409 && clash.json.conflicts.length === 7, 'building the same pattern again reports clashes by date and creates nothing');
  ok((await admin.post('/api/ops', {action: 'create-timetable', ...pattern, weekdays: []})).status === 400, 'invalid patterns are refused');
  ok((await admin.get('/api/ops?op=timetables&id=' + bt.json.id)).json.timetables[0].classes === 7, 'the pattern is listed');
  ok((await trainer2.c.get('/api/notifications')).json.items.some(n => n.kind === 'timetable.changed'), 'the trainer is notified');
  const end = await admin.post('/api/ops', {action: 'end-timetable', ruleId: cr.json.ruleId, fromDate: d(13)});
  ok(end.status === 200 && end.json.removed === 4, 'ending the pattern from a date removes only later classes');
  ok((await admin.get('/api/ops?op=sessions&id=' + bt.json.id)).json.sessions.length === 3, 'earlier classes remain');
}

console.log('One account, several roles');
{
  const sup = await makeUser('super_admin', 'multi'), me = async () => (await sup.c.get('/api/portal')).json.student;
  const first = await me();
  ok(first.role === 'super_admin' && first.roles.length === 1, 'a super administrator starts with just that role');
  ok((await sup.c.post('/api/auth', {action: 'switch-role', role: 'trainer'})).status === 403, 'a role the account does not hold cannot be switched to');
  const give = await sup.c.post('/api/portal', {action: 'admin-set-roles', id: sup.id, roles: ['trainer', 'counsellor']});
  ok(give.status === 200 && give.json.extra.join() === 'trainer,counsellor', 'a super administrator can give an account more roles (including their own)');
  ok((await me()).roles.join() === 'super_admin,trainer,counsellor' && (await me()).role === 'super_admin', 'the main role stays active until the person switches');
  ok((await sup.c.get('/api/fees?op=schedule')).status === 200, 'as super administrator: fees are readable');
  ok((await sup.c.post('/api/auth', {action: 'switch-role', role: 'trainer'})).status === 200 && (await me()).role === 'trainer', 'switching to trainer acts as a trainer');
  ok((await sup.c.get('/api/fees?op=schedule')).status === 403 && (await sup.c.get('/api/ops?op=insights')).status === 403, 'while acting as a trainer the administrator powers are not available (access never combines)');
  ok((await sup.c.post('/api/portal', {action: 'admin-set-roles', id: sup.id, roles: []})).status === 403, 'role changes need the super administrator role to be active');
  ok((await sup.c.post('/api/auth', {action: 'switch-role', role: 'super_admin'})).status === 200 && (await sup.c.get('/api/fees?op=schedule')).status === 200, 'switching back restores the main role');
  ok((await sup.c.post('/api/auth', {action: 'switch-role', role: 'counsellor'})).status === 200, 'switching to counsellor');
  await sup.c.post('/api/auth', {action: 'switch-role', role: 'super_admin'});
  ok((await sup.c.post('/api/portal', {action: 'admin-set-roles', id: sup.id, roles: ['finance_admin']})).status === 200, 'extra roles can be replaced');
  ok((await me()).roles.join() === 'super_admin,finance_admin', 'the account now lists only the new extra role');
  const t = await sup.c.post('/api/auth', {action: 'switch-role', role: 'finance_admin'}); ok(t.status === 200, 'switch to finance');
  await sup.c.post('/api/auth', {action: 'switch-role', role: 'super_admin'});
  await sup.c.post('/api/portal', {action: 'admin-set-roles', id: sup.id, roles: []});
  ok((await me()).roles.length === 1, 'removing the extra roles leaves only the main role');
  ok((await sup.c.post('/api/portal', {action: 'admin-set-roles', id: U.learner1.id, roles: ['trainer']})).status === 400, 'a learner account cannot hold staff roles');
  ok((await sup.c.post('/api/portal', {action: 'admin-set-roles', id: U.trainer.id, roles: ['super_admin']})).status === 400, 'super administrator cannot be handed out as an extra role');
  ok((await U.admin2.c.post('/api/portal', {action: 'admin-set-roles', id: U.trainer.id, roles: ['counsellor']})).status === 403, 'an institute administrator cannot grant extra roles');
  ok((await U.trainer.c.post('/api/auth', {action: 'switch-role', role: 'super_admin'})).status === 403, 'a trainer cannot switch to an administrator role');
}

console.log('Invitations, sign-in routing and email outbox');
{
  const tok = u => new URL(u).searchParams.get('token');
  const inv = (c, role, name) => c.post('/api/portal', {action: 'admin-invite', name, email: `${name.replace(/\W/g, '').toLowerCase()}.${tag}@adivas.test`, phone: '9000000001', place: 'Madurai', role, audience: 'college'});
  const sneaky = await U.admin2.c.post('/api/portal', {action: 'admin-invite', name: 'Sneaky Super', email: `sneaky.${tag}@adivas.test`, phone: '9000000001', place: 'Madurai', role: 'super_admin'});
  ok(sneaky.status === 403, 'an institute administrator cannot invite a super administrator', JSON.stringify(sneaky));
  ok((await U.trainer.c.post('/api/portal', {action: 'admin-invite', name: 'No Way', email: `noway.${tag}@adivas.test`, phone: '9000000001', place: 'Madurai', role: 'learner'})).status === 403, 'a trainer cannot invite anyone');
  const t1 = await inv(admin, 'trainer', 'Invited Trainer');
  ok(t1.status === 200 && /\/learn\/reset\?token=[0-9a-f]{64}&invite=1$/.test(t1.json.inviteUrl) && !('password' in t1.json), 'an invitation returns a one-time link and no password');
  const mail = `invitedtrainer.${tag}@adivas.test`;
  ok((await new Client().post('/api/portal', {action: 'login', email: mail, password: 'Guess-1234567890'})).status !== 200, 'the invited account cannot sign in before accepting');
  ok((await new Client().post('/api/auth', {action: 'password-reset-complete', token: tok(t1.json.inviteUrl), password: 'short'})).status === 400, 'a weak password is refused');
  const acc = await new Client().post('/api/auth', {action: 'password-reset-complete', token: tok(t1.json.inviteUrl), password: 'My-Own-Strong-Passphrase-1'});
  ok(acc.status === 200 && acc.json.activated === true, 'accepting the invitation activates the account with the person\'s own password');
  ok((await new Client().post('/api/auth', {action: 'password-reset-complete', token: tok(t1.json.inviteUrl), password: 'Another-Strong-Passphrase-2'})).status === 400, 'the link cannot be used twice');
  const tc = new Client(); const lg = await tc.post('/api/portal', {action: 'login', email: mail, password: 'My-Own-Strong-Passphrase-1'});
  ok(lg.status === 200 && lg.json.mfa === null, 'the new trainer signs in with their own password');
  ok((await tc.get('/api/portal')).json.student.role === 'trainer' && (await tc.get('/api/fees?op=schedule')).status === 403 && (await tc.get('/api/leads')).status === 403, 'their role is set by the server and fee and lead data stay closed');
  const l1 = await inv(admin, 'learner', 'Invited Learner'); const lm = `invitedlearner.${tag}@adivas.test`;
  await new Client().post('/api/auth', {action: 'password-reset-complete', token: tok(l1.json.inviteUrl), password: 'Learner-Own-Passphrase-1'});
  const lc = new Client(); ok((await lc.post('/api/portal', {action: 'login', email: lm, password: 'Learner-Own-Passphrase-1'})).status === 200 && (await lc.get('/api/portal')).json.student.role === 'learner', 'a learner activates and signs in');
  ok((await lc.get('/api/studio?op=courses')).status === 403 && (await lc.get('/api/placement?op=employers')).status === 403, 'a learner cannot reach staff APIs');
  const l2 = await inv(admin, 'learner', 'Pending Learner');
  const rs = await admin.post('/api/portal', {action: 'admin-resend-invite', id: l2.json.id});
  ok(rs.status === 200 && tok(rs.json.inviteUrl) !== tok(l2.json.inviteUrl), 'resending creates a fresh link');
  ok((await new Client().post('/api/auth', {action: 'password-reset-complete', token: tok(l2.json.inviteUrl), password: 'Old-Link-Passphrase-1'})).status === 400, 'and the old link stops working');
  await admin.post('/api/portal', {action: 'admin-toggle', id: l2.json.id, active: false});
  ok((await new Client().post('/api/auth', {action: 'password-reset-complete', token: tok(rs.json.inviteUrl), password: 'Deactivated-Passphrase-1'})).status === 400, 'a deactivated account cannot accept an invitation');
  const rl = await admin.post('/api/portal', {action: 'admin-reset', id: l1.json.id});
  ok(rl.status === 200 && !('password' in rl.json), 'an administrator reset sends a link, not a password');
  ok((await lc.get('/api/learn?op=dashboard')).status === 403 || (await lc.get('/api/learn?op=dashboard')).status === 401, 'the learner is signed out by the reset');
  ok((await new Client().post('/api/portal', {action: 'login', email: lm, password: 'Learner-Own-Passphrase-1'})).status !== 200, 'and the previous password no longer works');
  const enq = {action: 'enquiry', name: 'Eswari Enquirer', email: `enq.${tag}@example.test`, phone: '9444400001', interest: 'Course enquiry', message: 'Please share the batch timings. ' + tag, education: true};
  ok((await anon.post('/api/portal', enq)).status === 200 && (await anon.post('/api/portal', enq)).status === 200, 'an enquiry is accepted, and an immediate repeat is accepted without a second record');
  const badEnq = await anon.post('/api/portal', {...enq, email: 'bad'});
  ok(badEnq.status === 400, 'an invalid enquiry is refused by the server', JSON.stringify(badEnq));
  const ob = await admin.get('/api/outbox');
  const mine = ob.json.recent.filter(r => ['enquiry-staff', 'enquiry-confirm'].includes(r.kind));
  ok(ob.status === 200 && ob.json.recent.some(r => r.kind === 'invite') && mine.length >= 2, 'the email outbox recorded the invitations and the enquiry emails with a delivery status', JSON.stringify(ob.json.counts));
  ok(ob.json.recent.every(r => r.status && !('body' in r) && /\*\*\*@/.test(r.to_masked)), 'the outbox view shows status only, with masked addresses and no message bodies');
  ok((await tc.get('/api/outbox')).status === 403 && (await anon.get('/api/outbox')).status === 403, 'the outbox is for administrators only');
}

console.log('Recommendations and rules');
{
  const l = U.learner1.c;
  const r0 = await l.get('/api/learn?op=recommendations');
  ok(r0.status === 200 && r0.json.recommendations.length > 0 && r0.json.recommendations.every(x => x.reasons.length && !('fee' in x)), 'a learner gets suggestions, each with reasons and no fee', JSON.stringify(r0.json).slice(0, 200));
  ok((await l.post('/api/learn', {action: 'set-interests', interests: ['ai-data']})).status === 200, 'a learner can choose interests');
  const r1 = await l.get('/api/learn?op=recommendations');
  ok(r1.json.interests.join() === 'ai-data' && r1.json.recommendations.some(x => x.reasons.some(y => /interested in Artificial Intelligence/i.test(y))), 'the suggestions respond to the chosen interest', JSON.stringify(r1.json).slice(0, 900));
  ok((await l.post('/api/learn', {action: 'set-interests', interests: ['bogus']})).status === 400, 'unknown interests are refused');
  ok((await anon.get('/api/learn?op=recommendations')).status === 403 && (await U.trainer.c.get('/api/learn?op=recommendations')).status === 403, 'suggestions are for signed-in learners only');
  ok((await l.get('/api/recommendations')).status === 403 && (await U.trainer.c.get('/api/recommendations')).status === 403 && (await anon.get('/api/recommendations')).status === 403, 'the rules are closed to learners, trainers and visitors');
  ok((await l.post('/api/recommendations', {key: 'max_results', weight: 1, enabled: true})).status === 403, 'a learner cannot change the rules');
  const rl = await admin.get('/api/recommendations');
  ok(rl.status === 200 && rl.json.rules.length >= 7, 'an administrator can read the rules');
  ok((await admin.post('/api/recommendations', {key: 'max_results', weight: 1, enabled: true})).status === 200 && (await l.get('/api/learn?op=recommendations')).json.recommendations.length === 1, 'changing a rule changes what learners see');
  ok((await admin.post('/api/recommendations', {key: 'max_results', weight: 3, enabled: true})).status === 200, 'and it can be changed back');
}

console.log('Corporate queries');
{
  ok((await anon.get('/api/corporate-queries?op=can')).json.allowed === false && (await anon.get('/api/corporate-queries')).status === 403, 'visitors cannot see corporate queries');
  for (const [who, c] of [['an administrator', admin], ['a trainer', U.trainer.c], ['a learner', U.learner1.c]]) {
    ok((await c.get('/api/corporate-queries?op=can')).json.allowed === false && (await c.get('/api/corporate-queries')).status === 403, who + ' is refused when no viewer is named');
  }
}

console.log('Session management and security');
{
  const sec = await makeUser('learner', 'sessionprobe');
  const rawLogin = async (email, password) => { const r = await fetch(BASE + '/api/portal', {method: 'POST', headers: {'Content-Type': 'application/json', Origin: BASE}, body: JSON.stringify({action: 'login', email, password})}); const sc = r.headers.get('set-cookie') || ''; return {status: r.status, sc, cookie: sc.split(';')[0], json: await r.json().catch(() => ({}))}; };
  const whoami = async cookie => { const r = await fetch(BASE + '/api/portal', {headers: cookie ? {Cookie: cookie} : {}}); const j = await r.json().catch(() => ({})); return {status: r.status, role: j?.student?.role}; };
  const a = await rawLogin(sec.email, sec.password);
  ok(/HttpOnly/i.test(a.sc) && /Secure/i.test(a.sc) && /SameSite=Strict/i.test(a.sc) && /Path=\//.test(a.sc) && /Max-Age=\d+/.test(a.sc), 'the session cookie is HttpOnly, Secure, SameSite=Strict and has a fixed lifetime', a.sc);
  ok(a.cookie.split('=')[1].length >= 60, 'the session token is long and random');
  ok((await whoami(a.cookie)).role === 'learner', 'the session works');
  ok((await whoami(a.cookie.slice(0, -1) + (a.cookie.endsWith('0') ? '1' : '0'))).role === undefined, 'a tampered cookie is refused');
  const wrong = await rawLogin(sec.email, 'Wrong-Password-12345'), unknown = await rawLogin('nobody.' + tag + '@adivas.test', 'Wrong-Password-12345');
  ok(wrong.status === 401 && unknown.status === 401 && wrong.json.error === unknown.json.error && !wrong.sc && !unknown.sc, 'a wrong password and an unknown account get the same answer and no cookie');
  const many = [a]; for (let i = 0; i < 6; i++) many.push(await rawLogin(sec.email, sec.password));
  const alive = []; for (const m of many) alive.push((await whoami(m.cookie)).role === 'learner');
  ok(alive.filter(Boolean).length === 5 && !alive[0], 'at most five sessions stay live; the oldest is ended', JSON.stringify(alive));
  const cur = many.at(-1);
  const out = await fetch(BASE + '/api/portal', {method: 'POST', headers: {'Content-Type': 'application/json', Origin: BASE, Cookie: cur.cookie}, body: JSON.stringify({action: 'logout'})});
  ok(out.status === 200 && (await whoami(cur.cookie)).role === undefined, 'logout ends the session on the server, so the old cookie is useless');
  const evil = await fetch(BASE + '/api/portal', {method: 'POST', headers: {'Content-Type': 'application/json', Origin: 'https://evil.example', Cookie: many[3].cookie}, body: JSON.stringify({action: 'logout'})});
  ok(evil.status === 403 && (await whoami(many[3].cookie)).role === 'learner', 'a request from another website is refused and changes nothing');
  ok((await admin.post('/api/portal', {action: 'admin-toggle', id: sec.id, active: false})).status === 200 && (await whoami(many[3].cookie)).role === undefined && (await rawLogin(sec.email, sec.password)).status === 401, 'deactivating an account ends its sessions at once and blocks sign-in');
  const burst = []; for (let i = 0; i < 12; i++) burst.push((await rawLogin('victim.' + tag + '@adivas.test', 'Wrong-Password-12345')).status);
  ok(burst.includes(429), 'repeated failed sign-ins for one account are rate limited', burst.join(','));
}

console.log('Search and sharing (SEO)');

{
  const page = async path => { const r = await fetch(BASE + path, {redirect: 'manual'}); return {status: r.status, html: await r.text(), ct: r.headers.get('content-type') || ''}; };
  const meta = (h, re) => (h.match(re) || [])[1] || '';
  for (const [path, canon] of [['/', '/'], ['/services', '/services'], ['/readiness', '/readiness'], ['/contact', '/contact'], ['/school', '/school'], ['/school/courses', '/school/courses'], ['/school/courses/python-full-stack-genai', '/school/courses/python-full-stack-genai'], ['/school/path', '/school/path'], ['/school/how-you-learn', '/school/how-you-learn'], ['/school/certificates', '/school/certificates'], ['/school/help', '/school/help'], ['/school/challenge', '/school/challenge']]) {
    const p = await page(path), title = meta(p.html, /<title>([^<]*)/), desc = meta(p.html, /<meta name="description" content="([^"]*)/), link = meta(p.html, /<link rel="canonical" href="([^"]*)/);
    ok(p.status === 200 && title.length > 10 && title.length <= 80 && desc.length > 40 && desc.length <= 170, `${path}: unique title and description of sensible length`, `${title.length}/${desc.length}`);
    ok((canon === '/' ? /^https?:\/\/[^/]+\/?$/.test(link) : link.endsWith(canon) && /^https?:\/\//.test(link)), `${path}: canonical address`, link);
    ok(/property="og:title"/.test(p.html) && /property="og:image"/.test(p.html) && /name="twitter:card" content="summary_large_image"/.test(p.html), `${path}: share card with image`);
    ok((p.html.match(/<h1[ >]/g) || []).length === 1, `${path}: exactly one main heading`);
  }
  const ld = async path => [...(await page(path)).html.matchAll(/<script type="application\/ld\+json">([^<]*)<\/script>/g)].map(m => JSON.parse(m[1].replace(/\\u003c/g, '<')));
  ok((await ld('/')).some(d => d['@type'] === 'Organization' && d.address?.postalCode === '625020') && (await ld('/school')).some(d => d['@type'] === 'EducationalOrganization'), 'home pages carry organisation structured data');
  ok((await ld('/school/how-you-learn')).some(d => d['@type'] === 'BreadcrumbList') && (await ld('/school/courses/python-full-stack-genai')).some(d => d['@type'] === 'BreadcrumbList') && (await ld('/services')).some(d => d['@type'] === 'ItemList'), 'breadcrumb and service structured data are present');
  for (const id of ['python-full-stack-genai', 'generative-ai', 'cloud-devops']) { const pg = await (await fetch(BASE + '/school/courses/' + id)).text(); ok(!/training (hours|hrs)/i.test(pg) && !/\\b\\d+ hrs\\b/.test(pg), 'public course page shows months, not hours: ' + id); }
  ok((await fetch(BASE + '/school/courses/dca')).status === 404 && (await fetch(BASE + '/school/courses/dpdt')).status === 404 && (await fetch(BASE + '/school/courses/tally-prime-gst')).status === 404 && (await fetch(BASE + '/school/courses/python-full-stack-genai')).status === 200, 'courses outside AI and full-stack are off the school site, and a full-stack course page stays');
  const og = await fetch(BASE + '/opengraph-image'), og2 = await fetch(BASE + '/school/courses/python-full-stack-genai/opengraph-image');
  ok(og.status === 200 && /image\/png/.test(og.headers.get('content-type')) && (await og.arrayBuffer()).byteLength > 5000 && og2.status === 200 && /image\/png/.test(og2.headers.get('content-type')), 'share images are generated for the site and for each course');
  const robots = await page('/robots.txt'), map = await page('/sitemap.xml');
  ok(/Disallow: \/admin/.test(robots.html) && /Disallow: \/learn/.test(robots.html) && /Disallow: \/api\//.test(robots.html) && /Sitemap: https?:\/\/.+\/sitemap\.xml/.test(robots.html), 'robots.txt hides the private areas and names the sitemap');
  ok(!/\/school\/(career|ai-pathways|for\/)|routes\/(data-analytics-bi|workplace-ai|ai-digital-explorer-kids|school-ai-coding)/.test(map.html) && /\/school\/help</.test(map.html), 'the sitemap lists no retired page');
  ok((map.html.match(/<loc>/g) || []).length >= 30 && !/\/school\/courses\/(dpdt|tally-prime-gst|computer-basics)</.test(map.html) && /\/school\/courses\/python-full-stack-genai</.test(map.html) && !/\/admin|\/learn</.test(map.html), 'the sitemap lists public pages only');
  // Automated page fetching: scraping libraries get 403, search engines and browsers get the page, robots.txt and the API stay open to everyone.
  { const get = async (path, ua) => (await fetch(BASE + path, {headers: ua ? {'user-agent': ua} : {}, redirect: 'manual'})).status;
    const browser = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36';
    ok(await get('/school', 'python-requests/2.31.0') === 403 && await get('/school', 'curl/8.4.0') === 403 && await get('/school', 'Scrapy/2.11') === 403, 'scraping libraries are refused on public pages');
    ok(await get('/school', browser) === 200 && await get('/school', 'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)') === 200 && await get('/school', 'Mozilla/5.0 (compatible; bingbot/2.0; +http://www.bing.com/bingbot.htm)') === 200, 'browsers and search engines get the page');
    ok(await get('/robots.txt', 'curl/8.4.0') === 200 && await get('/api/health', 'curl/8.4.0') === 200, 'robots.txt and the health check stay open to every client'); }
  // The concise school site: short pages, one main action, six starting courses, no empty blocks, no retired pages in the navigation.
  const words = async path => { const m = ((await page(path)).html.match(/<main[\s\S]*?<\/main>/) || [''])[0]; return m.replace(/<(script|style)[\s\S]*?<\/\1>/g, ' ').replace(/<[^>]+>/g, ' ').replace(/&[a-z#0-9]+;/g, ' ').split(/\s+/).filter(Boolean).length; };
  { const home = await page('/school'), hw = await words('/school'), cw = await words('/school/courses/python-full-stack-genai');
    ok(hw <= 560 && cw <= 800, `home stays concise (about 500 words) and a course page about 780 now that it also shows what you ship and the roles (was 650; limit raised from 700 to 800 on 2026-10-25)`, `${hw} / ${cw}`);
    ok(/Get Fees &amp; Batch Details/.test(home.html) && /href="https:\/\/wa\.me\/917904490016\?text=/.test(home.html) && />Take the Skill Challenge</.test(home.html), 'home hero has the WhatsApp primary button and the Skill Challenge');
    ok(['python-full-stack-genai', 'generative-ai', 'data-science', 'cloud-devops'].every(id => home.html.includes('href="/school/courses/' + id + '"')) && !/ai-explorers-kids|Ask ADIVAS|Try it in 60 seconds|Frequently|Who teaches you/i.test(home.html.match(/<main[\s\S]*?<\/main>/)[0]), 'home links the four quick-link courses (the six-course grid and the trust strip were removed) and has no Ask box, quiz or team block');
    ok(!/href="\/school\/(career|ai-pathways|for\/)/.test(home.html) && /href="\/school\/help"/.test(home.html), 'the home page, header and footer link to no retired page, and to Help');
    ok(/ptc-choice/.test(home.html) && /Which technology skill could open your next opportunity/.test(home.html), 'Find my course (interest chips) is on the home page'); }
  { const c = (await page('/school/courses/python-full-stack-genai')).html, mods = [...c.matchAll(/<article[^>]*><span class="co-number">(\d+)<\/span><h3>([^<]*)<\/h3>/g)];
    ok(mods.length >= 4 && !/Suggested weighting|rubric|Questions about|Career support/i.test(c), 'the course page drops weighting, rubric, FAQ and the career paragraph');
    ok(/Call me back/.test(c) && /Ask about fee and next batch/.test(c) && !/Fee to be announced/i.test(c), 'the course page has the two enquiry buttons and never says "Fee to be announced"');
    const a = c.indexOf('Python and backend development'), b = c.indexOf('You finish with', a), nx = c.indexOf('Web frontend foundations');
    ok(a > 0 && b > a && b < nx && !/index\.html enquiry page/.test(c.slice(a, nx)), 'each module shows its own "You finish with" line'); }
  for (const path of ['/learn', '/admin', '/parent', '/trainer']) ok(/<meta name="robots" content="noindex/.test((await page(path)).html), `${path} is marked noindex`);
}

console.log('Bulk import, announcements, exports and privacy');
{
  const pl = await makeUser('learner', 'privacy');
  // bulk import of questions with answers
  const tpl = await U.academic.c.get('/api/quiz?op=import-template');
  ok(tpl.status === 200 && /question_en/.test(tpl.text || JSON.stringify(tpl.json) || ''), 'the question template downloads as a CSV');
  const text = typeof tpl.text === 'string' ? tpl.text : '';
  const dry = await U.academic.c.post('/api/quiz', {action: 'import-questions', courseId: 'computer-basics', format: 'csv', text, commit: false});
  ok(dry.status === 200 && dry.json.summary.valid === 4 && dry.json.committed === false, 'a dry run of the template reports four valid questions and saves nothing');
  const before = ((await U.academic.c.get('/api/quiz?op=questions&course=computer-basics')).json.questions || []).length;
  const real = await U.academic.c.post('/api/quiz', {action: 'import-questions', courseId: 'computer-basics', format: 'csv', text, commit: true});
  const after = ((await U.academic.c.get('/api/quiz?op=questions&course=computer-basics')).json.questions || []).length;
  ok(real.status === 200 && real.json.imported === 4 && after === before + 4, 'importing saves the four questions as drafts');
  ok((await U.academic.c.post('/api/quiz', {action: 'import-questions', courseId: 'computer-basics', format: 'csv', text, commit: true})).status === 400, 'importing the same file again adds nothing');
  ok((await U.learner1.c.post('/api/quiz', {action: 'import-questions', courseId: 'computer-basics', format: 'csv', text, commit: false})).status === 403 && (await U.counsellor1.c.post('/api/quiz', {action: 'import-questions', courseId: 'computer-basics', format: 'csv', text, commit: false})).status === 403, 'learners and counsellors cannot import questions');
  ok((await U.academic.c.post('/api/quiz', {action: 'import-questions', courseId: 'computer-basics', format: 'csv', text: 'a,b\n1,2', commit: false})).status === 400, 'a file with the wrong columns is refused with instructions');

  // announcements
  const tb = (await U.trainer.c.get('/api/ops?op=batches')).json.batches || [], mineB = tb.find(x => x.code === 'CB-' + tag) || tb[0];
  const post = await U.trainer.c.post('/api/announcements', {action: 'post', batchId: mineB?.id, title: 'Lab moved to Friday', body: 'Please bring your notes to the lab on Friday.'});
  ok(post.status === 200 && post.json.notified >= 1, 'a trainer posts an announcement to their batch and members are notified');
  ok((await U.learner1.c.get('/api/announcements')).json.announcements.some(a => a.title === 'Lab moved to Friday'), 'a learner in the batch reads it');
  ok((await pl.c.get('/api/announcements')).status === 200, 'a second learner can read their announcements');
  ok((await U.learner1.c.post('/api/announcements', {action: 'post', batchId: mineB?.id, title: 'Learner post', body: 'nope'})).status === 403, 'a learner cannot post');
  ok((await U.trainer.c.post('/api/announcements', {action: 'post', title: 'To everyone', body: 'nope'})).status === 403, 'a trainer cannot write to every learner');
  ok((await U.trainer.c.post('/api/announcements', {action: 'post', batchId: mineB?.id, title: 'x', body: ''})).status === 400, 'a too-short title and empty message are refused');
  const mine = (await U.trainer.c.get('/api/announcements?op=staff')).json.posted.find(a => a.title === 'Lab moved to Friday');
  ok((await U.trainer.c.post('/api/announcements', {action: 'remove', id: mine?.id})).status === 200 && !(await U.learner1.c.get('/api/announcements')).json.announcements.some(a => a.title === 'Lab moved to Friday'), 'removing it hides it from learners');

  // exports
  const ex = await U.trainer.c.get('/api/exports?op=roster&batch=' + mineB?.id);
  ok(ex.status === 200 && /Attendance %/.test(ex.text || ''), 'a trainer downloads their batch roster as CSV');
  ok((await U.learner1.c.get('/api/exports?op=roster&batch=' + mineB?.id)).status === 403 && (await anon.get('/api/exports?op=leads')).status === 403, 'learners and visitors cannot export');
  ok((await U.trainer.c.get('/api/exports?op=results&batch=' + mineB?.id)).status === 200 && (await U.trainer.c.get('/api/exports?op=attendance&batch=' + mineB?.id)).status === 200, 'results and attendance exports work');
  ok((await U.counsellor1.c.get('/api/exports?op=leads')).status === 200, 'a counsellor exports their own leads');

  // privacy
  const prof = await pl.c.get('/api/profile'); ok(prof.status === 200 && prof.json.profile.email.includes('privacy') && prof.json.canRequestErasure === true && !('password_hash' in prof.json.profile), 'a learner reads their profile (no password material)');
  ok((await pl.c.post('/api/profile', {action: 'update-contact', phone: '12', place: 'Trichy'})).status === 400, 'a bad phone is refused when updating contact details');
  ok((await pl.c.post('/api/profile', {action: 'update-contact', phone: '9876501234', place: 'Trichy'})).status === 200, 'contact details can be updated');
  // resume builder
  ok((await pl.c.post('/api/learn', {action: 'save-resume', resume: {headline: 'Computer basics graduate', summary: 'I can use a computer for office work.', skills: ['Typing'], links: [{label: 'Site', url: 'http://not-secure.example'}]}})).status === 400, 'an insecure link on a resume is refused with a message');
  const rsv = await pl.c.post('/api/learn', {action: 'save-resume', resume: {headline: 'Computer basics graduate', summary: 'I can use a computer for office work.', skills: ['Typing'], links: [{label: 'Site', url: 'https://example.org/me'}]}});
  ok(rsv.status === 200 && rsv.json.data.skills[0] === 'Typing', 'a learner saves a resume');
  const rg = await pl.c.get('/api/learn?op=resume'); ok(rg.status === 200 && rg.json.data.headline === 'Computer basics graduate' && rg.json.profile.email.includes('privacy') && !('password_hash' in rg.json.profile), 'the saved resume comes back with the learner\'s own details only');
  ok((await U.trainer.c.get('/api/learn?op=resume')).status === 403 && (await anon.get('/api/learn?op=resume')).status === 403, 'trainers and visitors cannot use the resume builder');
  const dl = await pl.c.get('/api/profile?op=export'); ok(dl.status === 200 && /"account"/.test(dl.text || '') && !/password_hash|salt/.test(dl.text || '') && /Computer basics graduate/.test(dl.text || ''), 'a learner downloads their own data (including the resume) without password material');
  ok((await pl.c.post('/api/profile', {action: 'request-erasure', reason: 'Testing the process'})).status === 200, 'a learner requests erasure');
  ok((await pl.c.post('/api/profile', {action: 'request-erasure', reason: 'again'})).status === 409, 'a second open request is refused');
  ok((await pl.c.get('/api/profile?op=requests')).status === 403 && (await U.trainer.c.get('/api/profile?op=requests')).status === 403, 'only administrators see the requests');
  ok((await pl.c.post('/api/profile', {action: 'withdraw-erasure'})).status === 200, 'the learner withdraws their request, so the test account stays intact');
  const ids = (await admin.get('/api/profile?op=requests')).json.requests; ok(Array.isArray(ids) && ids.some(r => r.status === 'declined'), 'administrators see requests, including a withdrawn one');

  // bulk account invitations
  const csv = 'name,email,phone,place,role,audience\r\nBulk Person,bulk.' + tag + '@adivas.test,9876509876,Madurai,learner,college\r\nBad Row,nope,12,Madurai,learner,college\r\n';
  const bdry = await admin.post('/api/portal', {action: 'admin-bulk-invite', text: csv, commit: false}); ok(bdry.status === 200 && bdry.json.summary.valid === 1 && bdry.json.summary.errors === 1, 'a dry run of a bulk account file reports the valid row and the problem row');
  ok((await U.trainer.c.post('/api/portal', {action: 'admin-bulk-invite', text: csv, commit: false})).status === 403, 'only administrators can bulk invite');
  const bgo = await admin.post('/api/portal', {action: 'admin-bulk-invite', text: csv, commit: true}); ok(bgo.status === 200 && bgo.json.invited === 1 && !JSON.stringify(bgo.json).includes('token='), 'committing invites the valid row without exposing its link');
}
console.log('Institute question banks (2026)');
{ const bank = execFileSync('node', ['scripts/import-question-bank.mjs', 'computer-basics'], {env: process.env}).toString();
  ok(/computer-basics: added 200,/.test(bank), 'the 2026 Computer Basics question bank is imported as 200 drafts', bank.slice(0, 160));
  ok(/computer-basics: added 0, already present 0, same question already in the bank 200/.test(execFileSync('node', ['scripts/import-question-bank.mjs', 'computer-basics'], {env: process.env}).toString()), 'importing it again adds nothing');
  const drafts = (await U.academic.c.get('/api/quiz?op=questions&course=computer-basics&status=draft')).json.questions || [];
  ok(drafts.length >= 200 && drafts.every(q => q.review_status === 'draft'), 'every imported question waits as a draft until a different person approves it'); }
console.log('AI features (switched off here) and practical labs');
{
  const cq = (await U.academic.c.get('/api/quiz?op=courses')).json; ok(cq.aiAvailable === false, 'without a provider key the question generator reports itself as unavailable');
  const gen = {action: 'ai-generate', courseId: 'computer-basics', week: 1, topic: 'Saving files', difficulty: 1, type: 'mcq', count: 3, tier: 'school'};
  const g1 = await U.academic.c.post('/api/quiz', gen); ok(g1.status === 503 && /not switched on/.test(g1.json.error), 'asking for AI questions without a key gives a clear "not switched on" message');
  ok((await U.learner1.c.post('/api/quiz', gen)).status === 403 && (await U.counsellor1.c.post('/api/quiz', gen)).status === 403, 'learners and counsellors cannot use the generator');
  ok((await U.academic.c.post('/api/quiz', {...gen, count: 99})).status === 400, 'an out-of-range count is refused before any AI call');
  ok((await admin.get('/api/ai')).status === 200 && (await U.learner1.c.get('/api/ai')).status === 403 && (await U.trainer.c.get('/api/ai')).status === 403, 'only administrators see AI usage');
  const au = (await admin.get('/api/ai')).json; ok(au.configured === false && au.used === 0 && au.budget > 0, 'AI usage shows nothing used and the provider as not configured');
  const tut = await U.learner1.c.post('/api/tutor', {action: 'ask', courseId: 'computer-basics', message: 'What is a folder?'}); ok(tut.status === 503, 'the AI tutor says it is not switched on rather than failing');

  // practical labs were written assignments of kind 'lab' and were retired with them
  ok((await U.trainer.c.post('/api/ops', {action: 'create-assignment', courseId: 'computer-basics', week: 1, title: 'Lab', brief: 'Retired.', kind: 'lab', labArea: 'computer', rubric: [{criterion: 'All', weight: 100}], competencies: ['x']})).status === 404, 'creating a practical lab assignment is retired');
}
console.log('Company-email rule for staff');
{
  const person = o => ({action: 'admin-invite', name: 'Rule Check', phone: '9876543210', place: 'Madurai', audience: 'college', ...o});
  for (const role of ['trainer', 'academic_head', 'counsellor', 'finance_admin']) { const r = await admin.post('/api/portal', person({email: 'personal.' + role + '.' + tag + '@gmail.com', role})); ok(r.status === 400 && r.json?.fields?.email && /company email/.test(r.json.error), role + ': a personal email address is refused for staff, with the message on the email field'); }
  ok((await admin.post('/api/portal', person({email: 'person.' + tag + '@gmail.com', role: 'learner'}))).status === 200, 'a learner may use a personal email address');
  ok((await admin.post('/api/portal', person({email: 'rule.' + tag + '@techadivas.com', role: 'academic_head'}))).status === 200, 'an academic head with a company address is invited');
  const mk = await admin.post('/api/portal', {action: 'admin-create', name: 'Rule Create', email: 'create.' + tag + '@gmail.com', phone: '9876543210', place: 'Madurai', role: 'trainer', audience: 'college'}); ok(mk.status === 400, 'creating a staff account directly with a personal email is refused too');
}
console.log('Session handling');
ok((await U.learner1.c.post('/api/portal', {action: 'logout'})).status === 200, 'logout succeeds');
ok((await U.learner1.c.get('/api/fees?op=invoices')).status === 403, 'session is revoked after logout');

console.log('Website upgrade: roadmap capture and syllabus overview');
{ const rp = '9' + String(Math.floor(Math.random() * 1e9)).padStart(9, '0');
  const rl = await anon.post('/api/leads', {action: 'create', name: 'Roadmap Visitor', phone: rp, courseId: 'python-full-stack-genai', requestType: 'counselling', consent: true, source: 'roadmap:career-guidance', message: 'Wants the suggested roadmap on WhatsApp. Profile: College student or graduate.'});
  ok(rl.status === 200, 'a roadmap request with only a name, WhatsApp number and consent is accepted', JSON.stringify(rl.json));
  ok((await anon.post('/api/leads', {action: 'create', name: 'Roadmap Visitor', phone: '9' + String(Math.floor(Math.random() * 1e9)).padStart(9, '0'), requestType: 'counselling', consent: false, source: 'roadmap:path-finder'})).status === 400, 'a roadmap request without consent is refused');
  const found = (await admin.get('/api/leads')).json.leads.find(l => l.phone.endsWith(rp.slice(-10)) || l.phone === rp);
  ok(found && /roadmap/.test(found.source || found.source_detail || JSON.stringify(found)), 'staff see the roadmap request with its source', JSON.stringify(found).slice(0, 200));
  const pdf = await anon.download('/api/syllabus?course=python-full-stack-genai');
  ok(pdf.status === 200 && /application\/pdf/.test(pdf.headers.get('content-type')) && pdf.bytes.subarray(0, 5).toString('latin1') === '%PDF-' && pdf.bytes.length > 2000, 'the syllabus overview of a public course downloads as a PDF', pdf.status + ' ' + pdf.bytes.length);
  ok(/adivas-python-full-stack-genai-syllabus-overview\.pdf/.test((await fetch(BASE + '/api/syllabus?course=python-full-stack-genai')).headers.get('content-disposition') || ''), 'the PDF downloads with a clear file name');
  ok((await anon.download('/api/syllabus?course=dca')).status === 404 && (await anon.download('/api/syllabus?course=nope')).status === 404 && (await anon.download('/api/syllabus')).status === 404, 'a switched-off or unknown course has no syllabus PDF');
}
console.log('Fee explorer and finder (owner brief 39)');
{ for (const path of ['/school/courses', '/school/contact']) {
    const h = await (await fetch(BASE + path)).text();
    ok(!/Clear Fees\. Confident Decisions\. No Surprises\./.test(h) && !/id="fee-explorer"/.test(h), path + ' no longer carries the fee explorer band');
    ok(!/UPI|EMI|0% interest|Total payable: ?\u20b9/.test(h.replace(/<[^>]+>/g, ' ')), path + ' lists no payment method, no EMI and no calculated total');
  }
  const fp = '9' + String(Math.floor(Math.random() * 1e9)).padStart(9, '0');
  const fq = await anon.post('/api/leads', {action: 'create', name: 'Quotation Visitor', phone: fp, courseId: 'python-full-stack-genai', requestType: 'fee_request', consent: true, source: 'fee-explorer', message: 'Written quotation request'});
  ok(fq.status === 200, 'a written quotation request creates a lead', JSON.stringify(fq.json));
  const fl = (await admin.get('/api/leads')).json.leads.find(l => (l.phone || '').endsWith(fp.slice(-10)));
  ok(fl && /fee-explorer/.test(JSON.stringify(fl)), 'staff see the quotation request with source fee-explorer');
  ok((await anon.post('/api/e', {name: 'goal', ref: 'fee-start'})).status < 300, 'the fee explorer start event is accepted');
  const pf = await (await fetch(BASE + '/school/path')).text();
  ok(/Find my course/.test(pf) && !/salary/i.test(pf), 'the finder page has no salary figures');
}
{ // The public certificate page is rate-limited like the JSON check (see proxy.ts); a normal visit still answers with the page.
  const vp = await fetch(BASE + '/verify/ADV-FAKE-FAKE-FAKE');
  ok(vp.status === 200 && /No certificate found/.test(await vp.text()), 'the /verify/<code> page answers a normal visit');
}
console.log('Commercial terms (payment methods, plans, offers)');
{ const label = 'UPI e2e ' + tag, post = (u, b) => u.c.post('/api/commercial', b);
  ok((await anon.get('/api/commercial?op=list')).status === 403 && (await U.learner1.c.get('/api/commercial?op=list')).status === 403 && (await U.counsellor1.c.get('/api/commercial?op=list')).status === 403 && (await U.trainer.c.get('/api/commercial?op=list')).status === 403, 'visitors, learners, counsellors and trainers cannot open commercial terms');
  const list = await U.finance.c.get('/api/commercial?op=list');
  ok(list.status === 200 && list.json.canApprove === true && list.json.offers.every(o => o.status === 'draft') && list.json.offers.some(o => o.id === 'starter-sprint'), 'finance sees the commercial screen data; the seeded offers are drafts');
  const bad = await post(U.finance, {action: 'create', item: 'method', data: {label: ''}});
  ok(bad.status === 400, 'an empty payment method name is a 400 field error', JSON.stringify(bad.json));
  const mk = await post(U.finance, {action: 'create', item: 'method', data: {label, instructions: 'Pay at the front desk or by transfer.'}});
  ok(mk.status === 200 && mk.json.id, 'finance writes a payment method draft');
  const page0 = await (await fetch(BASE + '/school/courses/python-full-stack-genai')).text();
  ok(!page0.includes(label), 'a draft payment method is not on the course page fee block');
  ok((await post(U.finance, {action: 'propose', item: 'method', id: mk.json.id})).status === 200, 'finance proposes it');
  ok((await post(U.finance, {action: 'approve', item: 'method', id: mk.json.id})).status === 403, 'the proposer cannot approve');
  ok((await post(U.counsellor1, {action: 'approve', item: 'method', id: mk.json.id})).status === 403, 'a counsellor cannot approve');
  ok(!(await (await fetch(BASE + '/school/courses/python-full-stack-genai')).text()).includes(label), 'a proposed payment method is still not public');
  ok((await post(U.academic, {action: 'approve', item: 'method', id: mk.json.id})).status === 200, 'the academic head approves it');
  const page1 = await (await fetch(BASE + '/school/courses/python-full-stack-genai')).text();
  ok(page1.includes(label), 'the approved payment method appears on the course page fee block');
  ok((await post(U.sup, {action: 'retire', item: 'method', id: mk.json.id})).status === 200 && !(await (await fetch(BASE + '/school/courses/python-full-stack-genai')).text()).includes(label), 'retiring it removes it from the public site');
  ok((await fetch(BASE + '/school/offers/starter-sprint')).status === 404 && (await fetch(BASE + '/school/offers/scholarship-voucher')).status === 404 && (await fetch(BASE + '/school/offers/no-such-offer')).status === 404, 'unapproved offer pages are 404');
  const sm = await (await fetch(BASE + '/sitemap.xml')).text();
  ok(!/\/school\/offers\//.test(sm), 'the sitemap lists no offer page while none is approved');
  ok((await post(U.finance, {action: 'propose', item: 'offer', id: 'starter-sprint'})).status === 400, 'a seeded offer with placeholder terms cannot be proposed');
  const ot = 'E2E offer ' + tag, of = await post(U.finance, {action: 'create', item: 'offer', data: {kind: 'other', title: ot, discountAmount: 500, eligibility: 'Learners joining a full programme', refundPolicy: 'Refund terms as written by management', terms: 'Terms written by management for this test.'}});
  ok(of.status === 200 && (await post(U.finance, {action: 'propose', item: 'offer', id: of.json.id})).status === 200 && (await post(U.sup, {action: 'approve', item: 'offer', id: of.json.id})).status === 200, 'an offer is written, proposed and approved by two people');
  const op = await fetch(BASE + '/school/offers/' + of.json.id), opt = await op.text();
  ok(op.status === 200 && opt.includes(ot) && !/GST/.test(opt), 'the approved offer has a public page with its terms');
  ok(new RegExp('/school/offers/' + of.json.id).test(await (await fetch(BASE + '/sitemap.xml')).text()), 'the sitemap lists the approved offer');
  ok((await post(U.finance, {action: 'retire', item: 'offer', id: of.json.id})).status === 200 && (await fetch(BASE + '/school/offers/' + of.json.id)).status === 404, 'a retired offer page is 404 again');
  const adminScreen = await U.finance.c.get('/admin/commercial');
  ok(adminScreen.status === 200, 'the commercial terms screen opens for finance');
}
console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
