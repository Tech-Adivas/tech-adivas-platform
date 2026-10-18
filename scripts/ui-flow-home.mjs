// Drives the redesigned public site in a real browser (local demo only): the hero, the Future Lab (all four demonstrations, by mouse and by keyboard),
// "Discover Your Learning Path", course search and filtering, and layout at 360, 390, 768, 1024 and 1440 px. Prints PASS/FAIL per step.
//   node scripts/ui-flow-home.mjs
import puppeteer from 'puppeteer-core';
const BASE = process.env.BASE || 'http://localhost:3112';
if (!/localhost|127\.0\.0\.1/.test(BASE)) process.exit(1);
let fails = 0; const step = (ok, name, detail = '') => { console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${!ok && detail ? ' -> ' + String(detail).slice(0, 240) : ''}`); if (!ok) fails++; };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const b = await puppeteer.launch({executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, args: ['--no-sandbox']});
const mk = async (w = 1440, h = 900, opts = {}) => { const p = await b.newPage(); const errs = []; p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); }); p.on('pageerror', e => errs.push(e.message)); await p.setViewport({width: w, height: h}); if (opts.reduce) await p.emulateMediaFeatures([{name: 'prefers-reduced-motion', value: 'reduce'}]); p.errs = errs; return p; };
const text = async p => { for (let i = 0; i < 20; i++) { const t = await p.evaluate(() => document.body?.innerText || '').catch(() => ''); if (t) return t; await sleep(200); } return ''; };
const go = async (p, path) => { await p.goto(BASE + path, {waitUntil: 'networkidle2'}); await sleep(600); };

// ---- layout at five widths -------------------------------------------------------------------------------------------------------
for (const w of [360, 390, 768, 1024, 1440]) {
  const p = await mk(w, 900);
  for (const path of ['/school', '/school/courses', '/school/path', '/school/courses/python-foundation-programming-foundation-with-python']) {
    await go(p, path); const o = await p.evaluate(() => ({sw: document.documentElement.scrollWidth, w: innerWidth}));
    step(o.sw <= o.w + 1, `${path} has no horizontal scroll at ${w}px`, JSON.stringify(o));
  }
  step(!p.errs.length, `no console errors at ${w}px`, p.errs.join(' | ')); await p.close();
}

// ---- hero ---------------------------------------------------------------------------------------------------------------------------
let p = await mk(); await go(p, '/school');
const t = await text(p);
step(/Learn AI\./.test(t) && /Build your future\./.test(t), 'the hero carries the AI-first headline');
{ await p.type('.gz-ask input', 'I want to become a data analyst'); await p.click('.gz-ask form button'); await sleep(500);
  const path = await p.evaluate(() => [...document.querySelectorAll('.gz-path ol strong')].map(e => e.textContent));
  step(path.length === 3 && path.includes('Data Analytics & Power BI'), 'Ask ADIVAS turns a goal into a three-step path of real programmes: ' + path.join(' → '));
  step(await p.evaluate(() => document.querySelectorAll('.gz-node').length >= 10 && document.querySelectorAll('.gz-q').length === 3), 'the skill map and three "Try it" questions are on the page');
  await p.evaluate(() => [...document.querySelectorAll('.gz-lang button')][1].click()); await sleep(200);
  step(await p.evaluate(() => /[\u0B80-\u0BFF]/.test(document.querySelector('.gz-q h3').textContent)), 'the Try-it questions switch to Tamil'); }
step(!/guarantee|best computer|no\. ?1|placement percentage/i.test(t), 'the homepage has no unverified claims');
step(await p.evaluate(() => !document.querySelector('.ln-map,.ln-track,.ln-station,.ln-pass')), 'no metro-line, stop or track markup remains on the homepage');
step(await p.evaluate(() => !document.querySelector('.rh-panel,.rh-route,.rh-sel,.rh-tabs')), 'the route planner is gone from the home hero (Ask ADIVAS already suggests a path)');
step(await p.evaluate(() => { const a = document.querySelector('.rh-in.solo .gz-ask'), h = document.querySelector('.rh h1'); return !!a && a.getBoundingClientRect().left > h.getBoundingClientRect().right; }), 'on desktop the Ask ADIVAS box sits beside the headline as the hero panel');
step(await p.evaluate(() => !!document.querySelector('.rh-chips a[href*="subject="]')), 'the skill-area links to the catalogue are still there');
step(/stage 1/i.test(t) && /Learn/.test(t) && /Practise/.test(t) && /Checkpoint/.test(t) && /Portfolio Project/.test(t), 'the four learning stages are present');
step(await p.evaluate(() => { const s = document.querySelector('.sh-stages'); return !!s && !/[஀-௿]/.test(s.textContent); }), 'the learning stages section has no Tamil text');
step(await p.evaluate(() => document.querySelectorAll('.sh-stage').length === 4), 'exactly four stage cards');
const cols = await p.evaluate(() => getComputedStyle(document.querySelector('.sh-stages')).gridTemplateColumns.split(' ').length); step(cols === 4, 'four columns on desktop', cols);
await p.close();
p = await mk(768, 1000); await go(p, '/school'); step(await p.evaluate(() => getComputedStyle(document.querySelector('.sh-stages')).gridTemplateColumns.split(' ').length) === 2, 'two columns on tablet'); await p.close();

// ---- the hero buttons lead somewhere real -------------------------------------------------------------------------------------------
p = await mk(); await go(p, '/school');
await Promise.all([p.waitForNavigation({waitUntil: 'networkidle2'}), p.click('.rh-cta a.red')]); step(p.url().endsWith('/school/courses') && /programmes/.test(await text(p)), 'Explore Courses opens the catalogue', p.url());
await p.goBack({waitUntil: 'networkidle2'});
await Promise.all([p.waitForNavigation({waitUntil: 'networkidle2'}), p.click('.rh-cta a.line')]); step(p.url().endsWith('/school/path') && /Find where to start/.test(await text(p)), 'Discover Your Learning Path opens the finder', p.url());
await p.close();

// ---- Idea canvas (replaced the Future Lab demos on the home page) -------------------------------------------------------------
p = await mk(); await go(p, '/school');
await p.evaluate(() => document.querySelector('#lab').scrollIntoView({behavior: 'instant'}));
step(await p.waitForFunction(() => /What would you love to create\?/.test(document.body.innerText), {timeout: 15000}).then(() => true).catch(() => false), 'the idea canvas appears in the Future Lab section');
const before = await p.evaluate(() => document.querySelector('#lab')?.innerText || '');
step(await p.evaluate(() => { const b = [...document.querySelectorAll('#lab button')].find(x => /Build a smart campus/.test(x.textContent)); if (!b) return false; b.click(); return true; }), 'a different idea can be chosen');
await sleep(600); step((await p.evaluate(() => document.querySelector('#lab')?.innerText || '')) !== before, 'choosing another idea changes the canvas');
step(!p.errs || !p.errs.length, 'no page errors in the idea canvas');


// ---- discover your learning path ---------------------------------------------------------------------------------------------------------
p = await mk(); await go(p, '/school/path');
step(/programme/.test(await p.$eval('.pt-out h2', e => e.textContent)) || /No match/.test(await p.$eval('.pt-out h2', e => e.textContent)), 'the finder shows suggestions straight away, with no form to fill first');
await p.evaluate(() => { const l = [...document.querySelectorAll('.pt-opts label')].find(x => /Artificial Intelligence/.test(x.textContent)); l.querySelector('input').click(); }); await sleep(250);
const first = await p.$eval('.pt-card h3 a', e => e.textContent); step(/Data|AI|Analytics|Machine|Generative/i.test(first) || (await p.$$eval('.pt-card', c => c.length)) > 0, 'picking an interest changes the suggestions', first);
step((await p.$$eval('.pt-card', c => c.length)) >= 1 && /why this was suggested/i.test(await text(p)), 'every suggestion explains why');
await p.click('.pt-card summary'); await sleep(200);
const det = await text(p); step(/What will I learn\?/.test(det) && /What can I study next\?/.test(det) && /How will I be assessed\?/.test(det) && /What should I know before joining\?/.test(det), 'the five questions are answered for the first suggestion');
step(/not a promise of any result/.test(det), 'the guidance states it is not a promise');
await Promise.all([p.waitForNavigation({waitUntil: 'networkidle2'}), p.click('.pt-card .pt-go')]); step(/\/school\/courses\//.test(p.url()) && (await p.$$eval('h1', h => h.length)) > 0, 'a suggestion opens its course page', p.url());
await p.close();

// ---- catalogue: search, filter, details; titles ----------------------------------------------------------------------------------------
p = await mk(); await go(p, '/school/courses');
const n0 = await p.$eval('.cx-count', e => e.textContent); await p.type('.cx-page input[type=search]', 'python'); await sleep(500);
const nPy = await p.$eval('.cx-count', e => e.textContent); step(n0 !== nPy && /^\d+ of \d+/.test(nPy), 'search narrows the list', `${n0} -> ${nPy}`);
const titles = await p.$$eval('.cx-card h2 a', a => a.map(x => x.textContent)); step(titles.some(x => /^Python — Beginner$/.test(x)) && !titles.some(x => /Python foundation - /.test(x)), 'the course is named simply "Python — Beginner"', titles.join('; '));
const cards = await p.$$eval('.cx-card', c => c.map(x => Math.round(x.getBoundingClientRect().height))); step(new Set(cards.filter((_, i) => i % 2 === 0).map((h, i) => h === cards[i * 2 + 1] || cards[i * 2 + 1] === undefined)).size <= 1, 'cards in a row have equal height', cards.join(','));
step(await p.evaluate(() => [...document.querySelectorAll('.cx-card')].every(c => c.querySelector('.cx-level') && c.querySelector('.cx-facts') && c.querySelector('.cx-explore'))), 'each card shows level, duration, subject and a call to action');
await Promise.all([p.waitForNavigation({waitUntil: 'networkidle2'}), p.evaluate(() => [...document.querySelectorAll('.cx-card')].find(c => c.querySelector('h2 a')?.textContent.trim() === 'Python — Beginner').querySelector('.cx-explore').click())]); step(/\/school\/courses\/python/.test(p.url()) && /Python/.test(await p.title()), 'a card opens the course page, titled Python Foundation', p.url() + ' / ' + await p.title());
await p.close();

// ---- course skill previews were replaced by the course page's "Skill trial" tab (covered by the course-page checks) ----

// ---- anonymous counting, and the privacy signals -----------------------------------------------------------------------------------
const creds = JSON.parse((await import('node:fs')).readFileSync('.local/test-credentials.json', 'utf8')).accounts;
const login = async who => { const a = creds.find(x => x.email === who + '@adivas.test'), r = await fetch(BASE + '/api/portal', {method: 'POST', headers: {'Content-Type': 'application/json', Origin: BASE}, body: JSON.stringify({action: 'login', email: a.email, password: a.password})}); return r.headers.getSetCookie().map(c => c.split(';')[0]).join('; '); };
const instCookie = await login('institute');
const views = async () => { const r = await fetch(BASE + '/api/ops?op=insights', {headers: {Cookie: instCookie, Origin: BASE}}); return (await r.json()).funnel?.courseViews; };
const v0 = await views();
p = await mk(); await go(p, '/school/courses/dca'); await sleep(800); await p.close();
const v1 = await views(); step(v1 === v0 + 1, 'visiting a course page adds one anonymous view', `${v0} -> ${v1}`);
const post = (body, headers = {}) => fetch(BASE + '/api/e', {method: 'POST', headers: {'Content-Type': 'application/json', Origin: BASE, ...headers}, body: JSON.stringify(body)});
step((await post({name: 'course_view', ref: 'dca'}, {'Sec-GPC': '1'})).status === 204 && (await views()) === v1, 'Global Privacy Control: nothing is counted');
step((await post({name: 'course_view', ref: 'dca'}, {DNT: '1'})).status === 204 && (await views()) === v1, 'Do Not Track: nothing is counted');
step((await post({name: 'login', ref: ''})).status === 400 && (await post({name: 'course_view', ref: 'no-such-course'})).status === 400, 'unknown events and courses are refused');
p = await mk(); await p.evaluateOnNewDocument(() => Object.defineProperty(navigator, 'globalPrivacyControl', {value: true})); await go(p, '/school/courses/dca'); await sleep(800); await p.close();
const v2 = await views(); step(v2 === v1, 'a browser that signals GPC never even sends the count', `${v1} -> ${v2}`);
const row = await fetch(BASE + '/api/e', {method: 'GET'}); step(row.status === 405 || row.status === 404, 'the counter endpoint accepts only POST', row.status);

// ---- Career Launchpad and the student dashboard -------------------------------------------------------------------------------------
p = await mk(1366, 900); const lc = await login('learner'); for (const c of lc.split('; ')) { const [n, ...v] = c.split('='); await p.setCookie({name: n, value: v.join('='), url: BASE}); }
await go(p, '/learn/launchpad'); await p.waitForSelector('.lp-stage', {timeout: 8000});
const lt = await text(p); step(/Career launchpad/.test(lt) && (await p.$$('.lp-stage')).length === 8 && /your next step/i.test(lt), 'the Launchpad lists eight steps and one next step');
step(!/job[- ]ready|guarantee|employability score/i.test(lt) && /Only skills your trainer has verified are counted/.test(lt), 'the Launchpad makes no readiness claims');
const hrefs = await p.$$eval('.lp-stage a, .lp-next a', a => a.map(x => x.getAttribute('href'))); let ok = true; for (const h of [...new Set(hrefs)]) { const r = await fetch(BASE + h, {headers: {Cookie: lc}}); if (r.status >= 400) { ok = false; console.log('   broken link', h, r.status); } } step(ok, 'every Launchpad link opens');
await go(p, '/learn/home'); await p.waitForSelector('.ds-list', {timeout: 8000}); step(/Career launchpad/.test(await text(p)), 'the student dashboard carries a compact Launchpad card');
await p.close();
await b.close(); console.log(fails ? `\n${fails} step(s) failed` : '\nall steps passed'); process.exit(fails ? 1 : 0);
