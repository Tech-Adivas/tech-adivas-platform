// Quick accessibility checks (no external libraries) on the LOCAL demo: names for controls, headings, landmarks, duplicate ids, language, and text contrast.
//   node scripts/a11y-lite.mjs [roles,comma,separated]
import puppeteer from 'puppeteer-core';
import {readFileSync} from 'node:fs';
const BASE = process.env.BASE || 'http://localhost:3112';
if (!/localhost|127\.0\.0\.1/.test(BASE)) process.exit(1);
const creds = JSON.parse(readFileSync('.local/test-credentials.json', 'utf8')).accounts, by = p => creds.find(a => a.email.startsWith(p + '@'));
const pub = ['/', '/services', '/contact', '/school', '/school/path', '/school/courses', '/school/courses/ai-productivity', '/school/help', '/school/how-you-learn', '/school/challenge', '/school/certificates', '/school/contact', '/school/privacy', '/privacy', '/verify', '/learn', '/learn/reset'];
const PLAN = {
  visitor: [null, pub],
  learner: ['learner', ['/learn/home', '/learn/launchpad', '/learn/assignments', '/learn/quiz', '/learn/results', '/learn/profile', '/learn/passport', '/learn/placements', '/learn/interview', '/learn/resume', '/learn/course/computer-basics', '/notifications']],
  trainer: ['trainer', ['/trainer', '/trainer/assignments', '/trainer/quizzes', '/trainer/announcements', '/admin/questions']],
  parent: ['parent', ['/parent']],
  counsellor: ['counsellor', ['/admin/leads']],
  finance: ['finance', ['/admin/fees']],
  admin: ['institute', ['/admin', '/admin?tab=accounts', '/admin/batches', '/admin/certificates', '/admin/guardians', '/admin/studio', '/admin/placements', '/admin/recommendations', '/admin/bulk-accounts', '/admin/ai-usage', '/admin/data-requests']],
};
const only = (process.argv[2] || Object.keys(PLAN).join(',')).split(',');
const check = () => {
  const out = [], seen = {};
  const name = el => (el.getAttribute('aria-label') || '').trim() || (el.getAttribute('aria-labelledby') ? [...el.getAttribute('aria-labelledby').split(' ')].map(i => document.getElementById(i)?.textContent || '').join('').trim() : '') || (el.getAttribute('title') || '').trim();
  const visible = el => { const r = el.getBoundingClientRect(), cs = getComputedStyle(el); return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none'; };
  if (!document.documentElement.lang) out.push('html has no lang');
  if (!document.title.trim()) out.push('no <title>');
  const h1 = document.querySelectorAll('h1').length; if (h1 !== 1) out.push('h1 count ' + h1);
  if (document.querySelectorAll('main,[role=main]').length !== 1) out.push('main landmarks: ' + document.querySelectorAll('main,[role=main]').length);
  let last = 0; for (const h of document.querySelectorAll('h1,h2,h3,h4,h5,h6')) { if (!visible(h)) continue; const l = +h.tagName[1]; if (last && l > last + 1) { out.push(`heading jumps h${last} to h${l}: "${h.textContent.trim().slice(0, 30)}"`); break; } last = l; }
  for (const el of document.querySelectorAll('input:not([type=hidden]),select,textarea')) { if (!visible(el) || el.closest('[aria-hidden=true],[inert]')) continue; const lab = el.labels && el.labels.length ? [...el.labels].map(l => l.textContent).join('').trim() : ''; if (!lab && !name(el) && !el.closest('label')) out.push('control without a name: ' + el.tagName.toLowerCase() + '[name=' + (el.name || '') + ']'); }
  for (const el of document.querySelectorAll('button,a[href],[role=button]')) { if (!visible(el)) continue; if (!el.textContent.trim() && !name(el) && !el.querySelector('img[alt]:not([alt=""])')) out.push('empty ' + el.tagName.toLowerCase() + ' ' + (el.getAttribute('href') || el.className).toString().slice(0, 30)); }
  for (const el of document.querySelectorAll('img')) if (!el.hasAttribute('alt')) out.push('img without alt ' + (el.getAttribute('src') || '').slice(0, 30));
  for (const el of document.querySelectorAll('[id]')) { if (seen[el.id]) out.push('duplicate id ' + el.id); seen[el.id] = 1; }
  // contrast
  const parse = c => { const m = c.match(/rgba?\(([^)]+)\)/); if (!m) return null; const p = m[1].split(',').map(Number); return {r: p[0], g: p[1], b: p[2], a: p.length > 3 ? p[3] : 1}; };
  const lum = c => { const f = v => { v /= 255; return v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); }; return .2126 * f(c.r) + .7152 * f(c.g) + .0722 * f(c.b); };
  const bgOf = el => { let r = 255, g = 255, b = 255; const chain = []; for (let p = el; p; p = p.parentElement) { const c = parse(getComputedStyle(p).backgroundColor); if (c && c.a > 0) { chain.push(c); if (c.a >= 1) break; } } for (const c of chain.reverse()) { r = c.r * c.a + r * (1 - c.a); g = c.g * c.a + g * (1 - c.a); b = c.b * c.a + b * (1 - c.a); } return {r, g, b}; };
  const bad = new Map();
  for (const el of document.querySelectorAll('body *')) {
    if (!el.childNodes.length || ![...el.childNodes].some(n => n.nodeType === 3 && n.textContent.trim())) continue;
    if (!visible(el) || el.closest('.sr-only')) continue;
    const cs = getComputedStyle(el); if (cs.backgroundImage !== 'none' && /gradient/.test(cs.backgroundImage)) continue; if (cs.webkitTextFillColor === 'rgba(0, 0, 0, 0)') continue;
    const fg = parse(cs.color); if (!fg) continue; const bg = bgOf(el); const a = fg.a, mix = {r: fg.r * a + bg.r * (1 - a), g: fg.g * a + bg.g * (1 - a), b: fg.b * a + bg.b * (1 - a)};
    const L1 = lum(mix), L2 = lum(bg), ratio = (Math.max(L1, L2) + .05) / (Math.min(L1, L2) + .05), size = parseFloat(cs.fontSize), bold = +cs.fontWeight >= 700, large = size >= 24 || (size >= 18.66 && bold);
    if (ratio < (large ? 3 : 4.5) - 0.01) { const k = cs.color + ' on ' + `rgb(${Math.round(bg.r)},${Math.round(bg.g)},${Math.round(bg.b)})`; if (!bad.has(k)) bad.set(k, {ratio: ratio.toFixed(2), sample: el.textContent.trim().slice(0, 28) + ' <' + el.tagName.toLowerCase() + '.' + String(el.className).split(' ').slice(0, 2).join('.') + '>', n: 0}); bad.get(k).n++; }
  }
  for (const [k, v] of [...bad].slice(0, 4)) out.push(`low contrast ${v.ratio}:1 (${k}) x${v.n} e.g. "${v.sample}"`);
  return out;
};
const browser = await puppeteer.launch({executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, args: ['--no-sandbox']});
let total = 0;
for (const role of only) {
  const [who, paths] = PLAN[role], page = await (await browser.createBrowserContext()).newPage(); await page.setViewport({width: 1366, height: 820}); if (process.env.DARK) await page.emulateMediaFeatures([{name: 'prefers-color-scheme', value: 'dark'}]);
  if (who) { const a = by(who), r = await fetch(BASE + '/api/portal', {method: 'POST', headers: {'Content-Type': 'application/json', Origin: BASE}, body: JSON.stringify({action: 'login', email: a.email, password: a.password})}); const ck = r.headers.getSetCookie().map(x => x.split(';')[0]); for (const c of ck) { const [n, ...v] = c.split('='); await page.setCookie({name: n, value: v.join('='), url: BASE}); } }
  for (const p of paths) {
    await page.goto(BASE + p, {waitUntil: 'domcontentloaded'}).catch(() => {}); await new Promise(r => setTimeout(r, +(process.env.WAIT || 2800)));
    const found = await page.evaluate(check); if (found.length) { total += found.length; console.log(`[${role}] ${p}`); for (const f of found) console.log('   - ' + f); }
  }
}
await browser.close(); console.log(total ? `\n${total} finding(s)` : '\nno findings');
