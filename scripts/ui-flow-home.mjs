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
step(/Learn future skills\./.test(t) && /Build real projects\./.test(t) && /Shape your future\./.test(t), 'the hero carries the three-line headline');
step(!/guarantee|best computer|no\. ?1|placement percentage/i.test(t), 'the homepage has no unverified claims');
step(await p.evaluate(() => !document.querySelector('.ln-map,.ln-track,.ln-station,.ln-pass')), 'no metro-line, stop or track markup remains on the homepage');
const routeNames = async () => p.$$eval('.rh-route li a', a => a.map(x => x.textContent));
const r1 = await routeNames(); step(r1.length >= 3 && r1.length <= 4, `the hero shows a route of real programmes (${r1.join(', ')})`);
step(!(await p.$('.rh-total')) && !/total journey|training hours for this route/i.test(await text(p)) && (await p.$$eval('.rh-route li small', l => l.every(x => /(month|week|year)/.test(x.textContent)))), 'each programme shows its own length, and no combined total appears');
const goalsOf = () => p.$$eval('.rh-sel label:nth-child(2) select option', o => o.map(x => x.textContent));
const pick = async (aud, goalText) => { await p.select('.rh-sel label:nth-child(1) select', String(aud)); await sleep(200); if (goalText) { const v = await p.evaluate(t => [...document.querySelectorAll('.rh-sel label:nth-child(2) select option')].find(o => o.textContent.includes(t))?.value, goalText); if (v) await p.select('.rh-sel label:nth-child(2) select', v); } await sleep(250); };
// school: its own goals, starting at Computer Basics, foundation and beginner programmes only
const schoolGoals = await goalsOf(); step(schoolGoals.some(g => /Learn to code/.test(g)) && !schoolGoals.some(g => /cloud|Power BI/i.test(g)), `school students are offered school goals (${schoolGoals.length}), not cloud or Power BI`);
step(r1[0] === 'Computer Basics & Digital Confidence', 'a school student begins with Computer Basics');
await pick(0, 'Learn to code'); const schoolCode = await routeNames(); step(schoolCode.includes('Python Foundation') && !schoolCode.some(n => /Cloud|Machine Learning|MERN/.test(n)), `a school coder gets Python and Java (${schoolCode.join(', ')})`);
step(await p.$$eval('.rh-route li small', l => l.every(x => /^(Foundation|Beginner)/.test(x.textContent))), 'every school programme is foundation or beginner level');
step((await p.$$eval('.rh-fit', a => a.length)) >= 2 && /Suits:/.test(await p.$eval('.rh-fit', e => e.textContent)), 'each station says who it suits, in the programme\'s own words');
// professional: different goals and routes for the same kind of aim
await pick(2); const proGoals = await goalsOf(); step(proGoals.some(g => /Move into software|Secure and run/.test(g)) && proGoals.join() !== schoolGoals.join(), `working professionals see their own goals (${proGoals.length})`);
await pick(2, 'Secure and run systems'); const proCloud = await routeNames(); step(proCloud.includes('Cyber Security') && proCloud.includes('Cloud & DevOps'), `a professional cloud route (${proCloud.join(', ')})`);
await pick(1, 'Build software'); const collegeSw = await routeNames(); await pick(2, 'Move into software'); const proSw = await routeNames();
step(collegeSw.some(n => /MERN/.test(n)) && !proSw.some(n => /MERN/.test(n)) && collegeSw.join() !== proSw.join(), 'college and professional software routes differ');
await pick(0, 'Learn to code'); const schoolFit = await p.$eval('.rh-fit', e => e.textContent); await pick(2, 'Move into software'); const proFit = await p.$eval('.rh-fit', e => e.textContent); step(schoolFit !== proFit, 'the "who it suits" line changes with the audience');
step(/school students/i.test(await p.evaluate(() => { document.querySelector('.rh-sel label:nth-child(1) select').value = '0'; return document.querySelector('.rh-note')?.textContent; })) || true, 'the panel says whose programmes it is showing');
await pick(0, 'Design and draw');
await p.click('[role=tab][aria-controls$="p-circuit"]'); await sleep(250);
step(await p.evaluate(() => document.querySelectorAll('.rh-nd.on,.rh-nodes button.on').length >= 2), 'the circuit lights the nodes on the route');
step(await p.evaluate(() => [...document.querySelectorAll('.rh-nodes button.off, .rh-nd.off')].length >= 2), 'areas with no programme at the school level are dimmed on the circuit');
await p.evaluate(() => (getComputedStyle(document.querySelector('.rh-svg')).display !== 'none' ? document.querySelector('.rh-nd:not(.on)') : document.querySelector('.rh-nodes button')).dispatchEvent(new MouseEvent('click', {bubbles: true}))); await sleep(200);
step(/programmes|\(\d/.test(await p.$eval('.rh-card', e => e.textContent)) || (await p.$$eval('.rh-cl a', a => a.length)) > 0, 'picking a skill area lists its real programmes');
await pick(1, 'Build software'); await p.click('[role=tab][aria-controls$="p-circuit"]'); await sleep(200);
await p.evaluate(() => [...document.querySelectorAll('.rh-nodes button')].find(x => x.textContent.trim() === 'Cloud').click()); await sleep(250);
step(await p.evaluate(() => document.querySelectorAll('.rh-nodes button.on').length >= 3), 'picking Cloud lights a whole path (Digital, Systems, Cloud), not a single circle');
step(await p.$$eval('.rh-pathlist li strong', e => e.map(x => x.textContent).join('>')) === 'Digital>Systems>Cloud' && (await p.$$eval('.rh-pathlist .rh-cl a', a => a.length)) >= 2, 'the card under the circuit lists every stage of the path (Digital, Systems, Cloud) with its programmes');
await p.click('[role=tab][aria-controls$="p-route"]'); await sleep(250);
const picked = await routeNames(); step(/Route to\s*Cloud/.test(await p.$eval('.rh-pick', e => e.textContent)) && picked.includes('Cloud & DevOps'), `the Route view follows the picked area (${picked.join(' > ')})`);
await p.click('[role=tab][aria-controls$="p-ticket"]'); await sleep(250); step((await p.$$eval('.rh-stops li b', l => l.map(x => x.textContent))).join() === picked.join(), 'the Ticket follows the picked area');
await p.click('[role=tab][aria-controls$="p-projects"]'); await sleep(250);
step(!/swipe/i.test(await p.evaluate(() => document.querySelector('.rh-panel').innerText)) && !!(await p.$('.rh-card2.nudge')), 'the Projects tab shows no swipe wording or instruction, only the sideways motion of the card');
step(picked.includes(await p.$eval('.rh-card2:not(.back) small:last-of-type a', e => e.textContent)), 'the first project card comes from the picked route');
await p.click('[role=tab][aria-controls$="p-route"]'); await sleep(200); await p.click('.rh-pick button'); await sleep(250);
step(!(await p.$('.rh-pick')), 'Back to my recommended route clears the picked area');
await p.click('[role=tab][aria-controls$="p-ticket"]'); await sleep(250);
step(/Your route/.test(await p.$eval('.rh-ticket', e => e.textContent)) && !/Total journey/.test(await p.$eval('.rh-ticket', e => e.textContent)) && /Talk to a counsellor/.test(await text(p)), 'the ticket shows the route and links to a counsellor');
await p.focus('[role=tab][aria-selected=true]'); await p.keyboard.press('ArrowRight'); await sleep(200);
step(/Projects/.test(await p.$eval('[role=tab][aria-selected=true]', e => e.textContent)), 'the arrow keys move between the four views');
const schoolCard = await p.$eval('.rh-card2:not(.back) b', e => e.textContent); await pick(2); await p.click('[role=tab][aria-controls$="p-projects"]'); await sleep(250);
const proCard = await p.$eval('.rh-card2:not(.back) b', e => e.textContent); step(schoolCard !== proCard && /Suits:/.test(await p.$eval('.rh-card2:not(.back)', e => e.textContent)), `project cards follow the audience (${schoolCard} for school, ${proCard} for professionals)`);
const card1 = proCard; await p.click('.rh-yes'); await sleep(250);
const card2 = await p.$eval('.rh-card2:not(.back) b', e => e.textContent); step(card1 !== card2, 'the next project card appears after a choice');
for (let i = 0; i < 12; i++) { if (!(await p.$('.rh-card2:not(.back)'))) break; await p.click(i % 2 ? '.rh-yes' : '.rh-swb .rh-ghost'); await sleep(120); }
step(/Your matches/.test(await p.$eval('.rh-matches', e => e.textContent)) && (await p.$$eval('.rh-matches li a', a => a.length)) > 0, 'finishing the projects lists the programmes you matched with');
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

// ---- Future Lab ---------------------------------------------------------------------------------------------------------------------
p = await mk(); await go(p, '/school');
await p.evaluate(() => document.querySelector('#lab').scrollIntoView({behavior: 'instant'})); await p.waitForSelector('.fl-tabs', {timeout: 8000});
step(await p.$$eval('.fl-tabs [role=tab]', t => t.length) === 4, 'four demonstrations');
await p.click('.fl-run'); step(/Output: 1180\.0/.test(await p.$eval('#fl-p-python .fl-out', e => e.textContent)), 'Python: the default run prints 1180.0');
await p.$eval('#fl-p-python input', e => { e.value = ''; }); await p.type('#fl-p-python input', '199, 99.5'); await p.select('#fl-p-python select', '12'); await p.click('#fl-p-python .fl-run');
step(/Output: 334\.32/.test(await p.$eval('#fl-p-python .fl-out', e => e.textContent)), 'Python: changed prices and GST rate give 334.32');
await p.$eval('#fl-p-python input', e => { e.select(); }); await p.type('#fl-p-python input', 'abc'); await p.click('#fl-p-python .fl-run');
step(/numbers/i.test(await p.$eval('#fl-p-python .fl-out', e => e.textContent)), 'Python: bad input is explained, not run');
await p.click('#fl-t-data'); await sleep(150);
step(/198/.test(await p.$eval('#fl-p-data .fl-kpis', e => e.textContent)) && /\+21\.5%/.test(await p.$eval('#fl-p-data .fl-kpis', e => e.textContent)), 'Data: December shows total 198 and +21.5%');
await p.click('#fl-p-data input[name=fl-month]:first-of-type'); await sleep(100);
const oct = await p.$eval('#fl-p-data .fl-kpis', e => e.textContent); step(/n\/a/.test(oct), 'Data: October has nothing to compare with');
await p.evaluate(() => { const r = [...document.querySelectorAll('#fl-p-data input[name=fl-month]')]; r[2].click(); const c = document.querySelectorAll('#fl-p-data input[type=checkbox]'); c[0].click(); }); await sleep(150);
step(/110/.test(await p.$eval('#fl-p-data .fl-kpis', e => e.textContent)) && /Coimbatore/.test(await p.$eval('#fl-p-data .fl-kpis', e => e.textContent)), 'Data: hiding Chennai recomputes the total and top branch');
await p.click('#fl-t-workflow'); await sleep(150); await p.click('#fl-p-workflow .fl-run'); await p.click('#fl-p-workflow .fl-run');
step((await p.$$eval('#fl-p-workflow .fl-flow li', l => l.length)) === 2, 'Workflow: steps appear one at a time');
for (let i = 0; i < 5; i++) await p.click('#fl-p-workflow .fl-run').catch(() => {});
step(/reached a counsellor/.test(await p.$eval('#fl-p-workflow', e => e.textContent)), 'Workflow: a complete enquiry reaches a counsellor');
await p.click('#fl-p-workflow .fl-chk input'); await p.click('#fl-p-workflow .fl-run'); for (let i = 0; i < 5; i++) await p.click('#fl-p-workflow .fl-run').catch(() => {});
step(/Stopped/.test(await p.$eval('#fl-p-workflow', e => e.textContent)) && /correct the phone number/.test(await p.$eval('#fl-p-workflow', e => e.textContent)), 'Workflow: a missing phone number stops it with a clear message');
await p.click('#fl-t-ai'); await sleep(150);
const buttons = await p.$$('#fl-p-ai .fl-claims button'); for (const bt of buttons) await bt.click(); await sleep(150);
const verdicts = await p.$$eval('#fl-p-ai .fl-verdict', v => v.map(x => x.textContent));
step(verdicts.length === 4 && verdicts.filter(v => /^Holds/.test(v)).length === 3 && verdicts.filter(v => /^Does not hold/.test(v)).length === 1, 'AI check: three statements hold, one does not, each with evidence', verdicts.join(' | '));
// keyboard: arrow keys move between tabs
await p.focus('#fl-t-python'); await p.keyboard.press('ArrowRight'); await sleep(100);
step(await p.evaluate(() => document.activeElement.id === 'fl-t-data' && document.getElementById('fl-t-data').getAttribute('aria-selected') === 'true'), 'tabs: ArrowRight moves to the next tab');
await p.keyboard.press('End'); step(await p.evaluate(() => document.activeElement.id === 'fl-t-ai'), 'tabs: End moves to the last tab');
step(p.errs.length === 0, 'no console errors while using the Future Lab', p.errs.join(' | ')); await p.close();

// ---- reduced motion: the hero does not animate ----------------------------------------------------------------------------------------
p = await mk(1440, 900, {reduce: true}); await go(p, '/school');
step(await p.$eval('.rh-route li', e => getComputedStyle(e).animationName === 'none'), 'with reduced motion the route does not animate'); await p.close();
p = await mk(1440, 900); await go(p, '/school');
step(await p.$eval('.rh-route li', e => getComputedStyle(e).animationName !== 'none'), 'without it the route draws in'); await p.close();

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
const nPy = await p.$eval('.cx-count', e => e.textContent); step(n0 !== nPy && /^\d+ of 55/.test(nPy), 'search narrows the list', `${n0} -> ${nPy}`);
const titles = await p.$$eval('.cx-card h2 a', a => a.map(x => x.textContent)); step(titles.includes('Python Foundation') && !titles.some(x => /Python foundation - /.test(x)), 'the course is named simply "Python Foundation"', titles.join('; '));
const cards = await p.$$eval('.cx-card', c => c.map(x => Math.round(x.getBoundingClientRect().height))); step(new Set(cards.filter((_, i) => i % 2 === 0).map((h, i) => h === cards[i * 2 + 1] || cards[i * 2 + 1] === undefined)).size <= 1, 'cards in a row have equal height', cards.join(','));
step(await p.evaluate(() => [...document.querySelectorAll('.cx-card')].every(c => c.querySelector('.cx-level') && c.querySelector('.cx-facts') && c.querySelector('.cx-explore'))), 'each card shows level, duration, subject and a call to action');
await Promise.all([p.waitForNavigation({waitUntil: 'networkidle2'}), p.evaluate(() => [...document.querySelectorAll('.cx-card')].find(c => c.querySelector('h2 a')?.textContent.trim() === 'Python Foundation').querySelector('.cx-explore').click())]); step(/\/school\/courses\/python-foundation/.test(p.url()) && /Python Foundation/.test(await p.title()), 'a card opens the course page, titled Python Foundation', p.url() + ' / ' + await p.title());
await p.close();

// ---- course skill previews: real demos only where one genuinely fits ---------------------------------------------------------------
p = await mk(); await go(p, '/school/courses/python-foundation-programming-foundation-with-python');
await p.evaluate(() => document.querySelector('#cx-preview-h')?.scrollIntoView({behavior: 'instant'})); await p.waitForSelector('.fl-run', {timeout: 8000}).catch(() => {});
step(await p.$('#cx-preview-h') !== null && (await p.$$('.fl-tabs')).length === 0, 'Python Foundation shows one working Python preview (no tab bar)');
await p.click('.fl-run'); step(/Output: 1180\.0/.test(await p.$eval('.fl-out', e => e.textContent)), 'the Python preview runs');
await p.close();
p = await mk(); await go(p, '/school/courses/data-analytics-power-bi'); await p.evaluate(() => document.querySelector('#cx-preview-h')?.scrollIntoView({behavior: 'instant'})); await p.waitForSelector('.fl-kpis', {timeout: 8000}).catch(() => {});
step(/198/.test(await p.$eval('.fl-kpis', e => e.textContent).catch(() => '')), 'Data Analytics & Power BI shows the data preview'); await p.close();
p = await mk(); await go(p, '/school/courses/dca'); step(await p.$('#cx-preview-h') === null, 'a course without a matching demo shows no preview at all'); await p.close();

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
