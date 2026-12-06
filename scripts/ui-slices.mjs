// Screenshots one screen in readable slices:  node scripts/ui-slices.mjs <role|visitor> <path> [desktop|mobile] [outDir]
import puppeteer from 'puppeteer-core';
import {existsSync, mkdirSync, readFileSync, writeFileSync} from 'node:fs';
import {loadLib} from '../tests/load-ts.mjs';
const [role, path, vpName = 'desktop', out = '.local/ui-slices'] = process.argv.slice(2);
const BASE = process.env.BASE || 'http://localhost:3112';
const mfa = await (await loadLib(['rbac', 'passwords', 'mfa']))('mfa');
const creds = JSON.parse(readFileSync('.local/test-credentials.json', 'utf8')).accounts;
const prefix = {learner: 'learner@', trainer: 'trainer@', parent: 'parent@', counsellor: 'counsellor@', finance: 'finance@', academic: 'academic@', admin: 'institute@', owner: 'owner@', super: 'super@'}[role];
const vp = vpName === 'mobile' ? {width: 390, height: 844, isMobile: true, hasTouch: true, deviceScaleFactor: 1} : {width: 1440, height: 900, deviceScaleFactor: 1};
const browser = await puppeteer.launch({executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, args: ['--no-sandbox']});
const page = await browser.newPage(); await page.setViewport(vp); mkdirSync(out, {recursive: true});
if (prefix) {
  // Reuse the saved session when it is still valid, so repeated runs do not trip the sign-in and authenticator rate limits.
  const jar = `.local/ui-session-${role}.json`; let ok = false;
  if (existsSync(jar)) { await page.setCookie(...JSON.parse(readFileSync(jar, 'utf8'))); await page.goto(BASE + '/learn', {waitUntil: 'domcontentloaded'}); ok = await page.evaluate(() => fetch('/api/portal').then(r => r.json()).then(j => !!j.student).catch(() => false)); }
  if (!ok) {
    const a = creds.find(x => x.email.startsWith(prefix)); await page.goto(BASE + '/learn', {waitUntil: 'domcontentloaded'});
    const code = a.secret ? mfa.hotp(mfa.base32Decode(a.secret), mfa.timeStep(Date.now())) : null;
    await page.evaluate(async (e, p, c) => { const post = (u, b) => fetch(u, {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(b)}).then(r => r.json().then(j => ({s: r.status, j}))); const l = await post('/api/portal', {action: 'login', email: e, password: p}); if (l.j.mfa === 'required') await post('/api/auth', {action: 'mfa-verify', code: c}); }, a.email, a.password, code);
    writeFileSync(jar, JSON.stringify(await page.cookies()));
  }
}
await page.goto(BASE + path, {waitUntil: 'domcontentloaded', timeout: 45000}); await new Promise(r => setTimeout(r, 2500));
for (const sel of (process.env.OPEN || '').split('|').filter(Boolean)) await page.evaluate(s => { const el = [...document.querySelectorAll('button,a,summary')].find(b => b.textContent.trim().startsWith(s)); el?.click(); }, sel), await new Promise(r => setTimeout(r, 900));
const total = await page.evaluate(() => document.documentElement.scrollHeight), slice = vp.height;
const n = Math.min(Math.ceil(total / slice), Number(process.env.MAX || 6));
for (let i = 0; i < n; i++) await page.screenshot({path: `${out}/${role}-${vpName}-${i + 1}.png`, clip: {x: 0, y: i * slice, width: vp.width, height: Math.min(slice, total - i * slice)}, captureBeyondViewport: true});
console.log(`${n} slices of ${total}px`);
await browser.close();
