// Browser test of the authenticator set-up flow (local demo only): invite -> choose password -> QR code -> confirm -> recovery codes.
import puppeteer from 'puppeteer-core';
import {mkdirSync, readFileSync} from 'node:fs';
import {loadLib} from '../tests/load-ts.mjs';
const BASE = process.env.BASE || 'http://localhost:3112', OUT = process.argv[2] || '.local/ui-mfa';
if (!/localhost|127\.0\.0\.1/.test(BASE)) process.exit(1);
const mfa = await (await loadLib(['rbac', 'passwords', 'mfa']))('mfa');
const owner = JSON.parse(readFileSync('.local/test-credentials.json', 'utf8')).accounts.find(a => a.email.startsWith('owner@'));
mkdirSync(OUT, {recursive: true});
const browser = await puppeteer.launch({executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, args: ['--no-sandbox']});
const step = (ok, msg) => console.log((ok ? 'PASS ' : 'FAIL ') + msg);
// 1. the owner invites a new administrator
const admin = await browser.createBrowserContext(), ap = await admin.newPage(); await ap.goto(BASE + '/learn', {waitUntil: 'domcontentloaded'});
const email = `qa.admin.${Date.now()}@adivas.test`;
const inv = await ap.evaluate(async (e, p, c, em) => { const post = (u, b) => fetch(u, {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(b)}).then(r => r.json().then(j => ({s: r.status, j}))); await post('/api/portal', {action: 'login', email: e, password: p}); await post('/api/auth', {action: 'mfa-verify', code: c}); return post('/api/portal', {action: 'admin-invite', name: 'QA Administrator', email: em, phone: '9000000000', place: 'Madurai', role: 'institute_admin', audience: 'professional'}); }, owner.email, owner.password, mfa.hotp(mfa.base32Decode(owner.secret), mfa.timeStep(Date.now())), email);
step(inv.s === 200 && !!inv.j.inviteUrl, 'owner created an invitation');
// 2. the invited person opens the link and chooses a password (8 characters)
const ctx = await browser.createBrowserContext(), page = await ctx.newPage(); await page.setViewport({width: 1280, height: 900});
const consoleErrors = []; page.on('pageerror', e => consoleErrors.push(String(e.message)));
await page.goto(inv.j.inviteUrl.replace(/^https?:\/\/[^/]+/, BASE), {waitUntil: 'domcontentloaded'}); await page.waitForSelector('input[name=password]');
await page.screenshot({path: `${OUT}/1-accept-invite.png`});
await page.type('input[name=password]', 'Madurai#42'); await page.type('input[name=confirm]', 'Madurai#42');
await Promise.all([page.waitForFunction(() => /account is active/i.test(document.body?.innerText || ''), {timeout: 20000}), page.click('button.au-btn')]);
step(true, 'invitation accepted with an 8-character password');
// 3. sign in -> authenticator set-up screen with a QR code
await page.goto(BASE + '/learn', {waitUntil: 'domcontentloaded'}); await page.waitForSelector('input[name=email]');
await page.type('input[name=email]', email); await page.type('input[name=password]', 'Madurai#42'); await page.click('button.au-btn');
await page.waitForSelector('.au-qr svg', {timeout: 25000});
step(true, 'a QR code is shown on the set-up screen');
await page.screenshot({path: `${OUT}/2-setup-qr.png`, fullPage: true});
const secret = await page.evaluate(() => { document.querySelector('details.au-key')?.setAttribute('open', ''); return document.querySelector('details.au-key code')?.textContent.replace(/\s+/g, ''); });
step(/^[A-Z2-7]{32}$/.test(secret || ''), 'the manual key is available as a fallback (' + (secret || '').length + ' characters)');
const qrOk = await page.evaluate(() => { const s = document.querySelector('.au-qr svg'); const r = s.getBoundingClientRect(); return r.width > 150 && [...s.querySelectorAll('path')].some(p => (p.getAttribute('d') || '').length > 500); });
step(qrOk, 'the QR code is large enough and contains data');
// 4. wrong code is refused; right code is accepted
await page.type('input[name=code]', '000000'); await page.click('form button.au-btn'); await page.waitForSelector('.au-err', {timeout: 10000});
step(true, 'a wrong code is refused with a clear message');
await page.$eval('input[name=code]', el => { el.value = ''; });
const code = mfa.hotp(mfa.base32Decode(secret), mfa.timeStep(Date.now()));
await page.type('input[name=code]', code); await page.click('form button.au-btn');
await page.waitForSelector('.au-codes li', {timeout: 20000});
const codes = await page.$$eval('.au-codes li', els => els.map(e => e.textContent));
step(codes.length >= 8, `${codes.length} recovery codes are shown`);
await page.screenshot({path: `${OUT}/3-recovery-codes.png`, fullPage: true});
const disabled = await page.evaluate(() => [...document.querySelectorAll('button.au-btn')].find(b => /Continue to my workspace/.test(b.textContent)).disabled);
step(disabled, 'the Continue button stays disabled until the codes are acknowledged');
await page.click('.au-check input'); await page.evaluate(() => [...document.querySelectorAll('button.au-btn')].find(b => /Continue to my workspace/.test(b.textContent)).click());
await page.waitForFunction(() => location.pathname.startsWith('/admin'), {timeout: 25000});
step(true, 'after confirming, the new administrator lands in the staff workspace (' + new URL(page.url()).pathname + ')');
step(consoleErrors.length === 0, 'no page errors' + (consoleErrors.length ? ': ' + consoleErrors.join(' | ') : ''));
await browser.close();
