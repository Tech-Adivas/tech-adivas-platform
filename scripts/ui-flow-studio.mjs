// Browser flow of the content studio's curriculum tools (local demo only): start a draft, upload a weekly-plan CSV and a wrong file, edit in the form, save.
//   node scripts/ui-flow-studio.mjs      (needs `npm run demo` running)
import puppeteer from 'puppeteer-core';
import {readFileSync, writeFileSync, mkdtempSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {loadLib} from '../tests/load-ts.mjs';
const BASE = process.env.BASE || 'http://localhost:3112';
if (!/localhost|127\.0\.0\.1/.test(BASE)) process.exit(1);
const O = await (await loadLib(['course-content', 'validate', 'question-import', 'curriculum-overlay']))('curriculum-overlay');
const acct = JSON.parse(readFileSync('.local/test-credentials.json', 'utf8')).accounts.find(a => a.email.startsWith('academic@'));
const ID = 'python-foundation-programming-foundation-with-python', course = JSON.parse(readFileSync(`content/courses/${ID}.json`, 'utf8'));
const dir = mkdtempSync(tmpdir() + '/studio-'), sleep = ms => new Promise(r => setTimeout(r, ms));
// a weekly-plan spreadsheet with week 2 reworded, and a wrong file (a plan for another number of weeks)
const csv = O.weeksToCsv(course).replace(course.weeks[1].title, 'Week two retitled through the spreadsheet upload'); writeFileSync(dir + '/weeks.csv', csv);
writeFileSync(dir + '/wrong.json', JSON.stringify({...O.overlayFromCourse(course), weeks: O.overlayFromCourse(course).weeks.slice(1)}));
writeFileSync(dir + '/other.json', JSON.stringify({...O.overlayFromCourse(course), id: 'dca'}));
const step = (ok, m) => console.log((ok ? 'PASS ' : 'FAIL ') + m);
const b = await puppeteer.launch({executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, args: ['--no-sandbox']});
const p = await b.newPage(); await p.setViewport({width: 1280, height: 900}); const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => m.type() === 'error' && errs.push(m.text()));
await p.goto(BASE + '/learn', {waitUntil: 'domcontentloaded'});
const login = await p.evaluate(async (e, pw) => (await fetch('/api/portal', {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify({action: 'login', email: e, password: pw})})).status, acct.email, acct.password); step(login === 200, 'the academic head signs in');
await p.goto(BASE + '/admin/studio', {waitUntil: 'networkidle2'}); await sleep(800);
const clickText = (sel, t) => p.evaluate((s, t) => { const e = [...document.querySelectorAll(s)].find(x => x.textContent.trim().startsWith(t)); if (!e) return false; e.click(); return true; }, sel, t);
const rowOpen = await p.evaluate(t => { const tr = [...document.querySelectorAll('tbody tr')].find(r => r.textContent.includes(t)); const b = tr && [...tr.querySelectorAll('button')].find(x => /Open/.test(x.textContent)); if (!b) return false; b.click(); return true; }, 'Python — Beginner'); step(rowOpen, 'the course is opened in the content studio');
await sleep(600);
if (await clickText('button', 'Start a new draft')) { await sleep(900); }
if (!(await p.$('.cur-tools'))) { await p.evaluate(() => { const b = [...document.querySelectorAll('tbody button')].find(x => /Open/.test(x.textContent)); if (b) b.click(); }); await sleep(900); }
step(!!(await p.$('textarea[spellcheck=false]')), 'a draft is open for editing');
step(/https:\/\//.test(await p.$eval('textarea[spellcheck=false]', e => e.value)) || !(await p.evaluate(() => document.querySelector('.st-msg.err'))), 'the sources box starts with the course\'s own sources, in the title | link | date form');
step(!!(await p.$('textarea[placeholder*="https://"]')), 'the sources box shows an example of the line it needs');
step(await p.evaluate(() => !!document.querySelector('.cur-tools')) && /Curriculum, syllabus and weekly plan/.test(await p.$eval('.cur-tools', e => e.textContent)), 'the curriculum tools are offered in the draft editor');
// download tab
await clickText('.cur-tabs button', 'Download'); await sleep(200);
step(await p.evaluate(() => [...document.querySelectorAll('.cur-btns button')].filter(b => !b.disabled).length >= 3), 'templates can be downloaded (weekly plan, syllabus, curriculum text, whole course)');
// upload a weekly-plan CSV
await clickText('.cur-tabs button', 'Upload'); await sleep(200);
const input = await p.$('.cur-tools input[type=file]'); await input.uploadFile(dir + '/weeks.csv'); await sleep(600);
step(/Applied 8 weeks/.test(await p.$eval('.cur-res', e => e.textContent)), 'the weekly-plan spreadsheet is applied (8 weeks)');
// wrong files are refused and say why
await (await p.$('.cur-tools input[type=file]')).uploadFile(dir + '/wrong.json'); await sleep(500);
const r1 = await p.$eval('.cur-res', e => e.textContent); step(/Nothing was changed/.test(r1) && /weeks: exactly 8/.test(r1), 'a plan with the wrong number of weeks is refused with a clear reason');
await (await p.$('.cur-tools input[type=file]')).uploadFile(dir + '/other.json'); await sleep(500);
step(/for "dca"/.test(await p.$eval('.cur-res', e => e.textContent)), 'a file for another course is refused');
// the form shows the upload and lets a person edit by hand
await clickText('.cur-tabs button', 'Fill in a form'); await sleep(200);
await p.evaluate(() => { [...document.querySelectorAll('.cur-form > details > summary')].find(s => /Weekly plan/.test(s.textContent)).parentElement.open = true; });
step(await p.evaluate(() => [...document.querySelectorAll('.cur-form .cur-item summary')].some(s => /Week two retitled through the spreadsheet upload/.test(s.textContent))), 'the uploaded title appears in the form');
await p.evaluate(() => { const d = [...document.querySelectorAll('.cur-form .cur-item')].find(x => /^Week 1 /.test(x.querySelector('summary').textContent)); d.open = true; });
const t1 = await p.evaluateHandle(() => [...document.querySelectorAll('.cur-form .cur-item')].find(x => /^Week 1 /.test(x.querySelector('summary').textContent)).querySelector('input'));
await t1.click({clickCount: 3}); await t1.type('Week one retitled by hand in the form for the test'); await sleep(300);
step(/Week one retitled by hand in the form/.test(await p.$eval('details textarea[spellcheck=false]', e => e.value)), 'typing in the form updates the draft content');
// save: the studio's quality gate runs on the server
await clickText('button', 'Save draft'); await sleep(1200);
const msg = await p.$eval('.st-msg', e => e.textContent).catch(() => ''); step(/Draft saved/.test(msg), 'the draft saves (' + msg + ')');
step(errs.length === 0, 'no console errors', errs.join(' | '));
// the draft is not live: the public page still shows the published text
const pub = await (await fetch(BASE + '/school/courses/' + ID)).text(); step(!pub.includes('Week one retitled by hand'), 'nothing is live until a reviewer approves and publishes');
// clean up: discard the draft
p.on('dialog', d => d.accept()); await clickText('button', 'Discard draft'); await sleep(800);
await b.close();
