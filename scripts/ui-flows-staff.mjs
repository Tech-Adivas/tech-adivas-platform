// Staff-side browser flows against the LOCAL demo: sign in with the authenticator code, invite a person, leads, rules, scrolling navigation.
import puppeteer from 'puppeteer-core';
import {readFileSync} from 'node:fs';
import {loadLib} from '../tests/load-ts.mjs';
const BASE = process.env.BASE || 'http://localhost:3112';
if (!/localhost|127\.0\.0\.1/.test(BASE)) process.exit(1);
const mfa = await (await loadLib(['rbac', 'passwords', 'mfa']))('mfa');
const creds = JSON.parse(readFileSync('.local/test-credentials.json', 'utf8')).accounts, inst = creds.find(a => a.email.startsWith('institute@')), trainer = creds.find(a => a.email.startsWith('trainer@'));
const browser = await puppeteer.launch({executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, args: ['--no-sandbox']});
let fails = 0; const step = (ok, msg) => { if (!ok) fails++; console.log((ok ? 'PASS ' : 'FAIL ') + msg); };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const waitText = (page, re, ms = 15000) => page.waitForFunction(r => new RegExp(r, 'i').test(document.body?.innerText || ''), {timeout: ms}, re.source).then(() => true).catch(() => false);
const clickText = (page, sel, t) => page.evaluate((s, t) => { const el = [...document.querySelectorAll(s)].find(e => e.textContent.trim().includes(t)); if (!el) return false; el.click(); return true; }, sel, t);
async function page(width = 1280) { const ctx = await browser.createBrowserContext(), p = await ctx.newPage(); await p.setViewport({width, height: 900}); p.errs = []; p.on('pageerror', e => p.errs.push(String(e.message).slice(0, 100))); return p; }

// 1. administrator signs in through the page: password, then the authenticator code
const a = await page(); await a.goto(BASE + '/learn', {waitUntil: 'domcontentloaded'}); await a.waitForSelector('input[name=email]'); await sleep(600);
await a.type('input[name=email]', inst.email); await a.type('input[name=password]', inst.password); await a.click('button.au-btn');
const asked = await Promise.race([a.waitForSelector('input[name=code]', {timeout: 20000}).then(() => true), a.waitForFunction(() => location.pathname.startsWith('/admin'), {timeout: 20000}).then(() => false)]);
step(asked === !!inst.secret, inst.secret ? 'after the password, an authenticator code is requested' : 'with two-step sign-in off, email and password are enough');
if (asked) { await a.type('input[name=code]', mfa.hotp(mfa.base32Decode(inst.secret), mfa.timeStep(Date.now()))); await a.click('form button.au-btn'); }
await a.waitForFunction(() => location.pathname.startsWith('/admin'), {timeout: 25000}).catch(() => {}); step(new URL(a.url()).pathname === '/admin', 'the administrator lands on the staff workspace');
// 2. invite a person from the Accounts tab
await waitText(a, /Institute overview/); await a.goto(BASE + '/admin?tab=accounts', {waitUntil: 'domcontentloaded'}); await a.waitForSelector('form.field-grid input[name=name]', {timeout: 15000});
const mail = `flow.invite.${Date.now()}@adivas.test`; await a.type('form.field-grid input[name=name]', 'Flow Invitee'); await a.type('form.field-grid input[name=email]', mail); await a.type('form.field-grid input[name=phone]', '9000000000'); await a.type('form.field-grid input[name=place]', 'Madurai');
await clickText(a, 'form.field-grid button', 'Send invitation'); step(await waitText(a, /reset\?token=/), 'inviting a person shows a one-time invitation link');
const invRole = await a.evaluate(() => [...document.querySelectorAll('form.field-grid select[name=role] option')].map(o => o.value));
step(!invRole.includes('super_admin') || inst.email.startsWith('super'), 'the invite form does not offer roles the signed-in person cannot assign');
// 3. leads pipeline: board, funnel, list
await a.goto(BASE + '/admin/leads', {waitUntil: 'domcontentloaded'}); await waitText(a, /Leads pipeline/); await sleep(1500);
const cards = await a.$$eval('.ds-lead', r => r.length), empty = await waitText(a, /No leads yet/, 1500);
step(cards >= 1 || empty, cards ? `${cards} lead card(s) on the pipeline board` : 'with no leads the board says so');
if (cards) { await clickText(a, '.ds-seg button', 'List'); await sleep(400); const pri = await a.$$eval('.pri', e => e.length), rows = await a.$$eval('tbody tr', r => r.length); step(rows >= 1 && pri.length === rows, 'the list view shows each lead with a priority badge'); }
// 4. recommendation rules save
await a.goto(BASE + '/admin/recommendations', {waitUntil: 'domcontentloaded'}); await a.waitForSelector('tbody form'); await a.click('tbody tr:first-child form button'); step(await waitText(a, /Rule saved/), 'a recommendation rule can be saved');
// 6. trainer
const t = await page(); await t.goto(BASE + '/learn', {waitUntil: 'domcontentloaded'}); await t.waitForSelector('input[name=email]'); await sleep(500);
await t.type('input[name=email]', trainer.email); await t.type('input[name=password]', trainer.password); await t.click('button.au-btn');
await t.waitForFunction(() => location.pathname === '/trainer', {timeout: 25000}).catch(() => {}); step(new URL(t.url()).pathname === '/trainer', 'a trainer lands on their own workspace'); step(await waitText(t, /Today/), 'the trainer sees their Today cockpit');
step(![a, t].some(p => p.errs.length), 'no page errors in any staff flow ' + [a, t].flatMap(p => p.errs).join('|'));
await browser.close(); console.log(fails ? `\n${fails} step(s) failed` : '\nall steps passed'); process.exit(fails ? 1 : 0);
