// School and TCPS are separate sites: enquiries are tagged and checked per site, TCPS mail never says ADIVAS, and batches of hidden courses are never public.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync, existsSync} from 'node:fs';
import {loadLib} from './load-ts.mjs';
import {newDb} from './pg-adapter.mjs';

const load = await loadLib(['rbac', 'mailer', 'site', 'outbox', 'enquiry', 'notifications', 'verify', 'validate', 'invalid', 'leads', 'ops', 'sites', 'taxonomy']);
const L = await load('leads'), O = await load('ops'), T = await load('taxonomy');
const {db, pg} = await newDb();
const tcpsId = [...T.PUBLIC_HIDDEN][0], schoolId = T.publicCourses[0].id;
for (const id of [tcpsId, schoolId]) await pg.query("INSERT INTO courses(id,title,category,summary,duration,fee,weeks,active) VALUES($1,$2,'x','x','1',0,24,1) ON CONFLICT DO NOTHING", [id, 'Title of ' + id]);
const base = (n, extra = {}) => ({name: 'Person ' + String.fromCharCode(64 + n), phone: '9' + String(700000000 + n), email: `p${n}@example.test`, consent: true, requestType: 'fee_request', source: 'x', ...extra});
const row = async n => (await pg.query('SELECT * FROM leads WHERE name=$1', ['Person ' + String.fromCharCode(64 + n)])).rows[0];
const mails = async () => (await pg.query('SELECT kind,subject,body FROM email_outbox ORDER BY created')).rows;

test('migration 059 adds a nullable leads.site column', async () => {
  const c = (await pg.query("SELECT is_nullable FROM information_schema.columns WHERE table_name='leads' AND column_name='site'")).rows[0];
  assert.equal(c.is_nullable, 'YES');
  assert.ok(existsSync('gcp/migrations/059_lead_site.sql'));
});

test('a TCPS enquiry is tagged tcps and its emails never say ADIVAS', async () => {
  await L.createLead(db, base(1, {courseId: tcpsId}), {site: 'tcps'});
  assert.equal((await row(1)).site, 'tcps');
  const m = (await mails()).filter(x => /^lead-/.test(x.kind));
  assert.ok(m.length >= 2);
  for (const x of m) assert.ok(!/ADIVAS/.test(x.subject + x.body), x.subject);
  assert.ok(m.some(x => /TCPS/.test(x.subject)));
});

test('a school enquiry is tagged school and keeps the ADIVAS mails', async () => {
  await L.createLead(db, base(2, {courseId: schoolId}), {site: 'school'});
  assert.equal((await row(2)).site, 'school');
  assert.ok((await mails()).some(x => /ADIVAS/.test(x.subject)));
});

test('a site only takes enquiries about its own courses (no course is fine)', async () => {
  await assert.rejects(() => L.createLead(db, base(3, {courseId: schoolId}), {site: 'tcps'}), /Unknown course/);
  await assert.rejects(() => L.createLead(db, base(4, {courseId: tcpsId}), {site: 'school'}), /Unknown course/);
  await L.createLead(db, base(5), {site: 'tcps'}); await L.createLead(db, base(6), {site: 'school'});
  assert.equal((await row(5)).site, 'tcps');
  assert.equal((await row(3)), undefined);
});

test('the site comes from the server surface and cannot be set by the visitor', async () => {
  const keep = process.env.APP_SURFACE; process.env.APP_SURFACE = 'tcps';
  try { await L.createLead(db, {...base(7, {courseId: tcpsId}), site: 'school'}); } finally { if (keep === undefined) delete process.env.APP_SURFACE; else process.env.APP_SURFACE = keep; }
  assert.equal((await row(7)).site, 'tcps');
});

test('open batches on the public site list public courses only; staff-facing queries are unchanged', async () => {
  const now = Date.now();
  await pg.query("INSERT INTO batches(id,code,course_id,mode,capacity,starts_on,created,status) VALUES('bt1','T-1',$1,'offline',20,$2,$2,'open'),('bs1','S-1',$3,'offline',20,$2,$2,'open')", [tcpsId, now + 86_400_000, schoolId]);
  const open = await O.openBatches(db, 10, now);
  assert.deepEqual(open.map(b => b.course_id), [schoolId]);
  const staff = await O.openBatchesFor(db, [tcpsId, schoolId], now);
  assert.equal(staff.length, 2, 'the staff/route query still sees both');
});

test('the deploy export copies the live proxy and config; there are no second copies to drift', () => {
  const exp = readFileSync('gcp/export.mjs', 'utf8');
  assert.match(exp, /cp\('proxy\.ts'/); assert.match(exp, /cp\('next\.config\.mjs'/);
  assert.ok(!existsSync('gcp/proxy.ts.in') && !existsSync('gcp/next.config.mjs'));
});

test('TCPS page sources show no placeholder note, no school link and no ADIVAS wording', async () => {
  const {readdirSync, statSync} = await import('node:fs');
  const files = []; const walk = d => { for (const f of readdirSync(d)) { const p = d + '/' + f; statSync(p).isDirectory() ? walk(p) : /\.tsx?$/.test(f) && files.push(p); } }; walk('app/tcps');
  assert.ok(files.length >= 6);
  for (const f of files) {
    const code = readFileSync(f, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '').replace(/\s\/\/ .*$/gm, '');   // comments may name them; rendered code may not
    assert.ok(!/placeholder|must be reviewed/i.test(code), f + ' prints placeholder wording');
    assert.ok(!/\/school|\/learn|ADIVAS/.test(code), f + ' mentions the school site');
  }
});
