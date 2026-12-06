// Screenshots of the course screens for a visual check (needs the running demo with the course imported; see flow-check.mjs).
import puppeteer from 'puppeteer-core';
import {readFileSync} from 'node:fs';
const BASE = 'http://localhost:3112', C = 'data-analytics-power-bi', creds = JSON.parse(readFileSync('.local/test-credentials.json', 'utf8')).accounts;
const b = await puppeteer.launch({executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, args: ['--no-sandbox']});
const login = async (p, who) => { const a = creds.find(x => x.email === who + '@adivas.test'), r = await fetch(BASE + '/api/portal', {method: 'POST', headers: {'Content-Type': 'application/json', Origin: BASE}, body: JSON.stringify({action: 'login', email: a.email, password: a.password})}); for (const ck of r.headers.getSetCookie()) { const [n, ...v] = ck.split(';')[0].split('='); await p.setCookie({name: n, value: v.join('='), url: BASE}); } };
for (const [mode, w, h, scheme] of [['desktop', 1366, 900, 'light'], ['mobile', 390, 844, 'light'], ['dark', 1366, 900, 'dark']]) {
  const p = await b.newPage(); await p.setViewport({width: w, height: h}); await p.emulateMediaFeatures([{name: 'prefers-color-scheme', value: scheme}]); await login(p, 'learner');
  await p.goto(`${BASE}/learn/course/${C}`, {waitUntil: 'networkidle2'}); await new Promise(r => setTimeout(r, 2500));
  await p.screenshot({path: `.local/review/da/course-${mode}-top.png`});
  await p.evaluate(() => document.querySelector('#lessons')?.scrollIntoView()); await new Promise(r => setTimeout(r, 300));
  await p.evaluate(() => { const m = document.querySelector('#lessons details.cc-mod'); if (m) m.open = true; const it = document.querySelector('#lessons details.cl-item'); if (it) it.open = true; }); await new Promise(r => setTimeout(r, 2500));
  await p.evaluate(() => document.querySelector('#lessons details.cl-item')?.scrollIntoView()); await p.screenshot({path: `.local/review/da/lesson-${mode}.png`});
  await p.evaluate(() => { const l = document.querySelector('#lessons details.cl-item .cl-code'); l?.scrollIntoView({block: 'center'}); }); await p.screenshot({path: `.local/review/da/lesson-code-${mode}.png`});
  await p.evaluate(() => { const lab = document.querySelector('#labs .cl-lab details'); if (lab) lab.open = true; }); const lb = await p.$('#labs .cl-lab'); await lb?.scrollIntoView(); await new Promise(r => setTimeout(r, 400)); await p.screenshot({path: `.local/review/da/lab-${mode}.png`});
  await p.evaluate(() => document.querySelector('#certification')?.scrollIntoView()); await p.screenshot({path: `.local/review/da/cert-${mode}.png`});
  console.log(mode, 'scrollWidth', await p.evaluate(() => document.documentElement.scrollWidth), 'of', w, 'errors:', await p.evaluate(() => [...document.querySelectorAll('[role=alert]')].map(e => e.textContent).join('|')));
  await p.close();
}
const pub = await b.newPage(); await pub.setViewport({width: 1366, height: 900}); await pub.goto(`${BASE}/school/courses/${C}`, {waitUntil: 'networkidle2'}); await pub.screenshot({path: '.local/review/da/public-top.png'}); await pub.evaluate(() => document.querySelector('#labs')?.scrollIntoView()); await pub.screenshot({path: '.local/review/da/public-labs.png'});
await pub.evaluate(() => document.querySelector('#certification')?.scrollIntoView()); await pub.screenshot({path: '.local/review/da/public-cert.png'});
await b.close();
