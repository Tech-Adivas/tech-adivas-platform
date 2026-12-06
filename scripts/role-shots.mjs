// A real screenshot of the main screens for each signed-in role, taken after the page has finished loading (the audit's screenshots can catch the "Loading…" state).
// Local demo only:   npm run demo   (another terminal), then   node scripts/role-shots.mjs [outDir]    Needs Google Chrome.
import puppeteer from 'puppeteer-core';
import {mkdirSync, readFileSync} from 'node:fs';

const BASE = process.env.BASE || 'http://localhost:3112', OUT = process.argv[2] || '.local/role-shots';
if (!/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(BASE)) { console.error('Local demo only.'); process.exit(1); }
const creds = JSON.parse(readFileSync('.local/test-credentials.json', 'utf8')).accounts;
const PLAN = {
  learner: ['/learn/home', '/learn/gradebook', '/learn/certificates', '/learn/quiz'],
  trainer: ['/trainer', '/trainer/attendance', '/trainer/gradebook'],
  parent: ['/parent'],
  counsellor: ['/admin/leads', '/admin/admissions'],
  academic: ['/admin/studio', '/admin/courses'],
  institute: ['/admin', '/admin/batches', '/admin/fees'],
};
const SIZES = [{n: 'desktop', w: 1440, h: 900}, {n: 'mobile', w: 390, h: 844}];
mkdirSync(OUT, {recursive: true});
const browser = await puppeteer.launch({executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: 'new', args: ['--no-sandbox']});
for (const [role, pages] of Object.entries(PLAN)) {
  const acct = creds.find(a => a.email.startsWith(role + '@')); if (!acct) { console.log('no account for', role); continue; }
  for (const sz of SIZES) {
    const page = await browser.newPage(); await page.setViewport({width: sz.w, height: sz.h, isMobile: sz.w < 768});
    await page.goto(BASE + '/learn', {waitUntil: 'domcontentloaded'});
    const s = await page.evaluate(async (email, password) => (await fetch('/api/portal', {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify({action: 'login', email, password})})).status, acct.email, acct.password);
    if (s !== 200) { console.log(role, 'login', s); await page.close(); continue; }
    for (const p of pages) {
      try {
        await page.goto(BASE + p, {waitUntil: 'networkidle2', timeout: 90000});
        await page.waitForFunction(() => { const m = document.querySelector('main'); return m && !/Loading…|Opening your/.test(m.innerText) && m.innerText.length > 80; }, {timeout: 60000}).catch(() => {});
        await new Promise(r => setTimeout(r, 600));
        await page.screenshot({path: `${OUT}/${role}-${sz.n}${p.replace(/\//g, '_')}.png`, fullPage: false});
        const over = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1);
        if (over) console.log('OVERFLOW', role, sz.n, p);
      } catch (e) { console.log('FAIL', role, sz.n, p, String(e.message).slice(0, 60)); }
    }
    await page.close();
  }
}
await browser.close(); console.log('done');
