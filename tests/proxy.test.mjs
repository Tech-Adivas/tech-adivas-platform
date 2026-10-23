// The proxy decides, per website (APP_SURFACE), which addresses answer. Compiled from proxy.ts and called with real NextRequests.
import test from 'node:test';
import assert from 'node:assert/strict';
import ts from 'typescript';
import {readFileSync, writeFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {loadLib} from './load-ts.mjs';

const load = await loadLib(['catalogue', 'taxonomy', 'sites', 'network']);
const T = await load('taxonomy'), S = await load('sites');
const nextServer = pathToFileURL(createRequire(import.meta.url).resolve('next/server.js')).href;
const out = ts.transpileModule(readFileSync('proxy.ts', 'utf8'), {compilerOptions: {module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022}}).outputText
  .replace("from 'next/server'", `from '${nextServer}'`).replace("from './lib/taxonomy'", "from './taxonomy.mjs'").replace("from './lib/network'", "from './network.mjs'");
writeFileSync(join(load.dir, 'proxy.mjs'), out);
const {proxy, verifyPageGate} = await load('proxy');
const {NextRequest} = await import(nextServer);

const HOST = 'https://tcps.example.test';
const run = (surface, path, {method = 'GET', env = {}} = {}) => {
  const keep = {...process.env};
  for (const k of ['APP_SURFACE', 'CANONICAL_URL', 'EDUCATION_URL', 'ENGINEERING_URL']) delete process.env[k];
  if (surface) process.env.APP_SURFACE = surface;
  Object.assign(process.env, env);
  try { return proxy(new NextRequest(HOST + path, {method})); } finally { for (const k of ['APP_SURFACE', 'CANONICAL_URL', 'EDUCATION_URL', 'ENGINEERING_URL']) { if (keep[k] === undefined) delete process.env[k]; else process.env[k] = keep[k]; } }
};
const status = (r) => r.status;
const rewritten = (r) => r.headers.get('x-middleware-rewrite');
const location = (r) => r.headers.get('location');
const passes = (r) => r.headers.get('x-middleware-next') === '1';

test('TCPS: the home page is a rewrite of "/", and "/tcps" redirects permanently to "/"', () => {
  assert.match(rewritten(run('tcps', '/')), /\/tcps$/);
  const r = run('tcps', '/tcps'); assert.equal(status(r), 308); assert.equal(new URL(location(r)).pathname, '/');
  const c = run('tcps', '/tcps', {env: {CANONICAL_URL: 'https://tcps.techadivas.com'}}); assert.equal(location(c), 'https://tcps.techadivas.com/');
});

test('TCPS: its own pages, sitemap, robots, share card, health check and the enquiry form answer', () => {
  for (const p of ['/tcps/courses', '/tcps/courses/dca', '/tcps/contact', '/tcps/privacy', '/sitemap.xml', '/robots.txt', '/opengraph-image']) assert.ok(passes(run('tcps', p)), p);
  assert.ok(passes(run('tcps', '/api/leads', {method: 'POST'})));
  assert.ok(passes(run('tcps', '/api/health')));
  for (const p of ['/icon.png', '/apple-icon.png']) assert.match(rewritten(run('tcps', p)), /\/tcps\/icon$/, p);   // its own icon, never the ADIVAS one
});

test('TCPS: nothing else answers (school, learner, admin, staff and visit-counting APIs)', () => {
  for (const p of ['/school', '/school/courses', '/learn', '/learn/course/dca', '/admin', '/admin/leads', '/verify/abc', '/api/lms', '/api/commercial', '/api/verify', '/api/e', '/api/ask', '/services', '/contact', '/privacy']) assert.equal(status(run('tcps', p, {method: 'POST'})), 404, p);
  for (const p of ['/school', '/learn', '/admin']) assert.equal(status(run('tcps', p)), 404, p);
});

test('TCPS: the leads API is open to POST only, never to reading or listing', () => {
  assert.equal(status(run('tcps', '/api/leads')), 404);
  assert.equal(status(run('tcps', '/api/leads', {method: 'PUT'})), 404);
  assert.equal(status(run('tcps', '/api/health', {method: 'POST'})), 404);
});

test('education and engineering never answer /tcps', () => {
  for (const surface of ['education', 'engineering']) for (const p of ['/tcps', '/tcps/courses', '/tcps/courses/dca']) assert.equal(status(run(surface, p)), 404, surface + ' ' + p);
});

test('school: every address of a hidden course redirects permanently to the course list; public and unknown ids do not', () => {
  const hidden = [...T.PUBLIC_HIDDEN][0], pub = T.publicCourses[0].id;
  for (const suffix of ['', '/curriculum', '/syllabus.pdf', '/opengraph-image']) {
    const r = run('education', `/school/courses/${hidden}${suffix}`);
    assert.equal(status(r), 308, hidden + suffix); assert.equal(new URL(location(r)).pathname, '/school/courses');
  }
  assert.ok(passes(run('education', `/school/courses/${pub}`)));
  assert.ok(passes(run('education', `/school/courses/${pub}/curriculum`)));
  assert.ok(passes(run('education', '/school/courses/no-such-course')), 'unknown ids reach the page, which answers 404');
  assert.ok(passes(run('education', '/school/courses')));
  assert.ok(passes(run(undefined, `/school/courses/${hidden}`)), 'a server with no fixed surface is unchanged');
});

test('school: retired pages redirect permanently to the closest live page, and live pages are untouched', () => {
  const to = (path) => { const r = run('education', path); assert.equal(status(r), 308, path); const u = new URL(location(r)); return u.pathname + u.search; };
  assert.equal(to('/school/career'), '/school/path');
  assert.equal(to('/school/ai-pathways'), '/school/courses?group=ai');
  for (const [slug, tier] of [['college', 'college'], ['career', 'college'], ['work', 'professional'], ['restart', 'professional'], ['business', 'professional'], ['my-child', 'school']]) assert.equal(to('/school/for/' + slug), '/school/courses?audience=' + tier, slug);
  assert.equal(to('/school/for/unknown-page'), '/school/courses');
  for (const id of ['data-analytics-bi', 'workplace-ai', 'ai-digital-explorer-kids', 'school-ai-coding']) assert.equal(to('/school/routes/' + id), '/school/routes', id);
  for (const p of ['/school', '/school/path', '/school/courses', '/school/certificates', '/school/placements', '/school/how-you-learn', '/school/challenge', '/school/help', '/school/contact', '/school/routes', '/school/routes/software-development', '/school/routes/applied-generative-ai']) assert.ok(passes(run('education', p)), p);
  assert.ok(passes(run(undefined, '/school/career')), 'a server with no fixed surface is unchanged');
  assert.equal(location(run('education', '/school/career', {env: {CANONICAL_URL: 'https://school.example.test'}})), 'https://school.example.test/school/path');
});

test('every hidden school course is a TCPS course, so a redirect never sends anyone to a missing page', () => {
  for (const id of T.PUBLIC_HIDDEN) assert.ok(S.isTcpsCourse(id));
});

test('the /verify/<code> page is rate-limited like the JSON check: plain 429 over the limit, the page otherwise, same counter key', async () => {
  const seen = [];
  const over = async (key, max, win) => { seen.push([key, max, win]); return true; }, under = async () => false;
  const req = new NextRequest(HOST + '/verify/ADV-TEST-0000-0000', {headers: {'x-forwarded-for': '203.0.113.9, 10.0.0.1'}});
  const r = await verifyPageGate(req, over);
  assert.equal(r.status, 429);
  const body = await r.text();
  assert.match(body, /Too many checks/); assert.ok(!/at |stack|Error/i.test(body));
  assert.deepEqual(seen[0], ['verify:gateway', 600, 3600000]);   // no trusted proxy hop configured: one shared bucket, same limits as /api/certs
  assert.equal(await verifyPageGate(req, under), null);
  assert.equal(await verifyPageGate(req, async () => { throw new Error('database down'); }), null);   // a broken limiter never blocks the page
  // The proxy itself routes only the page to the gate: other addresses and other sites are untouched.
  assert.ok(run('education', '/verify') instanceof Response && passes(run('education', '/verify')));
  assert.ok(run('education', '/school') instanceof Response);
  assert.ok(run('education', '/verify/ADV-TEST-0000-0000') instanceof Promise);
  assert.ok(!(run('tcps', '/verify/ADV-TEST-0000-0000') instanceof Promise));
  assert.ok(passes(run('tcps', '/campus/tcps-lab-front.webp')) && status(run('tcps', '/campus/adivas-lab.jpg')) === 404, 'the TCPS site serves its own campus photos only');
});

test('the corporate (engineering) site never serves the internal commercial or fee APIs', () => {
  for (const p of ['/api/commercial', '/api/commercial/x', '/api/fees']) assert.equal(status(run('engineering', p)), 404, p);
});
