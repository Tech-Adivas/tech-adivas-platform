// The seven learner-first acceptance journeys, driven in a real browser against the LOCAL demo only (test data; no real messages are sent).
//   node scripts/ui-flow-journeys.mjs
// 1 parent → children's route → evidence → counselling request   2 college learner → software route → prerequisites → enquiry
// 3 professional → workplace AI → logistics → callback              4 accounting learner → outcomes → certificate → enquiry
// 5 sample challenge with only AI questions and useful feedback      6 counsellor/admin sees the lead with its route and source context
// 7 a signed-out visitor gets no lead data and no fee amounts
import puppeteer from 'puppeteer-core';
import {readFileSync} from 'node:fs';
const BASE = process.env.BASE || 'http://localhost:3112';
if (!/localhost|127\.0\.0\.1/.test(BASE)) process.exit(1);
let fails = 0; const step = (ok, name, detail = '') => { console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${!ok && detail ? ' -> ' + String(detail).slice(0, 240) : ''}`); if (!ok) fails++; };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const b = await puppeteer.launch({executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, args: ['--no-sandbox']});
const mk = async (w = 1440) => { const ctx = await b.createBrowserContext(), p = await ctx.newPage(); p.errs = []; p.on('pageerror', e => p.errs.push(e.message)); await p.setViewport({width: w, height: 900}); return p; };
const go = async (p, path) => { await p.goto(BASE + path, {waitUntil: 'networkidle2'}); await sleep(500); };
const text = p => p.evaluate(() => document.body.innerText);
const run = Date.now().toString().slice(-6), tag = [...run].map(d => 'ABCDEFGHIJ'[+d]).join('');   // names allow letters only
const phone = n => '9' + String(700000000 + Number(run) * 10 + n).slice(-9);
async function submitLead(p, {name, n, type, when}) {
  await p.waitForSelector('form.lf'); await p.evaluate(() => document.querySelector('form.lf').scrollIntoView({block: 'center'}));
  await p.type('form.lf input[name=name]', name); await p.type('form.lf input[name=phone]', phone(n));
  if (type && await p.$('form.lf select[name=type]')) await p.select('form.lf select[name=type]', type);
  if (when) await p.select('form.lf select[name=when]', when);
  await p.click('form.lf input[name=consent]'); await p.click('form.lf button:not([type=button])');
  const ok = await p.waitForFunction(() => /We have your request/.test(document.body.innerText), {timeout: 15000}).then(() => true).catch(() => false);
  if (!ok) console.log('   form said:', await p.evaluate(() => [...document.querySelectorAll('form.lf [role=alert], form.lf .fld-err, form.lf small')].map(e => e.textContent).filter(Boolean).join(' | ')));
  return ok;
}

// 1. Parent
{ const p = await mk(390); await go(p, '/school');
  await p.click('.sh-goals a[href="/school/for/my-child"]'); await p.waitForNavigation({waitUntil: 'networkidle2'}).catch(() => {});
  step(/for your child/i.test(await text(p)) && /parent or guardian/i.test(await text(p)), 'J1 parent: the child goal page speaks to parents and names who should enquire');
  const routes = await p.$$eval('.fr-grid a', as => as.map(a => a.getAttribute('href')));
  step(routes.includes('/school/routes/ai-digital-explorer-kids') && routes.includes('/school/routes/school-ai-coding') && routes.length === 2, 'J1: only the two children\'s routes are suggested', routes.join(','));
  await go(p, '/school/routes/ai-digital-explorer-kids'); const t = await text(p);
  step(/Portfolio Project:/.test(t) && /How it is checked:/.test(t) && /not a programming qualification/i.test(t) && /institute certificate/i.test(t), 'J1: the route shows evidence (project, checks, certificate) and its limits');
  step(!/placement assistance/i.test(t.split('Career support')[1]?.slice(0, 200) || ''), 'J1: no placement services are offered for children');
  await go(p, '/school/for/my-child'); step(await submitLead(p, {name: 'Journey Parent ' + tag, n: 1}), 'J1: the counselling request is stored and the success message says only that it was received');
  step(!p.errs.length, 'J1: no page errors', p.errs.join('|')); }

// 2. College learner
{ const p = await mk(); await go(p, '/school/for/college');
  await p.click('a[href="/school/routes/software-development"]'); await p.waitForNavigation({waitUntil: 'networkidle2'}).catch(() => {}); const t = await text(p);
  step(/start with/i.test(t) && /programming from the beginning/i.test(t), 'J2 college: the software route states the starting knowledge');
  step(/does not guarantee a developer job/i.test(t) && /We prepare you for employment; we do not guarantee employment/.test(t), 'J2: career limits sit next to the route');
  step(await submitLead(p, {name: 'Journey College ' + tag, n: 2}), 'J2: the route enquiry is stored'); }

// 3. Professional → callback with a preferred time
{ const p = await mk(); await go(p, '/school/for/work');
  await p.click('a[href="/school/routes/workplace-ai"]'); await p.waitForNavigation({waitUntil: 'networkidle2'}).catch(() => {}); const t = await text(p);
  step(/weeks · \d+ training hours/.test(t) && /hours a week/.test(t) && /Batches/.test(t), 'J3 professional: length, weekly effort and batch availability are shown');
  await go(p, '/school/courses/ai-productivity');
  step(await submitLead(p, {name: 'Journey Professional ' + tag, n: 3, type: 'callback', when: 'evening'}), 'J3: a callback request with a preferred time is stored'); }

// 4. Accounting learner
{ const p = await mk(); await go(p, '/school/routes/tally-gst-accounting'); const t = await text(p);
  step(/synthetic data/i.test(t) && /not professional tax or compliance advice/i.test(t), 'J4 accounting: practical outcomes with honest limits');
  step(/institute certificate/i.test(t) && !!await p.$('a[href="/school/certificates"]'), 'J4: certificate terms and a link to the certificates page');
  await go(p, '/school/certificates'); const c = await text(p);
  step(/not externally accredited/i.test(c) && /75%/.test(c) && /verification page/i.test(c), 'J4: the certificates page explains issuer, requirements and verification');
  await go(p, '/school/routes/tally-gst-accounting'); step(await submitLead(p, {name: 'Journey Accounts ' + tag, n: 4}), 'J4: the accounting enquiry is stored'); }

// 5. Sample challenge without sign-up, AI questions only, useful feedback
{ const p = await mk(); await go(p, '/school/challenge');
  await p.select('select[name=audience]', 'college');
  const ok = await p.evaluate(() => { const bt = [...document.querySelectorAll('[role=radio]')].find(x => /Artificial Intelligence|AI & Data/i.test(x.textContent)); bt?.click(); return !!bt; });
  const quick = await p.evaluate(() => { const bt = [...document.querySelectorAll('button')].find(x => /Start without signing up/.test(x.textContent)); bt?.click(); return !!bt; });
  step(ok && quick, 'J5 challenge: can start without giving contact details');
  const got = await p.waitForFunction(() => /Question 1 \/ 15/i.test(document.querySelector('main').innerText), {timeout: 15000}).then(() => true).catch(() => false);
  step(got, 'J5: questions load');
  const api = await p.evaluate(async () => { const r = await fetch('/api/challenge?tier=college&subject=ai-data'); return r.json(); });
  step(Array.isArray(api.questions) && api.questions.length === 15 && api.questions.every(q => !/react|javascript|html|css|spring|node\.js|mern/i.test(JSON.stringify(q.en || q))), 'J5: the AI & Data challenge has 15 questions and no web-development items');
  step(!p.errs.length, 'J5: no page errors', p.errs.join('|')); }

// 6. Counsellor / admin sees the lead with context
{ const creds = JSON.parse(readFileSync('.local/test-credentials.json', 'utf8')).accounts, inst = creds.find(a => a.email.startsWith('institute@'));
  const p = await mk(); await go(p, '/learn'); await p.waitForSelector('input[name=email]'); await sleep(500);
  await p.type('input[name=email]', inst.email); await p.type('input[name=password]', inst.password); await p.click('button.au-btn');
  await p.waitForFunction(() => location.pathname.startsWith('/admin'), {timeout: 20000}).catch(() => {});
  const leads = await p.evaluate(async () => (await (await fetch('/api/leads')).json()).leads || []);
  const mine = leads.filter(l => /Journey (Parent|College|Professional|Accounts) /.test(l.name) && l.name.endsWith(String(Date.now()).slice(0, 0) + ''));
  const by = n => leads.find(l => l.name === n);
  const parent = by('Journey Parent ' + tag), college = by('Journey College ' + tag), pro = by('Journey Professional ' + tag), acc = by('Journey Accounts ' + tag);
  step(!!parent && /goal:my-child/.test(parent.source_detail) && parent.request_type === 'counselling' && parent.landing === '/school/for/my-child', 'J6: the parent lead carries its goal, request type and page', JSON.stringify(parent || {}).slice(0, 200));
  step(!!college && /route:software-development/.test(college.source_detail) && /Learning route: Software Development/.test(college.message), 'J6: the college lead carries its route context');
  step(!!pro && pro.request_type === 'callback' && pro.callback_window === 'evening' && pro.interest_course_id === 'ai-productivity', 'J6: the callback lead keeps the course and preferred time');
  step(!!acc && !!acc.owner_id, 'J6: leads are assigned to a counsellor');
  await go(p, '/admin/leads'); await p.evaluate(() => [...document.querySelectorAll('.ds-seg button')].find(x => /list/i.test(x.textContent))?.click()); await sleep(400); step(/Journey Parent/.test(await text(p)) && /Page: \/school\/for\/my-child/.test(await text(p)), 'J6: the leads page shows the page each lead came from');
  void mine; }

// 7. Signed-out visitor
{ const p = await mk(); await go(p, '/school');
  const r = await p.evaluate(async () => ({leads: (await fetch('/api/leads')).status, desk: (await fetch('/api/desk?op=counsellor')).status, fees: (await fetch('/api/fees')).status}));
  step(r.leads === 403 && r.desk === 403 && r.fees >= 400, 'J7: signed out, lead, dashboard and fee APIs are refused', JSON.stringify(r));
  let leak = '';
  for (const path of ['/school', '/school/routes/data-analytics-bi', '/school/courses/generative-ai', '/school/for/business', '/sitemap.xml']) { await go(p, path); const html = await p.content(); if (/"price"|"offers"|fees?[^.<]{0,60}(₹|Rs\.?)\s?\d/i.test(html)) leak += path + ' '; }
  step(!leak, 'J7: no fee amounts or price markup on public pages and the sitemap', leak); }

await b.close();
console.log(fails ? `${fails} step(s) failed` : 'all steps passed'); process.exit(fails ? 1 : 0);
