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
const CORP = process.env.APP_SURFACE === 'engineering';   // the corporate site: public pages /, /services, /readiness, /contact, /privacy; only spacing and alignment rules apply
const WIDTHS = (process.env.WIDTHS || '375,768,1024,1440,1920').split(',').map(Number);
const THEMES = (process.env.THEMES || (TCPS || CORP ? 'light' : 'light,dark')).split(',');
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
const CORP_PAGES = ['/', '/services', '/readiness', '/contact', '/privacy'];
const CORP_RULES = new Set(['whitespace', 'space', 'align', 'columns', 'cards', 'rhythm', 'status', 'load']);   // the corporate site keeps its own look: only spacing and alignment are enforced (not its decorative marquees and clipped glows)
const TCPS_PAGES = ['/', '/tcps/courses', '/tcps/contact', '/tcps/privacy', '/tcps/this-page-does-not-exist'];

async function pageList() {
  if (TCPS) return TCPS_PAGES;
  if (CORP) return CORP_PAGES;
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
const add = (page, width, theme, rule, detail) => CORP && !CORP_RULES.has(rule) ? 0 : findings.push({page, width, theme, rule, detail: String(detail).slice(0, 220)});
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
  const hdrFixed = !!header && getComputedStyle(header).position === 'fixed';   // the corporate header floats over the hero: its height is not blank space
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
      const top = Math.min(...inner.map(e => rect(e).top)) - Math.max(rect(s).top, hdrFixed ? hdrBottom : -1e9), bot = rect(s).bottom - Math.max(...inner.map(e => rect(e).bottom));
      if (top > smax + 0.5 || bot > smax + 0.5) bad('space', `${desc(s)} "${(s.querySelector('h1,h2,h3')||s).textContent.trim().slice(0, 28)}" has ${top.toFixed(0)}px above and ${bot.toFixed(0)}px below its content (max ${smax}px)`);
    }
    const conts = Q('.container, .tc-wrap, section');
    let gaps = 0;
    for (const c of conts) {
      const kids = [...c.children].filter(k => vis(k) && !['SCRIPT', 'STYLE'].includes(k.tagName) && !['absolute', 'fixed'].includes(getComputedStyle(k).position)).sort((a, b) => rect(a).top - rect(b).top);
      for (let i = 1; i < kids.length; i++) { const a = rect(kids[i - 1]), b = rect(kids[i]); if (b.top >= a.bottom - 1 && b.top - a.bottom > 32.5 && gaps++ < 4) bad('space', `${(b.top - a.bottom).toFixed(0)}px gap between ${desc(kids[i - 1])} and ${desc(kids[i])} (max 32px)`); }
    }
  }
  // ---- (W) whitespace: real vertical gaps from bounding boxes (release 76). Sections <= 64px apart (40 phone), blocks inside a section <= 40px,
  //      no empty band taller than 24px, no orphan index or eyebrow line. docs/adivas/37-LAYOUT-SYSTEM.md
  if (main) {
    const SECSEL = 'section, .sh-sec, .gd-sec, .rh, .tc-hero, .tc-sec, .cx-head, .gd-hero, .tc-page-head, .cp-hero, .cp-page-hero';
    const secMax = desktop ? 64 : 40, inMax = 40;
    const inflow = k => vis(k) && !['absolute', 'fixed'].includes(getComputedStyle(k).position) && !/^(SCRIPT|STYLE|TEMPLATE|NOSCRIPT)$/.test(k.tagName) && !k.matches('.sr-only,.visually-hidden,[hidden],dialog,.skip,.tc-skip');
    const footer = document.querySelector('footer');
    const isSec = k => k.matches(SECSEL);
    const boxy = e => { const st = getComputedStyle(e); return px(st.borderTopWidth) > 0 || st.boxShadow !== 'none' || !/rgba\(0, 0, 0, 0\)|transparent/.test(st.backgroundColor); };
    const stretchedP = e => { let p = e.parentElement; if (p && p.children.length === 1 && p.parentElement) { e = p; p = p.parentElement; } if (!p) return false; const d = getComputedStyle(p).display; return (d === 'grid' || d === 'flex') && [...p.children].some(k => k !== e && vis(k) && Math.abs(rect(k).top - rect(e).top) < 4); };
    const inCard = e => { for (let a = e; a && a !== main; a = a.parentElement) if (boxy(a) && !isSec(a) && a.tagName !== 'MAIN') return a; return null; };   // a boxed card: its height may be set by a neighbour
    const inStretchedCard = e => { for (let a = e; a && a !== main; a = a.parentElement) if (boxy(a) && !isSec(a) && stretchedP(a)) return true; return false; };
    let wn = 0;
    const wbad = d => { if (wn++ < 8) bad('whitespace', d); };
    const kidsOf = P => [...P.children].filter(inflow).sort((a, b) => rect(a).top - rect(b).top || rect(a).left - rect(b).left);
    // header bottom -> first block, last block -> footer
    const mk = kidsOf(main);
    if (header && mk.length && getComputedStyle(header).position !== 'fixed') { const g = rect(mk[0]).top - rect(header).bottom; if (g > 24.5) wbad(`${g.toFixed(0)}px between the header and the first block ${desc(mk[0])} (max 24px)`); }
    if (footer && vis(footer) && mk.length) { const g = rect(footer).top - Math.max(...mk.map(k => rect(k).bottom)); if (g > secMax + 0.5) wbad(`${g.toFixed(0)}px between the last block and the footer (max ${secMax}px)`); }
    // consecutive blocks at every level
    const parents = [main, ...main.querySelectorAll('*')].filter(P => vis(P) && !P.closest('svg,dialog,[aria-live],.sr-only') && inScope(P) || P === main);
    for (const P of parents) {
      const ps = getComputedStyle(P);
      if (ps.display.includes('inline') || /^(UL|OL|DL|TABLE|TBODY|THEAD|TR|SELECT|DETAILS)$/.test(P.tagName) && false) continue;
      if (P.closest('.cx-card,.sh-stage,.pr,.rh-steps') || inStretchedCard(P)) continue;   // an equal-height card pins its link to the bottom on purpose
      const k = kidsOf(P); if (k.length < 2) continue;
      for (let i = 1; i < k.length; i++) {
        const b = rect(k[i]); const above = k.slice(0, i).filter(x => rect(x).bottom <= b.top + 1);
        if (!above.length || k.slice(0, i).some(x => rect(x).bottom > b.top + 1 && rect(x).top < b.top - 1 && false)) continue;
        const prev = above.reduce((m, x) => rect(x).bottom > rect(m).bottom ? x : m);
        if (k.slice(0, i).some(x => rect(x).top < b.top - 1 && rect(x).bottom > b.top + 1)) continue;   // side by side with something taller
        const g = b.top - rect(prev).bottom; const secs = isSec(prev) && isSec(k[i]);
        if (g > (secs ? secMax : inMax) + 0.5) wbad(`${g.toFixed(0)}px gap between ${desc(prev)} and ${desc(k[i])} inside ${desc(P)} (max ${secs ? secMax : inMax}px)`);
      }
    }
    // the stray band: a wrapper whose first or last real content sits far from its own edge
    const atoms = [...main.querySelectorAll('*')].filter(e => vis(e) && inflow(e) && !e.closest('svg,.sr-only,[hidden],dialog') && inScope(e) && painted(e) && e !== main);
    if (atoms.length && rect(main).height > innerHeight + 2) {   // a centred, viewport-tall page (sign-in) is not a stray band
      const firstTop = Math.min(...atoms.map(e => rect(e).top)), lastBot = Math.max(...atoms.map(e => rect(e).bottom));
      const top = firstTop - Math.max(rect(main).top, getComputedStyle(header || main).position === 'fixed' ? rect(header).bottom : -1e9); if (top > 48.5 && desktop || top > 32.5 && !desktop) wbad(`the first content starts ${top.toFixed(0)}px below the top of <main>`);
      const bot = rect(main).bottom - lastBot; if (bot > secMax + 0.5) wbad(`the last content ends ${bot.toFixed(0)}px above the bottom of <main>`);
    }
    // empty bands
    for (const el of main.querySelectorAll('*')) {
      if (!vis(el) || !inflow(el) || el.closest('svg,[aria-live],.sr-only,[aria-busy=true],dialog,details:not([open]) > :not(summary)')) continue;
      const r = rect(el); if (r.height <= 24.5) continue;
      if ((el.textContent || '').trim() || el.querySelector('img,svg,canvas,input,select,textarea,button,video,iframe,picture,a,hr,table,progress,meter')) continue;
      if (['IMG', 'SVG', 'CANVAS', 'VIDEO', 'IFRAME', 'INPUT', 'SELECT', 'TEXTAREA', 'HR', 'BR', 'PICTURE', 'PROGRESS', 'METER'].includes(el.tagName.toUpperCase())) continue;
      if (el.children.length && [...el.children].some(c => vis(c) && rect(c).height > 24.5)) continue;   // its content is deeper; the deepest empty one is reported
      wbad(`empty band ${r.height.toFixed(0)}px tall with no content: ${desc(el)}`);
    }
    // content gap: a paragraph and the next heading inside one section are <= 40px apart; across sections at most two section paddings
    {
      const heads = [...main.querySelectorAll('h2,h3')].filter(h => vis(h) && inflow(h) && inScope(h));
      for (const h of heads) {
        const rh = rect(h); const prior = atoms.filter(e => !e.contains(h) && !h.contains(e) && rect(e).bottom <= rh.top + 1 && Math.min(rect(e).right, rh.right) - Math.max(rect(e).left, rh.left) > 0);
        if (!prior.length) continue;
        const pe = prior.reduce((m, e) => rect(e).bottom > rect(m).bottom ? e : m); const g = rh.top - rect(pe).bottom;
        const sa = pe.closest(SECSEL), sb = h.closest(SECSEL);
        const lim = sa && sb && sa === sb ? inMax : (secMax + 24);
        if (g > lim + 0.5 && !pe.closest('.cx-card') && !inCard(h) && !h.closest('li')) wbad(`${g.toFixed(0)}px between "${(pe.textContent || '').trim().slice(0, 22)}" and the heading "${h.textContent.trim().slice(0, 24)}" (max ${lim}px)`);
      }
    }
    // orphan index or eyebrow lines
    for (const el of document.querySelectorAll('main *')) {
      if (!vis(el) || !inScope(el)) continue;
      const t = (el.textContent || '').trim(), cls = String(el.className || '');
      if (/eyebrow|kicker/.test(cls) && !el.querySelector('img,svg') && !t) wbad(`empty eyebrow ${desc(el)}`);
      if (t && /^\d{1,2}\s*[\u2014\u2013\/.-]?\s*$/.test(t) && el.children.length === 0 && !/^(DD|TD|LI|B|STRONG|SPAN|SMALL|EM)$/.test(el.tagName) && !el.closest('table,dl,.cx-card')) wbad(`orphan index line "${t}" ${desc(el)}`);
      const pb = getComputedStyle(el, '::before');
      if (pb.content && /counter\(/.test(pb.content) && !/"[A-Za-z]/.test(pb.content) && pb.display === 'block' && !/eyebrow|kicker/.test(cls)) wbad(`orphan index line (counter before ${desc(el)}) with no label`);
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
    const minH = 43.5;   // release 77: footer links are 44px high again
    if (r.height < minH || (!isLink && r.width < 43.5) || (isLink && r.width < 24)) { tt++; bad('tap', `${desc(el)} "${(el.textContent || el.getAttribute('aria-label') || el.name || '').trim().slice(0, 24)}" is ${r.width.toFixed(0)}x${r.height.toFixed(0)}px (min 44)`); }
  }
  // ---- (f) images
  for (const img of document.images) if (img.complete && img.naturalWidth === 0 && img.currentSrc) bad('image', `${img.currentSrc.slice(-60)} did not load`);
  for (const img of document.images) if (vis(img) || img.loading === 'lazy') {
    if (!img.getAttribute('width') || !img.getAttribute('height')) bad('image', `${(img.currentSrc || img.src).slice(-60)} has no width/height attributes`);
    if (img.getAttribute('alt') === null) bad('image', `${(img.currentSrc || img.src).slice(-60)} has no alt attribute`);
  }
  // ======== Layout-system rules A-G (run on header, content and footer alike). Exceptions are marked in the markup: data-ui-allow-overlap / data-ui-allow-offset, and listed in docs/adivas/37-LAYOUT-SYSTEM.md.
  const ROOT = document.body;
  const closedDetails = e => { const d = e.closest('details:not([open])'); return !!d && !e.closest('summary'); };   // the content of a closed <details> is not painted
  const hiddenCtx = e => e.closest('svg,.sr-only,.visually-hidden,[hidden],dialog:not([open]),script,style,noscript,option,datalist,[data-ui-allow-overlap]') || closedDetails(e);
  const floating = e => { for (let n = e; n && n !== ROOT; n = n.parentElement) { const p = getComputedStyle(n).position; if (p === 'absolute' || p === 'fixed') return true; } return false; };
  const fixedCtx = e => { for (let n = e; n && n !== ROOT; n = n.parentElement) if (getComputedStyle(n).position === 'fixed') return true; return false; };
  const textRects = el => {   // the painted boxes of the element's OWN text (not its children's): glyph-height only (line-height padding is not paint), clipped to the element when it clips (line-clamp)
    const rs = [], cs = getComputedStyle(el), fs = px(cs.fontSize), er = rect(el), clips = cs.overflowX !== 'visible' || cs.overflowY !== 'visible';
    for (const n of el.childNodes) if (n.nodeType === 3 && n.textContent.trim()) { const r = document.createRange(); r.selectNodeContents(n); for (const q of r.getClientRects()) if (q.width > 0.5 && q.height > 0.5) {
      const inset = Math.max(0, (q.height - fs * 0.78) / 2); let top = q.top + inset, bottom = q.bottom - inset, left = q.left, right = q.right;
      if (clips) { top = Math.max(top, er.top); bottom = Math.min(bottom, er.bottom); left = Math.max(left, er.left); right = Math.min(right, er.right); }
      if (bottom - top > 0.5 && right - left > 0.5) rs.push({left, right, top, bottom, width: right - left, height: bottom - top});
    } }
    return rs;
  };
  const textCentre = el => {   // vertical centre of the element's own text; an element that only wraps other blocks is judged by its box
    const own = textRects(el); if (!own.length) { const r = rect(el); return (r.top + r.bottom) / 2; }
    const hasBlocks = [...el.children].some(k => vis(k) && (k.textContent || '').trim() && !/^inline$/.test(getComputedStyle(k).display));
    if (hasBlocks) { const r = rect(el); return (r.top + r.bottom) / 2; }
    return (Math.min(...own.map(q => q.top)) + Math.max(...own.map(q => q.bottom))) / 2;
  };
  const isRed = c => { const m = c.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?/); return !!m && (m[4] === undefined || +m[4] > 0.5) && +m[1] > +m[2] + 80 && +m[1] > +m[3] + 80; };
  // (A) no two text-bearing elements overlap
  {
    const items = [];
    for (const el of ROOT.querySelectorAll('*')) {
      if (!vis(el) || hiddenCtx(el)) continue;
      const rs = textRects(el); if (!rs.length || fixedCtx(el)) continue;   // absolute elements with text (a dropdown menu) count: only fixed bars are exempt
      let l = 1e9, t = 1e9, r = -1e9, b = -1e9; for (const q of rs) { l = Math.min(l, q.left); t = Math.min(t, q.top); r = Math.max(r, q.right); b = Math.max(b, q.bottom); }
      items.push({el, rs, l, t, r, b});
    }
    items.sort((x, y) => x.t - y.t);
    let n = 0;
    for (let i = 0; i < items.length && n < 6; i++) for (let j = i + 1; j < items.length && items[j].t < items[i].b - 2 && n < 6; j++) {
      const a = items[i], c = items[j];
      if (a.l > c.r - 2 || c.l > a.r - 2 || a.el.contains(c.el) || c.el.contains(a.el)) continue;
      const hit = a.rs.some(p => c.rs.some(q => Math.min(p.right, q.right) - Math.max(p.left, q.left) > 2 && Math.min(p.bottom, q.bottom) - Math.max(p.top, q.top) > 2));
      if (hit) { n++; bad('overlap', `"${a.el.textContent.trim().slice(0, 24)}" (${desc(a.el)}) overlaps "${c.el.textContent.trim().slice(0, 24)}" (${desc(c.el)})`); }
    }
  }
  // (B) children of a flex row sit on one centre line (the text, not just the box)
  {
    let n = 0;
    for (const p of ROOT.querySelectorAll('*')) {
      if (n > 5 || !vis(p) || hiddenCtx(p) || floating(p)) continue;
      const s = getComputedStyle(p); if (!/flex/.test(s.display) || s.flexDirection.startsWith('column') || p.classList.contains('row')) continue;
      const kids = [...p.children].filter(k => vis(k) && !['absolute', 'fixed'].includes(getComputedStyle(k).position) && !hiddenCtx(k));
      if (kids.length < 2 || kids.some(k => rect(k).height > 96) || kids.some(k => k.matches('input[type=checkbox],input[type=radio]'))) continue;   // a checkbox beside a multi-line label is top-aligned on purpose   // rows of tall cards are layout columns, not text rows
      const lines = []; for (const k of kids.sort((a, b) => rect(a).top - rect(b).top)) { const r = rect(k), ln = lines.find(L => r.top < L.bottom - 4); if (ln) { ln.kids.push(k); ln.bottom = Math.max(ln.bottom, r.bottom); } else lines.push({kids: [k], bottom: r.bottom}); }
      for (const L of lines) {
        if (L.kids.length < 2) continue;
        const cs = L.kids.map(textCentre), spread = Math.max(...cs) - Math.min(...cs);
        if (spread > 3) { n++; bad('align', `${desc(p)}: items "${L.kids.map(k => (k.textContent || '').trim().slice(0, 14)).join('" / "')}" are ${spread.toFixed(0)}px off one centre line`); break; }
      }
    }
  }
  // (C) buttons: pill radius, min-height 44, never two filled-red primaries side by side
  {
    const BTN = '.sh-btn,.button,.btn,.nav-cta,.wa-cta,.gd-btn,.cp-btn,.cg-btn,.rh-ghost,.au-btn,.pl-btn,.tc-btn,.cx-explore,.lf button:not(.lf-link),form button[type=submit]';
    const btns = [...ROOT.querySelectorAll(BTN)].filter(b => vis(b) && !hiddenCtx(b) && !b.closest('.lf-verify,.menu-button'));
    let n = 0;
    for (const b of btns) {
      const s = getComputedStyle(b), r = rect(b), rad = px(s.borderTopLeftRadius);
      if (n < 6 && (rad < Math.min(r.height / 2, 999) - 0.5)) { n++; bad('button', `${desc(b)} "${b.textContent.trim().slice(0, 24)}" has radius ${s.borderTopLeftRadius}, not the pill radius`); }
      else if (n < 6 && r.height < 43.5) { n++; bad('button', `${desc(b)} "${b.textContent.trim().slice(0, 24)}" is ${r.height.toFixed(0)}px tall (min 44)`); }
    }
    for (let i = 0; i < btns.length && n < 8; i++) for (let j = i + 1; j < btns.length; j++) {
      const a = btns[i], c = btns[j], ra = rect(a), rc = rect(c);
      const near = Math.abs(ra.top - rc.top) < 20 ? (rc.left - ra.right < 40 && ra.left - rc.right < 40) : (a.parentElement === c.parentElement && (rc.top - ra.bottom < 40 && ra.top - rc.bottom < 40) && Math.min(ra.right, rc.right) - Math.max(ra.left, rc.left) > 0);
      if (!near) continue;
      if (isRed(getComputedStyle(a).backgroundColor) && isRed(getComputedStyle(c).backgroundColor)) { n++; bad('button', `two filled red buttons side by side: "${a.textContent.trim().slice(0, 20)}" and "${c.textContent.trim().slice(0, 20)}"`); }
      if (Math.abs(ra.height - rc.height) > 1 && a.parentElement === c.parentElement) { n++; bad('button', `adjacent buttons "${a.textContent.trim().slice(0, 16)}" and "${c.textContent.trim().slice(0, 16)}" differ in height (${ra.height.toFixed(0)} vs ${rc.height.toFixed(0)})`); }
    }
  }
  // (D) logo mark and wordmark: side by side, one centre line (header and footer)
  for (const lg of ROOT.querySelectorAll('.education-logo,.tc-brand')) {
    if (!vis(lg)) continue;
    const kids = [...lg.children].filter(vis); if (kids.length < 2) continue;
    const mark = kids[0], word = kids[1], rm = rect(mark), rw = rect(word);
    const where = lg.closest('footer') ? 'footer' : 'header';
    if (rw.left < rm.right - 1) bad('logo', `${where}: the wordmark (left ${rw.left.toFixed(0)}) is not beside the mark (right ${rm.right.toFixed(0)}); it is stacked`);
    const dc = Math.abs((rm.top + rm.bottom) / 2 - (rw.top + rw.bottom) / 2); if (dc > 3) bad('logo', `${where}: mark and wordmark are ${dc.toFixed(0)}px off one centre line`);
  }
  // (E) the columns of a row-cols grid are equal
  {
    let n = 0;
    for (const row of ROOT.querySelectorAll('[class*=row-cols-]')) {
      if (n > 3 || !vis(row) || hiddenCtx(row)) continue;
      const w = [...row.children].filter(vis).map(k => rect(k).width); if (w.length < 2) continue;
      if (Math.max(...w) - Math.min(...w) > 1.5) { n++; bad('columns', `${desc(row)} columns have widths ${w.map(x => Math.round(x)).join('/')}`); }
    }
  }
  // (E2) a grid with three or more columns has equal columns (ragged footers and fact rows)
  {
    let n = 0;
    for (const g of ROOT.querySelectorAll('*')) {
      if (n > 3 || !vis(g) || hiddenCtx(g) || g.closest('[data-ui-allow-offset]')) continue;
      const s = getComputedStyle(g); if (s.display !== 'grid' && s.display !== 'inline-grid' || g.tagName === 'BUTTON') continue;
      const tr = s.gridTemplateColumns.split(' ').map(parseFloat).filter(x => x > 0);
      if (tr.length >= 3 && Math.max(...tr) - Math.min(...tr) > 1.5) { n++; bad('columns', `${desc(g)} has unequal grid columns ${tr.map(Math.round).join('/')}`); }
    }
  }
  // (H) stacked cards and buttons in one column share one width and left edge (a pill above a card is the same width as the card)
  {
    let n = 0;
    const cardLike2 = e => { const s = getComputedStyle(e); return px(s.borderTopWidth) > 0 || !/rgba\(0, 0, 0, 0\)|transparent/.test(s.backgroundColor) || s.boxShadow !== 'none'; };
    const boxed = e => {   // the visible box this child is: itself, or the only boxed thing inside a chain of single-child wrappers
      for (let c = e, d = 0; c && d < 4; d++) {
        if (cardLike2(c)) return c;
        const kids = [...c.children].filter(k => vis(k) && !/^(SCRIPT|STYLE)$/.test(k.tagName)); if (kids.length !== 1) return null; c = kids[0];
      }
      return null;
    };
    for (const col of ROOT.querySelectorAll('[class*="col-"],.gz-sticky')) {
      if (n > 2 || !vis(col) || hiddenCtx(col)) continue;
      const cs = getComputedStyle(col); if (/flex|grid/.test(cs.display) && !cs.flexDirection.startsWith('column') && cs.display !== 'block') continue;
      const kids = [...col.children].filter(k => vis(k) && !['absolute', 'fixed'].includes(getComputedStyle(k).position) && !/^(SCRIPT|STYLE)$/.test(k.tagName));
      const bx = kids.map(boxed).filter(Boolean); if (bx.length < 2) continue;
      const ws = bx.map(b => rect(b).width), ls = bx.map(b => rect(b).left);
      if (Math.max(...ws) - Math.min(...ws) > 1.5 || Math.max(...ls) - Math.min(...ls) > 1.5) { n++; bad('columns', `${desc(col)}: stacked boxes ${bx.map(b => desc(b) + ' ' + Math.round(rect(b).width) + 'px@' + Math.round(rect(b).left)).join(', ')} do not share one width and left edge`); }
    }
  }
  // (F) headings and first-level blocks start on their container's left edge
  {
    let n = 0;
    const cardLike = e => { const s = getComputedStyle(e); return px(s.borderTopWidth) > 0 || px(s.borderLeftWidth) > 0 || !/rgba\(0, 0, 0, 0\)|transparent/.test(s.backgroundColor) || s.boxShadow !== 'none'; };
    for (const h of ROOT.querySelectorAll('h1,h2')) {
      if (n > 4 || !vis(h) || hiddenCtx(h) || floating(h) || h.closest('[data-ui-allow-offset],dialog')) continue;
      const cont = h.closest('.container,.tc-wrap,.tc-foot'); if (!cont) continue;
      const cs = getComputedStyle(cont), base = rect(cont).left + px(cs.paddingLeft) + px(cs.borderLeftWidth);
      let skip = false;
      for (let a = h.parentElement; a && a !== cont; a = a.parentElement) {
        const as = getComputedStyle(a);
        const par = a.parentElement, ps = par ? getComputedStyle(par) : null, laidOut = ps && (ps.display.includes('grid') || (ps.display.includes('flex') && !ps.flexDirection.startsWith('column'))) && par.children.length > 1 && rect(a).left - base > 2;   // a later column of a grid or flex row legitimately starts further right
        if (laidOut || cardLike(a) || as.textAlign === 'center' || (as.display.includes('grid') && px(as.paddingLeft) > 0) || (a.className && /(^|\s)col(-|\s|$)/.test(String(a.className)) && rect(a).left + px(as.paddingLeft) - base > 2) || a.matches('li,summary,figure,blockquote,details')) { skip = true; break; }
      }
      if (skip || getComputedStyle(h).textAlign === 'center') continue;
      const l = rect(h).left; if (Math.abs(l - base) > 1.01) { n++; bad('edge', `${h.tagName.toLowerCase()} "${h.textContent.trim().slice(0, 24)}" starts at ${l.toFixed(0)} but its container content edge is ${base.toFixed(0)}`); }
    }
    for (const cont of ROOT.querySelectorAll('.container,.tc-wrap')) {
      if (n > 6 || !vis(cont)) continue;
      const cs = getComputedStyle(cont), base = rect(cont).left + px(cs.paddingLeft) + px(cs.borderLeftWidth);
      if (/flex|grid/.test(cs.display)) continue;   // a flex or grid container lays its children out itself (header bar, footer bottom bar)
      for (const ch of cont.children) {
        if (!vis(ch) || ['SCRIPT', 'STYLE'].includes(ch.tagName) || ['absolute', 'fixed'].includes(getComputedStyle(ch).position) || ch.matches('[data-ui-allow-offset],.sr-only,.visually-hidden,[hidden]')) continue;
        if (getComputedStyle(ch).marginLeft === 'auto' || getComputedStyle(ch).marginInlineStart === 'auto') continue;   // a centred, narrower block (measure) is not a left-edge block
        if (/(^|\s)row(\s|$)/.test(String(ch.className))) continue;   // rows: their columns are checked below
        const l = rect(ch).left; if (Math.abs(l - base) > 1.01) { n++; bad('edge', `${desc(ch)} starts at ${l.toFixed(0)} but its container content edge is ${base.toFixed(0)}`); }
      }
    }
  }
  // (G) vertical rhythm: a heading never touches the block above or below it
  {
    let n = 0;
    for (const h of ROOT.querySelectorAll('h1,h2,h3')) {
      if (n > 3 || !vis(h) || hiddenCtx(h) || floating(h) || !/block|flex|grid|list-item/.test(getComputedStyle(h).display)) continue;
      const rh = rect(h);
      for (const sib of [h.previousElementSibling, h.nextElementSibling]) {
        if (!sib || !vis(sib) || ['absolute', 'fixed'].includes(getComputedStyle(sib).position) || !(sib.textContent || '').trim() || /^(SCRIPT|STYLE)$/.test(sib.tagName)) continue;
        const rs = rect(sib), above = sib === h.previousElementSibling, gap = above ? rh.top - rs.bottom : rs.top - rh.bottom;
        if (gap > -2 && gap < 4 && Math.min(rh.right, rs.right) - Math.max(rh.left, rs.left) > 8) { n++; bad('rhythm', `${h.tagName.toLowerCase()} "${h.textContent.trim().slice(0, 24)}" has ${gap.toFixed(0)}px between it and the ${above ? 'block above' : 'block below'} (${desc(sib)}); minimum 4px`); break; }
      }
    }
  }
  // ---- (I) inset: comfortable space INSIDE components (release 77). One spacing system (4/8/12/16/20/24/32/40/48): a bordered or filled card keeps its text and controls >= 16px from its
  //      border box (chips >= 12px across, >= 6px down; a tab bar >= 4px); text inputs are >= 48px tall (other controls >= 44px); neighbouring chips and buttons are >= 8px apart.
  if (!tcps) {   // the school website only: TCPS and the corporate site keep their own spacing
    let ni = 0; const ibad = d => { if (ni++ < 8) bad('inset', d); };
    const CTRL = /^(BUTTON|INPUT|SELECT|TEXTAREA|OPTION|SUMMARY)$/;
    const filled = (s, ps) => !/rgba\(0, 0, 0, 0\)|transparent/.test(s.backgroundColor) && s.backgroundColor !== ps.backgroundColor;
    const sides = s => ['Top', 'Right', 'Bottom', 'Left'].filter(k => px(s['border' + k + 'Width']) > 0 && s['border' + k + 'Style'] !== 'none');
    const isPill = (el, r, s) => px(s.borderTopLeftRadius) >= Math.min(r.height / 2, 40) - 1 && r.height <= 64 || (r.height <= 40 && s.display.includes('inline'));
    const innerBoxes = el => {   // painted content: own text and controls/icons, anywhere inside (not absolutely positioned pieces, not hidden)
      const out = [];
      for (const d of [el, ...el.querySelectorAll('*')]) {
        if (d !== el && (!vis(d) || hiddenCtx(d) || floating(d) && d.parentElement !== el && getComputedStyle(d).position === 'absolute')) continue;
        if (d !== el && d.closest('svg') && d.tagName.toLowerCase() !== 'svg') continue;
        for (const q of textRects(d)) out.push(q);
        if (d !== el && (CTRL.test(d.tagName) || /^(IMG|SVG|svg)$/.test(d.tagName) || d.tagName.toLowerCase() === 'svg')) { const q = rect(d); if (q.width > 4 && q.height > 4 && !(getComputedStyle(d).position === 'absolute')) out.push({left: q.left, right: q.right, top: q.top, bottom: q.bottom}); }
      }
      return out;
    };
    const cards = [...Q('*')].filter(el => {
      if (!el.parentElement || !vis(el) || hiddenCtx(el) || CTRL.test(el.tagName) || /^(TABLE|TR|TD|TH|THEAD|TBODY|A|LABEL|HTML|BODY|MAIN|SECTION|HEADER|FOOTER|NAV|LI|UL|OL|FIGURE|H1|H2|H3|P|SPAN|SMALL|B|EM|STRONG|SVG|svg|IMG|DL|DD|DT|ADDRESS)$/.test(el.tagName) && !(['A', 'LI', 'ARTICLE', 'DETAILS', 'ASIDE', 'FIGURE', 'SECTION'].includes(el.tagName) && el.matches('a.cx-card,.fr-grid a,.sh-projects a,.cx-start a,.cx-related a,li.cx-card,details,aside,section.co,figure,[class*=card],[class*=panel]')) && !(el.tagName === 'SECTION' && el.matches('.ptc-out,.cg-out'))) return false;
      const r = rect(el); if (r.width >= innerWidth - 2 || r.height < 28 || el.closest('[data-ui-allow-offset],.sh-stage,.pr-bar,.sh-stages,.cx-glance dl') || el.matches('.sf,.sf-action')) return false;
      const s = getComputedStyle(el), ps = getComputedStyle(el.parentElement);
      if (isPill(el, r, s)) return false;
      return sides(s).length >= 2 || filled(s, ps) || (s.boxShadow !== 'none' && px(s.borderTopLeftRadius) > 0);
    });
    for (const el of cards) {
      if (ni >= 8) break;
      const r = rect(el), s = getComputedStyle(el), boxes = innerBoxes(el).filter(b => b.right > 0 && b.left < innerWidth); if (!boxes.length) continue;
      const bl = px(s.borderLeftWidth), br = px(s.borderRightWidth), bt = px(s.borderTopWidth), bb = px(s.borderBottomWidth);
      const L = Math.min(...boxes.map(b => b.left)) - (r.left + bl), R = (r.right - br) - Math.max(...boxes.map(b => b.right)), T = Math.min(...boxes.map(b => b.top)) - (r.top + bt), B = (r.bottom - bb) - Math.max(...boxes.map(b => b.bottom));
      const kids = [...el.children].filter(vis), tabbar = el.matches('[role=tablist],.ak-tabs,.cx-tabs') || (kids.length > 1 && kids.every(k => CTRL.test(k.tagName)));
      const need = tabbar ? 4 : 16, tol = 0.6;
      const m = Math.min(L, R, T, B);
      if (m < need - tol) ibad(`${desc(el)} keeps its content only ${m.toFixed(0)}px from its border (left ${L.toFixed(0)}, right ${R.toFixed(0)}, top ${T.toFixed(0)}, bottom ${B.toFixed(0)}; min ${need}px)`);
    }
    // chips and tags: their text is >= 12px from the sides and >= 6px from top and bottom
    for (const el of Q('*')) {
      if (ni >= 8) break;
      if (!el.parentElement || !vis(el) || hiddenCtx(el) || /^(A|BUTTON|LABEL|INPUT|SELECT|TEXTAREA)$/.test(el.tagName) && !el.matches('.cv-quick a,.cg-chip,.sa-chip')) continue;
      const r = rect(el), s = getComputedStyle(el), ps = getComputedStyle(el.parentElement);
      if (!isPill(el, r, s) || !(sides(s).length >= 2 || filled(s, ps)) || r.width < 40) continue;
      const bx = textRects(el); if (!bx.length) continue;
      const L = Math.min(...bx.map(b => b.left)) - r.left, R = r.right - Math.max(...bx.map(b => b.right));
      const ic = [...el.querySelectorAll('svg')].map(rect); const L2 = Math.min(L, ...ic.map(q => q.left - r.left)), R2 = Math.min(R, ...ic.map(q => r.right - q.right));
      if (Math.min(L2, R2) < 11.5) ibad(`chip ${desc(el)} "${(el.textContent || '').trim().slice(0, 20)}" has only ${Math.min(L2, R2).toFixed(0)}px side padding (min 12px)`);
    }
    // controls: text inputs >= 48px, others >= 44px; neighbouring chips and buttons >= 8px apart
    for (const el of Q('input,select,textarea')) {
      if (ni >= 8) break;
      if (!vis(el) || el.matches('[type=checkbox],[type=radio],[type=hidden],[type=file],[type=range],[type=submit],[type=button]') || el.closest('[aria-hidden=true],dialog:not([open]),.sr-only')) continue;
      let box = el; const s = getComputedStyle(el); if (px(s.borderTopWidth) === 0 && el.parentElement) { const ps = getComputedStyle(el.parentElement); if (px(ps.borderTopWidth) > 0) box = el.parentElement; }
      const h = rect(box).height, need = el.tagName === 'SELECT' && false ? 44 : 48;
      if (h < need - 0.6) ibad(`${desc(el)} is ${h.toFixed(0)}px tall (min ${need}px for a field)`);
    }
    const padOf = e => [...e.parentElement.children].filter(k => k !== e && vis(k) && (CTRL.test(k.tagName) || k.matches('a.sh-btn,a.button,.cg-chip,.sa-chip,.cv-quick a,.ptc-choice,.cx-tabs button,.cc-tag')));
    for (const el of Q('button,a.sh-btn,a.button,.cg-chip,.sa-chip,.cv-quick a,.ptc-choice')) {
      if (ni >= 8) break;
      if (!vis(el) || hiddenCtx(el) || !el.parentElement) continue;
      const r = rect(el);
      for (const k of padOf(el)) {
        const q = rect(k), vo = Math.min(r.bottom, q.bottom) - Math.max(r.top, q.top), ho = Math.min(r.right, q.right) - Math.max(r.left, q.left);
        const hg = q.left >= r.right ? q.left - r.right : r.left >= q.right ? r.left - q.right : 99, vg = q.top >= r.bottom ? q.top - r.bottom : r.top >= q.bottom ? r.top - q.bottom : 99;
        if ((vo > 4 && hg < 7.5) || (ho > 4 && vg < 7.5)) { if (el.compareDocumentPosition(k) & 4) ibad(`"${(el.textContent || '').trim().slice(0, 18)}" and "${(k.textContent || '').trim().slice(0, 18)}" are only ${Math.min(hg, vg).toFixed(0)}px apart (min 8px)`); }
      }
    }
  }
  // ---- (K) contrast: WCAG AA for every visible text. Walks up to the nearest opaque background; translucent panels are blended with what lies behind them
  //      (worst case over a gradient's colour stops); a gradient or image with no >=85% opaque panel between it and the text FAILS. Gradient-clipped text is
  //      judged on its stops (large text 3:1). Large = 24px, or 18.66px bold.
  if (!tcps) {
    const cv = document.createElement('canvas'); cv.width = cv.height = 1; const cx = cv.getContext('2d', {willReadFrequently: true});
    const rgba = c => { cx.clearRect(0, 0, 1, 1); cx.fillStyle = '#000'; cx.fillStyle = c; cx.fillRect(0, 0, 1, 1); const d = cx.getImageData(0, 0, 1, 1).data; const m = String(c).match(/(?:,|\/)\s*([\d.]+%?)\s*\)\s*$/); let a = 1; if (/^(rgba|color|hsla|oklab|oklch|lab|lch)/i.test(c) && m) a = m[1].endsWith('%') ? parseFloat(m[1]) / 100 : parseFloat(m[1]); if (/^(rgb|rgba)\(/.test(c) && !m) a = 1; if (c === 'transparent') a = 0; return [d[0], d[1], d[2], a]; };
    const lin = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
    const lum = c => 0.2126 * lin(c[0]) + 0.7152 * lin(c[1]) + 0.0722 * lin(c[2]);
    const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
    const over = (f, b) => [f[0] * f[3] + b[0] * (1 - f[3]), f[1] * f[3] + b[1] * (1 - f[3]), f[2] * f[3] + b[2] * (1 - f[3]), 1];
    const stops = img => (img.match(/(rgba?\([^)]*\)|color\([^)]*\)|oklab\([^)]*\)|oklch\([^)]*\))/g) || []).map(rgba);
    const dmemo = new Map();
    const decor = (a, ps) => { const k = a, key = ps; let m = dmemo.get(k) || {}; dmemo.set(k, m); if (key in m) return m[key]; const q = getComputedStyle(a, ps); let r = null; if (q.content !== 'none' && q.content !== 'normal' && /gradient/.test(q.backgroundImage) && (q.webkitMaskImage || 'none') === 'none' && (q.maskImage || 'none') === 'none' && q.display !== 'none' && q.visibility !== 'hidden' && parseFloat(q.opacity) > 0) { const st = stops(q.backgroundImage).map(c => c.map((v, i) => i === 3 ? v * parseFloat(q.opacity) : v)); if (st.length) r = st; } m[key] = r; return r; };
    const behind = el => {   // -> {bases: [rgb...], err}: the possible colours directly behind el's text
      let layers = [], cov = 0;
      for (let a = el; a; a = a.parentElement) {
        const s = getComputedStyle(a), bc = rgba(s.backgroundColor), img = s.backgroundImage;
        if (img !== 'none' && !(a === el && s.webkitBackgroundClip === 'text')) {
          if (cov >= 0.85 || bc[3] >= 0.85 && false) { layers.push({img: stops(img).length ? stops(img) : [[255, 255, 255, 1]]}); return {layers, solid: false, panel: true}; }
          if (/url\(/.test(img) && !/gradient/.test(img)) return {err: 'sits on an image with no solid panel behind it'};
          if (bc[3] >= 0.999) { /* a solid colour under an image layer: the image paints over it */ }
          const st = stops(img); if (!st.length) return {err: 'sits on a gradient/image with no solid panel behind it'};
          return {err: 'sits on a gradient (' + img.slice(0, 40) + ') with no panel of at least 85% opacity behind it'};
        }
        for (const ps of ['::after', '::before']) { const d = decor(a, ps); if (d) layers.push({multi: d}); }   // a gradient painted by a pseudo-element: every stop must pass
        if (bc[3] > 0.001) { layers.push({c: bc}); cov = 1 - (1 - cov) * (1 - bc[3]); if (bc[3] >= 0.999) return {layers, solid: true}; }
        if (a === document.documentElement) break;
      }
      layers.push({c: [255, 255, 255, 1]}); return {layers, solid: true};
    };
    const flat = layers => {   // layers are nearest-first; the last is solid, or a gradient's stops. -> candidate opaque backdrops (worst case over every gradient stop)
      const last = layers[layers.length - 1];
      let cols = (last.img || last.multi || [last.c]).map(c => c[3] < 1 ? over(c, [255, 255, 255, 1]) : c);
      for (let i = layers.length - 2; i >= 0; i--) { const L = layers[i]; cols = L.multi ? cols.flatMap(col => L.multi.map(m => over(m, col))) : cols.map(col => over(L.c, col)); }
      return cols;
    };
    const seen = new Set(); let nc = 0;
    for (const el of document.body.querySelectorAll('*')) {
      if (nc >= 8) break;
      if (!vis(el) || el.closest('svg,.sr-only,.visually-hidden,[hidden],dialog:not([open]),script,style,noscript,option,datalist') || closedDetails(el) || el.matches('input[type=checkbox],input[type=radio],input[type=hidden]')) continue;
      let own = ''; for (const n of el.childNodes) if (n.nodeType === 3) own += n.textContent; own = own.trim();
      const isField = /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName) && (el.value || '').trim() && el.type !== 'submit';
      if (!own && !isField) continue;
      if (el.disabled || el.getAttribute('aria-disabled') === 'true') continue;
      const s = getComputedStyle(el), fs = px(s.fontSize), bold = parseInt(s.fontWeight) >= 700, large = fs >= 24 || fs >= 18.66 && bold, need = large ? 3 : 4.5;
      let op = 1; for (let a = el; a; a = a.parentElement) op *= parseFloat(getComputedStyle(a).opacity);
      let clipHost = null; for (let a = el; a && !clipHost; a = a.parentElement) { const cs = getComputedStyle(a); if ((cs.webkitBackgroundClip === 'text' || cs.backgroundClip === 'text') && cs.backgroundImage !== 'none') clipHost = a; }   // text painted through a gradient: judged on the gradient's stops
      const clipped = !!clipHost;
      const key = desc(el) + '|' + s.color + '|' + s.backgroundColor + '|' + s.backgroundImage.slice(0, 30); if (seen.has(key)) continue; seen.add(key);
      const bg = clipped ? behind(clipHost.parentElement) : behind(el);
      if (bg.err) { nc++; bad('contrast', `"${own.slice(0, 28)}" (${desc(el)}) ${bg.err}`); continue; }
      let backs = flat(bg.layers);
      let fg = clipped ? null : rgba(s.color);
      let worst = 99, worstDesc = '';
      for (const b of backs) {
        const fgs = clipped ? stops(getComputedStyle(clipHost).backgroundImage) : [fg];
        for (let f of fgs) { let top = f[3] < 1 ? over([f[0], f[1], f[2], f[3] * op], b) : (op < 1 ? over([f[0], f[1], f[2], op], b) : f); const r = ratio(top, b); if (r < worst) { worst = r; worstDesc = `${top.slice(0, 3).map(Math.round)} on ${b.slice(0, 3).map(Math.round)}`; } }
      }
      if (clipped && !stops(getComputedStyle(clipHost).backgroundImage).length) continue;
      if (worst < need - 0.005) { nc++; bad('contrast', `"${own.slice(0, 28)}" (${desc(el)}) contrast ${worst.toFixed(2)}:1 < ${need}:1 (${worstDesc}, ${fs.toFixed(0)}px${bold ? ' bold' : ''})`); }
    }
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
    if (theme === 'dark' && !TCPS) { const dark = await page.waitForFunction(() => document.documentElement.dataset.theme === 'dark', {timeout: 10000}).then(() => true, () => false); if (!dark) add(path, width, theme, 'theme', 'dark theme was not applied: ' + JSON.stringify(await page.evaluate(() => ({ls: localStorage.getItem('adivas-theme'), attr: document.documentElement.dataset.theme, url: location.href, mq: matchMedia('(prefers-color-scheme: dark)').matches})))); }
    if (width === 1440 && theme === 'light') {
      for (const href of await page.$$eval('a[href]', as => as.map(a => a.getAttribute('href')))) {
        if (!href || /^(mailto:|tel:|#|javascript:|https?:\/\/(?!localhost))/.test(href)) continue;
        try { const u = new URL(href, BASE + path); if (u.origin === new URL(BASE).origin && !u.pathname.startsWith('/api/')) seenLinks.add(u.pathname + u.search); } catch { /* ignore */ }
      }
    }
    const shots = process.env.SHOTS;
    if (shots) {
      const name = (path === '/' || path === '/school' ? 'home' : path.replace(/^\/(school|tcps)\//, '').replace(/[^a-z0-9]+/gi, '-').replace(/-$/, '')) || 'page';
      if (theme === 'light' && (width === 1440 || width === 375) || theme === 'dark' && width === 1440 && name === 'home') { mkdirSync(shots, {recursive: true}); await page.screenshot({path: join(shots, `${TCPS ? 'tcps-' : CORP ? 'corp-' : ''}${name}-${width}-${theme}.png`), fullPage: true}); }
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
  for (const [w, label] of [[1440, 'desktop'], [375, 'phone']]) {
    await step('course page enquiry form invalid then valid (' + label + ')', async page => {
      await go(page, '/school/courses/generative-ai');
      const root = '.course-enquiry';
      must(await page.$(root + ' form'), 'no enquiry form on the course page');
      const before = await submitAndRead(page, root);
      must(await page.evaluate(() => [...document.querySelectorAll('.course-enquiry form input:required')].some(e => !e.validity.valid)) || /required|enter|please|check/i.test(before), 'an empty submit shows no helpful error');
      must(!/Thank you. We have your request/i.test(before), 'an empty submit was accepted');
      await fillContact(page, root, true);
      const ok = await submitAndRead(page, root);
      must(/thank you|received|sent|soon|contact you|call you/i.test(ok), 'a valid course enquiry shows no confirmation');
    }, w);
  }
  await step('theme choice persists across a reload', async page => {
    await go(page, '/school'); const b = await page.$('[aria-label*=heme i], button[title*=heme i], .theme-btn'); must(b, 'no theme control found');
    const read = () => page.evaluate(() => document.documentElement.dataset.theme || 'light'); const was = await read();
    await b.click(); await wait(300); const now = await read(); must(now !== was, 'theme did not change');
    must((await page.evaluate(() => localStorage.getItem('adivas-theme'))) === now, 'the chosen theme is not stored for the next visit');   // newPage() seeds the theme on every load, so the stored value is what a reload would read
  });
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
if (!process.env.NOCRAWL && !ONLY && !CORP) crawled = await crawl();
if (!process.env.NOFLOWS && !ONLY && !CORP) await flows(browser);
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
