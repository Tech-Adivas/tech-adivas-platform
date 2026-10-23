// Submits every form on every screen with the submit button in view and the form empty, then checks that the first problem is brought into view and focused (not left off-screen).
//   node scripts/ui-forms-focus.mjs [roles]   (local demo only)
//   node scripts/ui-forms.mjs [roles]
import puppeteer from 'puppeteer-core';
import {readFileSync} from 'node:fs';
const BASE = process.env.BASE || 'http://localhost:3112';
if (!/localhost|127\.0\.0\.1/.test(BASE)) process.exit(1);
const creds = JSON.parse(readFileSync('.local/test-credentials.json', 'utf8')).accounts, by = p => creds.find(a => a.email.startsWith(p + '@'));
const PLAN = {
  visitor: [null, ['/contact', '/readiness', '/school/contact', '/school/challenge', '/school/help', '/verify', '/learn', '/learn/reset', '/school/courses/mern-full-stack', '/school/path', '/school/courses']],
  learner: ['learner', ['/learn/assignments', '/learn/profile', '/learn/placements', '/learn/resume', '/learn/passport', '/learn/interview']],
  trainer: ['trainer', ['/trainer/assignments', '/trainer/announcements', '/trainer/quizzes', '/admin/questions']],
  counsellor: ['counsellor', ['/admin/leads']],
  finance: ['finance', ['/admin/fees']],
  recruiter: ['recruiter', ['/recruiter']],
  academic: ['academic', ['/admin/batches', '/admin/certificates', '/admin/guardians', '/admin/placements', '/admin/studio', '/admin/questions', '/admin/recommendations']],
  admin: ['institute', ['/admin?tab=accounts', '/admin?tab=assignments', '/admin/bulk-accounts', '/admin/batches', '/admin/placements', '/admin/guardians']],
};
const only = (process.argv[2] || Object.keys(PLAN).join(',')).split(',');
const browser = await puppeteer.launch({executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, args: ['--no-sandbox']});
let checked = 0, withErrors = 0; const bad = [], none = [];
for (const role of only) {
  const [who, paths] = PLAN[role], page = await (await browser.createBrowserContext()).newPage(); await page.setViewport({width: 1280, height: 640});
  page.on('dialog', d => d.dismiss().catch(() => {}));
  if (who) { const a = by(who), r = await fetch(BASE + '/api/portal', {method: 'POST', headers: {'Content-Type': 'application/json', Origin: BASE}, body: JSON.stringify({action: 'login', email: a.email, password: a.password})}); for (const c of r.headers.getSetCookie()) { const [n, ...v] = c.split(';')[0].split('='); await page.setCookie({name: n, value: v.join('='), url: BASE}); } }
  for (const p of paths) {
    await page.goto(BASE + p, {waitUntil: 'domcontentloaded'}).catch(() => {}); await new Promise(r => setTimeout(r, 3000));
    const n = await page.evaluate(() => { document.querySelectorAll('details').forEach(d => { d.open = true; }); return document.querySelectorAll('form').length; }).catch(() => 0);
    if (process.env.VERBOSE) console.log(role, p, 'forms:', n, 'url:', page.url().replace(BASE, ''));
    for (let i = 0; i < n; i++) {
      await page.goto(BASE + p, {waitUntil: 'domcontentloaded'}).catch(() => {}); await new Promise(r => setTimeout(r, 2800));
      const res = await page.evaluate(async i => {
        document.querySelectorAll('details').forEach(d => { d.open = true; }); await new Promise(r => setTimeout(r, 200));
        const f = document.querySelectorAll('form')[i]; if (!f || f.getBoundingClientRect().width === 0 || getComputedStyle(f).display === 'none') return {skip: true};
        const btn = f.querySelector('button[type=submit],button:not([type]),input[type=submit]'); if (!btn || btn.disabled) return {skip: true};
        const label = (f.querySelector('h2,h3,legend')?.textContent || f.getAttribute('aria-label') || f.className || 'form').trim().slice(0, 40);
        btn.scrollIntoView({block: 'end'}); await new Promise(r => setTimeout(r, 250));
        btn.click(); await new Promise(r => setTimeout(r, 1600));
        const root = f.closest('main') || document.body, vis = e => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0; };
        const field = [...f.querySelectorAll('[aria-invalid=true]')].find(vis), msg = [...root.querySelectorAll('.fld-err,.lf-error,.st-msg.err,[role=alert],.au-err')].find(e => vis(e) && e.textContent.trim());
        const target = field || msg; if (!target) return {label, none: true};
        const r = target.getBoundingClientRect(), inView = r.top >= 0 && r.bottom <= innerHeight + 2, focused = field ? document.activeElement === field : true;
        return {label, inView, focused, what: field ? 'field ' + (field.getAttribute('name') || field.tagName) : 'message', top: Math.round(r.top)};
      }, i).catch(() => ({skip: true}));
      if (!res || res.skip) continue; checked++;
      if (res.none) { none.push(`[${role}] ${p} form #${i} "${res.label}"`); continue; } withErrors++;
      if (!res.inView || !res.focused) { bad.push(`[${role}] ${p} form #${i} "${res.label}": first problem (${res.what}) ${res.inView ? 'is in view but not focused' : 'is off-screen (top ' + res.top + ')'}`); }
    }
  }
}
await browser.close();
console.log(`${checked} forms submitted empty; ${withErrors} showed a problem; ${bad.length} left it off-screen or unfocused`); for (const b of bad) console.log(b); if (none.length) { console.log('forms that showed no problem when submitted empty (check they are lookups or pre-filled):'); for (const x of none) console.log('  ' + x); }
process.exit(bad.length ? 1 : 0);
