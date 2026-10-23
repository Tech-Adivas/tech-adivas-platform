#!/usr/bin/env node
/* Release acceptance test for the public websites: layout, size, overflow, links and the main visitor flows. See docs/adivas/37-LAYOUT-SYSTEM.md.
 *
 *   bash scripts/demo-local.sh                       # in one terminal (school site on http://localhost:3112)
 *   node scripts/ui-check.mjs [baseUrl]              # exit code 1 and a table of failures when anything is wrong
 *   APP_SURFACE=tcps node scripts/ui-check.mjs http://localhost:3113     # the TCPS site (start it with APP_SURFACE=tcps)
 *
 * Environment: WIDTHS=375,1440  THEMES=light  ONLY=/school/courses  NOFLOWS=1  NOCRAWL=1  SHOTS=docs/adivas/shots-compact (also saves screenshots)  CHROME=/path/to/chrome
 */
import {createRequire} from 'node:module';
import {existsSync, mkdirSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {join} from 'node:path';

const BASE = (process.argv[2] || process.env.BASE || 'http://localhost:3112').replace(/\/$/, '');
const TCPS = process.env.APP_SURFACE === 'tcps';
const WIDTHS = (process.env.WIDTHS || '375,768,1024,1440,1920').split(',').map(Number);
const THEMES = (process.env.THEMES || (TCPS ? 'light' : 'light,dark')).split(',');
const ONLY = process.env.ONLY || '';
const CHROME = process.env.CHROME || ['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/usr/bin/google-chrome', '/usr/bin/chromium'].find(existsSync);
const WA = '917904490016';

async function loadPuppeteer() {
  const require = createRequire(import.meta.url);
  let mod;
  try { mod = await import(pathToFileURL(require.resolve('puppeteer-core')).href); }
  catch { mod = await import(pathToFileURL(join(process.cwd(), 'node_modules/.pnpm/puppeteer-core@25.12.0/node_modules/puppeteer-core/lib/puppeteer/puppeteer-core.js')).href); }
  return mod.default ?? mod;
}
const puppeteer = await loadPuppeteer();

const SCHOOL_EXTRA = ['/school/courses?audience=college', '/school/courses?audience=professional', '/school/courses?audience=school', '/school/courses/python-full-stack-genai', '/school/courses/generative-ai', '/school/path?interest=ai', '/learn', '/school/this-page-does-not-exist'];
const TCPS_PAGES = ['/', '/tcps/courses', '/tcps/contact', '/tcps/privacy', '/tcps/this-page-does-not-exist'];

async function pageList() {
  if (TCPS) return TCPS_PAGES;
  const list = new Set(['/school']);
  try {
    const xml = await (await fetch(BASE + '/sitemap.xml')).text();
    let routes = 0;
    for (const m of xml.matchAll(/<loc>([^<]+)<\/loc>/g)) {
      const p = new URL(m[1]).pathname;
      if (/^\/school\/courses\/.+/.test(p)) continue;          // two course pages are sampled below; every one is link-checked by the crawl
      if (/^\/school\/routes\/.+/.test(p) && ++routes > 2) continue;
      list.add(p);
    }
  } catch { for (const p of ['/school/courses', '/school/path', '/school/how-you-learn', '/school/placements', '/school/certificates', '/school/challenge', '/school/help', '/school/contact', '/school/sample', '/school/privacy', '/school/routes']) list.add(p); }
  return [...list, ...SCHOOL_EXTRA];
}

const findings = [];      // {page, width, theme, rule, detail}
const add = (page, width, theme, rule, detail) => findings.push({page, width, theme, rule, detail: String(detail).slice(0, 220)});
const seenLinks = new Set();

/** Runs inside the page. Returns a list of {rule, detail}. */
function measure({width, tcps}) {
  const out = [];
  const bad = (rule, detail) => out.push({rule, detail});
  const vis = el => { const s = getComputedStyle(el), r = el.getBoundingClientRect(); return s.display !== 'none' && s.visibility !== 'hidden' && r.width > 0 && r.height > 0 && s.opacity !== '0'; };
  const rect = el => el.getBoundingClientRect();
  const desc = el => el.tagName.toLowerCase() + (el.id ? '#' + el.id : '') + (el.classList.length ? '.' + [...el.classList].slice(0, 3).join('.') : '');
  const px = v => parseFloat(v) || 0;
  const main = document.querySelector('main');
  // Page content = everything outside the site header, footer and dialogs (the fee explorer, for one, sits after <main>).
  const inScope = e => !e.closest('.education-header,.education-footer,.tc-bar,.tc-foot,dialog,.skip');
  const Q = sel => [...document.querySelectorAll(sel)].filter(inScope);
  const body = document.body;
  const header = document.querySelector(tcps ? 'header.tc-bar' : 'header.education-header, header.header, header');
  const logo = document.querySelector(tcps ? 'header .tc-brand' : 'header .education-logo, header [class*=logo], header a[href="/school"]');
  const flogo = document.querySelector(tcps ? 'footer .tc-wrap' : 'footer .education-logo, footer [class*=logo]');
  const desktop = width >= 768;
  // ---- (a) one left edge: header logo, page h1, every block directly in the content container(s), footer logo; filter panels and tab rows too
  const edgeOf = el => { const s = getComputedStyle(el); let l = rect(el).left; if (el.classList.contains('row') && px(s.marginLeft) < 0) l -= px(s.marginLeft); return l; };
  if (main && logo) {
    const base = rect(logo).left, tol = 1.01;
    const h1 = [...Q('h1')].find(vis);
    if (h1 && Math.abs(rect(h1).left - base) > tol) bad('edge', `h1 starts at ${rect(h1).left.toFixed(0)} but the logo at ${base.toFixed(0)}`);
    if (flogo && vis(flogo)) { const fl = tcps ? rect(flogo).left + px(getComputedStyle(flogo).paddingLeft) : rect(flogo).left; if (Math.abs(fl - base) > tol) bad('edge', `footer logo starts at ${fl.toFixed(0)} but the logo at ${base.toFixed(0)}`); }
    const conts = Q('.container, .tc-wrap, main.container');
    const blocks = [];
    for (const c of conts) for (const ch of c.children) {
      if (!vis(ch) || ['SCRIPT', 'STYLE'].includes(ch.tagName)) continue;
      const pos = getComputedStyle(ch).position; if (pos === 'absolute' || pos === 'fixed') continue;
      if (ch.matches('.sr-only,.visually-hidden,[hidden]')) continue;
      blocks.push(ch);
    }
    let n = 0;
    for (const b of blocks) { const l = edgeOf(b); if (Math.abs(l - base) > tol && n++ < 4) bad('edge', `${desc(b)} starts at ${l.toFixed(0)}, logo at ${base.toFixed(0)}`); }
    for (const sel of ['.cx-tabs', '.cx-panel', '.cx-toggle', '.ptc-steps', '.pf']) { const e = Q(sel)[0]; if (e && vis(e)) { const l = edgeOf(e); if (Math.abs(l - base) > tol) bad('edge', `${sel} starts at ${l.toFixed(0)}, logo at ${base.toFixed(0)}`); } }
  }
  // ---- (b) type scale and spacing
  const h1max = width >= 1024 ? 44 : width >= 768 ? 40 : 32;
  for (const h of main ? Q('h1') : []) if (vis(h) && px(getComputedStyle(h).fontSize) > h1max + 0.01) bad('type', `h1 is ${getComputedStyle(h).fontSize} (max ${h1max}px)`);
  for (const h of main ? Q('h2') : []) if (vis(h) && px(getComputedStyle(h).fontSize) > 30.01) bad('type', `h2 "${h.textContent.trim().slice(0, 30)}" is ${getComputedStyle(h).fontSize} (max 30px)`);
  const hdrBottom = header ? rect(header).bottom : 0;
  const painted = el => {
    const s = getComputedStyle(el);
    if (['IMG', 'PICTURE', 'SVG', 'BUTTON', 'INPUT', 'SELECT', 'TEXTAREA', 'VIDEO', 'CANVAS'].includes(el.tagName.toUpperCase())) return true;
    for (const n of el.childNodes) if (n.nodeType === 3 && n.textContent.trim()) return true;
    const bg = s.backgroundColor; const hasBg = bg && !/rgba?\(\s*0,\s*0,\s*0,\s*0\)|transparent/.test(bg);
    return (hasBg || ['Top', 'Right', 'Bottom', 'Left'].some(k => px(s['border' + k + 'Width']) > 0 && s['border' + k + 'Style'] !== 'none') || s.backgroundImage !== 'none') && el !== main;
  };
  const allIn = root => [...root.querySelectorAll('*')].filter(e => vis(e) && !['absolute', 'fixed'].includes(getComputedStyle(e).position) && !e.closest('svg,.sr-only,[hidden],dialog:not([open])') && painted(e));
  if (main) {
    const first = allIn(body).filter(inScope).sort((a, b) => rect(a).top - rect(b).top)[0];
    const gap = first ? rect(first).top - hdrBottom : 0, lim = desktop ? 48 : 32;
    if (header && gap > lim + 0.5) bad('space', `empty band of ${gap.toFixed(0)}px between the header and the first content (max ${lim}px)`);
    // a card stretched to the height of its neighbour in the same row (equal-height cards) legitimately has spare room
    const stretched = e => { const p = e.parentElement, d = getComputedStyle(p).display; return (d === 'grid' || d === 'flex') && [...p.children].some(k => k !== e && vis(k) && Math.abs(rect(k).top - rect(e).top) < 4); };
    const SEC = 'section, .sh-sec, .gd-sec, .rh, .tc-hero, .tc-sec';
    const secs = Q(SEC).filter(s => vis(s) && !s.parentElement.closest(SEC) && !s.matches('[aria-live]') && !stretched(s));   // an aria-live area reserves its space on purpose (no layout shift)
    const hero = Q('.rh')[0]; if (hero && width >= 1200 && rect(hero).height > 540) bad('space', `home hero is ${rect(hero).height.toFixed(0)}px tall (max 540px)`);
    const smax = desktop ? 56 : 32;
    for (const s of secs) {
      const inner = allIn(s); if (!inner.length) continue;
      const top = Math.min(...inner.map(e => rect(e).top)) - rect(s).top, bot = rect(s).bottom - Math.max(...inner.map(e => rect(e).bottom));
      if (top > smax + 0.5 || bot > smax + 0.5) bad('space', `${desc(s)} "${(s.querySelector('h1,h2,h3')||s).textContent.trim().slice(0, 28)}" has ${top.toFixed(0)}px above and ${bot.toFixed(0)}px below its content (max ${smax}px)`);
    }
    const conts = Q('.container, .tc-wrap, section');
    let gaps = 0;
    for (const c of conts) {
      const kids = [...c.children].filter(k => vis(k) && !['SCRIPT', 'STYLE'].includes(k.tagName) && !['absolute', 'fixed'].includes(getComputedStyle(k).position)).sort((a, b) => rect(a).top - rect(b).top);
      for (let i = 1; i < kids.length; i++) { const a = rect(kids[i - 1]), b = rect(kids[i]); if (b.top >= a.bottom - 1 && b.top - a.bottom > 32.5 && gaps++ < 4) bad('space', `${(b.top - a.bottom).toFixed(0)}px gap between ${desc(kids[i - 1])} and ${desc(kids[i])} (max 32px)`); }
    }
  }
  // ---- (c) horizontal scroll, overflow, clipped text
  if (document.documentElement.scrollWidth > innerWidth + 1) bad('overflow', `page scrolls sideways: ${document.documentElement.scrollWidth}px wide in a ${innerWidth}px window`);
  let ov = 0;
  for (const el of document.querySelectorAll('body *')) {
    if (ov > 5 || !vis(el) || el.closest('svg,.sr-only,dialog:not([open]),[hidden]')) continue;
    const s = getComputedStyle(el), p = el.parentElement; if (!p || ['absolute', 'fixed'].includes(s.position)) continue;
    const ps = getComputedStyle(p); if (ps.overflowX !== 'visible' || ps.display === 'contents' || ps.display.includes('inline')) continue;
    if (p.closest('table,.table-wrap,.tbl,pre,.sp')) continue;
    const r = rect(el), pr = rect(p);
    if (r.right > pr.right + 1.5 && r.left >= pr.left - 1 && !el.matches('.row') && s.display !== 'table-cell') { ov++; bad('overflow', `${desc(el)} sticks out ${(r.right - pr.right).toFixed(0)}px past ${desc(p)}`); }
    else if (r.right > innerWidth + 1.5) { ov++; bad('overflow', `${desc(el)} extends past the window edge (${r.right.toFixed(0)} > ${innerWidth})`); }
  }
  let clip = 0;
  for (const el of document.querySelectorAll('body *')) {
    if (clip > 4 || !vis(el)) continue;
    const s = getComputedStyle(el); if (s.overflowX === 'visible' && s.overflowY === 'visible') continue;
    if (s.webkitLineClamp !== 'none' || s.textOverflow === 'ellipsis' || el.closest('svg,.sr-only,dialog:not([open]),pre,.sp')) continue;
    if (el.scrollWidth > el.clientWidth + 2 && ['hidden', 'clip'].includes(s.overflowX) && el.textContent.trim()) { clip++; bad('clip', `${desc(el)} hides text sideways (${el.scrollWidth} > ${el.clientWidth})`); }
    else if (el.scrollHeight > el.clientHeight + 2 && ['hidden', 'clip'].includes(s.overflowY) && el.textContent.trim() && !el.matches('details,.sr-only')) { clip++; bad('clip', `${desc(el)} hides text below (${el.scrollHeight} > ${el.clientHeight})`); }
  }
  // ---- (d) cards in one row have one height
  const cardish = el => { const s = getComputedStyle(el); return px(s.borderTopWidth) > 0 || !/rgba\(0, 0, 0, 0\)|transparent/.test(s.backgroundColor) || s.boxShadow !== 'none'; };
  let cd = 0;
  for (const p of Q('*')) {
    if (cd > 3 || !vis(p)) continue;
    const ds = getComputedStyle(p).display; if (!(ds === 'grid' || ds === 'flex' || p.classList.contains('row'))) continue;
    if (ds === 'flex' && getComputedStyle(p).flexDirection.startsWith('column')) continue;
    const kids = [...p.children].filter(vis).map(k => (k.matches('[class*=col]') && k.children.length === 1 && vis(k.children[0])) ? k.children[0] : k).filter(k => cardish(k) && rect(k).height > 40 && !k.matches('button,a.sh-btn,label,a.cx-tab'));
    const rows = new Map(); for (const k of kids) { const t = Math.round(rect(k).top / 6); (rows.get(t) || rows.set(t, []).get(t)).push(k); }
    for (const grp of rows.values()) if (grp.length > 1) { const hs = grp.map(k => Math.round(rect(k).height)); if (Math.max(...hs) - Math.min(...hs) > 1) { cd++; bad('cards', `cards in ${desc(p)} have heights ${hs.join('/')}`); break; } }
  }
  // ---- (e) tap targets
  let tt = 0;
  const targets = [...document.querySelectorAll('.education-header a, .education-header button, .education-header select, .tc-bar a, nav a, nav button, form button, form select, form input:not([type=checkbox]):not([type=radio]):not([type=hidden]), form textarea, main .sh-btn, main .btn, main .button, main .nav-cta, main .tc-btn, .cx-tabs button, .pf-opts button, .pt-opts label, .ptc-choice, .wa-sticky-on a')];
  for (const el of targets) {
    if (tt > 6 || !vis(el) || el.closest('.skip,.tc-skip,[hidden],dialog:not([open]),.sr-only') || el.matches('[tabindex="-1"]')) continue;
    const r = rect(el); if (r.top < -50 || r.left < -50 || r.left > innerWidth + 50) continue;
    const isLink = el.tagName === 'A';
    if (r.height < 43.5 || (!isLink && r.width < 43.5) || (isLink && r.width < 24)) { tt++; bad('tap', `${desc(el)} "${(el.textContent || el.getAttribute('aria-label') || el.name || '').trim().slice(0, 24)}" is ${r.width.toFixed(0)}x${r.height.toFixed(0)}px (min 44)`); }
  }
  // ---- (f) images
  for (const img of document.images) if (img.complete && img.naturalWidth === 0 && img.currentSrc) bad('image', `${img.currentSrc.slice(-60)} did not load`);
  for (const img of document.images) if (vis(img) || img.loading === 'lazy') {
    if (!img.getAttribute('width') || !img.getAttribute('height')) bad('image', `${(img.currentSrc || img.src).slice(-60)} has no width/height attributes`);
    if (img.getAttribute('alt') === null) bad('image', `${(img.currentSrc || img.src).slice(-60)} has no alt attribute`);
  }
  return out;
}

async function newPage(browser, width, theme, ctx) {
  const page = await browser.newPage();
  await page.setViewport({width, height: width < 768 ? 800 : 900, deviceScaleFactor: 1});
  await page.evaluateOnNewDocument(t => { try { localStorage.setItem('adivas-theme', t); } catch { /* ignore */ } }, theme);
  await page.emulateMediaFeatures([{name: 'prefers-color-scheme', value: theme}, {name: 'prefers-reduced-motion', value: 'reduce'}]);
  page.on('console', m => { if (m.type() === 'error' && ctx.on) { const t = m.text(); if (!(ctx.expect404 && /Failed to load resource.*404/.test(t))) ctx.errs.push('console: ' + t.slice(0, 160)); } });
  page.on('pageerror', e => ctx.on && ctx.errs.push('page error: ' + String(e.message).slice(0, 160)));
  page.on('requestfailed', r => { if (ctx.on && !/ERR_ABORTED/.test(r.failure()?.errorText || '')) ctx.errs.push('request failed: ' + r.url().replace(BASE, '') + ' ' + r.failure()?.errorText); });
  page.on('response', r => { if (ctx.on && r.status() >= 400 && r.url().startsWith(BASE) && !(ctx.expect404 && r.url() === ctx.url)) ctx.errs.push(`HTTP ${r.status()}: ${r.url().replace(BASE, '')}`); });
  return page;
}

async function checkPage(browser, path, width, theme) {
  const ctx = {errs: [], on: true, url: BASE + path, expect404: /does-not-exist/.test(path)};
  const page = await newPage(browser, width, theme, ctx);
  try {
    const res = await page.goto(BASE + path, {waitUntil: 'networkidle0', timeout: 60000});
    const want = ctx.expect404 ? 404 : 200;
    if (res.status() !== want) add(path, width, theme, 'status', `answered ${res.status()}, expected ${want}`);
    if (/^\/school\/path\?interest/.test(path)) await page.$eval('.ptc-choice', e => e.click());   // measure the page with a result selected
    // scroll through the page so lazy images load, then back to the top
    await page.evaluate(async () => { for (let y = 0; y < document.body.scrollHeight; y += 600) { scrollTo(0, y); await new Promise(r => setTimeout(r, 60)); } scrollTo(0, 0); });
    await page.waitForNetworkIdle({idleTime: 300, timeout: 8000}).catch(() => {});
    for (const f of await page.evaluate(measure, {width, tcps: TCPS})) add(path, width, theme, f.rule, f.detail);
    for (const e of new Set(ctx.errs)) add(path, width, theme, 'console', e);
    if (theme === 'dark' && !TCPS) { const dark = await page.waitForFunction(() => document.documentElement.dataset.theme === 'dark', {timeout: 3000}).then(() => true, () => false); if (!dark) add(path, width, theme, 'theme', 'dark theme was not applied: ' + JSON.stringify(await page.evaluate(() => ({ls: localStorage.getItem('adivas-theme'), attr: document.documentElement.dataset.theme, url: location.href, mq: matchMedia('(prefers-color-scheme: dark)').matches})))); }
    if (width === 1440 && theme === 'light') {
      for (const href of await page.$$eval('a[href]', as => as.map(a => a.getAttribute('href')))) {
        if (!href || /^(mailto:|tel:|#|javascript:|https?:\/\/(?!localhost))/.test(href)) continue;
        try { const u = new URL(href, BASE + path); if (u.origin === new URL(BASE).origin && !u.pathname.startsWith('/api/')) seenLinks.add(u.pathname + u.search); } catch { /* ignore */ }
      }
    }
    const shots = process.env.SHOTS;
    if (shots) {
      const name = (path === '/' || path === '/school' ? 'home' : path.replace(/^\/(school|tcps)\//, '').replace(/[^a-z0-9]+/gi, '-').replace(/-$/, '')) || 'page';
      if (theme === 'light' && (width === 1440 || width === 375) || theme === 'dark' && width === 1440 && name === 'home') { mkdirSync(shots, {recursive: true}); await page.screenshot({path: join(shots, `${TCPS ? 'tcps-' : ''}${name}-${width}-${theme}.png`), fullPage: true}); }
    }
  } catch (e) { add(path, width, theme, 'load', e.message); }
  await page.close();
}

async function crawl() {
  let n = 0;
  for (const link of [...seenLinks].sort()) {
    let url = BASE + link, status = 0;
    for (let hop = 0; hop < 5; hop++) {
      try { const r = await fetch(url, {redirect: 'manual'}); status = r.status; if (status >= 300 && status < 400) { url = new URL(r.headers.get('location'), url).href; if (!url.startsWith(BASE)) { status = 200; break; } continue; } } catch { status = -1; }
      break;
    }
    n++;
    if (status !== 200) add(link, '-', '-', 'link', `answers ${status}${status >= 300 ? ' (redirects do not settle on 200)' : ''}`);
  }
  return n;
}

async function flows(browser) {
  const step = async (name, fn, width = 1440) => {
    const ctx = {errs: [], on: true, url: '', expect404: false};
    const page = await newPage(browser, width, 'light', ctx);
    try { await fn(page, ctx); } catch (e) { add('flow: ' + name, width, 'light', 'flow', e.message); }
    await page.close();
  };
  const must = (c, msg) => { if (!c) throw new Error(msg); };
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const go = (page, p) => page.goto(BASE + p, {waitUntil: 'networkidle0', timeout: 60000});
  const text = page => page.evaluate(() => document.body.innerText);
  const fillContact = async (page, root, valid) => {
    if (!valid) return;
    const set = async (sel, v) => { const el = await page.$(`${root} ${sel}`); if (!el) throw new Error('form field missing: ' + sel); await el.click({clickCount: 3}); await el.type(v); };
    await set('input[name=name]', 'UI Check'); await set('input[name=phone]', '9876543210');
    const c = await page.$(`${root} input[name=consent]`); await c.evaluate(e => { if (!e.checked) e.click(); });
  };
  const submitAndRead = async (page, root) => { await (await page.$(`${root} form button:not([type=button])`)).evaluate(b => b.click()); await wait(1500); return text(page); };
  if (TCPS) {
    await step('tcps contact page has an enquiry form or a phone link', async page => { await go(page, '/tcps/contact'); must(await page.$('main form, main a[href^="tel:"]'), 'no way to contact on the contact page'); });
    return;
  }
  for (const [w, label] of [[1440, 'desktop'], [375, 'phone']]) {
    await step('contact form invalid then valid (' + label + ')', async page => {
      await go(page, '/school/contact');
      const root = 'main';
      const before = await submitAndRead(page, root);
      const invalid = await page.evaluate(() => [...document.querySelectorAll('main form input:required')].some(e => !e.validity.valid)) || /required|enter|please|check/i.test(before);
      must(invalid, 'an empty submit shows no helpful error');
      must(!/thank you|we have received|request has been sent/i.test(before), 'an empty submit was accepted');
      await fillContact(page, root, true);
      const ph = async () => page.$(`${root} input[name=phone]`);
      const retype = async v => { await (await ph()).evaluate(e => { e.focus(); e.select(); }); await page.keyboard.type(v); };
      await retype('123');
      const bad = await submitAndRead(page, root);
      must(/valid .*(phone|mobile|number)|10-digit/i.test(bad), 'a 3-digit phone number gives no readable message');
      await retype('9876543210');
      const ok = await submitAndRead(page, root);
      must(/thank|received|sent|soon|contact you|call you/i.test(ok), 'a valid enquiry shows no confirmation');
    }, w);
  }
  await step('fee quotation request', async page => {
    await go(page, '/school/contact');
    const sel = await page.$('#fee-explorer select'); must(sel, 'fee explorer has no course selector');
    const first = await sel.evaluate(s => [...s.options].find(o => o.value)?.value); await sel.select(first); await wait(400);
    for (const s of (await page.$$('#fee-explorer select')).slice(1)) { const v = await s.evaluate(e => [...e.options].find(o => o.value)?.value); if (v) { await s.select(v); await wait(200); } }
    const btn = await page.evaluateHandle(() => [...document.querySelectorAll('#fee-explorer button')].find(b => /request (fee details|a written quotation)/i.test(b.textContent)));
    must(btn.asElement(), 'no Request Fee Details / written quotation button after choosing a course');
    await btn.asElement().evaluate(b => b.click()); await wait(500);
    const root = '#fee-explorer';
    must(await page.$(`${root} form`), 'the quotation form did not open');
    const empty = await submitAndRead(page, root);
    must(await page.evaluate(() => [...document.querySelectorAll('#fee-explorer form input:required')].some(e => !e.validity.valid)) || /required|enter|please/i.test(empty), 'empty quotation request gives no error');
    await fillContact(page, root, true);
    const ok = await submitAndRead(page, root);
    must(/thank|received|sent|soon|contact you|call you/i.test(ok), 'valid quotation request shows no confirmation');
  });
  await step('finder: every interest gives a plan and a WhatsApp link', async page => {
    await go(page, '/school/path');
    const labels = await page.$$eval('.ptc-choice span', s => s.map(x => x.textContent.trim())); must(labels.length >= 3, 'finder shows fewer than 3 interests');
    for (let i = 0; i < labels.length; i++) {
      await (await page.$$('.ptc-choice'))[i].evaluate(e => e.click()); await wait(300);
      const out = await page.$eval('.ptc-out', e => ({t: e.innerText, wa: [...e.querySelectorAll('a[href*="wa.me"]')].map(a => a.href)}));
      must(/Your learning plan/.test(out.t), `no plan after choosing "${labels[i]}"`);
      must(out.wa.length > 0, `no WhatsApp link for "${labels[i]}"`);
      const u = new URL(out.wa[0]); must(u.pathname === '/' + WA, 'WhatsApp number is not ' + WA + ': ' + u.pathname);
      const msg = u.searchParams.get('text') || ''; must(msg.length > 10 && /text=[^&]*%[0-9A-F]{2}/i.test(out.wa[0]), `WhatsApp message is empty or not encoded for "${labels[i]}"`);
    }
  });
  await step('search palette (keyboard)', async page => {
    await go(page, '/school'); await page.keyboard.press('/'); await wait(300);
    must(await page.$('dialog[open]'), 'pressing / does not open the search'); await page.keyboard.type('python'); await wait(400);
    must(await page.$eval('dialog[open]', d => /python/i.test(d.innerText)), 'search shows no python result'); await page.keyboard.press('Escape'); await wait(200);
    must(!(await page.$('dialog[open]')), 'Escape does not close the search');
  });
  await step('search palette (phone button)', async page => {
    await go(page, '/school'); const b = await page.$('.sp-open'); must(b, 'no search button'); must(await b.isVisible(), 'the search button is hidden on a phone'); await b.click(); await wait(300);
    must(await page.$('dialog[open]'), 'the search button does not open the search');
  }, 375);
  await step('Ask ADIVAS', async page => {
    await go(page, '/school/help');
    const input = await page.$('main input[type=text], main input:not([type]), main input[type=search], main textarea'); must(input, 'no question field on /school/help');
    const before = (await text(page)).length; await input.type('How long is the Python full stack course?');
    await page.keyboard.press('Enter'); await wait(2500);
    const t = await text(page); must(t.length > before + 40, 'no answer or fallback appears after asking'); must(!/TypeError|undefined|\[object|at \w+ \(/i.test(t), 'the answer area shows a technical error');
  });
  await step('theme toggle', async page => {
    await go(page, '/school'); const b = await page.$('[aria-label*=heme i], button[title*=heme i], .theme-btn'); must(b, 'no theme control found');
    const read = () => page.evaluate(() => document.documentElement.dataset.theme || 'light'); const was = await read();
    await b.click(); await wait(300); let now = await read();
    if (now === was) { await b.click(); await wait(300); now = await read(); }
    must(now !== was, 'clicking the theme control does not change the theme');
  });
  await step('keyboard reaches the main call to action', async page => {
    await go(page, '/school'); let hit = false;
    for (let i = 0; i < 40 && !hit; i++) { await page.keyboard.press('Tab'); hit = await page.evaluate(() => { const a = document.activeElement; return !!a && /(Get Fees|Explore Courses|Find my course)/i.test(a.textContent || ''); }); }
    must(hit, 'Tab does not reach the primary call to action within 40 presses');
  });
  await step('sticky WhatsApp bar shows only after scrolling (phone)', async page => {
    await go(page, '/school'); const on = () => page.evaluate(() => { const e = document.querySelector('.wa-sticky'); if (!e) return null; const r = e.getBoundingClientRect(); return e.classList.contains('wa-sticky-on') && getComputedStyle(e).display !== 'none' && r.height > 0 && r.top < innerHeight; });
    must((await on()) === false, 'the sticky bar shows before scrolling');
    await page.evaluate(() => scrollTo(0, 1200)); await wait(500); must(await on(), 'the sticky bar does not appear after scrolling');
  }, 375);
  await step('sticky WhatsApp bar is hidden on desktop', async page => {
    await go(page, '/school'); await page.evaluate(() => scrollTo(0, 1500)); await wait(300);
    const vis = await page.evaluate(() => { const e = document.querySelector('.wa-sticky'); return !!e && getComputedStyle(e).display !== 'none' && e.getBoundingClientRect().height > 0; });
    must(!vis, 'the phone-only sticky bar shows on desktop');
  });
}

const started = Date.now();
const browser = await puppeteer.launch({executablePath: CHROME, headless: true, args: ['--no-sandbox']});
const pages = (await pageList()).filter(p => !ONLY || p.includes(ONLY));
const jobs = []; for (const p of pages) for (const t of THEMES) for (const w of WIDTHS) jobs.push([p, w, t]);
let idx = 0;
await Promise.all(Array.from({length: Number(process.env.JOBS || 4)}, async () => { while (idx < jobs.length) { const [p, w, t] = jobs[idx++]; await checkPage(browser, p, w, t); } }));
let crawled = 0;
if (!process.env.NOCRAWL && !ONLY) crawled = await crawl();
if (!process.env.NOFLOWS && !ONLY) await flows(browser);
await browser.close();

// ---- report
const keyOf = f => `${f.page}  ${f.width}${f.width === '-' ? '' : 'px'} ${f.theme}`;
const byPage = new Map(); for (const f of findings) (byPage.get(keyOf(f)) || byPage.set(keyOf(f), []).get(keyOf(f))).push(f);
for (const [k, list] of [...byPage].sort()) { console.log('\n' + k); for (const f of list) console.log(`   [${f.rule}] ${f.detail}`); }
const rules = {}; for (const f of findings) rules[f.rule] = (rules[f.rule] || 0) + 1;
const viewsFailed = new Set(findings.filter(f => f.width !== '-' && !f.page.startsWith('flow')).map(keyOf)).size;
console.log('\n=== ui-check summary ===');
console.log(`site ${BASE}${TCPS ? ' (TCPS)' : ''}: ${pages.length} pages x ${WIDTHS.length} widths x ${THEMES.length} theme(s) = ${jobs.length} page views, ${crawled} internal links, ${findings.filter(f => f.page.startsWith('flow')).length === 0 && !process.env.NOFLOWS ? 'all flows ran' : 'flows ran'}; ${(Date.now() - started) / 1000 | 0}s`);
console.log(`page views with a failure: ${viewsFailed} of ${jobs.length}`);
console.log('failures by rule: ' + (Object.entries(rules).map(([r, n]) => `${r}=${n}`).join('  ') || 'none'));
console.log('TOTAL FAILURES: ' + findings.length);
console.log(findings.length ? 'RESULT: FAIL' : 'RESULT: PASS');
process.exit(findings.length ? 1 : 0);
