import {readFileSync} from 'node:fs';
const src = readFileSync('scripts/dark-audit.mjs', 'utf8'); const scanSrc = src.slice(src.indexOf('const scan = () => {'), src.indexOf('const only')); 
import puppeteer from 'puppeteer-core';
const BASE = process.env.BASE || 'http://localhost:3112';
if (!/localhost|127\.0\.0\.1/.test(BASE)) process.exit(1);   // local demo only
const b = await puppeteer.launch({executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true});
const scan = eval('(' + scanSrc.replace('const scan = ', '').replace(/;\s*$/, '') + ')');
const click = async (p, sel, text) => { await p.evaluate((sel, text) => { const el = [...document.querySelectorAll(sel)].find(x => !text || x.textContent.trim().includes(text)); if (el) el.click(); }, sel, text); await new Promise(r => setTimeout(r, 350)); };
const report = async (p, label) => { const bad = await p.evaluate(scan); console.log(`${label}: ${bad.length}`); for (const x of bad.slice(0, 8)) console.log('   ', x.ratio, x.tag, JSON.stringify(x.text), x.fg, 'on', x.bg); };
const page = async path => { const p = await b.newPage(); await p.setViewport({width: 1280, height: 900}); await p.evaluateOnNewDocument(() => { try { localStorage.setItem('adivas-theme', 'dark'); localStorage.setItem('theme', 'dark'); } catch {} }); await p.goto(BASE + path, {waitUntil: 'networkidle2'}); await p.evaluate(() => document.documentElement.setAttribute('data-theme', 'dark')); await new Promise(r => setTimeout(r, 500)); return p; };
try {
  let p = await page('/school/diagnostic'); await click(p, 'button[role=radio]', 'College'); await click(p, 'button[role=radio]', 'Programming'); await click(p, 'button', 'Start the diagnostic'); await report(p, 'diagnostic: chips chosen + notice error shown'); await p.close();
  p = await page('/school/career'); await click(p, 'button', 'College'); await new Promise(r => setTimeout(r, 500)); await p.evaluate(() => document.querySelectorAll('fieldset').forEach(f => f.querySelector('input[type=radio]')?.click())); await report(p, 'career: level chosen, answers ticked'); await p.close();
  p = await page('/school/courses/mern-full-stack'); await p.evaluate(() => document.getElementById('practice')?.scrollIntoView()); await click(p, '.cc button', 'College'); await p.evaluate(() => document.querySelector('#practice input[type=radio]')?.click()); await click(p, 'button', 'Check my answer'); await report(p, 'course: practice answered and checked'); await p.close();
  p = await page('/school'); for (const t of ['Circuit', 'Ticket', 'Projects']) { await click(p, '[role=tab]', t); await report(p, 'home hero tab ' + t); } await click(p, '.rh-nodes button', 'Cloud'); await click(p, '[role=tab]', 'Circuit'); await report(p, 'home hero circuit, area picked'); await p.close();
  p = await page('/school/path'); await click(p, 'button', 'Programming'); await click(p, 'button', 'Show'); await report(p, 'path finder'); await p.close();
  p = await page('/school/contact'); await click(p, 'button[type=submit], form button', 'Send'); await report(p, 'contact form errors'); await p.close();
} finally { await b.close(); }
