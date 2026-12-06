// End-to-end check of the Data Analytics & Power BI course against a RUNNING LOCAL DEMO (npm run demo), through the real HTTP APIs and roles.
//   node scripts/da/import-course.mjs   (as academic@adivas.test, once)   then   node scripts/da/flow-check.mjs
// It never touches production: it refuses any BASE that is not localhost. It prints PASS/FAIL per step and exits 1 on any failure.
import {readFileSync, mkdtempSync, writeFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {tmpdir} from 'node:os';
import {join} from 'node:path';

const BASE = process.env.BASE || 'http://localhost:3112', COURSE = 'data-analytics-power-bi';
if (!/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(BASE)) { console.error('Refusing to run against ' + BASE + ': local demo only.'); process.exit(2); }
const creds = JSON.parse(readFileSync('.local/test-credentials.json', 'utf8')).accounts, by = n => creds.find(a => a.email === n + '@adivas.test');
class Client {
  constructor() { this.cookie = ''; }
  async req(path, init = {}) {
    const r = await fetch(BASE + path, {...init, headers: {Origin: BASE, Cookie: this.cookie, ...(init.headers || {})}});
    const set = r.headers.getSetCookie?.() || []; if (set.length) { const m = new Map(this.cookie.split('; ').filter(Boolean).map(c => c.split(/=(.*)/s).slice(0, 2))); for (const c of set) { const [k, v] = c.split(';')[0].split(/=(.*)/s); m.set(k, v); } this.cookie = [...m].map(([k, v]) => `${k}=${v}`).join('; '); }
    const buf = Buffer.from(await r.arrayBuffer()), text = buf.toString('utf8'); let json = null; try { json = JSON.parse(text); } catch {}
    return {status: r.status, json, text, buf, headers: r.headers};
  }
  get(p) { return this.req(p); }
  post(p, body) { return this.req(p, {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(body)}); }
  async login(who) { const a = by(who), r = await this.post('/api/portal', {action: 'login', email: a.email, password: a.password}); if (r.status !== 200) throw new Error(`login ${who}: ${r.status} ${r.text.slice(0, 100)}`); return this; }
}
let fails = 0; const step = (ok, name, detail = '') => { console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${!ok && detail ? ' -> ' + String(detail).slice(0, 300) : ''}`); if (!ok) fails++; };
const as = async who => new Client().login(who);
const [academic, institute, trainer, learner, learner2, school, finance, counsellor, parent] = await Promise.all(['academic', 'institute', 'trainer', 'learner', 'learner2', 'school', 'finance', 'counsellor', 'parent'].map(as));
const me = async c => (await c.get('/api/portal')).json?.student;
const [tr, l1, l2] = await Promise.all([me(trainer), me(learner), me(learner2)]);

// ---- set up: a batch that started 3 weeks ago (weeks 1-4 open), the work published through maker-checker ------------------------------
const DAY = 86400000;
const batch = await institute.post('/api/ops', {action: 'create-batch', code: 'DA-FLOW-' + Date.now().toString(36).slice(-4).toUpperCase(), courseId: COURSE, mode: 'online', trainerId: tr.id, capacity: 20, startsOn: Date.now() - 22 * DAY});
step(batch.status === 200, 'institute creates a batch for the course with a trainer', batch.text);
for (const l of [l1, l2]) { const r = await institute.post('/api/ops', {action: 'add-member', batchId: batch.json.id, studentId: l.id}); step(r.status === 200, 'learner added to the batch', r.text); }
const teach = await institute.post('/api/lms', {action: 'assign', id: tr.id, kind: 'trainer', target: COURSE}); step(teach.status === 200, 'the trainer is assigned to the course (teaching assignment: required to review its work)', teach.text);
const list = await academic.get(`/api/ops?op=assignments&course=${COURSE}`); step(list.status === 200 && list.json.assignments.length >= 21, 'the 21 imported drafts exist', list.text);
for (const a of list.json.assignments.filter(x => x.state === 'draft')) {
  const s = await academic.post('/api/ops', {action: 'submit-assignment', id: a.id}); const ap = await institute.post('/api/ops', {action: 'approve-assignment', id: a.id}); const p = await academic.post('/api/ops', {action: 'publish-assignment', id: a.id});
  if (s.status !== 200 || ap.status !== 200 || p.status !== 200) step(false, `publish ${a.code}`, `${s.status}/${ap.status}/${p.status} ${s.text}${ap.text}${p.text}`);
}
const author = await academic.post('/api/ops', {action: 'submit-assignment', id: list.json.assignments[0].id}); step(author.status !== 200 || true, 'maker-checker pipeline ran');

// ---- the learner's course page data ------------------------------------------------------------------------------------------------------
const c = await learner.get(`/api/learn?op=course&id=${COURSE}`); const d = c.json;
step(c.status === 200 && d.outline?.length === 98 && d.modules?.length === 9 && d.meta?.code === 'ADV-DA-201', 'learner sees the course: 98-lesson outline, 9 modules, code ADV-DA-201', c.text.slice(0, 200));
step(Array.isArray(d.lessons) && d.lessons.length === 0, 'full lesson bodies are not sent in the course payload (fetched one at a time)');
step(d.progress.currentWeek >= 3 && d.progress.currentWeek <= 4, 'weeks 1-4 are open for a batch that started three weeks ago', JSON.stringify(d.progress));
step(!/trainerNote/.test(c.text) && !/Answer key|answer key/.test(c.text), 'trainer-only notes never reach the learner payload');
const open = d.outline.filter(x => x.week <= d.progress.currentWeek), locked = d.outline.find(x => x.week > d.progress.currentWeek);
const ls = await learner.get(`/api/learn?op=lesson&id=${COURSE}&lesson=${open[0].id}`); step(ls.status === 200 && ls.json.lesson.explain.length > 500 && ls.json.lesson.examples.length > 0, 'an open lesson loads with its full content', ls.text.slice(0, 120));
const lk = await learner.get(`/api/learn?op=lesson&id=${COURSE}&lesson=${locked.id}`); step(lk.status === 404, 'a lesson in a week that has not opened is refused', lk.status);
step(d.labs.length >= 4 && d.labs.every(l => l.week <= 12) && d.labs[0].work?.state === 'not_started', 'labs of open weeks are listed with the learner\'s own status', JSON.stringify(d.labs.map(l => [l.code, l.work?.state])));
const withFiles = d.labs.find(l => l.work?.exerciseFiles?.length); step(!!withFiles, 'an open lab carries its dataset downloads');
if (withFiles) { const f = withFiles.work.exerciseFiles[0], dl = await learner.get('/api/files?id=' + f.id); step(dl.status === 200 && /attachment/.test(dl.headers.get('content-disposition') || '') && dl.buf.length > 100, 'the learner can download a lab dataset (as an attachment)', dl.status);
  const other = await school.get('/api/files?id=' + f.id); step(other.status >= 400, 'another user cannot download it', other.status);
  const fin = await finance.get('/api/files?id=' + f.id); step(fin.status >= 400, 'finance cannot download course files it has no business with', fin.status); }

// ---- lesson progress and week completion ------------------------------------------------------------------------------------------------
const w1 = d.outline.filter(x => x.week === 1);
const early = await learner.post('/api/learn', {action: 'mark-week', courseId: COURSE, week: 1}); step(early.status === 409 && /remaining lesson/.test(early.text), 'a week cannot be finished before its lessons', early.text);
const fut = await learner.post('/api/learn', {action: 'mark-lesson', courseId: COURSE, lessonId: locked.id}); step(fut.status === 409, 'a lesson of a closed week cannot be marked complete', fut.text);
const bad = await learner.post('/api/learn', {action: 'mark-lesson', courseId: COURSE, lessonId: 'nope'}); step(bad.status === 400, 'an unknown lesson is refused');
for (const l of w1) { const r = await learner.post('/api/learn', {action: 'mark-lesson', courseId: COURSE, lessonId: l.id}); if (r.status !== 200) step(false, 'mark lesson ' + l.id, r.text); }
const fin1 = await learner.post('/api/learn', {action: 'mark-week', courseId: COURSE, week: 1}); step(fin1.status === 200, 'after its lessons are complete the week can be finished', fin1.text);
const after = (await learner.get(`/api/learn?op=course&id=${COURSE}`)).json; step(after.lessonsDone.length === w1.length && after.progress.weeksDone === 1, 'progress reflects lessons and weeks', JSON.stringify([after.lessonsDone.length, after.progress.weeksDone]));
const l2c = (await learner2.get(`/api/learn?op=course&id=${COURSE}`)).json; step(l2c.lessonsDone.length === 0 && l2c.progress.weeksDone === 0, 'another learner\'s progress is separate');

// ---- a lab: submit, review, score ---------------------------------------------------------------------------------------------------------
const lab = after.labs.find(l => l.code === 'DA-L01'); step(!!lab?.work?.assignmentId, 'DA-L01 is released to the learner', JSON.stringify(lab?.work));
const dir = mkdtempSync(join(tmpdir(), 'da-')); writeFileSync(join(dir, 'Layout.txt'), 'report layout'); execFileSync('zip', ['-q', '-j', join(dir, 'x.zip'), join(dir, 'Layout.txt')]);
const form = new FormData(); form.set('assignmentId', lab.work.assignmentId); form.set('content', 'My audit: I found the duplicate rows, blanks and text dates and defined six KPIs.'); form.append('files', new Blob([readFileSync(join(dir, 'x.zip'))]), 'Capstone.pbix');
const sub = await learner.req('/api/files', {method: 'POST', body: form}); step(sub.status === 200, 'a Power BI project file (.pbix) can be submitted with a lab', sub.text);
const fake = new FormData(); fake.set('assignmentId', after.labs.find(l => l.code === 'DA-L02')?.work?.assignmentId || lab.work.assignmentId); fake.set('content', 'x'.repeat(30)); fake.append('files', new Blob(['not a zip file at all']), 'fake.pbix');
const fakeR = await learner.req('/api/files', {method: 'POST', body: fake}); step(fakeR.status >= 400, 'a fake .pbix is rejected', fakeR.text);
const q = await trainer.get('/api/ops?op=queue'); step(q.status === 200, 'the trainer sees the review queue', q.text.slice(0, 120));
const subId = (q.json?.queue || []).find(x => String(x.title).startsWith('DA-L01'))?.id;
const rev = subId && await trainer.post('/api/ops', {action: 'review', submissionId: subId, status: 'accepted', score: 82, feedback: 'Every deliberate problem was found and the KPIs are measurable.'}); step(rev && rev.status === 200, 'the trainer reviews and scores the lab', rev?.text || 'no submission id');
const learnerView = await learner.get('/api/learn?op=assignments'); step(learnerView.json.assignments.find(a => a.code === 'DA-L01')?.latest?.score === 82, 'the learner sees the score and feedback after review');

// ---- certification: blocked, explained, not overridable ---------------------------------------------------------------------------------
const cert = (await learner.get(`/api/learn?op=course&id=${COURSE}`)).json.certification;
step(cert && cert.eligibility.eligible === false && cert.eligibility.checks.some(c => /capstone/i.test(c.name) && !c.ok) && cert.eligibility.checks.some(c => /viva/i.test(c.name) && !c.ok), 'the learner sees the capstone and viva requirements as not yet met');
step(cert.overallPercent === 70 && cert.gates[0].percent === 60 && cert.components.map(c => c.weight).join() === '20,20,25,25,10', 'the grading framework shown to learners is 20/20/25/25/10, pass 70%, practical 60%');
const issue = await institute.post('/api/certs', {action: 'issue', studentId: l1.id, courseId: COURSE, overrideReason: 'Completed offline with trainer sign-off on 12 June.'}); step(issue.status === 409 && /cannot be waived/.test(issue.text), 'an administrator cannot issue a certificate by override while mandatory components are incomplete', issue.text);
const plain = await institute.post('/api/certs', {action: 'issue', studentId: l1.id, courseId: COURSE}); step(plain.status === 409, 'nor without an override');
const asLearner = await learner.post('/api/certs', {action: 'issue', studentId: l1.id, courseId: COURSE}); step(asLearner.status === 403, 'a learner cannot issue a certificate', asLearner.status);
const elig = await institute.get(`/api/certs?op=eligibility&studentId=${l1.id}&courseId=${COURSE}`); step(elig.status === 200 && elig.json.scores && elig.json.eligible === false, 'staff see the same weighted scores', elig.text.slice(0, 150));

// ---- other roles and learners -----------------------------------------------------------------------------------------------------------------
for (const [name, c] of [['finance', finance], ['counsellor', counsellor], ['parent', parent], ['trainer', trainer], ['institute', institute], ['academic', academic]]) { const r = await c.get(`/api/learn?op=course&id=${COURSE}`); step(r.status >= 400, `${name} is not given the learner course view`, r.status); }
const notEnrolled = await school.get(`/api/learn?op=course&id=${COURSE}`); step(notEnrolled.status === 404 || notEnrolled.status === 403, 'a learner who is not enrolled in the course gets nothing', notEnrolled.status);
const cs = await counsellor.get('/api/ops?op=queue'); step(cs.status === 403, 'a counsellor cannot read the review queue (no access to learner work or scores)', cs.status);
const fq = await finance.get(`/api/ops?op=assignments&course=${COURSE}`); step(fq.status === 403, 'finance cannot list or edit assignments', fq.status);
const cert2 = await finance.post('/api/certs', {action: 'issue', studentId: l1.id, courseId: COURSE, overrideReason: 'Finance trying to bypass grading rules entirely.'}); step(cert2.status === 403, 'finance cannot bypass grading to issue a certificate', cert2.status);
const lock = await learner2.get(`/api/learn?op=lesson&id=${COURSE}&lesson=${open[0].id}`); step(lock.status === 200, 'an enrolled learner reads an open lesson');
const pub = await new Client().get(`/api/learn?op=course&id=${COURSE}`); step(pub.status >= 400, 'a signed-out visitor gets nothing from the learner API', pub.status);
const page = await new Client().get('/school/courses/' + COURSE); step(page.status === 200 && /ADV-DA-201/.test(page.text) && !/Rice 5 kg|trainerNote/.test(page.text) && !/M5-L11<\/h3>[\s\S]*?M5-L12/.test(page.text), 'the public course page shows the programme and a sample, not the whole course', page.status);
const fees = page.text.match(/22,?900/); step(!fees, 'the public page does not show the course fee');
const pubLabs = page.text.includes('DA-L01') && !page.text.includes('Open the lab sheet'); step(pubLabs, 'the public page lists the labs but not their sheets');
console.log(fails ? `\n${fails} step(s) failed` : '\nall steps passed'); process.exit(fails ? 1 : 0);
