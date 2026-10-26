import {readFileSync} from 'node:fs';
const src = readFileSync('scripts/dark-audit.mjs', 'utf8'); const scanSrc = src.slice(src.indexOf('const scan = () => {'), src.indexOf('const only'));
import puppeteer from 'puppeteer-core';
const BASE = process.env.BASE || 'http://localhost:3112';
if (!/localhost|127\.0\.0\.1/.test(BASE)) process.exit(1);   // local demo only
const b = await puppeteer.launch({executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true});
const scan = eval('(' + scanSrc.replace('const scan = ', '').replace(/;\s*$/, '') + ')');
const sleep = ms => new Promise(r => setTimeout(r, ms));
const click = async (p, sel, text) => { await p.evaluate((sel, text) => { const el = [...document.querySelectorAll(sel)].find(x => !text || x.textContent.trim().includes(text)); if (el) el.click(); }, sel, text); await sleep(300); };
const report = async (p, label) => { const bad = await p.evaluate(scan); console.log(`${label}: ${bad.length}`); for (const x of bad.slice(0, 8)) console.log('   ', x.ratio, x.tag, JSON.stringify(x.text), x.fg, 'on', x.bg); };
try {
  const p = await b.newPage(); await p.setViewport({width: 1280, height: 900}); await p.evaluateOnNewDocument(() => { try { localStorage.setItem('theme', 'dark'); } catch {} });
  await p.goto(BASE + '/school/diagnostic', {waitUntil: 'networkidle2'}); await p.evaluate(() => document.documentElement.setAttribute('data-theme', 'dark')); await sleep(500);
  await click(p, 'button[role=radio]', 'College'); await click(p, 'button[role=radio]', 'Programming'); await p.click('.nx-check input'); await report(p, 'start screen filled (college)'); await click(p, 'button', 'Start the diagnostic'); await sleep(2500);
  await report(p, 'question 1'); await p.evaluate(() => document.querySelector('main input[type=radio],main input[type=checkbox]')?.click()); await sleep(200); await report(p, 'question 1, option chosen');
  for (let i = 0; i < 14; i++) { await p.evaluate(() => document.querySelector('main input[type=radio],main input[type=checkbox]')?.click()); await click(p, 'button', 'Next'); await sleep(120); }
  await click(p, 'button', 'Finish'); await sleep(800); await report(p, 'ready screen'); await click(p, 'button', 'Verify and unlock'); await sleep(500); await report(p, 'unlock form');
} finally { await b.close(); }
