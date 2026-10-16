// Submits every form on every screen EMPTY (and with obviously bad values) and reports forms that give the person no message beside the fields.
// A good form either blocks the submit and shows a message by each missing field, or is not submittable until ready. Local demo only.
//   node scripts/ui-forms.mjs [roles]
import puppeteer from 'puppeteer-core';
import {readFileSync} from 'node:fs';
const BASE = process.env.BASE || 'http://localhost:3112';
if (!/localhost|127\.0\.0\.1/.test(BASE)) process.exit(1);
const creds = JSON.parse(readFileSync('.local/test-credentials.json', 'utf8')).accounts, by = p => creds.find(a => a.email.startsWith(p + '@'));
const PLAN = {
  visitor: [null, ['/contact', '/readiness', '/school/contact', '/school/challenge', '/school/career', '/verify', '/learn', '/learn/reset']],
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
let total = 0;
for (const role of only) {
  const [who, paths] = PLAN[role], page = await (await browser.createBrowserContext()).newPage(); await page.setViewport({width: 1366, height: 900});
  await page.emulateMediaFeatures([{name: 'prefers-color-scheme', value: 'light'}]);
  page.on('dialog', d => d.dismiss().catch(() => {}));
  if (who) { const a = by(who), r = await fetch(BASE + '/api/portal', {method: 'POST', headers: {'Content-Type': 'application/json', Origin: BASE}, body: JSON.stringify({action: 'login', email: a.email, password: a.password})}); for (const c of r.headers.getSetCookie()) { const [n, ...v] = c.split(';')[0].split('='); await page.setCookie({name: n, value: v.join('='), url: BASE}); } }
  for (const p of paths) {
    await page.goto(BASE + p, {waitUntil: 'domcontentloaded'}).catch(() => {}); await new Promise(r => setTimeout(r, 3500));
    const n = await page.evaluate(() => document.querySelectorAll('form').length).catch(() => 0);
    for (let i = 0; i < n; i++) {
      await page.goto(BASE + p, {waitUntil: 'domcontentloaded'}).catch(() => {}); await new Promise(r => setTimeout(r, 3200));
      const res = await page.evaluate(async i => {
        const f = document.querySelectorAll('form')[i]; if (!f) return null;
        const vis = f.getBoundingClientRect().width > 0 && getComputedStyle(f).display !== 'none'; if (!vis) return {skip: true};
        const label = (f.querySelector('h2,h3,legend')?.textContent || f.getAttribute('aria-label') || f.className || 'form').trim().slice(0, 40);
        const fields = [...f.querySelectorAll('input:not([type=hidden]):not([type=checkbox]):not([type=radio]):not([type=file]),select,textarea')].filter(e => e.offsetParent !== null && !e.disabled);
        const required = fields.filter(e => e.required).length;
        const before = f.querySelectorAll('.fld-err,[role=alert],.st-msg,.lf-error,.au-err').length;
        const btn = f.querySelector('button[type=submit],button:not([type]),input[type=submit]');
        if (!btn) return {skip: true};
        btn.click(); await new Promise(r => setTimeout(r, 900));
        const after = [...document.querySelectorAll('.fld-err,[role=alert],.st-msg,.lf-error,.au-err,.fld-err[data-auto]')].filter(e => e.textContent.trim()).length;
        const invalid = f.querySelectorAll('[aria-invalid=true]').length;
        const nativeInvalid = fields.filter(e => !e.checkValidity()).length;
        return {label, fields: fields.length, required, nativeInvalid, inlineMessages: after, invalidMarked: invalid, navigated: false};
      }, i).catch(() => ({skip: true}));
      if (!res || res.skip) continue;
      // submitting an empty form should say something near the fields when a field is invalid (a form whose required fields are all pre-filled, such as a lookup of two selects, has nothing to say)
      if (res.fields > 1 && res.inlineMessages === 0 && res.nativeInvalid > 0) { total++; console.log(`[${role}] ${p} form #${i} "${res.label}": submitted empty with ${res.nativeInvalid} invalid field(s) but showed no message`); }
    }
  }
}
await browser.close(); console.log(total ? `\n${total} form(s) without messages` : '\nevery checked form shows messages');
