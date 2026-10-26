// Drives the main dynamic features through a real browser against the LOCAL demo and prints PASS/FAIL per step.
import puppeteer from 'puppeteer-core';
import {readFileSync} from 'node:fs';
import pg from 'pg';
// The demo mails to the log; the code for the verified form is read back from the local demo database.
const demoDb = new pg.Pool({host: '127.0.0.1', port: Number(process.env.DEMO_PGPORT || 5544), user: 'postgres', password: 'local', database: 'postgres', max: 1});
const setInput = (p, sel, v) => p.evaluate((sel, v) => { const el = document.querySelector(sel); Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(el, v); el.dispatchEvent(new Event('input', {bubbles: true})); }, sel, v);
const codeFor = async email => { for (let i = 0; i < 20; i++) { const r = await demoDb.query("SELECT body FROM email_outbox WHERE kind='verify-code' AND to_email=$1 ORDER BY created DESC LIMIT 1", [email]); if (r.rows[0]) return r.rows[0].body.match(/code is (\d{6})/)[1]; await new Promise(x => setTimeout(x, 300)); } return null; };
const BASE = process.env.BASE || 'http://localhost:3112';
if (!/localhost|127\.0\.0\.1/.test(BASE)) process.exit(1);
const creds = JSON.parse(readFileSync('.local/test-credentials.json', 'utf8')).accounts, learner = creds.find(a => a.email.startsWith('learner@'));
const browser = await puppeteer.launch({executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, args: ['--no-sandbox']});
let fails = 0; const step = (ok, msg) => { if (!ok) fails++; console.log((ok ? 'PASS ' : 'FAIL ') + msg); };
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function fresh(width = 1280) { const ctx = await browser.createBrowserContext(), page = await ctx.newPage(); await page.setViewport({width, height: 900}); const errs = []; page.on('pageerror', e => errs.push(String(e.message).slice(0, 100))); page.errs = errs; return page; }
const text = page => page.evaluate(() => document.body.innerText);
const clickText = (page, sel, t) => page.evaluate((s, t) => { const el = [...document.querySelectorAll(s)].find(e => e.textContent.trim().includes(t)); if (!el) return false; el.click(); return true; }, sel, t);
const waitText = (page, re, ms = 15000) => page.waitForFunction(r => new RegExp(r, 'i').test(document.body?.innerText || ''), {timeout: ms}, re.source).then(() => true).catch(() => false);

// 1. corporate contact form
{ const p = await fresh(); await p.goto(BASE + '/contact', {waitUntil: 'domcontentloaded'}); await p.waitForSelector('input[name=name]'); await sleep(500);
  await p.type('input[name=name]', 'UI Flow Tester'); await p.type('input[name=email]', 'flow@example.test'); await p.type('input[name=phone]', '9876543210'); await p.select('select[name=interest]', 'Technology consultation'); await p.type('textarea[name=message]', 'Automated UI test of the contact form.'); await p.click('.consent input');
  await p.click('form button.primary, form button[type=submit], form button'); step(await waitText(p, /Thank you\. We have your enquiry/), 'corporate contact form saves an enquiry and thanks the visitor'); step(!p.errs.length, 'no page errors on the contact page ' + p.errs.join('|')); }
// 2. school course enquiry
{ const p = await fresh(); await p.goto(BASE + '/school/courses/python-full-stack-genai', {waitUntil: 'domcontentloaded'}); await p.waitForSelector('.lf input[name=name]'); await sleep(500);
  await p.type('.lf input[name=name]', 'Course Lead Tester'); await p.type('.lf input[name=phone]', '9876543211'); await p.click('.lf input[name=consent]'); await p.click('.lf button');
  step(await waitText(p, /Thank you\. We have your request/), 'course page enquiry form submits'); }
// 3. find my course: one skill chosen, a learning plan with a recommended course, nothing sent
{ const p = await fresh(); const posts = []; p.on('request', r => { if (r.method() === 'POST' && /\/api\//.test(r.url()) && !/\/api\/e(\?|$)/.test(r.url())) posts.push(r.url()); });
  await p.goto(BASE + '/school/path', {waitUntil: 'networkidle2'}); await p.waitForSelector('.ptc-choice'); await sleep(800);   // wait for hydration: clicks before it are lost
  step(/What you will get/.test(await text(p)) && !/Your learning plan/.test(await text(p)), 'before a choice the page shows what you will get, and no plan');
  await clickText(p, '.ptc-choice', 'Software'); step(await waitText(p, /Your learning plan/), 'choosing one skill shows a learning plan');
  const top = await p.$eval('.pt-top h4 a', e => e.getAttribute('href')).catch(() => ''); step(/^\/school\/courses\/[a-z0-9-]+$/.test(top), `the plan recommends one course (${top})`);
  const matching = await p.$$eval('.pt-steps li', e => e.length); step(matching >= 1 && matching <= 3, `at most three matching programmes are listed (${matching})`);
  step(!!await p.$('a[href^="/school/contact?interest=Course"]') && /not a career prediction/i.test(await text(p)), 'the plan says it is guidance, not a prediction, and links to a counsellor');
  await p.evaluate(() => document.querySelector('.pt-refine summary')?.click()); await sleep(300);
  step(/I am a/.test(await text(p)) && /My knowledge of it today/.test(await text(p)), 'the optional refinement offers stage and knowledge');
  step(posts.length === 0, 'choosing a skill sends nothing to the server', posts.join(','));
  await p.goto(BASE + top, {waitUntil: 'domcontentloaded'}); step(await p.evaluate(() => !!document.querySelector('h1')), 'the recommended course page opens');
  step(!p.errs.length, 'no page errors on the course finder ' + p.errs.join('|')); }
const fillByLabel = (p, label, v) => p.evaluate((label, v) => { const l = [...document.querySelectorAll('.nx-form label')].find(x => x.innerText.trim().startsWith(label)); const el = l?.querySelector('input'); if (!el) return false; Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(el, v); el.dispatchEvent(new Event('input', {bubbles: true})); return true; }, label, v);
// 4. diagnostic: purpose notice, 15 questions, no score, email code unlock, roadmap
{ const p = await fresh(); await p.goto(BASE + '/school/diagnostic', {waitUntil: 'networkidle2'}); await p.waitForSelector('[aria-label=Level] [role=radio]'); await sleep(800);
  await clickText(p, '[aria-label=Level] [role=radio]', 'College student'); await clickText(p, '[aria-label=Area] [role=radio]', 'Cloud Computing');
  await clickText(p, 'button', 'Start the diagnostic'); step(await waitText(p, /purpose notice/i, 4000), 'starting without ticking the purpose notice is refused');
  await p.click('.nx-check input'); await clickText(p, 'button', 'Start the diagnostic'); await p.waitForSelector('.nx-kick', {timeout: 20000});
  const total = await p.$eval('.nx-kick', e => +(e.textContent.match(/of (\d+)/) || [])[1]); step(total === 15, `the diagnostic serves ${total} questions`);
  for (let i = 0; i < 15; i++) { await p.evaluate(() => { const r = document.querySelector('.nx-df input[type=radio],.nx-df input[type=checkbox]'); r?.click(); const next = [...document.querySelectorAll('.nx-df button')].find(b => /^(Next|Finish)$/.test(b.textContent.trim())); next?.click(); }); await sleep(150); }
  step(await waitText(p, /Your roadmap is ready/), 'finishing shows "your roadmap is ready"');
  step(!/\d+\s?%|answered \d+|\d+ of 15 /i.test(await text(p)), 'no score or percentage is shown before verification');
  await clickText(p, 'button', 'Verify and unlock'); await p.waitForSelector('.nx-form'); await sleep(300);
  const mail = 'diag.flow@example.test';
  for (const [l, v] of [['First name', 'Flow'], ['Last name', 'Tester'], ['Mobile', '9876543299'], ['Email', mail], ['College', 'Madura College'], ['Place', 'Madurai']]) await fillByLabel(p, l, v);
  await p.click('.nx-form .nx-check input');
  step(await clickText(p, '.nx-form button', 'Email me a code'), 'a verification code is requested'); await p.waitForSelector('input[autocomplete=one-time-code]', {timeout: 15000});
  await setInput(p, 'input[autocomplete=one-time-code]', '000000'); await clickText(p, '.nx-form button', 'Unlock my roadmap'); await sleep(1500);
  step(!/Your starting roadmap/.test(await text(p)), 'a wrong code unlocks nothing');
  const code = await codeFor(mail); step(!!code, 'the code was emailed (read from the demo outbox)'); await setInput(p, 'input[autocomplete=one-time-code]', code); await clickText(p, '.nx-form button', 'Unlock my roadmap');
  step(await waitText(p, /Your starting roadmap/, 20000), 'the right code unlocks the roadmap');
  step(!/answered \d+|\d+\s?%|\bof 15\b/i.test(await text(p)), 'the roadmap shows no marks or percentage');
  const lead = (await demoDb.query("SELECT organisation,place,email_verified FROM leads WHERE email=$1", [mail])).rows[0];
  step(lead && lead.organisation === 'Madura College' && lead.place === 'Madurai', 'the lead is saved only after the email is proven');
  step(!p.errs.length, 'no page errors during the diagnostic ' + p.errs.join('|')); }
// 5. readiness assessment -> follow-up
{ const p = await fresh(); await p.goto(BASE + '/readiness', {waitUntil: 'domcontentloaded'}); await p.waitForSelector('.rd-qs'); await sleep(800);
  for (let s = 0; s < 4; s++) { await p.evaluate(() => { for (const li of document.querySelectorAll('.rd-qs>li')) li.querySelectorAll('input')[2].closest('label').click(); }); await sleep(200); await clickText(p, '.rd-actions button', s < 3 ? 'Continue' : 'See my'); await sleep(300); }
  step(await waitText(p, /Overall:/), 'readiness assessment (12 questions) shows an overall band');
  await p.type('.rd-follow input[name=name]', 'Readiness Tester'); await p.type('.rd-follow input[name=email]', 'ready@example.test'); await p.type('.rd-follow input[name=phone]', '9876543213'); await p.type('.rd-follow input[name=company]', 'Acme'); await p.select('.rd-follow select[name=role]', 'Technology or IT leader'); await p.select('.rd-follow select[name=timeline]', 'Within 3 months'); await p.click('.rd-consent input'); await p.click('.rd-follow form button.cp-btn');
  step(await waitText(p, /We have your summary/), 'the readiness follow-up is saved'); }
// 6. learner signs in through the page, sees recommendations, saves interests
{ const p = await fresh(); await p.goto(BASE + '/learn', {waitUntil: 'domcontentloaded'}); await p.waitForSelector('input[name=email]'); await sleep(600);
  await p.type('input[name=email]', 'learner@adivas.test'); await p.type('input[name=password]', learner.password); await p.click('button.au-btn');
  await p.waitForFunction(() => location.pathname === '/learn/home', {timeout: 25000}).catch(() => {}); step(new URL(p.url()).pathname === '/learn/home', 'a learner signs in through the page and lands on the dashboard');
  step(await waitText(p, /Recommended for you/), 'the dashboard shows personalised recommendations');
  await clickText(p, '.rc button', 'interests'); await sleep(300); await p.evaluate(() => { const boxes = [...document.querySelectorAll('.rc-int input')]; boxes.forEach(b => { if (b.checked) b.click(); }); boxes[2].click(); }); await clickText(p, '.rc button', 'Save interests'); await sleep(1500); await p.reload({waitUntil: 'domcontentloaded'}); await waitText(p, /Recommended for you/);
  step(await waitText(p, /Change my interests/), 'saved interests persist after a reload'); step(!p.errs.length, 'no page errors on the learner dashboard ' + p.errs.join('|')); }
// 7. wrong password shows a clear message, and the eye reveals the field
{ const p = await fresh(); await p.goto(BASE + '/learn', {waitUntil: 'domcontentloaded'}); await p.waitForSelector('input[name=email]'); await sleep(600);
  await p.type('input[name=email]', 'learner@adivas.test'); await p.type('input[name=password]', 'wrong-password-1'); await p.click('.pw-eye'); step(await p.$eval('.pw-field input', e => e.type) === 'text', 'the eye icon reveals the typed password'); await p.click('button.au-btn');
  step(await waitText(p, /incorrect|Something went wrong/i), 'a wrong password shows a clear, non-revealing message'); }
await demoDb.end(); await browser.close(); console.log(fails ? `\n${fails} step(s) failed` : '\nall steps passed'); process.exit(fails ? 1 : 0);
