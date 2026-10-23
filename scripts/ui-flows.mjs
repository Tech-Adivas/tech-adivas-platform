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
// 3. career guidance -> results -> counsellor opt-in
{ const p = await fresh(); await p.goto(BASE + '/school/career', {waitUntil: 'networkidle2'}); await p.waitForSelector('.cg-aud button'); await sleep(800);   // wait for hydration: clicks before it are lost
  await clickText(p, '.cg-aud button', 'College student'); await sleep(300);
  for (let s = 0; s < 3; s++) { await p.evaluate(() => { for (const li of document.querySelectorAll('.cg-qs>li')) { const r = li.querySelectorAll('input[type=radio]'); (r[r.length > 4 ? 4 : 1]).closest('label').click(); } }); await sleep(400); await clickText(p, '.cg-actions .cg-btn', s < 2 ? 'Continue' : 'See my'); await sleep(700); }
  step(await waitText(p, /Where to start/), 'career guidance (15 questions) reaches a result'); const areas = await p.$$eval('.cg-area h3', e => e.length); step(areas >= 1, `the result lists ${areas} suggested area(s) with programmes`);
  await p.evaluate(() => document.querySelector('.cg-ask summary').click()); await sleep(300);
  // empty submit: every missing field gets its own message, and nothing is sent
  await p.click('.cg-ask .lf button:not([type=button])'); step(await waitText(p, /Enter your name|Your name must be at least 2 characters/) && await waitText(p, /Enter your email address/) && await waitText(p, /School, college or organisation must be at least 2 characters|Enter school, college or organisation/), 'an empty form shows a message beside each missing field');
  await p.type('.cg-ask input[name=name]', 'Career Lead Tester'); await p.type('.cg-ask input[name=phone]', '12345'); await p.type('.cg-ask input[name=email]', 'not-an-email'); await p.type('.cg-ask input[name=organisation]', 'Madura College'); await p.type('.cg-ask input[name=place]', 'Madurai'); await p.click('.cg-ask input[name=consent]'); await p.click('.cg-ask .lf button:not([type=button])');
  step(await p.evaluate(() => !!document.querySelector('.cg-ask input[name=phone][aria-invalid=true]') && !!document.querySelector('.cg-ask input[name=email][aria-invalid=true]')) || await waitText(p, /valid 10-digit mobile number|Something went wrong/), 'a bad mobile number and a bad email are each marked (generic message on screen, details for screen readers)');
  const mail = `career.lead.${Date.now()}@example.test`; await setInput(p, '.cg-ask input[name=phone]', '98' + String(Date.now()).slice(-8)); await setInput(p, '.cg-ask input[name=email]', mail);
  step(await clickText(p, '.cg-ask button', 'Send verification code'), 'a verification code is requested'); step(await waitText(p, /We emailed a 6-digit code/), 'the person is told the code was sent');
  await p.type('.cg-ask input[autocomplete=one-time-code]', '000000'); await clickText(p, '.cg-ask button', 'Verify email'); step(await waitText(p, /not right|expired|Something went wrong/i), 'a wrong code is refused (people see the generic message; the exact reason is logged)');
  const code = await codeFor(mail); step(!!code, 'the code was emailed (read from the demo outbox)'); await setInput(p, '.cg-ask input[autocomplete=one-time-code]', code); await clickText(p, '.cg-ask button', 'Verify email');
  step(await waitText(p, /Email verified/), 'the right code verifies the email'); await p.click('.cg-ask .lf button:not([type=button])');
  step(await waitText(p, /Thank you\. We have your request/), 'the opt-in sends the results summary to a counsellor');
  const saved = (await demoDb.query("SELECT organisation,place,email_verified,phone_verified FROM leads WHERE email=$1", [mail])).rows[0]; step(saved && saved.organisation === 'Madura College' && saved.place === 'Madurai' && Number(saved.email_verified) > 0 && Number(saved.phone_verified) === 0, 'the lead keeps organisation and place, with the email verified and the phone honestly not verified'); }
// 4. skill challenge
{ const p = await fresh(); await p.goto(BASE + '/school/challenge', {waitUntil: 'networkidle2'}); await p.waitForSelector('.pf-opts button'); await sleep(800);
  // the sign-up comes first (release 27): name, mobile, email, level, institution, place and consent
  await p.evaluate(() => { const set = (n, v) => { const el = document.querySelector(`form [name=${n}]`); if (!el) return; const proto = el.tagName === 'SELECT' ? HTMLSelectElement.prototype : HTMLInputElement.prototype; Object.getOwnPropertyDescriptor(proto, 'value').set.call(el, v); el.dispatchEvent(new Event('input', {bubbles: true})); el.dispatchEvent(new Event('change', {bubbles: true})); }; set('first', 'Flow'); set('last', 'Tester'); set('phone', '9876543210'); set('email', 'flow.challenge@example.test'); set('audience', 'college'); set('place', 'Madurai'); });
  await sleep(300); await p.evaluate(() => { for (const el of document.querySelectorAll('form input[type=text], form input:not([type])')) if (!el.value && el.name !== 'website' && el.offsetParent) { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(el, 'Madura College'); el.dispatchEvent(new Event('input', {bubbles: true})); } document.querySelector('form input[type=checkbox]')?.click(); });
  await clickText(p, '.pf-opts button', 'Cloud Computing'); await clickText(p, 'button', 'Sign up and start'); await p.waitForSelector('.cx-eyebrow', {timeout: 20000});
  const total = await p.$eval('.cx-eyebrow', e => +(e.textContent.match(/\/ (\d+)/) || [])[1]); step(total === 15, `the challenge serves ${total} questions`);
  for (let i = 0; i < 19; i++) { await p.evaluate(() => { const r = document.querySelector('.cc input[type=radio],.cc input[type=checkbox]'); r?.click(); const next = [...document.querySelectorAll('.cc button')].find(b => /^Next/i.test(b.textContent.trim())); next?.click(); }); await sleep(120); }
  await clickText(p, '.cc button', 'See my result'); step(await waitText(p, /roadmap|Your result/i, 20000), 'finishing the challenge shows an explained result and roadmap'); step(!p.errs.length, 'no page errors during the challenge ' + p.errs.join('|')); }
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
  step(/Change my interests/.test(await text(p)), 'saved interests persist after a reload'); step(!p.errs.length, 'no page errors on the learner dashboard ' + p.errs.join('|')); }
// 7. wrong password shows a clear message, and the eye reveals the field
{ const p = await fresh(); await p.goto(BASE + '/learn', {waitUntil: 'domcontentloaded'}); await p.waitForSelector('input[name=email]'); await sleep(600);
  await p.type('input[name=email]', 'learner@adivas.test'); await p.type('input[name=password]', 'wrong-password-1'); await p.click('.pw-eye'); step(await p.$eval('.pw-field input', e => e.type) === 'text', 'the eye icon reveals the typed password'); await p.click('button.au-btn');
  step(await waitText(p, /incorrect|Something went wrong/i), 'a wrong password shows a clear, non-revealing message'); }
await demoDb.end(); await browser.close(); console.log(fails ? `\n${fails} step(s) failed` : '\nall steps passed'); process.exit(fails ? 1 : 0);
