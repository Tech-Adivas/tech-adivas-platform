// Records which global style rules each audited page uses, so styles can be bundled per site (school, workspace, corporate).
//   node scripts/css-usage.mjs .local/usage.json     (demo must be running: npm run demo)
// A rule counts as used on a page when its selector matches an element there at desktop or phone width, ignoring media queries, the dark-theme
// prefix and interaction states (:hover, :focus, ...), so a rule is never dropped from a bundle just because the state was not active.
import puppeteer from 'puppeteer-core';
import {readFileSync, writeFileSync} from 'node:fs';
import {loadLib} from '../tests/load-ts.mjs';
import {plan, resolve} from './audit-plan.mjs';

const OUT = process.argv[2] || '.local/usage.json';
const BASE = process.env.BASE || 'http://localhost:3112';
if (!/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(BASE)) { console.error('Local demo only.'); process.exit(1); }
const mfa = await (await loadLib(['rbac', 'passwords', 'mfa']))('mfa');
const credFile = JSON.parse(readFileSync('.local/test-credentials.json', 'utf8')), creds = credFile.accounts;
const PLAN = plan(creds, credFile.links);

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

const used = () => {
  const norm = s => s.replace(/\s+/g, '').replace(/["']/g, '').replace(/::/g, ':').toLowerCase().replace(/\*(?=[:.\[#])/g, '').replace(/\(even\)/g, '(2n)').replace(/\(odd\)/g, '(2n+1)');
  const DYN = /:(hover|focus-visible|focus-within|focus|active|visited|target|checked|indeterminate|invalid|valid|user-invalid|placeholder-shown|open|disabled|enabled|empty|popover-open|modal)(?![\w-])/g;
  const PE = /::?(before|after|placeholder|marker|selection|first-line|first-letter|file-selector-button|backdrop|-webkit-[\w-]+|-moz-[\w-]+)(?![\w-])/g;
  const split = s => { const out = []; let d = 0, cur = ''; for (const ch of s) { if (ch === '(' || ch === '[') d++; if (ch === ')' || ch === ']') d--; if (ch === ',' && !d) { out.push(cur); cur = ''; } else cur += ch; } out.push(cur); return out.map(x => x.trim()).filter(Boolean); };
  const sheets = [...document.styleSheets].filter(s => s.href && /\/app\/layout\.css/.test(s.href));
  const out = {};
  for (const sh of sheets) { let list; try { list = sh.cssRules; } catch { continue; } const key = sh.href.replace(/\?.*/, '').replace(/^.*\/_next\/static\/css\//, '');
    const sel = [], hit = []; let i = 0;
    const walk = l => { for (const r of l) { if (r instanceof CSSStyleRule) { const k = i++; sel.push(norm(r.selectorText));
        if (split(r.selectorText).some(s => { let p = s.replace(/^html\[data-theme=["']?dark["']?\]\s*/, '').replace(PE, '').replace(/:not\(([^()]*)\)/g, (m, g) => new RegExp(DYN.source).test(g) ? '' : m).replace(DYN, ''); if (!p.trim() || /[>+~]\s*$/.test(p)) p += '*'; try { return !!document.querySelector(p); } catch { return true; } })) hit.push(k); }
      else if (r instanceof CSSKeyframesRule) {} else if (r.cssRules) walk(r.cssRules); } };
    walk(list); out[key] = {sel, hit}; }
  return out;
};

const browser = await puppeteer.launch({executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, args: ['--no-sandbox']});
const result = {sheets: {}, pages: {}};
for (const group of PLAN) {
  const ctx = await browser.createBrowserContext(), page = await ctx.newPage();
  if (group.acct) { const r = await signIn(page, group.acct).catch(e => 'error ' + e.message); if (r !== 'ok') { console.log(group.role, 'sign-in', r); await ctx.close(); continue; } }
  for (const w of [1440, 390]) {
    await page.setViewport({width: w, height: 900, isMobile: w < 500, hasTouch: w < 500});
    for (const planned of group.paths) {
      let path; try { path = await resolve(page, BASE, planned); } catch { path = null; } if (!path) { console.log(group.role, planned, 'no link'); continue; }
      try { await page.goto(BASE + path, {waitUntil: 'networkidle2', timeout: 60000}); } catch { console.log(group.role, path, 'load failed'); continue; }
      await new Promise(r => setTimeout(r, 400));
      const u = await Promise.race([page.evaluate(used), new Promise((_, rj) => setTimeout(() => rj(new Error('timeout')), 30000))]).catch(e => { console.log(group.role, path, e.message); return {}; }); console.log(group.role, w, path);
      for (const [sheet, {sel, hit}] of Object.entries(u)) { result.sheets[sheet] ||= sel; const k = planned.split('?')[0]; (result.pages[k] ||= {})[sheet] = [...new Set([...(result.pages[k][sheet] || []), ...hit])]; }
    }
  }
  await ctx.close(); console.log(group.role, 'done');
}
await browser.close();
writeFileSync(OUT, JSON.stringify(result));
console.log('usage written to', OUT);
