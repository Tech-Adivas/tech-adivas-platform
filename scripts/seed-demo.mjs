// Creates one demo account per role (plus sample data) in a LOCAL running app, then writes the logins to .local/test-credentials.md.
//   BASE=http://localhost:3112 ADMIN_EMAIL=... ADMIN_PASSWORD=... node scripts/seed-demo.mjs
// Local development only: refuses to run against anything that is not localhost. Never run it against the live site.
import {createHash, randomBytes} from 'node:crypto';
import pg from 'pg';
import {mkdirSync, writeFileSync} from 'node:fs';
import {loadLib} from '../tests/load-ts.mjs';

const BASE = process.env.BASE || 'http://localhost:3112';
if (!/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(BASE)) { console.error('Refusing to seed a non-local address:', BASE); process.exit(1); }
const loaded = await loadLib(['rbac', 'passwords', 'mfa']), mfa = await loaded('mfa'), pwlib = await loaded('passwords');
const totp = (secret, off = 0) => mfa.hotp(mfa.base32Decode(secret), mfa.timeStep(Date.now()) + off);
const DAY = 864e5, H = 36e5;

class Client {
  jar = '';
  async req(method, path, body) {
    const r = await fetch(BASE + path, {method, redirect: 'manual', headers: {'Content-Type': 'application/json', Origin: BASE, ...(this.jar ? {Cookie: this.jar} : {})}, body: body ? JSON.stringify(body) : undefined});
    const sc = r.headers.get('set-cookie'); if (sc) { const v = sc.split(';')[0]; this.jar = v.endsWith('=') ? '' : v; }
    let json = null; try { json = await r.json(); } catch {}
    return {status: r.status, json};
  }
  get = p => this.req('GET', p); post = (p, b) => this.req('POST', p, b);
}
const must = (r, what) => { if (r.status !== 200) throw new Error(`${what} failed (${r.status}): ${JSON.stringify(r.json)}`); return r; };
// DEMO_PASSWORD (optional) gives every demo account the same password so it is easy to type; otherwise each gets a random one.
// Super administrator and Finance accounts need 12+ characters (lib/passwords.ts), so they get a longer demo password.
const pw = (role = '') => { const base = process.env.DEMO_PASSWORD || randomBytes(9).toString('hex') + 'Aa1!'; return ['super_admin', 'finance_admin'].includes(role) && base.length < 12 + 8 ? base + '#Secure26' : base; };

// Signs in; enrols an authenticator when asked (privileged roles). Returns the client and the authenticator secret, if any.
async function signIn(email, password, tryNew) {
  const c = new Client();
  let r = await c.post('/api/portal', {action: 'login', email, password});
  if (r.status !== 200 && tryNew) { r = await c.post('/api/portal', {action: 'login', email, password: tryNew}); }
  if (r.status !== 200) throw new Error(`login failed for ${email}: ${JSON.stringify(r.json)}`);
  let secret = null;
  if (r.json.mfa === 'setup') {
    const st = must(await c.post('/api/auth', {action: 'mfa-setup-start'}), 'mfa start');
    must(await c.post('/api/auth', {action: 'mfa-setup-confirm', code: totp(st.json.secret)}), 'mfa confirm'); secret = st.json.secret;
  } else if (r.json.mfa === 'required') throw new Error(`${email} already has an authenticator; start from a fresh local database (npm run demo)`);
  return {c, secret, mustChange: r.json.mustChange};
}

// 1. administrator
const adminPw = process.env.ADMIN_NEW_PASSWORD || process.env.ADMIN_PASSWORD;
const a = await signIn(process.env.ADMIN_EMAIL, process.env.ADMIN_PASSWORD, process.env.ADMIN_NEW_PASSWORD);
const admin = a.c; const adminSecret = a.secret;
const adminFinal = pw();
await admin.post('/api/portal', {action: 'password', password: adminFinal});
must(await admin.post('/api/lms', {action: 'seed-catalogue'}), 'seed catalogue');

const accounts = [{key: 'admin', role: 'admin (legacy administrator)', name: 'Owner Admin', email: process.env.ADMIN_EMAIL, password: adminFinal, secret: adminSecret, where: '/admin'}];
async function make(key, role, label, name, email, where, audience = 'college') {
  const created = must(await admin.post('/api/portal', {action: 'admin-create', name, email, phone: '9000000000', place: 'Madurai', role, audience}), 'create ' + key);
  const s = await signIn(email, created.json.password);
  const finalPw = pw(role); must(await s.c.post('/api/portal', {action: 'password', password: finalPw}), 'set password ' + key);
  accounts.push({key, role: label, name, email, password: finalPw, secret: s.secret, where});
  return {id: created.json.id, c: s.c};
}
const superAdmin = await make('super', 'super_admin', 'Super administrator', 'Sunil Super', 'super@adivas.test', '/admin');
const inst = await make('institute', 'institute_admin', 'Institute administrator', 'Indira Institute', 'institute@adivas.test', '/admin');
const academic = await make('academic', 'academic_head', 'Academic head', 'Anitha Academic', 'academic@adivas.test', '/admin/studio');
const finance = await make('finance', 'finance_admin', 'Finance administrator', 'Farook Finance', 'finance@adivas.test', '/admin/fees');
const counsellor = await make('counsellor', 'counsellor', 'Counsellor', 'Charumathi Counsellor', 'counsellor@adivas.test', '/admin/leads');
const trainer = await make('trainer', 'trainer', 'Trainer', 'Karthik Trainer', 'trainer@adivas.test', '/trainer');
const meena = await make('learner', 'learner', 'Learner (college, active course)', 'Meena Learner', 'learner@adivas.test', '/learn/home');
const arun = await make('learner2', 'learner', 'Second learner', 'Arun Learner', 'learner2@adivas.test', '/learn/home');
const kid = await make('school', 'learner', 'School-level learner', 'Kavya School', 'school@adivas.test', '/learn/home', 'school');

// 2. sample data
const room = must(await admin.post('/api/ops', {action: 'create-room', name: 'Lab 1', kind: 'lab', capacity: 20}), 'room').json.id;
const batch = must(await admin.post('/api/ops', {action: 'create-batch', code: 'CB-MORNING', courseId: 'computer-basics', mode: 'offline', trainerId: trainer.id, capacity: 20, startsOn: Date.now() - 9 * DAY}), 'batch').json.id;
for (const l of [meena, arun, kid]) await admin.post('/api/ops', {action: 'add-member', batchId: batch, studentId: l.id});
const past = Date.now() - 2 * H;
const s1 = must(await admin.post('/api/ops', {action: 'schedule', batchId: batch, starts: past, ends: past + 2 * H, roomId: room, topic: 'Folders and backups'}), 'session').json.id;
await admin.post('/api/ops', {action: 'schedule', batchId: batch, starts: Date.now() + DAY, ends: Date.now() + DAY + 2 * H, roomId: room, topic: 'Safe browsing and email'});
await trainer.c.post('/api/ops', {action: 'mark-attendance', sessionId: s1, entries: [{studentId: meena.id, status: 'present'}, {studentId: arun.id, status: 'absent'}, {studentId: kid.id, status: 'present'}]});
await meena.c.post('/api/learn', {action: 'mark-week', courseId: 'computer-basics', week: 1});
// an admissions lead for the counsellor, and a fee proposal for the administrator to approve
await new Client().post('/api/leads', {name: 'Prospect Parent', phone: '9444400000', email: 'prospect@example.test', audience: 'school', courseId: 'computer-basics', message: 'Please call about the weekend batch.', consent: true, source: 'demo', kind: 'callback'});
const leads = (await admin.get('/api/leads')).json.leads || []; if (leads[0]) await admin.post('/api/leads', {action: 'assign', id: leads[0].id, counsellorId: counsellor.id});
await finance.c.post('/api/fees', {action: 'propose', courseId: 'computer-basics', amount: 3600, reason: 'Demo proposal for the approval workflow'});
// guardian link for the parent account
const g = await admin.post('/api/guardians', {action: 'link', studentId: meena.id, name: 'Lakshmi Parent', email: 'parent@adivas.test', phone: '9876500000', relationship: 'mother', learnerConsent: true, consentNote: 'Agreed in person (demo)'});
if (g.status === 200) {
  const p = await signIn('parent@adivas.test', g.json.tempPassword); const pp = pw(); must(await p.c.post('/api/portal', {action: 'password', password: pp}), 'parent password');
  accounts.push({key: 'parent', role: 'parent (linked to Meena Learner)', name: 'Lakshmi Parent', email: 'parent@adivas.test', password: pp, secret: null, where: '/parent'});
}
// placements: an employer, a published opening for the learners
const emp = await academic.c.post('/api/placement', {action: 'create-employer', name: 'Demo Employer Pvt Ltd', website: 'https://example.org'});
if (emp.status === 200) {
  await academic.c.post('/api/placement', {action: 'employer-status', id: emp.json.id, status: 'active'});
  const op = await academic.c.post('/api/placement', {action: 'create-opening', employerId: emp.json.id, title: 'Junior Support Trainee (demo opening)', kind: 'internship', location: 'Madurai', description: 'A demonstration opening to try the placement workflow. It is not a real job.', sourceNote: 'Demo data created locally', applyBy: Date.now() + 20 * DAY});
  if (op.status === 200) await academic.c.post('/api/placement', {action: 'publish-opening', id: op.json.id});
  // a recruiter for that employer, and one application from Meena (who shares her contact details)
  const rinv = await admin.post('/api/portal', {action: 'admin-invite', name: 'Ravi Recruiter', email: 'recruiter@adivas.test', phone: '9000000044', place: 'Chennai', role: 'recruiter', audience: 'college', employerId: emp.json.id});
  if (rinv.status === 200) {
    const rpw = pw(); await new Client().post('/api/auth', {action: 'password-reset-complete', token: new URL(rinv.json.inviteUrl).searchParams.get('token'), password: rpw});
    accounts.push({key: 'recruiter', role: 'Recruiter (Demo Employer)', name: 'Ravi Recruiter', email: 'recruiter@adivas.test', password: rpw, secret: null, where: '/recruiter'});
    if (op.status === 200) { await meena.c.post('/api/placement', {action: 'save-profile', optedIn: true, headline: 'Computer basics learner, good with Excel'}); await meena.c.post('/api/placement', {action: 'apply', opportunityId: op.json.id, note: 'I would love to learn on the job.', shareContact: true}); }
  }
}

// 2b. Records behind pages that need an id, so the UI checks can open them (scripts/audit-plan.mjs): a certificate, a passport share link and a
//     content draft. Each is optional; a failure only means that page is checked in its not-found state.
const demoLinks = {};
try { const c = await admin.post('/api/certs', {action: 'issue', studentId: meena.id, courseId: 'computer-basics', overrideReason: 'Demo certificate for the local test site'});
  if (c.status === 200 && (c.json.code || c.json.verifyCode)) demoLinks.verify = '/verify/' + (c.json.code || c.json.verifyCode); else console.log('demo certificate not issued:', c.json?.error || c.status); } catch (e) { console.log('demo certificate:', e.message); }
try { const sh = await meena.c.post('/api/passport', {action: 'share', courseIds: ['computer-basics'], showName: true, days: 30});
  if (sh.status === 200 && sh.json.path) demoLinks.passport = sh.json.path; else console.log('demo passport link not created:', sh.json?.error || sh.status); } catch (e) { console.log('demo passport link:', e.message); }
try { const d = await academic.c.post('/api/studio', {action: 'start', courseId: 'computer-basics'});
  const id = d.json?.id || d.json?.version?.id; if (d.status === 200 && id) demoLinks.preview = '/admin/studio/preview?id=' + id; else console.log('demo content draft not started:', d.json?.error || d.status); } catch (e) { console.log('demo content draft:', e.message); }

// 3. Stable logins for manual testing (LOCAL database only): the same password for every demo account and a fixed authenticator secret per
//    account, so a login or an authenticator entry made once keeps working every time the demo is restarted. Never applies to a non-local database.
const FIXED_PASSWORD = process.env.DEMO_PASSWORD || 'adivas@123';
if (/^(127\.0\.0\.1|localhost)$/.test(process.env.PGHOST || '') && process.env.NODE_ENV !== 'production') {
  const pool = new pg.Pool({host: process.env.PGHOST, port: Number(process.env.PGPORT) || 5432, user: process.env.PGUSER, password: process.env.PGPASSWORD, database: process.env.PGDATABASE, max: 1});
  const key = mfa.keyFromEnv();
  for (const x of accounts) {
    // Super administrator and Finance need 12+ characters (lib/passwords.ts), so they get a longer fixed demo password.
    const fixedPw = /^(Super administrator|Finance)/.test(x.role) || ['super', 'finance'].includes(x.key) ? FIXED_PASSWORD + '#Secure26' : FIXED_PASSWORD;
    const salt = pwlib.randomToken(16), hash = await pwlib.passwordHash(fixedPw, salt, pwlib.PASSWORD_ITERATIONS);
    const r = await pool.query('UPDATE students SET password_hash=$1,salt=$2,hash_iterations=$3,must_change=0 WHERE lower(email)=lower($4)', [hash, salt, pwlib.PASSWORD_ITERATIONS, x.email]);
    if (r.rowCount !== 1) throw new Error('could not set the demo password for ' + x.email);
    x.password = fixedPw;
    if (x.secret) {
      const fixed = createHash('sha256').update('adivas-demo-authenticator:' + x.email.toLowerCase()).digest().subarray(0, 20);
      await pool.query('UPDATE mfa_secrets SET secret_enc=$1,last_step=0 WHERE user_id=(SELECT id FROM students WHERE lower(email)=lower($2))', [mfa.encryptSecret(fixed, key), x.email]);
      x.secret = mfa.base32Encode(fixed);
    }
  }
  await pool.end();
  console.log('Demo accounts use the fixed local password and fixed authenticator secrets (local database only).');
} else console.log('Not a local database: demo accounts keep their generated passwords.');

// 4. write the credentials file (local only; the .local folder is git-ignored)
mkdirSync('.local', {recursive: true});
const rows = accounts.map(x => `| ${x.role} | ${x.name} | \`${x.email}\` | \`${x.password}\` | ${x.secret ? `\`${x.secret}\`` : 'not required'} | ${BASE}${x.where} |`);
const md = `# ADIVAS local test accounts

Created ${new Date().toISOString()} for **${BASE}** (local development only; these do not exist on the live site).
Sign in at **${BASE}/learn** (all roles use the same sign-in page).

${accounts.some(x => x.secret) ? 'Staff accounts must enter a 6-digit authenticator code. Get the current code with `npm run totp -- <email>` (or add the secret below to any authenticator app).' : 'Two-step sign-in is switched off: every account signs in with email and password only. (To try it: MFA_REQUIRED=1 npm run demo.)'}

| Role | Name | Email | Password | Authenticator secret | Lands on |
|---|---|---|---|---|---|
${rows.join('\n')}
`;
writeFileSync('.local/test-credentials.md', md);
writeFileSync('.local/test-credentials.json', JSON.stringify({base: BASE, links: demoLinks, accounts: accounts.map(({email, password, secret, role}) => ({email, password, secret, role}))}, null, 2));
console.log(`Created ${accounts.length} demo accounts. Credentials written to .local/test-credentials.md`);
