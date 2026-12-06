// The proxy decides, per website (APP_SURFACE), which addresses answer. Compiled from proxy.ts and called with real NextRequests.
import test from 'node:test';
import assert from 'node:assert/strict';
import ts from 'typescript';
import {readFileSync, writeFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {loadLib} from './load-ts.mjs';

const load = await loadLib(['catalogue', 'taxonomy', 'sites', 'network', 'features', 'bot-filter']);
const T = await load('taxonomy'), S = await load('sites');
const nextServer = pathToFileURL(createRequire(import.meta.url).resolve('next/server.js')).href;
const out = ts.transpileModule(readFileSync('proxy.ts', 'utf8'), {compilerOptions: {module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022}}).outputText
  .replace("from 'next/server'", `from '${nextServer}'`).replace("from './lib/taxonomy'", "from './taxonomy.mjs'").replace("from './lib/network'", "from './network.mjs'").replace("from '@tech-adivas-tass/platform-kit/lib/network'", "from './network.mjs'").replace("import('@tech-adivas-tass/platform-kit/lib/security')", "import('./security.mjs')").replace("from './lib/features'", "from './features.mjs'").replace("from './lib/bot-filter'", "from './bot-filter.mjs'");
writeFileSync(join(load.dir, 'proxy.mjs'), out);
const {proxy, verifyPageGate} = await load('proxy');
const {NextRequest} = await import(nextServer);

const HOST = 'https://tcps.example.test';
const BROWSER = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36';
const run = (surface, path, {method = 'GET', env = {}, ua = BROWSER, ip} = {}) => {
  const keep = {...process.env};
  for (const k of ['APP_SURFACE', 'CANONICAL_URL', 'EDUCATION_URL', 'ENGINEERING_URL', 'MODULE_VIDEOS_ENABLED', 'BOT_FILTER', 'TRUSTED_PROXY_HOPS']) delete process.env[k];
  if (surface) process.env.APP_SURFACE = surface;
  Object.assign(process.env, env);
  try { return proxy(new NextRequest(HOST + path, {method, headers: {...(ua === null ? {} : {'user-agent': ua}), ...(ip ? {'x-forwarded-for': ip} : {})}})); } finally { for (const k of ['APP_SURFACE', 'CANONICAL_URL', 'EDUCATION_URL', 'ENGINEERING_URL', 'MODULE_VIDEOS_ENABLED', 'BOT_FILTER', 'TRUSTED_PROXY_HOPS']) { if (keep[k] === undefined) delete process.env[k]; else process.env[k] = keep[k]; } }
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
  for (const p of ['/school', '/school/courses', '/learn', '/learn/course/dca', '/admin', '/admin/leads', '/verify/abc', '/api/lms', '/api/commercial', '/api/verify', '/api/e', '/api/ask', '/services', '/contact', '/privacy', '/terms']) assert.equal(status(run('tcps', p, {method: 'POST'})), 404, p);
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
  assert.equal(to('/school/challenge'), '/school/diagnostic');
  assert.equal(to('/school/placements'), '/school');
  assert.equal(to('/school/ai-pathways'), '/school/courses?group=ai');
  for (const [slug, tier] of [['college', 'college'], ['career', 'college'], ['work', 'professional'], ['restart', 'professional'], ['business', 'professional'], ['my-child', 'school']]) assert.equal(to('/school/for/' + slug), '/school/courses?audience=' + tier, slug);
  assert.equal(to('/school/for/unknown-page'), '/school/courses');
  for (const id of ['data-analytics-bi', 'workplace-ai', 'ai-digital-explorer-kids', 'school-ai-coding']) assert.equal(to('/school/routes/' + id), '/school/routes', id);
  for (const p of ['/school', '/school/path', '/school/courses', '/school/certificates', '/school/how-you-learn', '/school/diagnostic', '/school/help', '/school/contact', '/school/routes', '/school/routes/software-development', '/school/routes/applied-generative-ai']) assert.ok(passes(run('education', p)), p);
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
  assert.equal(status(run('tcps', '/campus/tcps-lab-front.webp')), 404, 'no campus photos are served');
});

test('the corporate (engineering) site never serves the internal commercial or fee APIs', () => {
  for (const p of ['/api/commercial', '/api/commercial/x', '/api/fees']) assert.equal(status(run('engineering', p)), 404, p);
});

const on = {MODULE_VIDEOS_ENABLED: '1'};
test('module videos ship OFF: /api/video and /admin/videos are 404 on every site unless MODULE_VIDEOS_ENABLED is set', () => {
  for (const surface of ['education', 'engineering', 'tcps', undefined]) for (const p of ['/api/video', '/api/video/x', '/admin/videos', '/admin/videos/']) assert.equal(status(run(surface, p)), 404, `${surface} ${p} off by default`);
  for (const v of ['', '0', 'false', 'no', 'off', 'maybe', ' ']) assert.equal(status(run('education', '/api/video', {env: {MODULE_VIDEOS_ENABLED: v}})), 404, 'value "' + v + '" is off');
  assert.ok(passes(run('education', '/learn/course/x')), 'other pages are untouched');
});
test('module videos come on when MODULE_VIDEOS_ENABLED is set, and only then does the video page policy allow YouTube', () => {
  for (const v of ['1', 'true', 'TRUE', 'yes', 'on']) assert.ok(passes(run('education', '/api/video', {env: {MODULE_VIDEOS_ENABLED: v}})), 'value ' + v);
  assert.ok(passes(run('education', '/admin/videos', {env: on})));
  const csp = (surface, p, env) => run(surface, p, {env}).headers.get('content-security-policy') || '';
  for (const p of ['/learn/course/abc', '/admin/videos']) { const v = csp('education', p, on); assert.match(v, /youtube-nocookie\.com/); assert.match(v, /frame-ancestors 'none'/); assert.equal(csp('education', p, {}), '', 'no YouTube policy while off: ' + p); }
  for (const p of ['/learn/home', '/learn', '/school', '/admin', '/learn/course/abc/x']) assert.equal(csp('education', p, on), '', 'no YouTube policy on ' + p);
  assert.equal(csp('engineering', '/learn/course/abc', on), '');
  assert.equal(status(run('engineering', '/api/video', {env: on})), 404, 'still never on the corporate site');
});
test('the module-video API is not served by the corporate (engineering) or TCPS sites', () => {
  for (const p of ['/api/video', '/api/video/x']) assert.equal(status(run('engineering', p)), 404, 'engineering ' + p);
  assert.equal(status(run('tcps', '/api/video')), 404, 'tcps /api/video');
  assert.ok(passes(run('education', '/api/video', {env: on})), 'the school site (which hosts the learner portal) does when the feature is on');
});

test('automated page fetching: scraping libraries get 403, search engines and browsers pass, APIs and crawler files stay open, BOT_FILTER=off disables it', () => {
  for (const ua of ['curl/8.4.0', 'python-requests/2.31.0', 'Scrapy/2.11', null]) assert.equal(status(run('education', '/school', {ua})), 403, String(ua));
  assert.equal(run('education', '/school', {ua: 'curl/8.4.0'}).headers.get('cache-control'), 'no-store');
  for (const ua of [BROWSER, 'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)', 'Mozilla/5.0 (compatible; bingbot/2.0)', 'node']) assert.ok(passes(run('education', '/school', {ua})), ua);
  for (const p of ['/robots.txt', '/sitemap.xml', '/api/health', '/icon.png']) assert.notEqual(status(run('education', p, {ua: 'curl/8.4.0'})), 403, p);
  assert.ok(passes(run('education', '/school', {ua: 'curl/8.4.0', env: {BOT_FILTER: 'off'}})), 'the switch turns the filter off');
  assert.ok(passes(run('education', '/school', {ua: 'curl/8.4.0', method: 'POST'})) || status(run('education', '/school', {ua: 'curl/8.4.0', method: 'POST'})) !== 403, 'only GET and HEAD are filtered');
});

test('page rate: the 121st page view in a minute from one address is a 429 with Retry-After', () => {
  let last;
  for (let i = 0; i < 125; i++) last = run('education', '/school/courses', {ip: '203.0.113.9', env: {TRUSTED_PROXY_HOPS: '1'}});
  assert.equal(status(last), 429); assert.equal(last.headers.get('retry-after'), '60');
  assert.ok(passes(run('education', '/school/courses', {ip: '203.0.113.77', env: {TRUSTED_PROXY_HOPS: '1'}})), 'another address is unaffected');
  for (let i = 0; i < 300; i++) assert.ok(passes(run('education', '/school/courses')), 'without a known client address nobody is limited');
});
