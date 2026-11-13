// Public school pages at five widths in light and dark: horizontal overflow, content clipped past the screen edge, text cut off, small tap targets on phones,
// broken images and console errors. Findings are grouped so one cause shows once.
// Local demo only:   npm run demo   (another terminal), then   node scripts/responsive-audit.mjs [outDir]
// SHOTS=all also saves a full-page screenshot of every page at 390 and 1440, light and dark (a baseline to compare against after a style change).
// Needs Google Chrome (puppeteer-core drives it).
import puppeteer from 'puppeteer-core';
import {mkdirSync, writeFileSync} from 'node:fs';

const BASE = process.env.BASE || 'http://localhost:3112', OUT = process.argv[2] || '.local/responsive';
if (!/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(BASE)) { console.error('Local demo only.'); process.exit(1); }
const WIDTHS = [360, 390, 768, 1024, 1440], THEMES = ['light', 'dark'];
const COURSES = ['java-full-stack-ai', 'data-analytics-power-bi', 'generative-ai', 'ai-for-hr', 'ai-mock-interview', 'ai-explorers-kids', 'ai-everyday-basics', 'digital-marketing'];
const PAGES = ['/school', '/school/learning-paths', '/school/courses', ...COURSES.map(c => '/school/courses/' + c), '/school/programmes', '/school/programmes/found-psda', '/school/programmes/fs-mse-ai', '/school/programmes/paise', '/school/programmes/aml-di',
  '/school/diagnostic', '/school/proof', '/school/clinic', '/school/admissions', '/school/how-you-learn', '/school/certificates', '/school/contact', '/school/privacy', '/school/help', '/school/path', '/school/routes', '/school/sample'];
if (process.env.ONLY) { const re = new RegExp(process.env.ONLY); for (let i = PAGES.length - 1; i >= 0; i--) if (!re.test(PAGES[i])) PAGES.splice(i, 1); }   // ONLY='admissions|proof' limits the run to matching pages
mkdirSync(OUT, {recursive: true});

const browser = await puppeteer.launch({executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: 'new', args: ['--no-sandbox']});
const found = new Map();   // signature -> {count, where: Set}
const note = (sig, where) => { const e = found.get(sig) || {count: 0, where: new Set()}; e.count++; if (e.where.size < 4) e.where.add(where); found.set(sig, e); };

const probe = () => {
  const out = [], vw = innerWidth, doc = document.documentElement;
  if (doc.scrollWidth > vw + 1) out.push('OVERFLOW page is ' + doc.scrollWidth + 'px wide in a ' + vw + 'px screen');
  const scrolls = el => { for (let e = el.parentElement; e && e !== document.body; e = e.parentElement) { const o = getComputedStyle(e).overflowX; if (o === 'auto' || o === 'scroll' || o === 'hidden') return true; } return false; };
  const desc = el => el.tagName.toLowerCase() + (el.id ? '#' + el.id : '') + (el.className && typeof el.className === 'string' ? '.' + el.className.trim().split(/\s+/).slice(0, 2).join('.') : '');
  for (const el of document.querySelectorAll('main *, header *, footer *')) {
    const r = el.getBoundingClientRect(), cs = getComputedStyle(el);
    if (!r.width || !r.height || cs.visibility === 'hidden' || cs.display === 'none') continue;
    if ((r.right > vw + 2 || r.left < -2) && cs.position !== 'fixed' && !scrolls(el) && !/^(svg|path|use|g|circle|rect)$/i.test(el.tagName) && !el.closest('[aria-hidden=true]')) out.push('CLIPPED ' + desc(el) + ' extends to ' + Math.round(r.right) + 'px');
    if (el.children.length === 0 && el.textContent.trim() && cs.overflow === 'hidden' && cs.textOverflow !== 'ellipsis' && !el.matches('.sr-only') && el.scrollWidth > el.clientWidth + 2) out.push('TEXT-CUT ' + desc(el) + ' "' + el.textContent.trim().slice(0, 40) + '"');
    if (vw < 768 && /^(a|button)$/i.test(el.tagName) && r.height < 32 && !el.closest('p,li > span,small,footer') && el.textContent.trim() && !el.closest('.skip')) out.push('TAP ' + desc(el) + ' is ' + Math.round(r.height) + 'px high: "' + el.textContent.trim().slice(0, 30) + '"');
  }
  for (const img of document.images) if (img.complete && img.naturalWidth === 0 && img.getBoundingClientRect().width) out.push('IMAGE broken ' + (img.currentSrc || img.src).slice(-60));
  return out;
};

for (const theme of THEMES) for (const w of WIDTHS) {
  const page = await browser.newPage();
  await page.setViewport({width: w, height: 900, deviceScaleFactor: 1, isMobile: w < 768, hasTouch: w < 768});
  await page.emulateMediaFeatures([{name: 'prefers-reduced-motion', value: 'reduce'}]);   // scroll-in animations would leave the lower part of a full-page screenshot blank
  await page.evaluateOnNewDocument(t => { try { localStorage.setItem('adivas-theme', t); } catch {} }, theme);
  const errs = []; page.on('console', m => { if (m.type() === 'error' && !/favicon|Failed to load resource/.test(m.text())) errs.push(m.text().slice(0, 120)); });
  for (const p of PAGES) {
    const where = `${p} @${w} ${theme}`;
    try {
      await page.goto(BASE + p, {waitUntil: 'networkidle2', timeout: 60000});
      for (const f of await page.evaluate(probe)) note(f.replace(/\d+px/g, 'Npx').replace(/"[^"]*"/, '"…"'), where);
      if (process.env.SHOTS === 'all' ? (w === 390 || w === 1440) : (theme === 'light' && (w === 390 || w === 1440) && (p === '/school' || /courses\/(java|ai-for-hr)|programmes\/found-psda|learning-paths|diagnostic/.test(p)))) await page.screenshot({path: `${OUT}/${w}-${theme}${p.replace(/\//g, '_')}.png`, fullPage: process.env.SHOTS === 'all'});
    } catch (e) { note('LOAD-FAIL ' + String(e.message).slice(0, 60), where); }
  }
  for (const e of new Set(errs)) note('CONSOLE ' + e, `@${w} ${theme}`);
  await page.close();
}
await browser.close();
const lines = [...found.entries()].sort((a, b) => b[1].count - a[1].count).map(([sig, e]) => `${String(e.count).padStart(4)}  ${sig}\n        e.g. ${[...e.where].join(' | ')}`);
writeFileSync(OUT + '/report.txt', lines.join('\n') + '\n');
console.log(`${PAGES.length} pages x ${WIDTHS.length} widths x ${THEMES.length} themes. ${found.size} distinct findings.\n` + lines.join('\n'));
