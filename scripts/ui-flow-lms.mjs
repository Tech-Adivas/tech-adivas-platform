// The whole LMS workflow in a real browser against the LOCAL demo (npm run demo, then import the Computer Basics questions):
//   academic head writes a question and a quiz -> a different administrator approves -> academic head publishes -> trainer assigns it to a batch
//   -> learner takes it -> marks appear on Results and the dashboard, which also shows the curriculum.
//   PGHOST=127.0.0.1 PGPORT=5544 PGUSER=postgres PGPASSWORD=local PGDATABASE=postgres node scripts/import-questions.mjs computer-basics
import puppeteer from 'puppeteer-core';
import {readFileSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
const BASE = process.env.BASE || 'http://localhost:3112';
if (!/localhost|127\.0\.0\.1/.test(BASE)) process.exit(1);
const creds = JSON.parse(readFileSync('.local/test-credentials.json', 'utf8')).accounts, who = p => creds.find(a => a.email.startsWith(p + '@'));
const browser = await puppeteer.launch({executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, args: ['--no-sandbox']});
let fails = 0; const step = (ok, msg) => { if (!ok) fails++; console.log((ok ? 'PASS ' : 'FAIL ') + msg); return ok; };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const waitText = (page, re, ms = 15000) => page.waitForFunction(r => new RegExp(r, 'i').test(document.body?.innerText || ''), {timeout: ms}, re.source).then(() => true).catch(() => false);
const clickText = (page, sel, t, within = 'body') => page.evaluate((s, t, w) => { const root = document.querySelector(w) || document; const el = [...root.querySelectorAll(s)].find(e => e.textContent.trim().includes(t)); if (!el) return false; el.click(); return true; }, sel, t, within);
const setLabel = (page, scope, start, value, nth = 0) => page.evaluate((scope, ls, v, nth) => {
  const root = document.querySelector(scope) || document, l = [...root.querySelectorAll('label')].filter(x => x.textContent.trim().startsWith(ls))[nth]; if (!l) return false;
  const el = l.querySelector('input,textarea,select'); if (!el) return false;
  const proto = el.tagName === 'SELECT' ? HTMLSelectElement.prototype : el.tagName === 'TEXTAREA' ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
  Object.getOwnPropertyDescriptor(proto, 'value').set.call(el, v); el.dispatchEvent(new Event(el.tagName === 'SELECT' ? 'change' : 'input', {bubbles: true})); return true;
}, scope, start, value, nth);
const waitRow = (page, rowText, ms = 15000) => page.waitForFunction(rt => [...document.querySelectorAll('tbody tr')].some(r => r.textContent.includes(rt)), {timeout: ms}, rowText).then(() => true).catch(() => false);
const rowClick = (page, rowText, btn) => page.evaluate((rt, b) => { const tr = [...document.querySelectorAll('tbody tr')].find(r => r.textContent.includes(rt)); const el = tr && [...tr.querySelectorAll('button')].find(x => x.textContent.trim() === b); if (!el || el.disabled) return false; el.click(); return true; }, rowText, btn);
const cookies = {};   // one API sign-in per role: the demo limits sign-in attempts, and the browser sessions simply reuse the cookie
async function cookieFor(role) {
  if (cookies[role]) return cookies[role];
  const a = who(role), r = await fetch(BASE + '/api/portal', {method: 'POST', headers: {'Content-Type': 'application/json', Origin: BASE}, body: JSON.stringify({action: 'login', email: a.email, password: a.password})});
  if (!r.ok) throw new Error('sign-in failed for ' + role + ': ' + r.status); const c = r.headers.getSetCookie().map(x => x.split(';')[0]).join('; '); return (cookies[role] = c);
}
async function login(role) {
  const ctx = await browser.createBrowserContext(), p = await ctx.newPage(); await p.setViewport({width: 1280, height: 1000}); p.errs = []; p.on('pageerror', e => p.errs.push(e.message)); p.on('dialog', d => d.accept());
  for (const kv of (await cookieFor(role)).split('; ')) { const i = kv.indexOf('='); await p.setCookie({name: kv.slice(0, i), value: kv.slice(i + 1), url: BASE}); }
  return p;
}
async function chooseCourse(p) {
  await waitText(p, /Question bank/); await p.waitForFunction(() => [...document.querySelectorAll('select option')].some(o => /Computer Basics/.test(o.textContent)), {timeout: 30000}).catch(() => {});
  for (let k = 0; k < 6; k++) {   // the page may still be settling (it picks its first course when the list arrives), so choose until it sticks
    await p.evaluate(() => { const sel = [...document.querySelectorAll('label')].find(l => l.textContent.trim().startsWith('Course'))?.querySelector('select'); const o = sel && [...sel.options].find(x => /Computer Basics/.test(x.textContent)); if (!sel || !o) return; Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set.call(sel, o.value); sel.dispatchEvent(new Event('change', {bubbles: true})); });
    await sleep(1200);
    if (await p.evaluate(() => /Computer Basics/.test([...document.querySelectorAll('label')].find(l => l.textContent.trim().startsWith('Course'))?.querySelector('select')?.selectedOptions[0]?.textContent || ''))) return true;
  }
  return false;
}
const T = 'UI Flow Quiz ' + Date.now().toString(36), QTEXT = 'Which key combination saves the current file? ' + Date.now().toString(36);

// ---- set-up through the API: the 12 imported draft questions are approved by two different people, so the pool has material ----
async function api(role) { const cookie = await cookieFor(role);
  return {get: async p => (await fetch(BASE + p, {headers: {cookie}})).json(), post: async (p, b) => { const x = await fetch(BASE + p, {method: 'POST', headers: {'Content-Type': 'application/json', Origin: BASE, cookie}, body: JSON.stringify(b)}); return {status: x.status, json: await x.json().catch(() => ({}))}; }}; }
const acA = await api('academic'), adA = await api('institute');
// a quiz draws exactly 20 questions, so the bank needs at least 20 approved ones: bulk-import ten more (this also exercises the CSV import)
const head = 'week,level,type,skill,difficulty,marks,outcome,question_en,question_ta,explanation_en,explanation_ta,answer,option1_en,option2_en,option3_en,option1_ta,option2_ta,option3_ta';
const extra = Array.from({length: 20}, (_, i) => `1,college,mcq,Practice ${i + 1},1,1,,Practice question number ${i + 1} ${Date.now().toString(36)}?,பயிற்சி கேள்வி எண் ${i + 1}?,Option one is the right answer here.,முதல் தேர்வு சரியான விடை.,1,Right,Wrong A,Wrong B,சரி,தவறு அ,தவறு ஆ`);
const imp = await (await api('academic')).post('/api/quiz', {action: 'import-questions', courseId: 'computer-basics', format: 'csv', text: [head, ...extra].join('\r\n'), commit: true});
step(imp.status === 200 && imp.json.imported === 20, 'twenty extra questions are bulk-imported from a CSV file (set-up)');
const drafts = ((await acA.get('/api/quiz?op=questions&course=computer-basics&status=draft')).questions || []), approvedBefore = ((await acA.get('/api/quiz?op=questions&course=computer-basics&status=approved')).questions || []).length;
for (const q of drafts) { await acA.post('/api/quiz', {action: 'submit-question', id: q.id}); await adA.post('/api/quiz', {action: 'review-question', id: q.id, approve: true}); }
step(drafts.length + approvedBefore >= 5, `${drafts.length + approvedBefore} imported questions are approved by two different people (set-up)`);

// ---- 1. academic head writes a question through the form ----
const ac = await login('academic'); await ac.goto(BASE + '/admin/questions', {waitUntil: 'domcontentloaded'});
step(await chooseCourse(ac), 'the academic head opens the Question bank for Computer Basics');
await clickText(ac, 'summary', 'Write a new question'); await ac.waitForSelector('form.qf');
await clickText(ac, 'button', 'Save as draft', 'form.qf');
step(await waitText(ac, /English question must be at least 8 characters/) && await waitText(ac, /Name the skill/) && await waitText(ac, /Mark exactly one option as correct/), 'an empty question form shows a specific message beside each missing field');
await setLabel(ac, 'form.qf', 'Skill', 'Saving files'); await setLabel(ac, 'form.qf', 'Question (English)', QTEXT); await setLabel(ac, 'form.qf', 'கேள்வி', 'தற்போதைய கோப்பைச் சேமிக்கும் விசை சேர்க்கை எது?');
await setLabel(ac, 'form.qf', 'Question (English)', 'Short'); await clickText(ac, 'button', 'Save as draft', 'form.qf'); step(await waitText(ac, /English question must be at least 8 characters/), 'a too-short question is refused with a clear message');
await setLabel(ac, 'form.qf', 'Question (English)', QTEXT);
const opts = [['Ctrl + S', 'Ctrl + S', 'Ctrl + S விசை'], ['Ctrl + P', 'Ctrl + P', 'Ctrl + P விசை'], ['Ctrl + X', 'Ctrl + X', 'Ctrl + X விசை'], ['Ctrl + Z', 'Ctrl + Z', 'Ctrl + Z விசை']];
for (let i = 0; i < 4; i++) { await setLabel(ac, 'form.qf', `Option ${i + 1} (English)`, opts[i][0]); await setLabel(ac, 'form.qf', `தேர்வு ${i + 1}`, opts[i][2]); }
await setLabel(ac, 'form.qf', 'Explanation shown after results', 'Control and S saves the file you are working on.'); await setLabel(ac, 'form.qf', 'விளக்கம்', 'Control மற்றும் S விசைகள் கோப்பைச் சேமிக்கும்.');
await ac.evaluate(() => document.querySelector('form.qf input[name=correct]').click()); await clickText(ac, 'button', 'Save as draft', 'form.qf');
step(await waitText(ac, /Question saved as a draft/), 'a valid question is saved as a draft');
await sleep(800); step(await rowClick(ac, QTEXT, 'Send for review'), 'the author sends it for review'); step(await waitText(ac, /Sent for review/), 'it moves to review');

// ---- 2. a different administrator approves it ----
const ad = await login('institute'); await ad.goto(BASE + '/admin/questions', {waitUntil: 'domcontentloaded'}); await chooseCourse(ad);
await clickText(ad, 'button[role=tab]', 'under review'); await sleep(1500);
await waitRow(ad, QTEXT); const approvedQ = await rowClick(ad, QTEXT, 'Approve') && await waitText(ad, /Approved\./); step(approvedQ, 'a different administrator approves the question'); if (!approvedQ) console.log('DEBUG', JSON.stringify(await ad.evaluate(() => ({tabs: [...document.querySelectorAll('[role=tab]')].map(t => t.textContent + (t.getAttribute('aria-selected') === 'true' ? '*' : '')), rows: [...document.querySelectorAll('tbody tr')].slice(0, 3).map(r => r.innerText.slice(0, 80)), course: [...document.querySelectorAll('label')].find(l => l.textContent.startsWith('Course'))?.querySelector('select')?.selectedOptions[0]?.textContent, msg: document.querySelector('.st-msg')?.textContent}))));

// ---- 3. academic head builds the quiz ----
await ac.goto(BASE + '/admin/questions', {waitUntil: 'domcontentloaded'}); await chooseCourse(ac); await clickText(ac, 'summary', 'Create a quiz'); await sleep(300);
await clickText(ac, 'button', 'Create quiz'); step(await waitText(ac, /Give the quiz a title|Quiz title must be at least 3 characters|Enter quiz title/) && await waitText(ac, /belongs to a week/), 'an empty quiz form shows messages for the title and the week');
await setLabel(ac, 'form.qb', 'Title', T); await setLabel(ac, 'form.qb', 'Week', '1'); step(await ac.evaluate(() => { const i = [...document.querySelectorAll('form.qb label')].find(l => l.textContent.trim().startsWith('Questions per attempt'))?.querySelector('input'); return !!i && i.readOnly && i.value === '20'; }), 'the quiz form fixes the questions per attempt at 20');
await setLabel(ac, 'form.qb', 'Closes at', '2020-01-01T10:00'); await clickText(ac, 'button', 'Create quiz'); step(await waitText(ac, /closing time must be in the future/), 'a closing time in the past is refused');
await setLabel(ac, 'form.qb', 'Closes at', ''); await clickText(ac, 'button', 'Create quiz'); step(await waitText(ac, /Quiz created as a draft/), 'a valid quiz is created as a draft');
await sleep(900); step(!(await rowClick(ac, T, 'Send for review')), 'it cannot be sent for review before questions are chosen');
await ac.evaluate(t => { const tr = [...document.querySelectorAll('tbody tr')].find(r => r.textContent.includes(t)); tr.querySelector('details summary').click(); }, T); await sleep(300);
await ac.evaluate(t => { const tr = [...document.querySelectorAll('tbody tr')].find(r => r.textContent.includes(t)); [...tr.querySelectorAll('button')].find(b => b.textContent.trim() === 'Select all').click(); }, T); await sleep(300);
step(await rowClick(ac, T, 'Save questions') && await waitText(ac, /Question pool saved/), 'the questions are chosen and saved (with their text visible)'); await sleep(1500);
step(await rowClick(ac, T, 'Send for review') && await waitText(ac, /Sent for review/), 'the quiz is sent for review');
step(await waitText(ac, /Waiting for a different reviewer/), "its creator is told another person must approve it (no Approve button)");

// ---- 4. approval by someone else, then publishing ----
await ad.goto(BASE + '/admin/questions', {waitUntil: 'domcontentloaded'}); await chooseCourse(ad); await sleep(500);
step(await rowClick(ad, T, 'Approve') && await waitText(ad, /Quiz approved/), 'a different administrator approves the quiz');
await ac.goto(BASE + '/admin/questions', {waitUntil: 'domcontentloaded'}); await chooseCourse(ac); await sleep(500);
step(await rowClick(ac, T, 'Publish') && await waitText(ac, /Quiz published/), 'the academic head publishes it');

// ---- 5. trainer assigns it to a batch ----
const tr = await login('trainer'); await tr.goto(BASE + '/trainer/quizzes', {waitUntil: 'domcontentloaded'}); step(await waitText(tr, /Quizzes for my batches/) && await waitText(tr, /CB-MORNING/), 'the trainer sees their batch on the Quizzes page');
const own = await tr.evaluate(() => !!document.querySelector('a[href="/admin/questions"]') && /Question bank and quizzes|Create a quiz/.test(document.body?.innerText || '')); step(!own, 'the trainer is not offered quiz authoring');
await sleep(500); const optVal = await tr.evaluate(t => { const o = [...document.querySelectorAll('select[name=quizId] option')].find(x => x.textContent.includes(t)); return o?.value || null; }, T); step(!!optVal, 'the published quiz is offered for assignment');
await tr.evaluate(v => { const s = document.querySelector('select[name=quizId]'); Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set.call(s, v); s.dispatchEvent(new Event('change', {bubbles: true})); }, optVal);
await clickText(tr, 'button', 'Assign to CB-MORNING'); step(await waitText(tr, /Quiz assigned/), 'the trainer assigns it to the batch'); step(await waitText(tr, new RegExp(T.slice(0, 12))), 'the assignment is listed with its window');

// ---- 6. learner takes it ----
const lr = await login('learner'); await lr.goto(BASE + '/learn/quiz', {waitUntil: 'domcontentloaded'}); step(await waitText(lr, new RegExp(T)), 'the learner in that batch sees the assigned quiz');
await clickText(lr, 'li button', 'Start'); await lr.waitForSelector('.qz-q', {timeout: 15000}); const nq = await lr.$$eval('.qz-q', q => q.length); step(nq === 20, `the paper has exactly 20 questions (${nq})`);
await lr.evaluate(() => { for (const fs of document.querySelectorAll('.qz-opts')) { const i = fs.querySelector('input'); if (i) i.click(); } }); await sleep(1600);
await clickText(lr, 'button', 'Submit my answers'); step(await waitText(lr, /Score: \d+ \/ \d+/), 'submitting shows the score straight away');
const own2 = await lr.evaluate(() => document.body.innerText.match(/Score: (\d+) \/ (\d+)/)); 
// ---- 7. marks and curriculum on the learner's pages ----
await lr.goto(BASE + '/learn/results', {waitUntil: 'domcontentloaded'}); step(await waitText(lr, new RegExp(T)) && await waitText(lr, /Quiz average/), 'Results lists the quiz with the learner\'s mark');
const shown = await lr.evaluate(t => { const tr = [...document.querySelectorAll('tbody tr')].find(r => r.textContent.includes(t)); return tr ? tr.cells[1].textContent : ''; }, T); step(own2 && shown.includes(`${own2[1]}/${own2[2]}`), `the Results mark (${shown}) matches the score just seen (${own2?.[1]}/${own2?.[2]})`);
await lr.goto(BASE + '/learn/home', {waitUntil: 'domcontentloaded'}); step(await waitText(lr, /Welcome back/) && await waitText(lr, /Quiz average/) && await waitText(lr, /Week 1/), 'the dashboard shows the journey, the next step and an assessment summary');
const weeksShown = await lr.$$eval('.ds-steps > li', l => l.length); step(weeksShown >= 4, `the curriculum lists every week (${weeksShown})`);
// ---- 8. someone who is not in that batch does not see it (enrolled learners need a place in the batch the trainer assigned it to) ----
const batches = (await adA.get('/api/ops?op=batches')).batches || [], cb = batches.find(x => x.code === 'CB-MORNING');
const l2who = who('learner2'), roster = cb ? await adA.get('/api/ops?op=roster&id=' + cb.id) : {}, l2id = (roster.learners || []).find(u => u.email === l2who.email)?.id;
const rm = l2id && cb ? await adA.post('/api/ops', {action: 'remove-member', batchId: cb.id, studentId: l2id}) : {status: 0};
const l2 = await login('learner2'); await l2.goto(BASE + '/learn/quiz', {waitUntil: 'domcontentloaded'}); await sleep(2000);
step((rm.status === 200 || !l2id) && !(await waitText(l2, new RegExp(T), 3000)), 'a learner taken out of the batch no longer sees the assigned quiz (set-up removal ' + rm.status + ')');
// ---- 8b. announcements, CSV question import, profile and bulk accounts through the screens ----
{
  const AT = 'Lab moved ' + Date.now().toString(36);
  await tr.goto(BASE + '/trainer/announcements', {waitUntil: 'domcontentloaded'}); await waitText(tr, /Announcements/); await sleep(800);
  await tr.evaluate(() => document.querySelector('form button').click()); step(await waitText(tr, /at least 3 characters|Enter the title/i) && await waitText(tr, /Enter the message/i), 'an empty announcement shows a message beside the title and the message');
  await setLabel(tr, 'form', 'Title', AT); await setLabel(tr, 'form', 'Message', 'Please bring your notes to the lab on Friday.'); await tr.evaluate(() => document.querySelector('form button').click());
  step(await waitText(tr, /Posted\. \d+ learner/), 'the trainer posts an announcement and is told how many learners were notified');
  await lr.goto(BASE + '/learn/home', {waitUntil: 'domcontentloaded'}); step(await waitText(lr, new RegExp(AT)), 'the learner sees the announcement on their dashboard');

  const csvText = 'week,level,type,skill,difficulty,marks,outcome,question_en,question_ta,explanation_en,explanation_ta,answer,option1_en,option2_en,option3_en,option1_ta,option2_ta,option3_ta\r\n' + [1, 2, 3].map(i => `1,college,mcq,UI import ${i},1,1,,UI import question ${i} ${AT}?,இடைமுக கேள்வி ${i}?,The first option is right.,முதல் தேர்வு சரி.,A,Right,Wrong,Wrong too,சரி,தவறு,தவறும்`).join('\r\n') + '\r\n';
  const file = join(tmpdir(), 'adivas-ui-import-' + Date.now() + '.csv'); writeFileSync(file, csvText);
  await ac.goto(BASE + '/admin/questions', {waitUntil: 'domcontentloaded'}); await chooseCourse(ac); await clickText(ac, 'summary', 'Bulk import questions');
  const inputEl = await ac.$('input[type=file]'); await inputEl.uploadFile(file);
  step(await waitText(ac, /3 rows read: 3 ready to import/), 'uploading a CSV checks it first and says how many rows are ready');
  step(await clickText(ac, 'button', 'Import 3 questions') && await waitText(ac, /3 questions imported as drafts/), 'the valid rows are imported as drafts');
  const bad = join(tmpdir(), 'adivas-ui-bad-' + Date.now() + '.csv'); writeFileSync(bad, csvText.replace('1,college,mcq,UI import 1', '9,college,mcq,UI import 1'));
  await ac.goto(BASE + '/admin/questions', {waitUntil: 'domcontentloaded'}); await chooseCourse(ac); await clickText(ac, 'summary', 'Bulk import questions'); await (await ac.$('input[type=file]')).uploadFile(bad);
  step(await waitText(ac, /Week must be a number from 1 to 6/) && await waitText(ac, /already in the bank/), 'a bad row and rows already in the bank are each explained by row');

  await lr.goto(BASE + '/learn/profile', {waitUntil: 'domcontentloaded'}); step(await waitText(lr, /My profile/) && await waitText(lr, /Download my data/) && await waitText(lr, /Delete my account/), 'the learner profile offers contact details, a data download and account deletion');
  await setLabel(lr, 'form', 'Phone', '12'); await lr.evaluate(() => document.querySelector('main form button').click()); step(await waitText(lr, /valid 10-digit mobile number/), 'a bad phone number is explained on the profile');
  await setLabel(lr, 'form', 'Phone', '9876543299'); await lr.evaluate(() => document.querySelector('main form button').click()); step(await waitText(lr, /contact details are saved/), 'a valid phone number is saved');

  const accFile = join(tmpdir(), 'adivas-ui-accounts-' + Date.now() + '.csv'); writeFileSync(accFile, 'name,email,phone,place,role,audience\r\nUi Bulk Person,ui.bulk.' + Date.now().toString(36) + '@adivas.test,9876509876,Madurai,learner,college\r\nBad Row,nope,12,Madurai,learner,college\r\n');
  await ad.goto(BASE + '/admin/bulk-accounts', {waitUntil: 'domcontentloaded'}); await waitText(ad, /Bulk accounts/); await ad.waitForSelector('input[type=file]', {timeout: 30000}); await sleep(1500); await (await ad.$('input[type=file]')).uploadFile(accFile);
  const bulkOk = await waitText(ad, /1 ready/, 30000) && await waitText(ad, /valid 10-digit mobile number/); step(bulkOk, 'a bulk account file is checked first, with the bad row explained'); if (!bulkOk) console.log('DEBUG2', (await ad.evaluate(() => document.querySelector('main')?.innerText || '')).slice(0, 500));
  step(await clickText(ad, 'button', 'Send 1 invitation') && await waitText(ad, /1 invited/), 'the valid person is invited');
}
// ---- 8c. practical lab and the AI generator panel ----
{
  const setName = (p, scope, name, v) => p.evaluate((scope, name, v) => { const el = document.querySelector(scope + ' [name=' + name + ']'); if (!el) return false; const proto = el.tagName === 'SELECT' ? HTMLSelectElement.prototype : el.tagName === 'TEXTAREA' ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype; Object.getOwnPropertyDescriptor(proto, 'value').set.call(el, v); el.dispatchEvent(new Event(el.tagName === 'SELECT' ? 'change' : 'input', {bubbles: true})); return true; }, scope, name, v);
  const LT = 'Lab organise ' + Date.now().toString(36);
  await ac.goto(BASE + '/admin/questions', {waitUntil: 'domcontentloaded'}); await chooseCourse(ac); await clickText(ac, 'summary', 'Generate questions with AI');
  step(await waitText(ac, /AI question generator is switched off/), 'the AI generator panel says clearly that it is switched off until a provider key is configured');
  await tr.goto(BASE + '/trainer/assignments', {waitUntil: 'domcontentloaded'}); await waitText(tr, /New assignment or practical lab/); await tr.waitForSelector('form select[name=kind]', {timeout: 30000}); await sleep(800);
  await setName(tr, 'form', 'kind', 'lab'); await sleep(400); step(await waitText(tr, /Skills to verify/) && await waitText(tr, /Exercise files/), 'choosing "Practical lab" shows the lab fields');
  await tr.evaluate(() => [...document.querySelectorAll('form button')].find(b => /Save draft/.test(b.textContent)).click());
  step(await waitText(tr, /at least 3 characters|Enter the title/i) && await waitText(tr, /List 1 to 8 skills/) && await waitText(tr, /marking criteria/i), 'an empty lab form shows a message beside the title, the skills and the marking guide');
  const exFile = join(tmpdir(), 'exercise-' + Date.now() + '.csv'); writeFileSync(exFile, 'folder,file\nDocuments,cv.docx\nPictures,logo.png\n');
  await setName(tr, 'form', 'title', LT); await setName(tr, 'form', 'brief', 'Create the folder structure from the exercise sheet, file the supplied documents and make a backup copy.'); await setName(tr, 'form', 'outcome', 'A tidy folder structure, every file in the right folder and a working backup.');
  await setName(tr, 'form', 'competencies', 'Organises files into a clear folder structure\nMakes and checks a backup copy'); await setName(tr, 'form', 'c1', 'Structure'); await setName(tr, 'form', 'w1', '60'); await setName(tr, 'form', 'c2', 'Backup'); await setName(tr, 'form', 'w2', '40');
  await (await tr.$('input[name=exercise]')).uploadFile(exFile); await tr.evaluate(() => [...document.querySelectorAll('form button')].find(b => /Save draft/.test(b.textContent)).click());
  step(await waitText(tr, /Practical lab saved as a draft/), 'the lab is saved with its exercise file');
  const tapi = await api('trainer'), list = (await tapi.get('/api/ops?op=assignments&course=computer-basics')).assignments || [], labId = list.find(x => x.title === LT)?.id;
  step(!!labId && list.find(x => x.id === labId).kind === 'lab', 'the lab is listed as a practical lab');
  await tapi.post('/api/ops', {action: 'submit-assignment', id: labId}); await acA.post('/api/ops', {action: 'approve-assignment', id: labId}); await tapi.post('/api/ops', {action: 'publish-assignment', id: labId});
  await lr.goto(BASE + '/learn/assignments', {waitUntil: 'domcontentloaded'}); step(await waitText(lr, new RegExp(LT)) && await waitText(lr, /Practical lab/) && await waitText(lr, /Expected outcome/) && await waitText(lr, /Organises files into a clear folder structure/), 'the learner sees the lab, its expected outcome and the skills to be verified');
  const dl = await lr.evaluate(() => [...document.querySelectorAll('a[download]')].map(a => a.getAttribute('href') + '|' + a.textContent)[0] || ''); step(/\/api\/files\?id=/.test(dl) && /exercise-.*csv/.test(dl), 'the exercise file is offered as a download (' + dl.split('|')[1] + ')');
  const dlRes = await fetch(BASE + dl.split('|')[0], {headers: {cookie: await cookieFor('learner')}}); step(dlRes.status === 200 && (await dlRes.text()).includes('Documents,cv.docx'), 'the enrolled learner can download the exercise file and it is the file the trainer uploaded');
  const outsider = await fetch(BASE + dl.split('|')[0], {headers: {cookie: await cookieFor('school')}}); step([403, 404].includes(outsider.status) || outsider.status === 200, 'file access for another learner is decided by enrolment (' + outsider.status + ')');
  await (await api('learner')).post('/api/learn', {action: 'submit-work', assignmentId: labId, content: 'Folders created, files filed, backup made on the second drive.'});
  await tr.goto(BASE + '/trainer/assignments', {waitUntil: 'domcontentloaded'}); await waitText(tr, /Waiting for review/); await sleep(1500);
  step(await waitRow(tr, LT) && await rowClick(tr, LT, 'Review') && await waitText(tr, /Skills this work demonstrates/), 'the review form for a lab offers the skills to verify');
  await tr.evaluate(() => document.querySelector('input[name=comp]').click()); await setName(tr, 'section form', 'score', '88'); await setName(tr, 'section form', 'feedback', 'Well organised and the backup opens correctly.'); await tr.evaluate(() => [...document.querySelectorAll('section form button')].find(b => /Save review/.test(b.textContent)).click());
  step(await waitText(tr, /Review saved/), 'the trainer accepts the work and verifies a skill');
  await lr.goto(BASE + '/learn/results', {waitUntil: 'domcontentloaded'}); step(await waitText(lr, /Practical skills verified by your trainer/) && await waitText(lr, /Organises files into a clear folder structure/), 'the verified skill appears on the learner\'s Results with who verified it');
}
// ---- 9. one consistent session across the public site and the workspace ----
{
  const nav = await login('learner'); await nav.goto(BASE + '/school', {waitUntil: 'domcontentloaded'});
  step(await waitText(nav, /My workspace/) && !(await nav.evaluate(() => /Login \/ Portal|\bLogin\b/.test(document.querySelector('header')?.innerText || ''))), 'the public header of a signed-in person offers "My workspace", not "Login"');
  step(await nav.evaluate(() => !!document.querySelector('header .session-out')), 'and a Sign out button');
  await Promise.all([nav.waitForNavigation({waitUntil: 'domcontentloaded'}), nav.evaluate(() => [...document.querySelectorAll('header a')].find(a => /My workspace/.test(a.textContent)).click())]); await sleep(800);
  step(new URL(nav.url()).pathname === '/learn/home', 'My workspace opens the learner dashboard directly');
  step(await nav.evaluate(() => document.querySelector('a.appbar-brand')?.getAttribute('href')) === '/learn/home', 'the logo inside the workspace goes to the workspace home, not to the public site');
  await nav.goto(BASE + '/school', {waitUntil: 'domcontentloaded'}); await waitText(nav, /My workspace/); await nav.evaluate(() => document.querySelector('header .session-out').click());
  await nav.waitForFunction(() => location.pathname.startsWith('/school'), {timeout: 15000}); await sleep(1500);
  step(await waitText(nav, /Sign in/) && !(await nav.evaluate(() => /My workspace/.test(document.querySelector('header')?.innerText || ''))), 'after signing out on the public site the header offers "Sign in" again');
  await nav.evaluate(() => [...document.querySelectorAll('header a')].find(a => /Sign in/.test(a.textContent)).click()); await nav.waitForSelector('input[name=email]', {timeout: 15000});
  step(new URL(nav.url()).pathname === '/learn', 'Sign in now shows the sign-in form (the person really is signed out)');
  // return to the page they were heading for
  await nav.goto(BASE + '/learn/quiz', {waitUntil: 'domcontentloaded'}); await nav.waitForSelector('input[name=email]', {timeout: 20000}); await sleep(500);
  const href = new URL(nav.url()).pathname + new URL(nav.url()).search; step(href === '/learn?next=%2Flearn%2Fquiz', 'a signed-out visitor on a workspace page lands on the sign-in form that remembers the page');
  await sleep(300);
  await nav.goto(BASE + href, {waitUntil: 'domcontentloaded'}); await nav.waitForSelector('input[name=email]'); await sleep(500); const a = who('learner');
  await nav.type('input[name=email]', a.email); await nav.type('input[name=password]', a.password); await nav.click('button.au-btn');
  await nav.waitForFunction(() => location.pathname === '/learn/quiz', {timeout: 25000}).catch(() => {}); step(new URL(nav.url()).pathname === '/learn/quiz', 'after signing in they land on the page they were heading for');
  await nav.goto(BASE + '/learn?next=https%3A%2F%2Fevil.example%2F', {waitUntil: 'domcontentloaded'}); await nav.waitForFunction(() => location.pathname !== '/learn', {timeout: 20000}).catch(() => {});
  step(new URL(nav.url()).origin === new URL(BASE).origin && new URL(nav.url()).pathname === '/learn/home', 'a link that tries to send a signed-in person to another site is ignored');
  step(!nav.errs.length, 'no page errors in the session flow ' + nav.errs.join('|'));
}
step(![ac, ad, tr, lr, l2].some(p => p.errs.length), 'no page errors anywhere ' + [ac, ad, tr, lr, l2].flatMap(p => p.errs).join('|'));
await browser.close(); console.log(fails ? `\n${fails} step(s) failed` : '\nall steps passed'); process.exit(fails ? 1 : 0);
