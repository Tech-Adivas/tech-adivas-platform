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

// 1. Parent: the young-learner filter, the course page's guardian wording, then a counselling request
{ const p = await mk(390); await go(p, '/school/courses?audience=school');
  step(/Young learners/i.test(await text(p)), 'J1 parent: the catalogue has a young-learner audience filter');
  const links = await p.$$eval('a[href^="/school/courses/"]', as => [...new Set(as.map(a => a.getAttribute('href')))]);
  step(links.includes('/school/courses/ai-explorers-kids'), 'J1: the young-learner filter lists the children\'s course', links.slice(0, 6).join(','));
  await go(p, '/school/courses/ai-explorers-kids'); const t = await text(p);
  step(/Ages 8/i.test(t) && /parent or guardian/i.test(t), 'J1: the course page gives the age range and says who should submit the form');
  step(!/placement assistance/i.test(t), 'J1: no placement services are offered for children');
  step(await submitLead(p, {name: 'Journey Parent ' + tag, n: 1}), 'J1: the counselling request is stored and the success message says only that it was received');
  step(!p.errs.length, 'J1: no page errors', p.errs.join('|')); }

// 2. College learner: audience filter, the software route with its starting point and limits, then a route enquiry
{ const p = await mk(); await go(p, '/school/courses?audience=college');
  step(/College students/i.test(await text(p)), 'J2 college: the catalogue has a college audience filter');
  await go(p, '/school/routes'); await p.click('a[href="/school/routes/software-development"]'); await p.waitForNavigation({waitUntil: 'networkidle2'}).catch(() => {}); const t = await text(p);
  step(/start with/i.test(t) && /Comfortable with a computer/i.test(t), 'J2 college: the software route states the starting knowledge');
  step(/does not guarantee a developer job/i.test(t) && /Institute certificate only/i.test(t), 'J2: career and certificate limits sit next to the route');
  step(await submitLead(p, {name: 'Journey College ' + tag, n: 2}), 'J2: the route enquiry is stored'); }

// 3. Professional: audience filter, route length and batch honesty, then a callback with a preferred time
{ const p = await mk(); await go(p, '/school/courses?audience=professional');
  step(/Working professionals/i.test(await text(p)), 'J3 professional: the catalogue has a working-professional audience filter');
  await go(p, '/school/routes'); await p.click('a[href="/school/routes/applied-generative-ai"]'); await p.waitForNavigation({waitUntil: 'networkidle2'}).catch(() => {}); const t = await text(p);
  step(/Length\s+\d+ (months|weeks)/i.test(t) && /Batches/.test(t) && /No batch for this route is scheduled|scheduled/i.test(t), 'J3 professional: length and an honest batch statement are shown');
  await go(p, '/school/contact');   // the callback time is chosen on the contact form
  step(await submitLead(p, {name: 'Journey Professional ' + tag, n: 3, type: 'callback', when: 'evening'}), 'J3: a callback request with a preferred time is stored'); }

// 4. Certificates: the terms next to a course, then the certificates page with its limits and sample record
{ const p = await mk(); await go(p, '/school/courses/ai-productivity');
  step(!!await p.$('a[href="/school/certificates"]'), 'J4 certificates: the course page links to the certificates page');
  await go(p, '/school/certificates'); const c = await text(p);
  step(/institute certificate, not a degree/i.test(c) && /not a gover/i.test(c), 'J4: the certificates page says it is an institute certificate, not a degree or a government qualification');
  step(/verification page/i.test(c) && /sample/i.test(c) && /ADV-XXXX-XXXX-XXXX/.test(c), 'J4: it explains verification and shows only a clearly marked sample record');
  await go(p, '/school/courses/ai-productivity'); step(await submitLead(p, {name: 'Journey Certificates ' + tag, n: 4}), 'J4: the course enquiry is stored'); }

// 5. Diagnostic: AI questions only, started after the purpose notice, with no contact details asked first
{ const p = await mk(); await go(p, '/school/diagnostic');
  const ok = await p.evaluate(() => { const lv = [...document.querySelectorAll('[aria-label=Level] [role=radio]')].find(x => /College/i.test(x.textContent)); lv?.click(); return !!lv; });
  await sleep(200);
  const area = await p.evaluate(() => { const bt = [...document.querySelectorAll('[aria-label=Area] [role=radio]')].find(x => /Artificial Intelligence|AI & Data/i.test(x.textContent)); bt?.click(); return !!bt; });
  await p.click('.nx-check input');
  const quick = await p.evaluate(() => { const bt = [...document.querySelectorAll('button')].find(x => /Start the diagnostic/.test(x.textContent)); bt?.click(); return !!bt; });
  step(ok && area && quick, 'J5 diagnostic: can start without giving contact details');
  const got = await p.waitForFunction(() => /Question 1 of 15/i.test(document.querySelector('main').innerText), {timeout: 15000}).then(() => true).catch(() => false);
  step(got, 'J5: questions load');
  const api = await p.evaluate(async () => { const r = await fetch('/api/challenge?tier=college&subject=ai-data'); return r.json(); });
  step(Array.isArray(api.questions) && api.questions.length === 15 && api.questions.every(q => !/react|javascript|html|css|spring|node\.js|mern/i.test(JSON.stringify(q.en || q))), 'J5: the AI & Data diagnostic has 15 questions and no web-development items');
  step(!p.errs.length, 'J5: no page errors', p.errs.join('|')); }

// 6. Counsellor / admin sees the lead with context
{ const creds = JSON.parse(readFileSync('.local/test-credentials.json', 'utf8')).accounts, inst = creds.find(a => a.email.startsWith('institute@'));
  const p = await mk(); await go(p, '/learn'); await p.waitForSelector('input[name=email]'); await sleep(500);
  await p.type('input[name=email]', inst.email); await p.type('input[name=password]', inst.password); await p.click('button.au-btn');
  await p.waitForFunction(() => location.pathname.startsWith('/admin'), {timeout: 20000}).catch(() => {});
  const leads = await p.evaluate(async () => (await (await fetch('/api/leads')).json()).leads || []);
  const mine = leads.filter(l => /Journey (Parent|College|Professional|Certificates) /.test(l.name) && l.name.endsWith(String(Date.now()).slice(0, 0) + ''));
  const by = n => leads.find(l => l.name === n);
  const parent = by('Journey Parent ' + tag), college = by('Journey College ' + tag), pro = by('Journey Professional ' + tag), cert = by('Journey Certificates ' + tag);
  step(!!parent && parent.interest_course_id === 'ai-explorers-kids' && parent.source_detail === 'course-page' && parent.landing === '/school/courses/ai-explorers-kids', 'J6: the parent lead carries its course, source and landing page', JSON.stringify(parent || {}).slice(0, 200));
  step(!!college && /route:software-development/.test(college.source_detail) && /Learning route: Software Development/.test(college.message), 'J6: the college lead carries its route context');
  step(!!pro && pro.request_type === 'callback' && pro.callback_window === 'evening' && pro.landing === '/school/contact', 'J6: the callback lead keeps its preferred time and the contact page it came from');
  step(!!cert && !!cert.owner_id && !!college.owner_id, 'J6: leads are assigned to a counsellor');
  await go(p, '/admin/leads'); await p.evaluate(() => [...document.querySelectorAll('.ds-seg button')].find(x => /list/i.test(x.textContent))?.click()); await sleep(400); step(/Journey Parent/.test(await text(p)) && /Page: \/school\/courses\/ai-explorers-kids/.test(await text(p)), 'J6: the leads page shows the page each lead came from');
  void mine; }

// 7. Signed-out visitor
{ const p = await mk(); await go(p, '/school');
  const r = await p.evaluate(async () => ({leads: (await fetch('/api/leads')).status, desk: (await fetch('/api/desk?op=counsellor')).status, fees: (await fetch('/api/fees')).status}));
  step(r.leads === 403 && r.desk === 403 && r.fees >= 400, 'J7: signed out, lead, dashboard and fee APIs are refused', JSON.stringify(r));
  let leak = '';
  for (const path of ['/school', '/sitemap.xml']) { await go(p, path); const html = await p.content(); if (/"price"|"offers"|fees?[^.<]{0,60}(₹|Rs\.?)\s?\d/i.test(html)) leak += path + ' '; }
  step(!leak, 'J7: no fee amounts or price markup on the home page and the sitemap', leak);
  await go(p, '/school/courses/generative-ai'); const cp = await text(p);
  step(!/₹\s?\d/.test(cp) || /Course fee only/i.test(cp), 'J7: where a course page shows its approved fee, it says the fee is the course fee only'); }

await b.close();
console.log(fails ? `${fails} step(s) failed` : 'all steps passed'); process.exit(fails ? 1 : 0);
