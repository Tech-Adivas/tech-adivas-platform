// Captures every screen of every role from the LOCAL demo and builds a contact sheet per role (.local/gallery), so the whole product can be reviewed side by side.
//   node scripts/ui-gallery.mjs [roles,comma,separated]
import puppeteer from 'puppeteer-core';
import {mkdirSync, readFileSync, writeFileSync} from 'node:fs';
const BASE = process.env.BASE || 'http://localhost:3112', OUT = '.local/gallery', W = Number(process.env.W || 1366), H = Number(process.env.H || 820);
if (!/localhost|127\.0\.0\.1/.test(BASE)) process.exit(1);
const creds = JSON.parse(readFileSync('.local/test-credentials.json', 'utf8')).accounts, by = p => creds.find(a => a.email.startsWith(p + '@'));
const PLAN = {
  visitor: [null, ['/', '/services', '/contact', '/school', '/school/courses', '/school/courses/computer-basics', '/school/career', '/school/challenge', '/school/contact', '/learn']],
  learner: ['learner', ['/learn/home', '/learn/course/computer-basics', '/learn/assignments', '/learn/quiz', '/learn/results', '/learn/passport', '/learn/placements', '/learn/interview', '/learn/profile', '/notifications']],
  parent: ['parent', ['/parent', '/parent/child/' + (process.env.CHILD || '')]],
  trainer: ['trainer', ['/trainer', '/trainer/assignments', '/trainer/quizzes', '/trainer/announcements', '/admin/questions', '/admin/studio']],
  counsellor: ['counsellor', ['/admin/leads']],
  finance: ['finance', ['/admin/fees']],
  academic: ['academic', ['/admin/batches', '/admin/certificates', '/admin/guardians', '/admin/placements', '/admin/tutor-reports']],
  admin: ['institute', ['/admin', '/admin?tab=accounts', '/admin/leads', '/admin/fees', '/admin/recommendations', '/admin/bulk-accounts', '/admin/ai-usage', '/admin/data-requests']],
};
const only = (process.argv[2] || Object.keys(PLAN).join(',')).split(',');
mkdirSync(OUT, {recursive: true});
const browser = await puppeteer.launch({executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, args: ['--no-sandbox']});
for (const role of only) {
  const [who, paths] = PLAN[role], page = await (await browser.createBrowserContext()).newPage(); await page.setViewport({width: W, height: H});
  if (who) { const a = by(who), r = await fetch(BASE + '/api/portal', {method: 'POST', headers: {'Content-Type': 'application/json', Origin: BASE}, body: JSON.stringify({action: 'login', email: a.email, password: a.password})}); const c = r.headers.getSetCookie()[0].split(';')[0], i = c.indexOf('='); await page.setCookie({name: c.slice(0, i), value: c.slice(i + 1), url: BASE}); }
  const shots = [];
  for (const p of paths) { await page.goto(BASE + p, {waitUntil: 'domcontentloaded'}).catch(() => {}); await new Promise(r => setTimeout(r, 4200)); const file = `${role}-${shots.length + 1}.png`; await page.screenshot({path: `${OUT}/${file}`}); shots.push({file, p}); }
  const html = `<body style="margin:0;background:#e5e7eb;font:14px system-ui"><div style="display:grid;grid-template-columns:repeat(2,${W / 2}px);gap:12px;padding:12px">${shots.map(s => `<figure style="margin:0"><figcaption style="padding:4px 2px;font-weight:600">${s.p}</figcaption><img src="file://${process.cwd()}/${OUT}/${s.file}" style="width:${W / 2}px;border:1px solid #9ca3af"></figure>`).join('')}</div></body>`;
  writeFileSync(`${OUT}/${role}.html`, html); const sheet = await (await browser.newPage()).then ? null : null;
  const sp = await browser.newPage(); await sp.setViewport({width: W + 36, height: 800}); await sp.goto('file://' + process.cwd() + `/${OUT}/${role}.html`); await new Promise(r => setTimeout(r, 800)); await sp.screenshot({path: `${OUT}/sheet-${role}.png`, fullPage: true}); await sp.close();
  console.log(role, shots.length, 'screens');
}
await browser.close();
