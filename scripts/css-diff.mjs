// Proves a stylesheet refactor changes nothing on screen. Visits the same screens as ui-audit.mjs (every role, desktop and phone, light and dark)
// and records the computed style of every visible element. Run once before a CSS change and once after, then compare:
//   node scripts/css-diff.mjs snap .local/css-before      (demo must be running: npm run demo)
//   node scripts/css-diff.mjs snap .local/css-after
//   node scripts/css-diff.mjs diff .local/css-before .local/css-after
// Local demo only. ROLES=visitor,learner limits the roles; THEMES=light limits the themes; BRAND=classic|bright pins the look; PAGES=<regex> limits the pages; SETTLE=<ms> waits longer for data to load.
import puppeteer from 'puppeteer-core';
import {mkdirSync, readFileSync, writeFileSync, readdirSync, existsSync} from 'node:fs';
import {loadLib} from '../tests/load-ts.mjs';
import {plan, resolve, slug} from './audit-plan.mjs';

const [mode, A, B] = process.argv.slice(2);
const PROPS = ['display', 'position', 'top', 'left', 'width', 'height', 'margin-top', 'margin-right', 'margin-bottom', 'margin-left', 'padding-top', 'padding-right', 'padding-bottom', 'padding-left',
  'border-top-width', 'border-right-width', 'border-bottom-width', 'border-left-width', 'border-top-color', 'border-bottom-color', 'border-left-color', 'border-right-color', 'border-top-style', 'border-radius',
  'color', 'background-color', 'background-image', 'box-shadow', 'font-family', 'font-size', 'font-weight', 'line-height', 'letter-spacing', 'text-transform', 'text-align', 'text-decoration-line',
  'gap', 'row-gap', 'column-gap', 'flex-direction', 'flex-wrap', 'justify-content', 'align-items', 'grid-template-columns', 'opacity', 'visibility', 'overflow-x', 'z-index', 'outline-style', 'max-width', 'min-height', 'white-space', 'transform', 'cursor'];

if (mode === 'diff') {
  let total = 0;
  for (const f of readdirSync(A).filter(f => f.endsWith('.json'))) {
    if (!existsSync(`${B}/${f}`)) { console.log('missing in after:', f); continue; }
    const a = JSON.parse(readFileSync(`${A}/${f}`, 'utf8')), b = JSON.parse(readFileSync(`${B}/${f}`, 'utf8'));
    const keys = new Set([...Object.keys(a), ...Object.keys(b)]); const out = [];
    for (const k of keys) {
      if (!a[k] || !b[k]) { out.push(`${k}: ${a[k] ? 'gone' : 'new'}`); continue; }
      const d = PROPS.map((p, i) => a[k][i] !== b[k][i] ? `${p} ${a[k][i]} → ${b[k][i]}` : null).filter(Boolean);
      if (d.length) out.push(`${k}: ${d.join('; ')}`);
    }
    if (out.length) { total += out.length; console.log(`\n## ${f.replace('.json', '')} (${out.length})`); for (const l of out.slice(0, 12)) console.log('  ' + l.slice(0, 300)); }
  }
  console.log(`\n${total} differing elements`); process.exit(total ? 1 : 0);
}
if (mode !== 'snap' || !A) { console.error('usage: snap <dir> | diff <before> <after>'); process.exit(2); }

const BASE = process.env.BASE || 'http://localhost:3112';
if (!/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(BASE)) { console.error('Local demo only.'); process.exit(1); }
const mfa = await (await loadLib(['rbac', 'passwords', 'mfa']))('mfa');
const credFile = JSON.parse(readFileSync('.local/test-credentials.json', 'utf8')), creds = credFile.accounts;
const PLAN = plan(creds, credFile.links);
const WIDTHS = [{name: 'desktop', w: 1440, h: 900}, {name: 'mobile', w: 390, h: 844}];
const THEMES = (process.env.THEMES || 'light,dark').split(',');

async function signIn(page, acct) {
  await page.goto(BASE + '/learn', {waitUntil: 'domcontentloaded'});
  const code = acct.secret ? mfa.hotp(mfa.base32Decode(acct.secret), mfa.timeStep(Date.now())) : null;
  return page.evaluate(async (email, password, code) => {
    const post = (u, b) => fetch(u, {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(b)}).then(r => r.json().then(j => ({s: r.status, j})));
    const l = await post('/api/portal', {action: 'login', email, password}); if (l.s !== 200) return 'login ' + l.s;
    if (l.j.mfa === 'required') { const v = await post('/api/auth', {action: 'mfa-verify', code}); if (v.s !== 200) return 'mfa ' + v.s; }
    return 'ok';
  }, acct.email, acct.password, code);
}

// Keyed by a stable DOM path (tag + class + sibling index) so dynamic text does not shift keys.
const collect = props => {
  const out = {}; document.documentElement.classList.add('css-diff');
  const key = el => { const parts = []; for (let e = el; e && e !== document.documentElement; e = e.parentElement) { const i = e.parentElement ? [...e.parentElement.children].indexOf(e) : 0; parts.unshift(e.tagName.toLowerCase() + (typeof e.className === 'string' && e.className ? '.' + e.className.trim().split(/\s+/).slice(0, 3).join('.') : '') + ':' + i); } return parts.join('>'); };
  for (const el of [document.documentElement, ...document.querySelectorAll('body, body *')]) {
    if (['SCRIPT', 'STYLE', 'LINK', 'META', 'NOSCRIPT', 'TEMPLATE'].includes(el.tagName) || el.closest('svg') && el.tagName !== 'svg') continue;
    const cs = getComputedStyle(el); if (cs.display === 'none') continue;
    const vals = props.map(p => cs.getPropertyValue(p)); const r = el.getBoundingClientRect();
    vals[props.indexOf('top')] = String(Math.round(r.top + scrollY)); vals[props.indexOf('left')] = String(Math.round(r.left)); vals[props.indexOf('width')] = String(Math.round(r.width)); vals[props.indexOf('height')] = String(Math.round(r.height));
    out[key(el)] = vals;
  }
  return out;
};

const browser = await puppeteer.launch({executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, args: ['--no-sandbox']});
mkdirSync(A, {recursive: true});
const only = process.env.ROLES ? process.env.ROLES.split(',') : null;
for (const group of PLAN) {
  if (only && !only.includes(group.role)) continue;
  const ctx = await browser.createBrowserContext(), page = await ctx.newPage();
  if (group.acct) { const r = await signIn(page, group.acct).catch(e => 'error ' + String(e.message).slice(0, 40)); if (r !== 'ok') { console.log(group.role, 'sign-in', r); await ctx.close(); continue; } }
  // BRAND=classic or BRAND=bright pins the look (the site picks one from a saved browser setting), so a run never depends on what is saved.
  if (process.env.BRAND) await page.evaluateOnNewDocument(b => { try { localStorage.setItem('adivas-brand', b); } catch {} }, process.env.BRAND);
  await page.evaluateOnNewDocument(() => { const s = document.createElement('style'); s.textContent = '*,*::before,*::after{animation:none!important;transition:none!important;caret-color:transparent!important}'; document.addEventListener('DOMContentLoaded', () => document.head.appendChild(s)); });
  for (const theme of THEMES) {
    await page.emulateMediaFeatures([{name: 'prefers-color-scheme', value: theme}, {name: 'prefers-reduced-motion', value: 'reduce'}]);
    for (const vp of WIDTHS) {
      await page.setViewport({width: vp.w, height: vp.h, deviceScaleFactor: 1, isMobile: vp.name === 'mobile', hasTouch: vp.name === 'mobile'});
      for (const planned of group.paths) {
        if (process.env.PAGES && !new RegExp(process.env.PAGES).test(planned)) continue;
        const name = `${group.role}-${theme}-${vp.name}-${slug(planned)}`;
        let path; try { path = await resolve(page, BASE, planned); } catch { path = null; } if (!path) { console.log(name, 'no link to follow'); continue; }
        try { await page.goto(BASE + path, {waitUntil: 'networkidle2', timeout: 60000}); } catch (e) { console.log(name, 'load', String(e.message).slice(0, 60)); continue; }
        await new Promise(r => setTimeout(r, +process.env.SETTLE || 600));
        try { writeFileSync(`${A}/${name}.json`, JSON.stringify(await page.evaluate(collect, PROPS))); } catch (e) { console.log(name, String(e.message).slice(0, 80)); }
        if (process.env.SHOTS) await page.screenshot({path: `${A}/${name}.png`, fullPage: true});
      }
    }
  }
  await ctx.close();
}
await browser.close();
console.log('snapshot written to', A);
