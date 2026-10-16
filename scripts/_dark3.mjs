import {readFileSync} from 'node:fs';
const src = readFileSync('scripts/dark-audit.mjs', 'utf8'); const scanSrc = src.slice(src.indexOf('const scan = () => {'), src.indexOf('const only'));
import puppeteer from 'puppeteer-core';
const BASE = 'http://localhost:3112';
const b = await puppeteer.launch({executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true});
const scan = eval('(' + scanSrc.replace('const scan = ', '').replace(/;\s*$/, '') + ')');
const sleep = ms => new Promise(r => setTimeout(r, ms));
const click = async (p, sel, text) => { await p.evaluate((sel, text) => { const el = [...document.querySelectorAll(sel)].find(x => !text || x.textContent.trim().includes(text)); if (el) el.click(); }, sel, text); await sleep(300); };
const report = async (p, label) => { const bad = await p.evaluate(scan); console.log(`${label}: ${bad.length}`); for (const x of bad.slice(0, 8)) console.log('   ', x.ratio, x.tag, JSON.stringify(x.text), x.fg, 'on', x.bg); };
try {
  const p = await b.newPage(); await p.setViewport({width: 1280, height: 900}); await p.evaluateOnNewDocument(() => { try { localStorage.setItem('theme', 'dark'); } catch {} });
  await p.goto(BASE + '/school/challenge', {waitUntil: 'networkidle2'}); await p.evaluate(() => document.documentElement.setAttribute('data-theme', 'dark')); await sleep(500);
  await p.select('select[name=audience]', 'school'); await p.type('[name=first]', 'Asha'); await p.type('[name=last]', 'K'); await p.type('[name=phone]', '9876543210'); await p.type('[name=email]', 'dark.audit@example.com'); await p.type('[name=organisation]', 'Madurai School'); await p.type('[name=place]', 'Madurai');
  await click(p, 'button[role=radio]', 'Programming'); await p.click('.cs-consent input'); await report(p, 'sign-up filled (school)'); await click(p, '.cs-go button'); await sleep(2500);
  await report(p, 'question 1'); await p.evaluate(() => document.querySelector('main input[type=radio],main input[type=checkbox]')?.click()); await sleep(200); await report(p, 'question 1, option chosen');
  for (let i = 0; i < 14; i++) { await p.evaluate(() => document.querySelector('main input[type=radio],main input[type=checkbox]')?.click()); await click(p, 'button', 'Next'); await sleep(120); }
  await click(p, 'button', 'See my result'); await sleep(2500); await report(p, 'result page'); await click(p, 'summary', 'How each'); await report(p, 'result, explanations open');
} finally { await b.close(); }
