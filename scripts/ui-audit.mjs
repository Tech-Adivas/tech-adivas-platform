// Visits every screen as every role in a real Chrome at desktop and phone width and reports layout and runtime problems.
// Local demo only:   npm run demo   (in another terminal), then   node scripts/ui-audit.mjs [outDir]
// Needs Google Chrome installed (puppeteer-core drives it) and .local/test-credentials.json from the demo.
import puppeteer from 'puppeteer-core';
import {appendFileSync, mkdirSync, readFileSync, writeFileSync} from 'node:fs';
import {loadLib} from '../tests/load-ts.mjs';
import {plan, resolve, slug} from './audit-plan.mjs';

const BASE = process.env.BASE || 'http://localhost:3112', OUT = process.argv[2] || '.local/ui-audit';
if (!/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(BASE)) { console.error('Local demo only.'); process.exit(1); }
const mfa = await (await loadLib(['rbac', 'passwords', 'mfa']))('mfa');
const credFile = JSON.parse(readFileSync('.local/test-credentials.json', 'utf8')), creds = credFile.accounts;
const WIDTHS = [{name: 'desktop', w: 1440, h: 900}, {name: 'mobile', w: 390, h: 844}];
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

const inspect = () => {
  const vw = innerWidth, out = {overflow: [], clipped: [], badImg: [], tiny: 0, tinyList: [], h1: document.querySelectorAll('h1').length, text: /undefined|NaN|\[object|null</.test(document.body.innerText)};
  // WCAG 2.5.8: 24px minimum; phones are held to 30px. Links inside a sentence or a comma-separated list are exempt (the inline exception).
  const minTap = vw < 500 ? 30 : 24;
  const hasText = n => n && [...n.childNodes].some(c => c.nodeType === 3 && c.textContent.replace(/[\s,·]/g, '').length);
  const inSentence = el => el.tagName === 'A' && (hasText(el.parentElement) || (['SPAN', 'STRONG', 'EM', 'B'].includes(el.parentElement.tagName) && (hasText(el.parentElement.parentElement) || el.parentElement.parentElement.children.length > 1 && /^(SPAN)$/.test(el.parentElement.tagName))));
  const scroller = el => { for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) { const o = getComputedStyle(p).overflowX; if (o === 'auto' || o === 'scroll' || o === 'hidden' || o === 'clip') return true; } return false; };
  for (const el of document.querySelectorAll('body *')) {
    const cs = getComputedStyle(el); if (cs.display === 'none' || cs.visibility === 'hidden' || cs.position === 'fixed') continue;
    const r = el.getBoundingClientRect(); if (!r.width || !r.height) continue;
    if (r.right > vw + 1 && !scroller(el) && out.overflow.length < 5) out.overflow.push(el.tagName.toLowerCase() + '.' + String(el.className).slice(0, 30) + ' right=' + Math.round(r.right));
    if (['A', 'BUTTON'].includes(el.tagName) && (r.height < minTap || r.width < minTap) && r.top < 4000 && !el.closest('nav,header') && !inSentence(el)) { out.tiny++; if (out.tinyList.length < 4) out.tinyList.push((el.textContent || '').trim().slice(0, 24) + '@' + Math.round(r.height) + 'px'); }
    if (el.tagName === 'IMG' && el.complete && !el.naturalWidth && out.badImg.length < 3) out.badImg.push(el.getAttribute('src'));
    if (el.children.length === 0 && !el.closest('.sr-only,.fld-err') && el.scrollWidth > el.clientWidth + 2 && ['hidden', 'clip'].includes(cs.overflowX) && cs.textOverflow !== 'ellipsis' && out.clipped.length < 3) out.clipped.push((el.textContent || '').trim().slice(0, 30));
  }
  // buttons that overlap or touch (less than 4px apart) — they read as one control and are easy to mis-tap
  out.crowded = [];
  const btns = [...document.querySelectorAll('button, a.ds-btn, a.button, .au-btn, .sh-btn')].filter(b => { const cs = getComputedStyle(b), r = b.getBoundingClientRect(); return cs.display !== 'none' && cs.visibility !== 'hidden' && r.width > 0 && r.height > 0 && !b.closest('[role=tablist],.appbar,.bx-seg,.ds-seg,.pl-lang,.cg-lang,.pw-field,nav'); });
  const rects = btns.map(b => b.getBoundingClientRect());
  for (let i = 0; i < btns.length && out.crowded.length < 4; i++) for (let j = i + 1; j < btns.length; j++) {
    if (btns[i].contains(btns[j]) || btns[j].contains(btns[i])) continue;
    const a = rects[i], c = rects[j], gapX = Math.max(c.left - a.right, a.left - c.right), gapY = Math.max(c.top - a.bottom, a.top - c.bottom);
    if (gapX < 4 && gapY < 4) { out.crowded.push(`"${(btns[i].textContent || '').trim().slice(0, 16)}" / "${(btns[j].textContent || '').trim().slice(0, 16)}" gap ${Math.round(Math.max(gapX, gapY))}px`); break; }
  }
  return out;
};

const browser = await puppeteer.launch({executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, args: ['--no-sandbox']});
mkdirSync(OUT, {recursive: true});
const report = [];
for (const group of PLAN) {
  const only = process.env.ROLES ? process.env.ROLES.split(',') : null; if (only && !only.includes(group.role)) continue;
  const ctx = await browser.createBrowserContext(), page = await ctx.newPage();
  if (group.acct) { const r = await signIn(page, group.acct); if (r !== 'ok') { report.push({role: group.role, path: '(sign-in)', problem: r}); await ctx.close(); continue; } }
  const logs = [];
  page.on('console', m => { if (m.type() === 'error') logs.push('console: ' + m.text().slice(0, 140)); });
  page.on('pageerror', e => logs.push('pageerror: ' + String(e.message).slice(0, 140)));
  page.on('response', r => { const s = r.status(); if (s >= 400 && r.url().startsWith(BASE) && !/\/api\/(notifications|corporate-queries)/.test(r.url()) && s !== 401 && s !== 403) logs.push(s + ' ' + r.url().replace(BASE, '').slice(0, 90)); });
  for (const vp of WIDTHS) {
    await page.setViewport({width: vp.w, height: vp.h, deviceScaleFactor: 1, isMobile: vp.name === 'mobile', hasTouch: vp.name === 'mobile'});
    for (const planned of group.paths) {
      let path; try { path = await resolve(page, BASE, planned); } catch { path = null; }
      if (!path) { report.push({role: group.role, vp: vp.name, path: planned, problem: 'no link in the demo data to follow'}); continue; }
      logs.length = 0;
      try { await page.goto(BASE + path, {waitUntil: 'domcontentloaded', timeout: 45000}); } catch (e) { report.push({role: group.role, vp: vp.name, path, problem: 'load ' + String(e.message).slice(0, 60)}); continue; }
      await new Promise(r => setTimeout(r, 1800));
      let res; try { res = await page.evaluate(inspect); } catch (e) { report.push({role: group.role, vp: vp.name, path, problem: 'navigated away during check'}); continue; }
      const file = `${OUT}/${group.role}-${vp.name}-${slug(planned)}.png`;
      await page.screenshot({path: file, fullPage: true});
      const problems = [];
      if (res.overflow.length) problems.push('OVERFLOW ' + res.overflow.join(' | '));
      if (res.badImg.length) problems.push('BROKEN IMG ' + res.badImg.join(','));
      if (res.clipped.length) problems.push('CLIPPED ' + res.clipped.join(' | '));
      if (res.crowded.length) problems.push('BUTTONS TOUCH ' + res.crowded.join(' | '));
      if (res.text) problems.push('raw text (undefined/NaN/[object])');
      if (res.h1 !== 1 && !/^\/(learn|admin|trainer|parent|notifications|recruiter)/.test(path)) problems.push('h1 count ' + res.h1);
      if (res.tiny > 6) problems.push('small tap targets: ' + res.tiny + ' (' + res.tinyList.join(', ') + ')');
      if (logs.length) problems.push('LOGS ' + [...new Set(logs)].slice(0, 3).join(' || '));
      report.push({role: group.role, vp: vp.name, path, file, problems}); appendFileSync(`${OUT}/progress.log`, `${group.role} ${vp.name} ${path} ${problems.length ? problems.join('; ') : 'ok'}\n`);
    }
  }
  await ctx.close();
}
await browser.close();
writeFileSync(`${OUT}/report.json`, JSON.stringify(report, null, 1));
const bad = report.filter(r => r.problem || r.problems?.length);
console.log(`checked ${report.length} screens, ${bad.length} with findings`);
for (const r of bad) console.log(`- [${r.role}/${r.vp || ''}] ${r.path}: ${r.problem || r.problems.join('; ')}`);
