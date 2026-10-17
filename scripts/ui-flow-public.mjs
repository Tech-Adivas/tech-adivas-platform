// The public journeys in a real browser against the LOCAL demo: readiness assessment (three answer patterns, results, follow-up and consent), both contact forms,
// the Skill Challenge (both languages) and Career guidance, and the sign-in screen. Answers the "needs browser validation" items of the QA review.
import puppeteer from 'puppeteer-core';
const BASE = process.env.BASE || 'http://localhost:3112';
if (!/localhost|127\.0\.0\.1/.test(BASE)) process.exit(1);
let fails = 0; const step = (ok, name, extra) => { console.log((ok ? 'PASS ' : 'FAIL ') + name + (!ok && extra ? ' -> ' + extra : '')); if (!ok) fails++; };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const browser = await puppeteer.launch({executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, args: ['--no-sandbox']});
const mk = async (w = 1280) => { const p = await (await browser.createBrowserContext()).newPage(); await p.setViewport({width: w, height: 900}); p.errs = []; p.on('pageerror', e => p.errs.push(String(e.message).slice(0, 100))); await p.emulateMediaFeatures([{name: 'prefers-color-scheme', value: 'light'}]); return p; };
const text = p => p.evaluate(() => document.body?.innerText || '');
const waitText = async (p, re, ms = 8000) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (re.test(await text(p))) return true; await sleep(250); } return false; };
const clickText = (p, sel, t) => p.evaluate((s, t) => { const el = [...document.querySelectorAll(s)].find(e => e.textContent.trim().includes(t) && e.offsetParent !== null); if (!el) return false; el.click(); return true; }, sel, t);

// ---- 1. readiness assessment: three answer patterns ----
async function readiness(pattern, expectBand) {
  const p = await mk(); const posts = []; p.on('request', r => { if (r.method() === 'POST') posts.push(r.url()); });
  await p.goto(BASE + '/readiness', {waitUntil: 'domcontentloaded'}); await sleep(2500);
  for (let s = 0; s < 4; s++) {
    await p.evaluate((pat, s) => { const sets = [...document.querySelectorAll('.rd-qs fieldset')]; sets.forEach((f, i) => { const opts = f.querySelectorAll('input[type=radio]'); const idx = pat === 'low' ? 0 : pat === 'high' ? opts.length - 1 : (i + s) % opts.length; opts[idx].click(); }); }, pattern, s);
    await sleep(200);
    if (s === 0) { /* blocked continue when unanswered is checked below */ }
    await clickText(p, 'button', s < 3 ? 'Continue' : 'See my readiness view'); await sleep(500);
  }
  const shown = await waitText(p, /Your readiness view/i); step(shown, `readiness (${pattern} answers) reaches the results`);
  step(new RegExp('Overall:\\s*' + expectBand, 'i').test(await text(p)), `readiness (${pattern} answers) shows ${expectBand}`, (await text(p)).match(/Overall:[^\n]*/)?.[0]);
  step(!posts.some(u => /api\/portal/.test(u)), 'nothing is sent while answering');
  if (pattern === 'mid') {
    await clickText(p, 'button', 'Send my summary'); await sleep(600);
    const msgs = await p.evaluate(() => [...document.querySelectorAll('.rd-follow .fld-err')].map(e => e.textContent.trim()));
    step(msgs.length >= 6 && msgs.some(m => /agree/i.test(m)), 'an empty follow-up form shows a message beside every field and the consent', JSON.stringify(msgs));
    step(await p.evaluate(() => document.querySelectorAll('.rd-follow [aria-invalid=true]').length >= 5), 'the invalid fields are marked');
    await p.type('.rd-follow input[name=name]', 'Flow Tester'); await p.type('.rd-follow input[name=email]', 'tester@example.org'); await p.type('.rd-follow input[name=phone]', '9876500011'); await p.type('.rd-follow input[name=company]', 'Acme Test Co');
    await p.select('.rd-follow select[name=role]', 'Other'); await p.select('.rd-follow select[name=timeline]', 'Just exploring');
    await clickText(p, 'button', 'Send my summary'); await sleep(600);
    step(await p.evaluate(() => /agree/i.test(document.querySelector('.rd-follow')?.innerText || '') && !!document.querySelector('.rd-follow #rd-e-agree')), 'without consent nothing is sent and the consent message shows');
    step(!posts.some(u => /api\/portal/.test(u)), 'still nothing sent without consent');
    await p.click('.rd-follow input[name=agree]'); await clickText(p, 'button', 'Send my summary');
    step(await waitText(p, /Thank you\. We have your summary/), 'with consent the summary is sent and acknowledged');
    step(posts.filter(u => /api\/portal/.test(u)).length === 1, 'exactly one request was made');
  }
  step(!p.errs.length, 'no page errors (readiness ' + pattern + ')', p.errs.join('|')); await p.close();
}
await readiness('low', 'Foundational'); await readiness('high', 'Advanced'); await readiness('mid', '(Developing|Established)');
{ // unanswered sections block Continue
  const p = await mk(); await p.goto(BASE + '/readiness', {waitUntil: 'domcontentloaded'}); await sleep(2500); await clickText(p, 'button', 'Continue'); await sleep(400);
  step(/answer all three questions/i.test(await text(p)) && /Section 1 of 4/i.test(await text(p)), 'Continue is blocked, with a message, until the section is answered'); await p.close();
}

// ---- 2. contact forms ----
for (const [name, path] of [['Tech Adivas contact', '/contact'], ['school contact', '/school/contact?interest=Course%20guidance']]) {
  const p = await mk(); await p.goto(BASE + path, {waitUntil: 'domcontentloaded'}); await sleep(2500);
  const hp = await p.evaluate(() => { const i = document.querySelector('input[name=website]'); if (!i) return 'none'; const r = i.getBoundingClientRect(); const wrap = i.closest('[aria-hidden=true]'); return {offscreen: r.right < 0 || r.left > innerWidth || r.width <= 2, hiddenFromAssistive: !!wrap, tab: i.tabIndex, label: !!i.labels?.length}; });
  step(hp !== 'none' && hp.offscreen && hp.hiddenFromAssistive && hp.tab === -1 && !hp.label, `${name}: the spam-trap field is invisible, unreachable and has no visible label`, JSON.stringify(hp));
  await clickText(p, 'button', 'Send'); await sleep(700);
  const msgs = await p.evaluate(() => [...document.querySelectorAll('main .fld-err,main [role=alert]')].map(e => e.textContent.trim()).filter(Boolean));
  step(msgs.length >= 4, `${name}: an empty submit shows a message for each missing field`, JSON.stringify(msgs));
  const ids = ['name', 'email', 'phone', 'message']; for (const n of ids) { const sel = `main [name=${n}]`; if (await p.$(sel)) await p.type(sel, n === 'name' ? 'Flow Tester' : n === 'email' ? 'tester@example.org' : n === 'phone' ? '9876500022' : 'I would like to know more about the programmes please.'); }
  const sel = await p.$('main select[name=interest]'); if (sel) { const v = await p.evaluate(() => [...document.querySelector('main select[name=interest]').options].find(o => o.value)?.value); await p.select('main select[name=interest]', v); }
  await clickText(p, 'button', 'Send'); await sleep(600);
  step(await p.evaluate(() => /agree/i.test(document.querySelector('main')?.innerText || '')), `${name}: consent is required before sending`);
  await p.click('main input[name=agree], main input[name=consent]'); await clickText(p, 'button', 'Send');   // school contact uses the course enquiry form (consent), corporate the original (agree)
  step(await waitText(p, /thank|received|we will|sent/i), `${name}: a valid form with consent is accepted`);
  step(!p.errs.length, `${name}: no page errors`, p.errs.join('|')); await p.close();
}

// ---- 3. Skill Challenge: sign-up first, then the questions, then the emailed result ----
{
  const p = await mk(); await p.goto(BASE + '/school/challenge', {waitUntil: 'domcontentloaded'}); await sleep(2500);
  const hasTamilSwitch = () => p.evaluate(() => [...document.querySelectorAll('button')].some(x => x.textContent.trim() === 'தமிழ்'));
  step(await p.evaluate(() => ['first', 'last', 'phone', 'email', 'audience', 'place', 'comments'].every(n => document.querySelector(`[name=${n}]`))), 'the sign-up asks first name, last name, phone, email, who you are, place and comments');
  step(!(await p.$('[name=organisation]')), 'no school, college or company box until you say who you are');
  step(!(await hasTamilSwitch()), 'no Tamil switch is offered before you say you are a school student');
  await clickText(p, 'button', 'Start the challenge'); await sleep(400);
  const errs = await p.$$eval('.fld-err', e => e.map(x => x.textContent));
  step(errs.length >= 6 && errs.some(x => /First name/i.test(x)) && errs.some(x => /agree/i.test(x)) && errs.some(x => /area|curious/i.test(x)), `an empty sign-up shows a message beside each missing field (${errs.length})`);
  step(await p.evaluate(() => document.activeElement?.getAttribute('name') === 'first' && document.activeElement.getBoundingClientRect().top >= 0), 'a failed submit takes you to the first field with a problem');
  await p.select('select[name=audience]', 'school'); await sleep(200);
  step(/School name/.test(await p.$eval('[name=organisation]', e => e.closest('label').textContent)) && await hasTamilSwitch(), 'school: asks for the school name and offers Tamil');
  await p.select('select[name=audience]', 'working'); await sleep(200);
  step(/optional/i.test(await p.$eval('[name=organisation]', e => e.closest('label').textContent)) && !(await hasTamilSwitch()), 'working professional: the company box is optional and there is no Tamil');
  await p.select('select[name=audience]', 'college'); await sleep(200);
  step(/College name/.test(await p.$eval('[name=organisation]', e => e.closest('label').textContent)), 'college: asks for the college name');
  await p.type('[name=first]', 'Priya'); await p.type('[name=last]', 'Raman'); await p.type('[name=phone]', '98765 43210'); await p.type('[name=email]', 'priya.raman@example.com'); await p.type('[name=organisation]', 'Madurai Arts College'); await p.type('[name=place]', 'Madurai'); await p.type('[name=comments]', 'Interested in coding.');
  await clickText(p, 'button[role=radio]', 'Programming'); await p.click('.cs-consent input'); await sleep(200);
  await clickText(p, 'button', 'Start the challenge');
  step(await waitText(p, /Question 1 \/ 15|1 \/ 15/i, 15000), 'after the sign-up the challenge starts with its first question');
  for (let i = 0; i < 15; i++) {
    await p.evaluate(() => { const inp = document.querySelector('main input[type=radio],main input[type=checkbox]'); if (inp) inp.click(); });
    await sleep(120);
    if (i === 2) step(!(await hasTamilSwitch()) && !/[஀-௿]{4,}/.test(await p.evaluate(() => document.querySelector('main')?.innerText || '')), 'a college challenge shows no Tamil at all');
    if (i < 14) await clickText(p, 'button', 'Next'); await sleep(150);
  }
  await clickText(p, 'button', 'See my result'); await sleep(2500);
  const res = await text(p);
  step(/%|score|roadmap|programme/i.test(res) && !/undefined|NaN/.test(res), 'finishing shows a result and a learning roadmap with no broken values', res.slice(0, 300).replace(/\n/g, ' | '));
  step(/priya\.raman@example\.com/.test(res) && /emailed your result/i.test(res), 'the result page says the result was emailed to the address given');
  step(!p.errs.length, 'no page errors (skill challenge)', p.errs.join('|')); await p.close();
}

// ---- 4. Career guidance ----
{
  const p = await mk(); await p.goto(BASE + '/school/career', {waitUntil: 'domcontentloaded'}); await sleep(2500);
  step(!/about six minutes|6 minutes/i.test(await text(p)) && /5 minutes/.test(await text(p)), 'the career guide quotes one time estimate (about 5 minutes)');
  await clickText(p, 'button', 'College'); await sleep(500);
  for (let s = 0; s < 8; s++) {
    const more = await p.evaluate(() => { const sets = [...document.querySelectorAll('fieldset')]; sets.forEach(f => f.querySelector('input[type=radio]')?.click()); return sets.length; }); if (!more) break; await sleep(150);
    const clicked = (await clickText(p, 'button', 'See my')) || (await clickText(p, 'button', 'Continue')) || (await clickText(p, 'button', 'Next')); if (!clicked) break; await sleep(500);
  }
  const t = await text(p); step(/suggest|programme|start/i.test(t) && !/undefined|NaN/.test(t), 'the career guide reaches suggestions');
  step(!p.errs.length, 'no page errors (career guide)', p.errs.join('|')); await p.close();
}

// ---- 5. sign-in screen ----
{
  const p = await mk(); await p.goto(BASE + '/learn', {waitUntil: 'domcontentloaded'});
  step(await waitText(p, /Welcome back/, 12000), '/learn shows the sign-in form (not an endless loading message)');
  await clickText(p, 'button', 'Login'); await sleep(500);
  step(await p.evaluate(() => !!document.querySelector('input[name=email]:invalid') || document.querySelectorAll('.au-err,[role=alert]').length > 0), 'signing in with nothing entered says what is missing');
  await p.type('input[name=email]', 'nobody@example.org'); await p.type('input[name=password]', 'not-a-real-password'); await clickText(p, 'button', 'Login'); await sleep(1500);
  step(/incorrect|check|try again|invalid|Something went wrong/i.test(await text(p)), 'a wrong password gets a clear, non-revealing message');
  await p.close();
}
await browser.close(); console.log(fails ? `\n${fails} step(s) failed` : '\nall steps passed'); process.exit(fails ? 1 : 0);
