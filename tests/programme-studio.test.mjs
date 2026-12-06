// Programmes in the Content studio: same draft, review and publish flow as courses, and the public pages read the published version.
import test from 'node:test';
import assert from 'node:assert/strict';
import {loadLib} from './load-ts.mjs';
import {newDb} from './pg-adapter.mjs';

const load = await loadLib(['rbac', 'mailer', 'notifications', 'course-content', 'course-content-server', 'studio', 'programmes', 'programme-content', 'content-store', 'programmes-live']);
const rbac = await load('rbac'), S = await load('studio'), PC = await load('programme-content'), LIVE = await load('programmes-live'), CS = await load('content-store');
const {db, pg} = await newDb();
const denied = (p, status) => assert.rejects(p, e => e instanceof rbac.Denied && (status === undefined || e.status === status), 'expected Denied' + (status ? ' ' + status : ''));
const users = {a1: 'admin', ah: 'academic_head', ah2: 'academic_head', t1: 'trainer', l1: 'learner'};
for (const [id, role] of Object.entries(users)) await db.prepare('INSERT INTO students(id,name,email,phone,place,password_hash,salt,created,role) VALUES(?,?,?,?,?,?,?,?,?)').bind(id, 'Name ' + id, id + '@x.in', '9000000000', 'Madurai', 'h', 's', 1, role).run();
await pg.exec("INSERT INTO courses(id,title,category,summary,duration,fee,weeks) VALUES ('computer-basics','Computer Basics','x','s','6w',0,6)");
await pg.exec("INSERT INTO teaching(staff_id,course_id) VALUES ('t1','computer-basics')");
const as = id => ({id, role: users[id]});
const P = 'FS-MSE-AI', none = () => null;
const sources = [{title: 'ADIVAS programme review notes', url: 'https://example.org/notes', checked: '2026-11-01'}];

test('the studio lists programmes with courses; trainers see courses only', async () => {
  const list = await S.listStudioCourses(db, as('ah'));
  const prog = list.find(c => c.id === P);
  assert.equal(prog.kind, 'programme'); assert.equal(prog.title, 'Agentic Software Engineering'); assert.equal(list.find(c => c.id === 'computer-basics').kind, 'course');
  assert.ok(!(await S.listStudioCourses(db, as('t1'))).some(c => c.kind === 'programme'));
  await denied(S.startDraft(db, as('t1'), P, none), 403);                // programmes are academic work
  await denied(S.startDraft(db, as('l1'), P, none), 403);
});

test('a programme draft starts from the baseline without a fee, and the quality gate protects identity, fee, hours and wording', async () => {
  const d = await S.startDraft(db, as('ah'), P, none);
  const v = await S.getVersion(db, as('ah'), d.id);
  assert.equal(v.body.id, P); assert.equal(v.body.title, 'Agentic Software Engineering'); assert.ok(!('fee' in v.body), 'the fee is never in a studio body');
  assert.equal(v.course_title, 'Agentic Software Engineering');
  await denied(S.startDraft(db, as('ah2'), P, none), 409);               // one open version at a time
  const save = async (mutate) => { const cur = await S.getVersion(db, as('ah'), d.id); const body = structuredClone(cur.body); mutate(body); return S.saveDraft(db, as('ah'), d.id, {body, changeSummary: 'Tightened the introduction.', sources, expectedUpdated: cur.updated}); };
  assert.deepEqual((await save(() => {})).problems, [], 'the baseline passes the gate');
  assert.ok((await save(b => { b.fee = 49900; })).problems.some(p => /fee/i.test(p)));
  assert.ok((await save(b => { b.slug = 'other'; })).problems.some(p => /slug/.test(p)));
  assert.ok((await save(b => { b.hours = '16 weeks · 208 h (96 C / 100 P): x'; })).problems.some(p => /add up/.test(p)));
  assert.ok((await save(b => { b.weeks.pop(); })).problems.some(p => /exactly 16 weeks/.test(p)));
  assert.ok((await save(b => { b.assessment.rows[0][1] = '50%'; })).problems.some(p => /100%/.test(p)));
  assert.ok((await save(b => { b.intro = 'We promise a guaranteed placement with every enrolment, for sure and always.'; })).problems.some(p => /not allowed/.test(p)));
  await save(() => {});                                                   // restore a clean body
});

test('submit, review by someone else, publish: the public pages then show the new wording and never a fee; withdrawing restores the baseline', async () => {
  const open = (await S.listVersions(db, as('ah'), P))[0];
  const cur = await S.getVersion(db, as('ah'), open.id), body = PC.baselineProgramme(P);   // start again from the clean baseline
  body.tagline = 'Integrating Agentic SDLC with Forward Deployed Engineering, taught live';
  await S.saveDraft(db, as('ah'), open.id, {body, changeSummary: 'Added the delivery mode to the tagline.', sources, expectedUpdated: cur.updated});
  await S.submitForReview(db, as('ah'), open.id);
  await denied(S.reviewVersion(db, as('ah'), open.id, true, ''), 403);                 // not your own work
  await S.reviewVersion(db, as('ah2'), open.id, true, 'Looks right.');
  await S.publishVersion(db, as('ah2'), open.id);
  CS.clearContentCache();
  const live = await LIVE.liveProgrammes(db);
  assert.equal(live[0].tagline, 'Integrating Agentic SDLC with Forward Deployed Engineering, taught live');
  assert.equal(live[0].code, P); assert.equal(live[0].slug, 'fs-mse-ai'); assert.equal(live[0].fee, 49900, 'the fee still comes from the baseline');
  assert.ok(!JSON.stringify(await pg.query("SELECT body FROM course_content_versions WHERE course_id=$1", [P])).includes('49900'), 'no fee in any stored version');
  assert.equal((await LIVE.liveProgrammeBySlug('fs-mse-ai', db)).title, 'Agentic Software Engineering');
  const lst = (await S.listStudioCourses(db, as('ah'))).find(c => c.id === P); assert.equal(lst.live_version, 1);
  await S.archiveVersion(db, as('ah2'), open.id, true);                               // withdraw
  CS.clearContentCache();
  assert.equal((await LIVE.liveProgrammes(db))[0].tagline, 'Integrating Agentic SDLC with Forward Deployed Engineering');
});

test('the catalogue names courses and programmes together, and the menu has one entry for both', async () => {
  const {readFileSync} = await import('node:fs');
  const nav = readFileSync(new URL('../lib/nav.ts', import.meta.url), 'utf8'), page = readFileSync(new URL('../app/admin/courses/page.tsx', import.meta.url), 'utf8');
  assert.match(nav, /href: '\/admin\/courses', label: 'Catalogue'/); assert.doesNotMatch(nav, /Course registry/); assert.doesNotMatch(nav, /label: 'Programmes'/, 'no separate programmes menu');
  assert.match(page, /title="Catalogue"/); assert.match(page, /Edit in Content studio/);
});

test('a body with stray or mistyped fields is refused by the gate and ignored by the public overlay', async () => {
  const base = PC.baselineProgramme(P);
  const probs = b => PC.validateProgramme(b, P);
  assert.deepEqual(probs(base), []);
  assert.ok(probs({...base, included: {}}).some(x => /"included" is not a field/.test(x)), 'an unknown field is refused');
  assert.ok(probs({...base, capstone: 42}).some(x => /"capstone" must be text/.test(x)));
  assert.ok(probs({...base, stack: ''}).some(x => /tools/.test(x)));
  assert.ok(probs({...base, assessment: {...base.assessment, gates: 'none'}}).some(x => /gates/.test(x)));
  assert.ok(probs({...base, assessment: {...base.assessment, rows: [['a', '100%']]}}).some(x => /three text parts/.test(x)));
  const merged = PC.applyProgramme((await import('node:fs')).existsSync ? (await load('programmes')).programmes.find(p => p.code === P) : null, {...base, included: {}, capstone: 'A real capstone for the programme.', fee: 1, slug: 'x'});
  assert.equal(merged.capstone, 'A real capstone for the programme.'); assert.equal(merged.included, undefined, 'a stray key never reaches a page'); assert.equal(merged.slug, 'fs-mse-ai'); assert.equal(merged.fee, 49900);
});

test('review-due reminders cover published programmes', async () => {
  const N = await load('notifications');
  await pg.exec(`INSERT INTO course_content_versions(id,course_id,version,status,body,created_by,created,updated,published_by,published_at,reviewed_by,reviewed_at,review_due) VALUES ('pv9','${P}',9,'published','{"title":"Agentic Software Engineering"}','ah',1,1,'ah2',1,'ah2',1,1)`);
  const r = await N.notifyReviewsDue(db, Date.now());
  assert.ok(r.courses >= 1);
  assert.ok((await pg.query("SELECT count(*)::int n FROM notifications WHERE kind='content.review_due' AND title LIKE 'Agentic Software Engineering%'")).rows[0].n >= 1);
  await pg.exec("DELETE FROM course_content_versions WHERE id='pv9'");
});
