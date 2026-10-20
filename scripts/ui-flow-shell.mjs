// The staff frame in a real browser against the LOCAL demo (STAFF_EMAIL_DOMAINS includes adivas.test): persistent sidebar, account form validation,
// role list, neutral field focus, phone menu, trainer view.
import puppeteer from 'puppeteer-core';
import {readFileSync} from 'node:fs';
import {loadLib} from '../tests/load-ts.mjs';
const mfa = await (await loadLib(['rbac', 'passwords', 'mfa']))('mfa');
const BASE = process.env.BASE || 'http://localhost:3112';
if (!/localhost|127\.0\.0\.1/.test(BASE)) process.exit(1);
const creds = JSON.parse(readFileSync('.local/test-credentials.json', 'utf8')).accounts, who = p => creds.find(a => a.email.startsWith(p + '@'));
const browser = await puppeteer.launch({executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, args: ['--no-sandbox']});
let fails = 0; const step = (ok, msg) => { if (!ok) fails++; console.log((ok ? 'PASS ' : 'FAIL ') + msg); return ok; };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const waitText = (page, re, ms = 15000) => page.waitForFunction(r => new RegExp(r, 'i').test(document.body?.innerText || ''), {timeout: ms}, re.source).then(() => true).catch(() => false);
async function session(role, width = 1440) {
  const a = who(role), r = await fetch(BASE + '/api/portal', {method: 'POST', headers: {'Content-Type': 'application/json', Origin: BASE}, body: JSON.stringify({action: 'login', email: a.email, password: a.password})});
  const c = r.headers.getSetCookie()[0].split(';')[0], i = c.indexOf('='), ctx = await browser.createBrowserContext(), p = await ctx.newPage();
  // Super administrator and Finance always confirm with an authenticator code (2026-10-20); the demo stores each account's secret.
  const j = await r.clone().json().catch(() => ({}));
  if (j.mfa === 'required' && a.secret) await fetch(BASE + '/api/auth', {method: 'POST', headers: {'Content-Type': 'application/json', Origin: BASE, cookie: c}, body: JSON.stringify({action: 'mfa-verify', code: mfa.hotp(mfa.base32Decode(a.secret), mfa.timeStep(Date.now()))})}); await p.setViewport({width, height: 900}); p.errs = []; p.on('pageerror', e => p.errs.push(e.message));
  await p.setCookie({name: c.slice(0, i), value: c.slice(i + 1), url: BASE}); return p;
}
const setVal = (p, sel, v) => p.evaluate((sel, v) => { const el = document.querySelector(sel); if (!el) return false; const proto = el.tagName === 'SELECT' ? HTMLSelectElement.prototype : HTMLInputElement.prototype; Object.getOwnPropertyDescriptor(proto, 'value').set.call(el, v); el.dispatchEvent(new Event(el.tagName === 'SELECT' ? 'change' : 'input', {bubbles: true})); return true; }, sel, v);
const sidebar = p => p.evaluate(() => { const a = document.querySelector('aside.shell-side'); if (!a) return null; const r = a.getBoundingClientRect(); return {w: Math.round(r.width), visible: r.right > 0 && r.left >= 0, groups: [...a.querySelectorAll('.shell-group-title')].map(x => x.textContent), items: [...a.querySelectorAll('a')].map(x => x.textContent.trim()), current: [...a.querySelectorAll('a[aria-current=page]')].map(x => x.textContent.trim())}; });
const clickSide = async (p, label) => { await Promise.all([p.waitForNavigation({waitUntil: 'domcontentloaded'}).catch(() => {}), p.evaluate(l => [...document.querySelectorAll('aside.shell-side a')].find(a => a.textContent.trim() === l).click(), label)]); await sleep(1800); };

const a = await session('super'); await a.goto(BASE + '/admin?tab=accounts', {waitUntil: 'domcontentloaded'}); await a.waitForSelector('aside.shell-side a', {timeout: 30000}); await sleep(1500);
let sb = await sidebar(a);
step(sb && sb.w > 200 && sb.visible, 'the admin workspace has a left navigation panel'); step(['Workspace', 'Admissions', 'Teaching', 'Records', 'Finance', 'Administration'].every(g => sb.groups.includes(g)), 'it is grouped: ' + sb.groups.join(', '));
step(sb.current.length === 1 && sb.current[0] === 'Accounts', 'the current page (Accounts) is highlighted, and only it (' + sb.current + ')');
step(await a.evaluate(() => !document.querySelector('.appbar-tabs')), 'the old top tab bar is gone');
// form: roles and validation
const roles = await a.evaluate(() => [...document.querySelectorAll('select[name=role] option')].map(o => o.textContent)); step(roles.includes('Academic head') && !roles.some(r => /Academic administrator/.test(r)), 'the role list offers "Academic head" (' + roles.join(' | ') + ')');
await a.evaluate(() => [...document.querySelectorAll('form button')].find(b => /Send invitation/.test(b.textContent)).click());
step(await waitText(a, /Enter full name/) && await waitText(a, /Enter your email address/) && await waitText(a, /Enter your phone number|valid 10-digit/) && await waitText(a, /Enter place/), 'an empty invitation shows a specific message beside every field');
await setVal(a, 'input[name=name]', 'Divya Vanisri S'); await setVal(a, 'input[name=phone]', '9876543210'); await setVal(a, 'input[name=place]', 'Madurai'); await setVal(a, 'select[name=role]', 'academic_head'); await setVal(a, 'input[name=email]', 'divya.personal@gmail.com');
await a.evaluate(() => [...document.querySelectorAll('form button')].find(b => /Send invitation/.test(b.textContent)).click());
step(await waitText(a, /company email address/), 'a personal email for a staff role is refused beside the email field');
const hint = await a.evaluate(() => document.querySelector('input[name=email]').closest('label').innerText); step(/@techadivas\.com/.test(hint), 'the form explains the rule and the allowed domain');
const mail = 'divya.' + Date.now().toString(36) + '@techadivas.com'; await setVal(a, 'input[name=email]', mail); await a.evaluate(() => [...document.querySelectorAll('form button')].find(b => /Send invitation/.test(b.textContent)).click());
step(await waitText(a, /Invitation (queued|link ready)/), 'a company address is invited');
const learnerMail = 'learner.' + Date.now().toString(36) + '@gmail.com'; await setVal(a, 'select[name=role]', 'learner'); await setVal(a, 'input[name=name]', 'Personal Learner'); await setVal(a, 'input[name=email]', learnerMail); await setVal(a, 'input[name=phone]', '9876543211'); await setVal(a, 'input[name=place]', 'Madurai');
await a.evaluate(() => [...document.querySelectorAll('form button')].find(b => /Send invitation/.test(b.textContent)).click()); step(await waitText(a, /Invitation (queued|link ready)/) && !(await waitText(a, /company email address/, 1500)), 'a learner may use a personal email address');
// focus styling: neutral
await a.focus('input[name=name]'); const focus = await a.evaluate(() => { const s = getComputedStyle(document.querySelector('input[name=name]')); return {outline: s.outlineStyle, border: s.borderColor, shadow: s.boxShadow}; });
step(!/218, ?2, ?2|160, ?6, ?22|229, ?18, ?27/.test(focus.border + focus.shadow), 'a focused field has a calm (blue or grey) focus ring, not a red outline (' + focus.border + ')');
// the navigation stays while moving between sections
const seen = []; for (const label of ['Leads', 'Batches', 'Assessments', 'Fees', 'Accounts']) { await clickSide(a, label); const s2 = await sidebar(a); seen.push(!!s2 && s2.visible && s2.items.length === sb.items.length && s2.current.length === 1 && s2.current[0] === label); }
step(seen.every(Boolean), 'the left navigation stays, complete and correctly highlighted, on every section visited: ' + seen.join(','));
step(await a.evaluate(() => new URL(location.href).search === '?tab=accounts'), 'Accounts opens its own page address, so it can be bookmarked');
// other staff forms show the message beside the field, not as a pop-up
await a.goto(BASE + '/admin/batches', {waitUntil: 'domcontentloaded'}); await a.waitForSelector('main form button', {timeout: 30000}); await sleep(1500);
await a.evaluate(() => document.querySelector('main form button').click()); await sleep(800);
const inline = await a.evaluate(() => [...document.querySelectorAll('.fld-err[data-auto]')].map(e => e.textContent)); step(inline.length > 0 && !!(await a.$('[aria-invalid=true]')), 'an empty batches form shows its message beside the field (' + inline[0] + ')');
// phone
const m = await session('institute', 390); await m.goto(BASE + '/admin/leads', {waitUntil: 'domcontentloaded'}); await m.waitForSelector('.appbar-menu-toggle', {timeout: 30000}); await sleep(1200);
let ms = await sidebar(m); step(ms && !ms.visible, 'on a phone the navigation is tucked away'); await m.click('.appbar-menu-toggle'); await sleep(500); ms = await sidebar(m); step(ms.visible, 'the menu button opens it');
await Promise.all([m.waitForNavigation({waitUntil: 'domcontentloaded'}).catch(() => {}), m.evaluate(() => [...document.querySelectorAll('aside.shell-side a')].find(x => x.textContent.trim() === 'Batches').click())]); await sleep(1800); ms = await sidebar(m); step(ms && !ms.visible, 'choosing a section closes the menu');
step(await m.evaluate(() => { window.scrollTo(400, 0); return window.scrollX === 0; }), 'the page cannot be scrolled sideways on a phone (wide tables scroll inside their own box)');
// trainer
const t = await session('trainer'); await t.goto(BASE + '/trainer', {waitUntil: 'domcontentloaded'}); await t.waitForSelector('aside.shell-side a', {timeout: 30000}); await sleep(1200); const ts = await sidebar(t);
step(ts.items.includes('My batches') && ts.items.includes('Assessments') && !ts.items.some(i => /Fees|Leads|Accounts|Audit/.test(i)), 'a trainer sees only trainer destinations: ' + ts.items.join(', '));
await clickSide(t, 'Attendance'); const ts2 = await sidebar(t); step(ts2 && ts2.visible && ts2.current[0] === 'Attendance', 'the trainer keeps the navigation when moving between pages');
step(![a, m, t].some(p => p.errs.length), 'no page errors ' + [a, m, t].flatMap(p => p.errs).join('|'));
await browser.close(); console.log(fails ? `\n${fails} step(s) failed` : '\nall steps passed'); process.exit(fails ? 1 : 0);
