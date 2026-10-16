// Full-page screenshots of every screen for every role, desktop and phone, into .local/review/<role>/. Local demo only.
//   node scripts/ui-review.mjs [roles] [desktop|mobile|both]
import puppeteer from 'puppeteer-core';
import {mkdirSync, readFileSync, writeFileSync} from 'node:fs';
const BASE = process.env.BASE || 'http://localhost:3112';
if (!/localhost|127\.0\.0\.1/.test(BASE)) process.exit(1);
const creds = JSON.parse(readFileSync('.local/test-credentials.json', 'utf8')).accounts, by = p => creds.find(a => a.email.startsWith(p + '@'));
const pub = ['/', '/services', '/readiness', '/contact', '/privacy', '/school', '/school/courses', '/school/courses/computer-basics', '/school/courses/tally-prime-gst', '/school/career', '/school/how-you-learn', '/school/challenge', '/school/placements', '/school/contact', '/school/privacy', '/school/sample', '/verify', '/learn', '/learn/reset', '/nope'];
const PLAN = {
  visitor: [null, pub],
  learner: ['learner', ['/learn/home', '/learn/course/computer-basics', '/learn/assignments', '/learn/quiz', '/learn/results', '/learn/passport', '/learn/placements', '/learn/interview', '/learn/resume', '/learn/profile', '/notifications', '/learn/privacy']],
  school: ['school', ['/learn/home', '/learn/placements', '/learn/profile']],
  trainer: ['trainer', ['/trainer', '/trainer/assignments', '/trainer/quizzes', '/trainer/announcements', '/admin/questions', '/admin/studio', '/admin?tab=content', '/admin?tab=reports', '/notifications']],
  parent: ['parent', ['/parent', '/notifications']],
  counsellor: ['counsellor', ['/admin/leads', '/notifications']],
  finance: ['finance', ['/admin/fees', '/notifications']],
  recruiter: ['recruiter', ['/recruiter', '/notifications']],
  academic: ['academic', ['/admin', '/admin/batches', '/admin/certificates', '/admin/guardians', '/admin/placements', '/admin/tutor-reports', '/admin/studio', '/admin/questions', '/admin/recommendations', '/admin/leads']],
  admin: ['institute', ['/admin', '/admin?tab=accounts', '/admin?tab=assignments', '/admin?tab=content', '/admin?tab=reports', '/admin?tab=audit', '/admin/leads', '/admin/batches', '/admin/fees', '/admin/recommendations', '/admin/bulk-accounts', '/admin/ai-usage', '/admin/data-requests', '/admin/certificates', '/admin/guardians', '/admin/placements']],
  super: ['super', ['/admin', '/admin?tab=accounts']],
};
const only = (process.argv[2] || Object.keys(PLAN).join(',')).split(','), mode = process.argv[3] || 'both';
const sizes = [...(mode !== 'mobile' ? [['d', 1366, 860]] : []), ...(mode !== 'desktop' ? [['m', 390, 844]] : [])];
const browser = await puppeteer.launch({executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, args: ['--no-sandbox']});
const slug = p => (p === '/' ? 'home' : p.replace(/^\//, '').replace(/[/?=&]+/g, '-'));
for (const role of only) {
  const [who, paths] = PLAN[role]; mkdirSync(`.local/review/${role}`, {recursive: true});
  for (const [tag, w, h] of sizes) {
    const ctx = await browser.createBrowserContext(), page = await ctx.newPage(); await page.setViewport({width: w, height: h}); await page.emulateMediaFeatures([{name: 'prefers-color-scheme', value: process.env.THEME || 'light'}]);
    page.on('pageerror', e => console.log(`[${role}/${tag}] pageerror`, String(e.message).slice(0, 120)));
    if (who) { const a = by(who); if (!a) { console.log('no account for', who); continue; } const r = await fetch(BASE + '/api/portal', {method: 'POST', headers: {'Content-Type': 'application/json', Origin: BASE}, body: JSON.stringify({action: 'login', email: a.email, password: a.password})}); for (const c of r.headers.getSetCookie()) { const [n, ...v] = c.split(';')[0].split('='); await page.setCookie({name: n, value: v.join('='), url: BASE}); } }
    let i = 0;
    for (const p of paths.filter(x => !process.env.ONLY || process.env.ONLY.split(',').includes(x))) {
      i++; await page.goto(BASE + p, {waitUntil: 'domcontentloaded'}).catch(() => {}); await new Promise(r => setTimeout(r, 3600));
      // layout checks: horizontal overflow, left edge of the content against the header logo, clipped controls
      const chk = await page.evaluate(() => {
        const out = [], vw = innerWidth, de = document.documentElement;
        if (de.scrollWidth > vw + 1) out.push('page scrolls sideways by ' + (de.scrollWidth - vw) + 'px');
        const logo = document.querySelector('.education-logo,.cp-logo'), h1 = document.querySelector('main h1,main h2');
        if (logo && h1 && vw > 900 && !document.querySelector('.shell')) { const a = Math.round(logo.getBoundingClientRect().left), b = Math.round(h1.getBoundingClientRect().left); if (Math.abs(a - b) > 3) out.push(`content left edge ${b}px differs from the header logo at ${a}px`); }
        for (const el of document.querySelectorAll('button,a,input,select,textarea')) { const r = el.getBoundingClientRect(); if (r.width && r.right > vw + 1 && !el.closest('dialog,.sp,[class*=scroll],.st-wrap,.data-table,.ds-board,.ln-track,.ds-steps,.cc-nav,.cp-nav,.nav,.shell-side')) { out.push('control past the right edge: ' + (el.textContent || el.name || el.tagName).trim().slice(0, 30)); break; } }
        return out;
      });
      if (chk.length) console.log(`[${role}/${tag}] ${p}: ${chk.join('; ')}`);
      const hgt = await page.evaluate(() => document.documentElement.scrollHeight); await page.setViewport({width: w, height: Math.min(Math.max(h, hgt), 3200)}); await new Promise(r => setTimeout(r, 300));
      await page.screenshot({path: `.local/review/${role}/${String(i).padStart(2, '0')}-${slug(p)}-${tag}.png`}); await page.setViewport({width: w, height: h});
    }
    await ctx.close();
  }
  console.log(role, paths.length, 'screens');
}
await browser.close();
