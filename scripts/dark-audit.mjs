// Night-mode audit: finds visible text whose colour is too close to the colour behind it (looks "transparent" or black on dark).
//   node scripts/dark-audit.mjs [path ...]    (local demo only; signs in as the demo roles where a path needs it)
import puppeteer from 'puppeteer-core';
import {readFileSync} from 'node:fs';
const THEME = process.env.THEME === 'light' ? 'light' : 'dark';   // THEME=light also finds dark text on dark cards in the light theme
const BASE = process.env.BASE || 'http://localhost:3112';
if (!/localhost|127\.0\.0\.1/.test(BASE)) process.exit(1);
const PUBLIC = ['/school', '/school/courses', '/school/courses/ai-productivity', '/school/courses/mern-full-stack', '/school/diagnostic', '/school/proof', '/school/clinic', '/school/admissions', '/school/programmes', '/school/programmes/paise', '/school/help', '/school/path', '/school/how-you-learn', '/school/contact', '/school/certificates', '/school/privacy', '/learn', '/verify'];   // the corporate pages (/, /services, /contact) have no dark theme, so forcing it there only reports false positives
const ROLES = {learner: ['/learn/home', '/learn/assignments', '/learn/quiz', '/learn/results', '/learn/certificates', '/learn/profile'], academic: ['/admin/studio', '/admin/questions', '/admin/batches'], institute: ['/admin', '/admin/leads']};
const b = await puppeteer.launch({executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true});
const scan = () => {
  const parse = c => { const m = c.match(/rgba?\(([^)]+)\)/); if (!m) return null; const p = m[1].split(/[ ,/]+/).filter(Boolean).map(Number); return {r: p[0], g: p[1], b: p[2], a: p.length > 3 ? p[3] : 1}; };
  const lum = c => { const f = v => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }; return .2126 * f(c.r) + .7152 * f(c.g) + .0722 * f(c.b); };
  const mix = (top, under) => ({r: top.r * top.a + under.r * (1 - top.a), g: top.g * top.a + under.g * (1 - top.a), b: top.b * top.a + under.b * (1 - top.a), a: 1});
  const bgOf = el => { const stack = []; for (let e = el; e; e = e.parentElement) { const cs = getComputedStyle(e); if (cs.backgroundImage !== 'none') { const cols = [...cs.backgroundImage.matchAll(/rgba?\([^)]*\)/g)].map(m => parse(m[0])).filter(c => c && c.a >= .85); if (cols.length) return {grad: cols}; if (!/^linear-gradient\(.*(transparent|rgba\([^)]*,\s*0\))/.test(cs.backgroundImage)) return null; } const c = parse(cs.backgroundColor); if (c && c.a > 0) { stack.push(c); if (c.a >= 1) break; } } let base = {r: 13, g: 15, b: 25, a: 1}; for (const c of stack.reverse()) base = mix(c, base); return base; };
  const out = [], seen = new Set();
  for (const el of document.querySelectorAll('body *')) {
    if (!el.childNodes.length || ![...el.childNodes].some(n => n.nodeType === 3 && n.textContent.trim())) continue;
    const r = el.getBoundingClientRect(); if (!r.width || !r.height) continue; if (el.closest('button:disabled,[aria-disabled=true],input:disabled')) continue;   // disabled controls are exempt from the contrast rule
    const cs = getComputedStyle(el); if (cs.visibility === 'hidden' || cs.display === 'none' || +cs.opacity === 0) continue;
    let op = 1; for (let e = el; e; e = e.parentElement) op *= +getComputedStyle(e).opacity; if (op < .05) continue;
    const bg0 = bgOf(el); if (!bg0) continue; const fg = parse(cs.color); if (!fg) continue;
    const rt = u => { const f = mix({...fg, a: fg.a * op}, u), l1 = lum(f), l2 = lum(u); return (Math.max(l1, l2) + .05) / (Math.min(l1, l2) + .05); };
    const bg = bg0.grad ? bg0.grad[0] : bg0, ratio = bg0.grad ? Math.min(...bg0.grad.map(rt)) : rt(bg0), size = parseFloat(cs.fontSize);
    if (ratio < (size >= 24 ? 3 : 4.5) && ratio < 4.5) { const key = el.tagName + '.' + String(el.className).slice(0, 40) + '|' + el.textContent.trim().slice(0, 30); if (!seen.has(key)) { seen.add(key); out.push({ratio: +ratio.toFixed(2), tag: el.tagName.toLowerCase() + (el.className && typeof el.className === 'string' ? '.' + el.className.split(' ')[0] : ''), text: el.textContent.trim().slice(0, 40), fg: cs.color, bg: `rgb(${Math.round(bg.r)},${Math.round(bg.g)},${Math.round(bg.b)})`}); } }
  }
  return out.sort((a, c) => a.ratio - c.ratio);
};
const only = process.argv.slice(2);
const CREDS = (() => { try { return JSON.parse(readFileSync('.local/test-credentials.json', 'utf8')).accounts; } catch { return []; } })();   // written by `npm run demo`
async function run(label, paths, email) {
  const p = await b.newPage(); await p.setViewport({width: 1280, height: 900}); await p.evaluateOnNewDocument(t => { try { localStorage.setItem('theme', t); } catch {} }, THEME);
  if (email) { await p.goto(BASE + '/learn', {waitUntil: 'networkidle2'}); await new Promise(r => setTimeout(r, 600)); const acct = CREDS.find(a => a.email === email); if (!acct) { console.log(label, 'no demo account for', email); await p.close(); return; }
    await p.evaluate(async (e, pw) => { try { await fetch('/api/portal', {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify({action: 'login', email: e, password: pw})}); } catch {} }, email, acct.password).catch(() => {});   // the page may navigate once signed in
    await new Promise(r => setTimeout(r, 1500)); }
  for (const path of paths) {
    try { await p.goto(BASE + path, {waitUntil: 'networkidle2', timeout: 45000}); } catch { console.log(label, path, 'load failed'); continue; }
    await p.evaluate(t => { document.documentElement.setAttribute('data-theme', t); }, THEME); await new Promise(r => setTimeout(r, 600));
    const bad = await p.evaluate(scan); console.log(`${label} ${path}: ${bad.length} low-contrast`); for (const x of bad.slice(0, 8)) console.log('   ', x.ratio, x.tag, JSON.stringify(x.text), x.fg, 'on', x.bg);
  }
  await p.close();
}
try {
  if (!only.length) { await run('public', PUBLIC); for (const [role, paths] of Object.entries(ROLES)) await run(role, paths, role + '@adivas.test'); } else await run('custom', only, null);
} finally { await b.close(); }
