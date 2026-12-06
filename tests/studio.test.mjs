import test from 'node:test';
import assert from 'node:assert/strict';
import {loadLib} from './load-ts.mjs';
import {newDb} from './pg-adapter.mjs';

const load = await loadLib(['rbac', 'mailer', 'notifications', 'course-content', 'course-content-server', 'studio']);
const rbac = await load('rbac'), S = await load('studio'), cc = await load('course-content'), srv = await load('course-content-server');
const {db, pg} = await newDb();
const denied = (p, status) => assert.rejects(p, e => e instanceof rbac.Denied && (status === undefined || e.status === status), 'expected Denied' + (status ? ' ' + status : ''));
const baseline = id => srv.loadCourseContent(id);
const users = {a1: 'admin', ah: 'academic_head', ah2: 'academic_head', t1: 'trainer', t2: 'trainer', c1: 'counsellor', l1: 'learner', p1: 'parent', f1: 'finance_admin'};
for (const [id, role] of Object.entries(users)) await db.prepare('INSERT INTO students(id,name,email,phone,place,password_hash,salt,created,role) VALUES(?,?,?,?,?,?,?,?,?)').bind(id, 'Name ' + id, id + '@x.in', '9000000000', 'Madurai', 'h', 's', 1, role).run();
await pg.exec("INSERT INTO courses(id,title,category,summary,duration,fee,weeks) VALUES ('computer-basics','Computer Basics','x','s','6w',0,6),('dca','DCA','x','s','24w',0,24)");
await pg.exec("INSERT INTO teaching(staff_id,course_id) VALUES ('t1','computer-basics'),('t2','dca')");
const as = id => ({id, role: users[id]});
const CB = 'computer-basics';
const sources = [{title: 'ADIVAS curriculum review notes', url: 'https://example.org/review-notes', checked: '2026-10-12'}];
const fix = async (id, actor, mutate, extra = {}) => { const v = await S.getVersion(db, actor, id); const body = structuredClone(v.body); mutate?.(body); return S.saveDraft(db, actor, id, {body, changeSummary: 'Clarified week 2 lab instructions.', sources, expectedUpdated: v.updated, ...extra}); };

let d1;
test('only editors scoped to the course can use the studio', async () => {
  for (const u of ['l1', 'c1', 'p1', 'f1']) { await denied(S.listStudioCourses(db, as(u)), 403); await denied(S.startDraft(db, as(u), CB, baseline), 403); }
  await denied(S.listStudioCourses(db, null)); await denied(S.startDraft(db, null, CB, baseline));
  await denied(S.startDraft(db, as('t2'), CB, baseline), 403);                         // a trainer for another course
  assert.deepEqual((await S.listStudioCourses(db, as('t1'))).map(c => c.id), [CB]);
  assert.equal((await S.listStudioCourses(db, as('ah'))).filter(c => [CB, 'dca'].includes(c.id)).length, 2);
  await denied(S.startDraft(db, as('a1'), 'no-such-course', baseline), 404);
});

test('a draft starts from the baseline, and only one version per course is open at a time', async () => {
  d1 = await S.startDraft(db, as('t1'), CB, baseline);
  assert.equal(d1.version, 1);
  const v = await S.getVersion(db, as('t1'), d1.id);
  assert.equal(v.status, 'draft'); assert.equal(v.body.version, '1.0-draft'); assert.equal(v.body.id, CB);
  assert.deepEqual(v.body.weeks, baseline(CB).weeks, 'copied from the baseline file');
  await denied(S.startDraft(db, as('ah'), CB, baseline), 409);
  await assert.rejects(pg.query("INSERT INTO course_content_versions(id,course_id,version,status,body,created_by,created,updated) VALUES('x',$1,9,'draft','{}','t1',1,1)", [CB]), /one_open_version/);
  await denied(S.getVersion(db, as('t2'), d1.id), 404);                                 // another trainer cannot even tell it exists
  await denied(S.getVersion(db, as('l1'), d1.id), 403);
  assert.equal((await S.listVersions(db, as('t1'), CB)).length, 1);
  assert.ok(!('body' in (await S.listVersions(db, as('t1'), CB))[0]), 'the version list carries no content');
  await denied(S.listVersions(db, as('t2'), CB), 403);
});

test('saving: optimistic concurrency, protected course id, size limit, and problems reported without blocking', async () => {
  const v = await S.getVersion(db, as('t1'), d1.id), body = structuredClone(v.body);
  await denied(S.saveDraft(db, as('t1'), d1.id, {body, expectedUpdated: v.updated - 5}), 409);        // stale
  await denied(S.saveDraft(db, as('t1'), d1.id, {body: {...body, id: 'dca'}, expectedUpdated: v.updated}), 400);
  await denied(S.saveDraft(db, as('t1'), d1.id, {body: [1, 2], expectedUpdated: v.updated}), 400);
  await denied(S.saveDraft(db, as('t1'), d1.id, {body: {...body, oneLineOutcome: 'x'.repeat(3_100_000)}, expectedUpdated: v.updated}), 400);
  await denied(S.saveDraft(db, as('t2'), d1.id, {body, expectedUpdated: v.updated}), 403);
  await denied(S.saveDraft(db, as('l1'), d1.id, {body, expectedUpdated: v.updated}), 403);
  const broken = structuredClone(body); broken.questions = broken.questions.slice(0, 3); broken.weeks[0].title = 'Week one reworked';
  const r = await S.saveDraft(db, as('t1'), d1.id, {body: broken, changeSummary: 'Work in progress', sources: [], expectedUpdated: v.updated});
  assert.ok(r.problems.length > 0 && r.problems.some(p => /questions/.test(p)), 'the quality problems are listed');
  assert.ok(r.updated > v.updated);
  const saved = await S.getVersion(db, as('t1'), d1.id);
  assert.equal(saved.body.weeks[0].title, 'Week one reworked', 'an unfinished draft is saved anyway');
  await denied(S.saveDraft(db, as('t1'), d1.id, {body: broken, expectedUpdated: v.updated}), 409);       // the old stamp no longer works
  assert.ok(saved.body.status === 'draft');
});

test('sending for review needs a passing draft and a change summary; sources are optional but must be well formed when given', async () => {
  await denied(S.submitForReview(db, as('t1'), d1.id), 409);                                              // questions were removed above
  const e = await S.submitForReview(db, as('t1'), d1.id).catch(x => x); assert.ok(e.problems.length > 0);
  await fix(d1.id, as('t1'), b => { b.questions = baseline(CB).questions; });
  await fix(d1.id, as('t1'), null, {changeSummary: 'short'});
  await denied(S.submitForReview(db, as('t1'), d1.id), 400);                                             // summary too short
  await fix(d1.id, as('t1'), null, {changeSummary: 'Restored the questions and reworded the intro'});
  await fix(d1.id, as('t1'), null, {sources: [{title: 'Half a source', url: '', checked: ''}]});
  await denied(S.submitForReview(db, as('t1'), d1.id), 400);                                              // an incomplete source is refused
  await fix(d1.id, as('t1'), null, {sources: [{title: 'Bad link', url: 'javascript:alert(1)', checked: '2026-10-12'}]});
  await denied(S.submitForReview(db, as('t1'), d1.id), 400);                                              // sources must be https links
  await fix(d1.id, as('t1'), null, {sources: [{title: 'Bad date', url: 'https://example.org/x', checked: 'yesterday'}]});
  await denied(S.submitForReview(db, as('t1'), d1.id), 400);
  await fix(d1.id, as('t1'), b => { b.weeks[1].lab = 'Create the Course folder, add Week-1 to Week-4 and Projects, then back it up to a second drive.'; });
  await denied(S.submitForReview(db, as('t2'), d1.id), 403);
  await S.submitForReview(db, as('t1'), d1.id);
  await denied(S.submitForReview(db, as('t1'), d1.id), 409);
  await denied(fix(d1.id, as('t1'), null), 409);                                                          // no editing while under review
});

test('review: trainers cannot approve; a rejection returns the work with a note; the author cannot approve their own', async () => {
  for (const u of ['t1', 't2', 'l1', 'c1']) await denied(S.reviewVersion(db, as(u), d1.id, true), 403);
  await denied(S.reviewVersion(db, as('ah'), d1.id, false, 'no'), 400);                                   // a rejection needs a reason
  await S.reviewVersion(db, as('ah'), d1.id, false, 'Please add a worked backup example in week 2.');
  const back = await S.getVersion(db, as('t1'), d1.id);
  assert.equal(back.status, 'draft'); assert.match(back.review_note, /backup example/);
  await fix(d1.id, as('t1'), null); await S.submitForReview(db, as('t1'), d1.id);
  await assert.rejects(pg.query("UPDATE course_content_versions SET status='approved',reviewed_by=created_by WHERE id=$1", [d1.id]), /content_review_check/);   // the database enforces it too
  await S.reviewVersion(db, as('ah'), d1.id, true);
  const ok = await S.getVersion(db, as('t1'), d1.id);
  assert.deepEqual([ok.status, ok.reviewed_by], ['approved', 'ah']);
  await denied(S.reviewVersion(db, as('ah2'), d1.id, true), 409);                                         // already decided
});

test('publishing: only academic staff, only approved versions; the course gets live, approved content', async () => {
  for (const u of ['t1', 't2', 'l1']) await denied(S.publishVersion(db, as(u), d1.id), 403);
  const t = Date.UTC(2031, 0, 15, 6, 0);
  await S.publishVersion(db, as('ah'), d1.id, t);
  const live = await S.liveVersion(db, CB);
  assert.equal(live.version, 1); assert.equal(live.status, 'published');
  assert.deepEqual([live.body.status, live.body.version, live.body.reviewed], ['approved', '1.0', '2031-01-15']);
  assert.equal(live.review_due, t + S.REVIEW_INTERVAL_MS, 'the next review is scheduled a year out');
  assert.equal((await S.listStudioCourses(db, as('ah'))).find(c => c.id === CB).live_version, 1);
  await denied(S.publishVersion(db, as('ah'), d1.id, t), 409);                                            // already published
  assert.equal((await pg.query("SELECT count(*)::int n FROM course_content_versions WHERE status IN ('published','scheduled_review')")).rows[0].n, 1);
  await assert.rejects(pg.query("INSERT INTO course_content_versions(id,course_id,version,status,body,created_by,created,updated,reviewed_by,published_by,published_at) VALUES('y',$1,8,'published','{}','t1',1,1,'ah','ah',1)", [CB]), /one_live_version/);
});

let d2;
test('a second version starts from the live one; publishing it archives the first', async () => {
  d2 = await S.startDraft(db, as('t1'), CB, baseline);
  assert.equal(d2.version, 2);
  const v = await S.getVersion(db, as('t1'), d2.id);
  assert.equal(v.body.weeks[1].lab.startsWith('Create the Course folder'), true, 'copied from the LIVE version, not the baseline file');
  assert.equal(v.based_on !== null, true);
  await fix(d2.id, as('t1'), b => { b.oneLineOutcome = 'Use a computer confidently: manage files, stay safe online, and make a document and spreadsheet.'; });
  await S.submitForReview(db, as('t1'), d2.id); await S.reviewVersion(db, as('ah2'), d2.id, true);
  await denied(S.publishVersion(db, as('a1'), d2.id), 403);   // institute administrators no longer publish course content: the academic head does
  await S.publishVersion(db, as('ah'), d2.id);
  assert.equal((await S.liveVersion(db, CB)).version, 2);
  const versions = await S.listVersions(db, as('ah'), CB);
  assert.deepEqual(versions.map(v => [v.version, v.status]), [[2, 'published'], [1, 'archived']]);
});

test('rolling back: start a new draft from an older version and publish it through the same review', async () => {
  const v1 = (await S.listVersions(db, as('ah'), CB)).find(v => v.version === 1);
  const d3 = await S.startDraft(db, as('ah'), CB, baseline, v1.id);
  assert.equal(d3.version, 3);
  assert.equal((await S.getVersion(db, as('ah'), d3.id)).body.oneLineOutcome, baseline(CB).oneLineOutcome, 'the old text is back in the draft');
  await fix(d3.id, as('ah'), null, {changeSummary: 'Roll back to version 1 after feedback.'});
  await S.submitForReview(db, as('ah'), d3.id);
  await denied(S.reviewVersion(db, as('ah'), d3.id, true), 403);                                            // the author is an academic head: still cannot approve their own
  await S.reviewVersion(db, as('ah2'), d3.id, true); await S.publishVersion(db, as('ah'), d3.id);
  assert.equal((await S.liveVersion(db, CB)).version, 3);
  await denied(S.startDraft(db, as('ah'), CB, baseline, 'no-such-version'), 404);
});

test('periodic review: due versions are listed, flagged versions stay live', async () => {
  await denied(S.dueForReview(db, as('t1')), 403);
  assert.deepEqual(await S.dueForReview(db, as('ah'), Date.now()), [], 'nothing due yet');
  await pg.exec(`UPDATE course_content_versions SET review_due=1 WHERE course_id='${CB}' AND status='published'`);
  assert.deepEqual((await S.dueForReview(db, as('ah'))).map(x => [x.course_id, x.version]), [[CB, 3]]);
  await denied(S.flagForReview(db, as('t1'), CB), 403);
  await S.flagForReview(db, as('ah'), CB);
  const live = await S.liveVersion(db, CB);
  assert.deepEqual([live.version, live.status], [3, 'scheduled_review']);                                    // still live
  assert.equal((await S.flagForReview(db, as('ah'), CB)).already, true);                                    // flagging again is harmless
  await denied(S.flagForReview(db, as('ah'), 'dca'), 404);                                                  // a course with nothing live cannot be flagged
  const d4 = await S.startDraft(db, as('t1'), CB, baseline); await fix(d4.id, as('t1'), null);
  await S.submitForReview(db, as('t1'), d4.id); await S.reviewVersion(db, as('ah'), d4.id, true); await S.publishVersion(db, as('ah'), d4.id);
  assert.deepEqual((await S.listVersions(db, as('ah'), CB)).filter(v => v.version >= 3).map(v => [v.version, v.status]), [[4, 'published'], [3, 'archived']]);
});

test('discarding drafts and withdrawing live content', async () => {
  const dca = await S.startDraft(db, as('t2'), 'dca', baseline);
  await denied(S.archiveVersion(db, as('t1'), dca.id), 403);                                                 // not their course
  await S.archiveVersion(db, as('t2'), dca.id);                                                              // the author may discard
  assert.equal((await S.listVersions(db, as('ah'), 'dca'))[0].status, 'archived');
  const again = await S.startDraft(db, as('t2'), 'dca', baseline);                                           // a new draft is allowed once the old one is gone
  await denied(S.archiveVersion(db, as('t1'), again.id), 403);
  await S.archiveVersion(db, as('ah'), again.id);                                                            // academic staff can discard anyone's
  const live = await S.liveVersion(db, CB);
  await denied(S.archiveVersion(db, as('t1'), live.id, true), 403);                                          // trainers cannot withdraw live content
  await denied(S.archiveVersion(db, as('ah'), live.id), 409);                                                // needs confirmation
  await S.archiveVersion(db, as('ah'), live.id, true);
  assert.equal(await S.liveVersion(db, CB), null, 'the course falls back to its baseline');
  await denied(S.archiveVersion(db, as('ah'), live.id, true), 409);
});

test('lesson resources are validated: https links, videos need transcripts, files need an upload', () => {
  const base = structuredClone(baseline(CB)), check = r => { const b = structuredClone(base); b.lessons[0].resources = r; return cc.validateCourse(b, {id: CB, weeks: 6}); };
  assert.deepEqual(check([{type: 'link', title: 'Safe browsing guide', url: 'https://example.org/guide'}]), []);
  assert.deepEqual(check([{type: 'video', title: 'Backup walkthrough', url: 'https://example.org/v', transcript: 'First open the folder, then copy the files to a second drive and check that they open.'}]), []);
  assert.deepEqual(check([{type: 'file', title: 'Week 2 slides', fileId: 'abc'}]), []);
  assert.ok(check([{type: 'link', title: 'Bad', url: 'javascript:alert(1)'}]).some(e => /https/.test(e)));
  assert.ok(check([{type: 'link', title: 'Bad', url: 'http://example.org'}]).some(e => /https/.test(e)));
  assert.ok(check([{type: 'video', title: 'No transcript', url: 'https://example.org/v'}]).some(e => /transcript/.test(e)));
  assert.ok(check([{type: 'file', title: 'No file'}]).some(e => /uploaded file/.test(e)));
  assert.ok(check([{type: 'exe', title: 'Weird'}]).length > 0);
  assert.ok(check(Array.from({length: 11}, (_, i) => ({type: 'link', title: 'Link ' + i, url: 'https://example.org/' + i}))).some(e => /at most 10/.test(e)));
});

test('every step is audited', async () => {
  const actions = new Set((await pg.query('SELECT action FROM audit')).rows.map(r => r.action));
  for (const a of ['content-draft-start', 'content-submit-review', 'content-approve', 'content-reject', 'content-publish', 'content-flag-review', 'content-discard', 'content-withdraw']) assert.ok(actions.has(a), a);
});

test('version review controls match permission and ownership, without exposing mutable client authority', async () => {
  const draft = await S.startDraft(db, as('ah'), CB, baseline);
  await fix(draft.id, as('ah'));
  await S.submitForReview(db, as('ah'), draft.id);
  const own = await S.getVersion(db, as('ah'), draft.id);
  assert.equal(own.author, 'Name ah');
  assert.equal(own.canReview, false);
  assert.match(own.reviewRestriction, /authored this version/);
  const peer = await S.getVersion(db, as('ah2'), draft.id);
  assert.equal(peer.canReview, true);
  assert.equal(peer.reviewRestriction, null);
  const trainer = await S.getVersion(db, as('t1'), draft.id);
  assert.equal(trainer.canReview, false);
  assert.match(trainer.reviewRestriction, /authorised academic reviewer/);
  await denied(S.reviewVersion(db, as('ah'), draft.id, false, 'Please add better examples.'), 403);
  await S.reviewVersion(db, as('ah2'), draft.id, true, 'Ready for academic delivery.');
  const approved = await S.getVersion(db, as('ah'), draft.id);
  assert.equal(approved.canReview, false);
  assert.equal(approved.canPublish, true);
  assert.equal(approved.reviewer, 'Name ah2');
  assert.equal((await S.getVersion(db, as('t1'), draft.id)).canPublish, false);
  await S.archiveVersion(db, as('ah'), draft.id);
});

test('a publish that loses a race to a discard leaves the live version in place', async () => {
  const approved = async text => { const d = await S.startDraft(db, as('t1'), CB, baseline); await fix(d.id, as('t1'), b => { b.oneLineOutcome = text; }); await S.submitForReview(db, as('t1'), d.id); await S.reviewVersion(db, as('ah2'), d.id, true); return d; };
  const d3 = await approved('Use a computer confidently: manage files, stay safe online, and make a document and spreadsheet at work.');
  await S.publishVersion(db, as('ah'), d3.id);
  const liveBefore = (await S.liveVersion(db, CB)).version;
  const d4 = await approved('Use a computer confidently: manage files, stay safe online, and build a simple document and spreadsheet.');
  const racing = {...db, batch: async list => { await pg.query("UPDATE course_content_versions SET status='archived' WHERE id=$1", [d4.id]); return db.batch(list); }};   // the new version is discarded just before the write
  await denied(S.publishVersion(racing, as('ah'), d4.id), 409);
  assert.equal((await S.liveVersion(db, CB)).version, liveBefore, 'the course still has its live version');
});
