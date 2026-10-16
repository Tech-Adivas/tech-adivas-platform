// Generates app/dark.css: dark-theme overrides derived from the light stylesheets. Run: node scripts/build-dark.mjs
// For every rule that sets a light background, a dark text colour or a light border as a plain colour, it emits the same selector under html[data-theme=dark] with
// the colour remapped. Anything it cannot reason about (gradients, images, var(), colour inside shorthands with other values) is left alone and handled by hand in
// app/dark-hand.css. The corporate site never gets data-theme=dark, so its stylesheets are not read.
import {readFileSync, writeFileSync} from 'node:fs';
const FILES = ['globals.css', 'premium.css', 'lms.css', 'catalogue.css', 'home.css', 'portal.css', 'staff.css', 'shell.css', 'ds.css', 'rhythm.css', 'guidance.css', 'auth.css'];
const P = 'html[data-theme=dark]';

const named = {white: '#ffffff', black: '#000000'};
function parseColor(v) {
  v = v.trim().toLowerCase(); if (named[v]) v = named[v];
  let m = v.match(/^#([0-9a-f]{3,8})$/);
  if (m) { let h = m[1]; if (h.length === 3 || h.length === 4) h = [...h].map(c => c + c).join(''); if (h.length !== 6 && h.length !== 8) return null; return {r: parseInt(h.slice(0, 2), 16), g: parseInt(h.slice(2, 4), 16), b: parseInt(h.slice(4, 6), 16), a: h.length === 8 ? parseInt(h.slice(6, 8), 16) / 255 : 1}; }
  m = v.match(/^rgba?\(\s*([\d.]+)[ ,]+([\d.]+)[ ,]+([\d.]+)(?:\s*[,/]\s*([\d.]+%?))?\s*\)$/);
  if (m) { let a = m[4] === undefined ? 1 : m[4].endsWith('%') ? parseFloat(m[4]) / 100 : parseFloat(m[4]); return {r: +m[1], g: +m[2], b: +m[3], a}; }
  return null;
}
const toHsl = ({r, g, b}) => { r /= 255; g /= 255; b /= 255; const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2; let h = 0, s = 0; if (mx !== mn) { const d = mx - mn; s = l > .5 ? d / (2 - mx - mn) : d / (mx + mn); h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h *= 60; } return {h, s, l}; };
const hsl = (h, s, l, a = 1) => `hsl(${Math.round(h)} ${Math.round(s * 100)}% ${(l * 100).toFixed(1)}%${a < 1 ? ' / ' + a : ''})`;
const lum = ({r, g, b}) => { const f = v => { v /= 255; return v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); }; return .2126 * f(r) + .7152 * f(g) + .0722 * f(b); };

const bgMap = c => { if (c.a < .5) return null; const {h, s, l} = toHsl(c); if (lum(c) < .62) return null; return l >= .985 ? '#171a28' : hsl(h, Math.min(s, .35) * .6, 0.075 + (1 - l) * 0.6, c.a); };
const textMap = c => { if (c.a < .5) return null; const {h, s, l} = toHsl(c), L = lum(c); if (s > .45 && l < .6) return l < .55 && L < .35 ? hsl(h, Math.min(1, s), .68) : null; if (L > .4) return null; return hsl(h, s * .3, Math.min(.93, .96 - l * .62)); };
const borderMap = c => { if (c.a < .5) return null; if (lum(c) < .55) return null; const {h, s} = toHsl(c); return hsl(h, s * .25, .2); };

function splitTop(str, sep) { const out = []; let d = 0, q = '', cur = ''; for (const ch of str) { if (q) { cur += ch; if (ch === q) q = ''; continue; } if (ch === '"' || ch === "'") { q = ch; cur += ch; continue; } if (ch === '(') d++; if (ch === ')') d--; if (ch === sep && d === 0) { out.push(cur); cur = ''; } else cur += ch; } if (cur.trim()) out.push(cur); return out; }
function transformDecl(prop, value) {
  const imp = /!important\s*$/.test(value); const v = value.replace(/!important\s*$/, '').trim();
  const p = prop.trim().toLowerCase();
  if (/(^|-)background(-color)?$/.test(p) && !/gradient|url\(|var\(|image/.test(v)) { const c = parseColor(v); const o = c && bgMap(c); return o ? `${p === 'background' ? 'background-color' : p}:${o}` : null; }
  if (p === 'color' && !/var\(|gradient/.test(v)) { const c = parseColor(v); const o = c && textMap(c); return o ? `color:${o}` : null; }
  if (/^border(-top|-right|-bottom|-left)?$/.test(p) && !/var\(|gradient/.test(v)) { const toks = splitTop(v, ' '); const last = toks[toks.length - 1]; const c = parseColor(last || ''); const o = c && borderMap(c); return o ? `${p.replace(/^border/, 'border') }-color:${o}` : null; }
  if (/^border(-top|-right|-bottom|-left)?-color$/.test(p) && !/var\(/.test(v)) { const c = parseColor(v); const o = c && borderMap(c); return o ? `${p}:${o}` : null; }
  return null;
}
// Colour custom properties (for example --cx-ink, --cx-line) are remapped by what their name says they are for.
function transformVar(name, value) {
  const v = value.replace(/!important\s*$/, '').trim(); if (/var\(|gradient|url\(/.test(v)) return null; const c = parseColor(v); if (!c) return null;
  const n = name.toLowerCase();
  let o = null;
  if (/line|edge|border|hair|rule|divider/.test(n)) o = borderMap(c);
  else if (/bg|soft|blush|paper|surface|card|wash|tint|hover|panel|light/.test(n)) o = bgMap(c);
  else if (/ink|text|fg|mut|gray|grey|body|dark/.test(n)) o = textMap(c);
  else if (/-(50|100|200)$/.test(n)) o = bgMap(c);
  else if (/brand|accent|primary|(^|-)red$|^--r$/.test(n)) { const {h, s, l} = toHsl(c); o = lum(c) < .3 ? hsl(h, Math.min(1, s), Math.max(l, .66)) : null; }
  return o ? `${name.trim()}:${o}` : null;
}
function prefixSel(sel) {
  sel = sel.trim(); if (!sel || sel.startsWith(':root')) return null;
  if (/^html\b/.test(sel)) return sel.replace(/^html/, P);
  if (/^body\b/.test(sel)) return P + ' ' + sel;
  return P + ' ' + sel;
}
function parseBlocks(css) {
  const out = []; let i = 0;
  while (i < css.length) {
    const open = css.indexOf('{', i); if (open < 0) break;
    const head = css.slice(i, open).trim(); let d = 1, j = open + 1;
    while (j < css.length && d > 0) { if (css[j] === '{') d++; else if (css[j] === '}') d--; j++; }
    const body = css.slice(open + 1, j - 1);
    out.push({head, body}); i = j;
  }
  return out;
}
function render(blocks, depth = 0) {
  let out = '';
  for (const {head, body} of blocks) {
    if (head.startsWith('@media') || head.startsWith('@supports')) { const inner = render(parseBlocks(body), depth + 1); if (inner) out += `${head}{${inner}}\n`; continue; }
    if (head.startsWith('@')) continue;
    const decls = splitTop(body, ';').map(x => x.trim()).filter(Boolean), emitted = [];
    for (const d of decls) { const k = d.indexOf(':'); if (k < 0) continue; const prop = d.slice(0, k).trim(); const o = prop.startsWith('--') ? transformVar(prop, d.slice(k + 1)) : transformDecl(prop, d.slice(k + 1)); if (o) emitted.push(prop.startsWith('--') ? o : o + '!important'); }
    // A filled red surface (a button, a badge) becomes light red in the dark theme, so its white text must turn dark.
    const redFill = decls.some(d => { const k = d.indexOf(':'); if (k < 0) return false; const p = d.slice(0, k).trim().toLowerCase(), v = d.slice(k + 1).replace(/!important\s*$/, '').trim(); if (!/^background(-color)?$/.test(p)) return false; if (/^var\(--(red|r|brand(-\d+)?|ds-brand|cx-red|accent)\b/.test(v)) return true; const c = parseColor(v); if (!c || c.a < .9) return false; const h = toHsl(c); return h.s > .55 && h.l < .5 && (h.h < 20 || h.h > 340); });
    const whiteText = decls.some(d => { const k = d.indexOf(':'); return k > 0 && d.slice(0, k).trim().toLowerCase() === 'color' && ['#fff', '#ffffff', 'white'].includes(d.slice(k + 1).replace(/!important\s*$/, '').trim().toLowerCase()); });
    if (redFill) {
      for (let n = 0; n < decls.length; n++) { const k = decls[n].indexOf(':'); const p = decls[n].slice(0, k).trim().toLowerCase(); if (/^background(-color)?$/.test(p)) { const v = decls[n].slice(k + 1).trim(); const c = parseColor(v.replace(/!important\s*$/, '')); if (c) { const h = toHsl(c); emitted.push(`background-color:${hsl(h.h, Math.min(1, h.s), .66)}!important`); } } }
      if (whiteText) emitted.push('color:#1a0b0b!important');
    }
    if (!emitted.length) continue;
    const sels = splitTop(head, ',').map(x => x.trim() === ':root' ? P : prefixSel(x)).filter(Boolean); if (!sels.length) continue;
    out += `${sels.join(',')}{${emitted.join(';')}}\n`;
  }
  return out;
}
let all = '/* GENERATED by scripts/build-dark.mjs from the light stylesheets. Do not edit; put hand-made rules in dark-hand.css. */\n';
for (const f of FILES) {
  const css = readFileSync('app/' + f, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  const body = render(parseBlocks(css)); all += `/* ${f} */\n${body}`;
}
writeFileSync('app/dark.css', all);
console.log('app/dark.css', all.length, 'bytes,', all.split('\n').length, 'lines');
