// Finds which !important flags in app/styles actually decide a value, so the rest can be dropped without changing any audited screen.
//   node scripts/css-important.mjs scan .local/imp     visits the ui-audit screens (every role, light and dark, 1440/900/390 wide; demo must be
//                                                      running: npm run demo; ROLES=visitor limits roles) and records, for every element and
//                                                      property where an app/styles !important takes part, every competing declaration
//   node scripts/css-important.mjs apply .local/imp    drops every flag whose removal leaves every recorded value unchanged
// The decision is made for all flags together (a fixed point), in two states per element: as rendered, and with every :hover/:focus/...
// rule switched on. A flag is kept when its rule matched nothing on the audited screens, so untested rules keep their behaviour.
import puppeteer from 'puppeteer-core';
import {mkdirSync, readFileSync, writeFileSync, readdirSync, realpathSync} from 'node:fs';
import {createRequire} from 'node:module';
import {loadLib} from '../tests/load-ts.mjs';
import {plan, resolve, slug} from './audit-plan.mjs';

const [mode, DIR] = process.argv.slice(2);
const norm = s => s.replace(/\s+/g, '').replace(/["']/g, '').replace(/::/g, ':').toLowerCase().replace(/\*(?=[:.\[#])/g, '').replace(/\(even\)/g, '(2n)').replace(/\(odd\)/g, '(2n+1)');
const ORDER = [...readFileSync('app/styles/index.css', 'utf8').matchAll(/@import\s+"\.\/([\w-]+\.css)"/g)].map(m => m[1]);

if (mode === 'apply') {
  const postcss = createRequire(realpathSync('node_modules/next/package.json'))('postcss');   // postcss comes with Next
  const SPECIAL = {font: ['font-', 'line-height'], gap: ['row-gap', 'column-gap'], inset: ['top', 'right', 'bottom', 'left'], 'inset-inline': ['left', 'right'], 'inset-block': ['top', 'bottom'],
    'place-items': ['align-items', 'justify-items'], 'place-content': ['align-content', 'justify-content'], 'place-self': ['align-self', 'justify-self'], overflow: ['overflow-x', 'overflow-y'],
    flex: ['flex-grow', 'flex-shrink', 'flex-basis'], 'flex-flow': ['flex-direction', 'flex-wrap'], 'margin-block': ['margin-top', 'margin-bottom'], 'margin-inline': ['margin-left', 'margin-right'],
    'padding-block': ['padding-top', 'padding-bottom'], 'padding-inline': ['padding-left', 'padding-right'], 'border-color': ['border-top-color', 'border-right-color', 'border-bottom-color', 'border-left-color'],
    'border-width': ['border-top-width', 'border-right-width', 'border-bottom-width', 'border-left-width'], 'border-style': ['border-top-style', 'border-right-style', 'border-bottom-style', 'border-left-style'],
    'border-block': ['border-top', 'border-bottom'], 'border-inline': ['border-left', 'border-right'], 'border-block-start': ['border-top'], 'border-block-end': ['border-bottom'], 'border-inline-start': ['border-left'], 'border-inline-end': ['border-right'],
    'margin-block-start': ['margin-top'], 'margin-block-end': ['margin-bottom'], 'margin-inline-start': ['margin-left'], 'margin-inline-end': ['margin-right'], 'padding-block-start': ['padding-top'], 'padding-block-end': ['padding-bottom'],
    'padding-inline-start': ['padding-left'], 'padding-inline-end': ['padding-right'], 'inset-inline-start': ['left'], 'inset-inline-end': ['right'], 'inset-block-start': ['top'], 'inset-block-end': ['bottom'],
    grid: ['grid-'], 'grid-template': ['grid-template-'], 'grid-area': ['grid-row', 'grid-column'], 'grid-row': ['grid-row-'], 'grid-column': ['grid-column-'], 'text-decoration': ['text-decoration-'],
    outline: ['outline-'], 'list-style': ['list-style-'], transition: ['transition-'], animation: ['animation-'], background: ['background-'], 'block-size': ['height'], 'inline-size': ['width'],
    'min-block-size': ['min-height'], 'min-inline-size': ['min-width'], 'max-block-size': ['max-height'], 'max-inline-size': ['max-width'], 'border-radius': ['border-top-left-radius', 'border-top-right-radius', 'border-bottom-left-radius', 'border-bottom-right-radius']};
  const LOGICAL = {'padding-block': ['padding-top', 'padding-bottom'], 'padding-inline': ['padding-left', 'padding-right'], 'margin-block': ['margin-top', 'margin-bottom'], 'margin-inline': ['margin-left', 'margin-right'],
    'padding-block-start': ['padding-top'], 'padding-block-end': ['padding-bottom'], 'padding-inline-start': ['padding-left'], 'padding-inline-end': ['padding-right'], 'margin-block-start': ['margin-top'], 'margin-block-end': ['margin-bottom'],
    'margin-inline-start': ['margin-left'], 'margin-inline-end': ['margin-right'], 'inset-inline-start': ['left'], 'inset-inline-end': ['right'], 'inset-block-start': ['top'], 'inset-block-end': ['bottom']};
  const covers = (p, l) => (LOGICAL[p] || []).includes(l) || l === p || l.startsWith(p + '-') || (SPECIAL[p] || []).some(x => x.endsWith('-') ? l.startsWith(x) : l === x || l.startsWith(x + '-'));
  // Every style rule of the global sheet in source order, the same order the browser sees.
  const roots = ORDER.map(f => ({f, root: postcss.parse(readFileSync('app/styles/' + f, 'utf8'))})); const prules = [];
  for (const {root} of roots) root.walkRules(r => { if (r.parent.type === 'atrule' && /keyframes/i.test(r.parent.name)) return; prules.push(r); });
  const scans = readdirSync(DIR).filter(f => f.endsWith('.json')).map(f => JSON.parse(readFileSync(`${DIR}/${f}`, 'utf8')));
  // Align browser rule indexes with postcss rules by selector (the browser drops rules it cannot parse).
  const bsel = scans[0].selectors; const map = new Map(); let j = 0;
  for (let i = 0; i < bsel.length; i++) { let k = j; while (k < prules.length && norm(prules[k].selector) !== bsel[i]) k++; if (k < prules.length) { map.set(i, k); j = k + 1; } }
  console.log(`aligned ${map.size} of ${bsel.length} browser rules with ${prules.length} source rules`);
  for (const s of scans) if (s.selectors.length !== bsel.length) { console.error('scans were taken from different stylesheets; rescan'); process.exit(1); }
  // unit = an important source declaration; an entry (rule i, longhand l) belongs to the important declarations of rule i that cover l
  const unitsOf = (i, l) => { const k = map.get(i); if (k === undefined) return null; return prules[k].nodes.filter(d => d.type === 'decl' && d.important && covers(d.prop.toLowerCase(), l)); };
  const ids = new Map(), units = []; const uid = d => { if (!ids.has(d)) { ids.set(d, units.length); units.push(d); } return ids.get(d); };
  const groups = [];
  for (const s of scans) for (const g of s.groups) groups.push(g.map(([rule, l, imp, a, b, c, o, v, dyn, inl]) => {
    let u = null; if (imp && rule >= 0) { const ds = unitsOf(rule, l); u = ds && ds.length ? ds.map(uid) : 'pinned'; }
    return {u, imp: !!imp, sp: [a, b, c], o, v, dyn: !!dyn, inl: !!inl};
  }));
  const cmp = (x, y) => (x.imp - y.imp) || (x.inl - y.inl) || (x.sp[0] - y.sp[0]) || (x.sp[1] - y.sp[1]) || (x.sp[2] - y.sp[2]) || (x.o - y.o);
  const win = arr => arr.reduce((x, y) => cmp(x, y) >= 0 ? x : y);
  const keep = new Set(); const exercised = new Set();
  for (const g of groups) for (const e of g) if (Array.isArray(e.u)) e.u.forEach(x => exercised.add(x));
  for (let changed = true, pass = 1; changed; pass++) {
    changed = false;
    for (const g of groups) for (const state of [false, true]) {
      const arr = state ? g : g.filter(e => !e.dyn); if (!arr.length) continue;
      const before = win(arr).v;
      const after = win(arr.map(e => Array.isArray(e.u) && !e.u.some(x => keep.has(x)) ? {...e, imp: false} : e)).v;
      if (before !== after || !before) for (const e of arr) if (Array.isArray(e.u)) for (const x of e.u) if (!keep.has(x)) { keep.add(x); changed = true; }
    }
    console.log(`pass ${pass}: keeping ${keep.size} of ${exercised.size} exercised flags`);
  }
  const drop = new Set([...exercised].filter(x => !keep.has(x)).map(x => units[x]));
  let total = 0; for (const {root} of roots) root.walkDecls(d => { if (d.important) total++; });
  for (const d of drop) d.important = false;
  for (const {f, root} of roots) writeFileSync('app/styles/' + f, root.toString());
  console.log(`dropped ${drop.size} of ${total} !important flags`); process.exit(0);
}
if (mode !== 'scan' || !DIR) { console.error('usage: scan <dir> | apply <dir>'); process.exit(2); }

const BASE = process.env.BASE || 'http://localhost:3112';
if (!/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(BASE)) { console.error('Local demo only.'); process.exit(1); }
const mfa = await (await loadLib(['rbac', 'passwords', 'mfa']))('mfa');
const credFile = JSON.parse(readFileSync('.local/test-credentials.json', 'utf8')), creds = credFile.accounts;
const PLAN = plan(creds, credFile.links);
const WIDTHS = (process.env.WIDTHS || '1440,900,390').split(',').map(Number);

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

// Runs in the page. Returns the global sheet's selectors (for alignment) and the competing declarations per element, pseudo-element and longhand.
const analyze = () => {
  const norm = s => s.replace(/\s+/g, '').replace(/["']/g, '').replace(/::/g, ':').toLowerCase().replace(/\*(?=[:.\[#])/g, '').replace(/\(even\)/g, '(2n)').replace(/\(odd\)/g, '(2n+1)');
  const DYN = /:(hover|focus-visible|focus-within|focus|active|visited|target|checked|indeterminate|invalid|valid|user-invalid|placeholder-shown|open|disabled|enabled|empty|popover-open|modal)(?![\w-])/g;
  const PSEUDO_EL = /::?(before|after|placeholder|marker|selection|first-line|first-letter|file-selector-button|backdrop|-webkit-[\w-]+|-moz-[\w-]+)(?![\w-])/g;
  const split = s => { const out = []; let d = 0, cur = ''; for (const ch of s) { if (ch === '(' || ch === '[') d++; if (ch === ')' || ch === ']') d--; if (ch === ',' && !d) { out.push(cur); cur = ''; } else cur += ch; } out.push(cur); return out.map(x => x.trim()).filter(Boolean); };
  const spec = s => { let a = 0, b = 0, c = 0, i = 0;
    const ident = () => { const m = s.slice(i).match(/^-?[\w-]+/); i += m ? m[0].length : 0; return m ? m[0] : ''; };
    const args = () => { let d = 1; const st = ++i; while (i < s.length && d) { if (s[i] === '(') d++; else if (s[i] === ')') d--; i++; } return s.slice(st, i - 1); };
    while (i < s.length) { const ch = s[i];
      if (ch === '#') { i++; ident(); a++; } else if (ch === '.') { i++; ident(); b++; } else if (ch === '[') { while (i < s.length && s[i] !== ']') i++; i++; b++; }
      else if (ch === ':') { const el = s[i + 1] === ':'; i += el ? 2 : 1; const n = ident().toLowerCase();
        if (s[i] === '(') { const g = args(); if (n === 'where') {} else if (['is', 'not', 'has', 'matches'].includes(n)) { const m = split(g).map(spec).reduce((x, y) => (x[0] - y[0] || x[1] - y[1] || x[2] - y[2]) > 0 ? x : y, [0, 0, 0]); a += m[0]; b += m[1]; c += m[2]; } else if (el) c++; else b++; }
        else if (el || ['before', 'after', 'first-line', 'first-letter'].includes(n)) c++; else b++; }
      else if (/[a-zA-Z*]/.test(ch)) { if (ch === '*') i++; else { ident(); c++; } } else i++; }
    return [a, b, c]; };
  // logical longhands compete with physical ones (horizontal, left-to-right pages)
  const phys = p => p.replace(/^(margin|padding|inset|border)-block-start/, (m, a) => a === 'inset' ? 'top' : a + '-top').replace(/^(margin|padding|inset|border)-block-end/, (m, a) => a === 'inset' ? 'bottom' : a + '-bottom')
    .replace(/^(margin|padding|inset|border)-inline-start/, (m, a) => a === 'inset' ? 'left' : a + '-left').replace(/^(margin|padding|inset|border)-inline-end/, (m, a) => a === 'inset' ? 'right' : a + '-right')
    .replace(/^border-start-start-radius$/, 'border-top-left-radius').replace(/^border-start-end-radius$/, 'border-top-right-radius').replace(/^border-end-start-radius$/, 'border-bottom-left-radius').replace(/^border-end-end-radius$/, 'border-bottom-right-radius')
    .replace(/^(min-|max-)?block-size$/, (m, a) => (a || '') + 'height').replace(/^(min-|max-)?inline-size$/, (m, a) => (a || '') + 'width');
  const own = [...document.styleSheets].find(s => s.href && /\/layout\.css/.test(s.href));
  const selectors = [], rules = []; let order = 0, gidx = 0;
  const walk = (list, active, mine) => { for (const r of list) {
    if (r instanceof CSSStyleRule) { const id = mine ? gidx++ : -1; if (mine) selectors.push(norm(r.selectorText)); if (active) rules.push({r, id, o: order++}); }
    else if (r instanceof CSSMediaRule) walk(r.cssRules, active && matchMedia(r.conditionText).matches, mine);
    else if (r instanceof CSSSupportsRule) walk(r.cssRules, active && CSS.supports(r.conditionText), mine);
    else if (r instanceof CSSKeyframesRule) {}
    else if (r.cssRules) walk(r.cssRules, active, mine); } };
  for (const sh of document.styleSheets) { let list; try { list = sh.cssRules; } catch { continue; } walk(list, !sh.disabled && (!sh.media.mediaText || matchMedia(sh.media.mediaText).matches), sh === own); }
  const els = [...document.querySelectorAll('*')]; const idx = new Map(els.map((e, i) => [e, i])); const decls = new Map();
  const add = (e, key, entry) => { const i = idx.get(e); let m = decls.get(i); if (!m) decls.set(i, m = new Map()); (m.get(key) || m.set(key, []).get(key)).push(entry); };
  for (const {r, id, o} of rules) {
    const props = []; for (let j = 0; j < r.style.length; j++) { const p = r.style[j]; props.push([phys(p), r.style.getPropertyValue(p).trim(), r.style.getPropertyPriority(p) === 'important' ? 1 : 0]); }
    if (!props.length) continue;
    for (const sel of split(r.selectorText)) {
      const pe = (sel.match(PSEUDO_EL) || []).map(x => x.replace(/^:+/, '')).join(',');
      const dyn = new RegExp(DYN.source).test(sel) ? 1 : 0;
      let probe = sel.replace(PSEUDO_EL, '').replace(/:not\(([^()]*)\)/g, (m, g) => new RegExp(DYN.source).test(g) ? '' : m).replace(DYN, '');
      if (!probe.trim() || /[>+~]\s*$/.test(probe)) probe += '*';
      let found; try { found = document.querySelectorAll(probe); } catch { continue; }
      if (!found.length) continue;
      const [a, b, c] = spec(sel);
      for (const e of found) for (const [p, v, imp] of props) add(e, pe + '|' + p, [id, p, imp, a, b, c, o, v, dyn, 0]);
    }
  }
  const groups = new Set();
  for (const [i, m] of decls) for (const [k, list] of m) {
    if (!list.some(e => e[2] && e[0] >= 0)) continue;
    const pe = k.slice(0, k.indexOf('|')), prop = k.slice(k.indexOf('|') + 1);
    const all = list.slice(); const st = els[i].style;
    if (!pe && st && st.getPropertyValue(prop)) all.push([-1, prop, st.getPropertyPriority(prop) === 'important' ? 1 : 0, 0, 0, 0, 0, st.getPropertyValue(prop).trim(), 0, 1]);
    groups.add(JSON.stringify(all));
  }
  return {selectors, groups: [...groups]};
};

const browser = await puppeteer.launch({executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, args: ['--no-sandbox']});
mkdirSync(DIR, {recursive: true});
const only = process.env.ROLES ? process.env.ROLES.split(',') : null;
for (const group of PLAN) {
  if (only && !only.includes(group.role)) continue;
  const ctx = await browser.createBrowserContext(), page = await ctx.newPage();
  if (group.acct) { const r = await signIn(page, group.acct).catch(e => 'error ' + String(e.message).slice(0, 40)); if (r !== 'ok') { console.log(group.role, 'sign-in', r); await ctx.close(); continue; } }
  const groups = new Set(); let selectors = null;
  for (const theme of ['light', 'dark']) {
    await page.emulateMediaFeatures([{name: 'prefers-color-scheme', value: theme}]);
    for (const w of WIDTHS) {
      await page.setViewport({width: w, height: 900, deviceScaleFactor: 1, isMobile: w < 500, hasTouch: w < 500});
      for (const planned of group.paths) {
        let path; try { path = await resolve(page, BASE, planned); } catch { path = null; } if (!path) { console.log(group.role, planned, 'no link to follow'); continue; }
        try { await page.goto(BASE + path, {waitUntil: 'networkidle2', timeout: 60000}); } catch { console.log(group.role, path, 'load failed'); continue; }
        try { const r = await page.evaluate(analyze); if (!r.selectors.length) { console.log(group.role, path, 'no global sheet'); continue; } selectors ||= r.selectors; r.groups.forEach(g => groups.add(g)); }
        catch (e) { console.log(group.role, path, String(e.message).slice(0, 80)); }
      }
    }
  }
  writeFileSync(`${DIR}/${group.role}.json`, JSON.stringify({selectors, groups: [...groups].map(g => JSON.parse(g))}));
  console.log(group.role, 'groups', groups.size);
  await ctx.close();
}
await browser.close();
