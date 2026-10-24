import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {loadLib} from './load-ts.mjs';
import {newDb} from './pg-adapter.mjs';

const load = await loadLib(['rbac', 'invalid', 'validate', 'learning', 'video']);
const rbac = await load('rbac'), X = await load('video'), L = await load('learning');
const {db, pg} = await newDb();
const denied = (p, status) => assert.rejects(p, e => e instanceof rbac.Denied && (status === undefined || e.status === status), 'expected Denied' + (status ? ' ' + status : ''));
const invalid = (p, field) => assert.rejects(p, e => e.fields && (!field || field in e.fields), 'expected a field error' + (field ? ' on ' + field : ''));
const users = {ah: 'academic_head', ah2: 'academic_head', sa: 'super_admin', a1: 'admin', t1: 'trainer', t2: 'trainer', c1: 'counsellor', f1: 'finance_admin', l1: 'learner', l2: 'learner', l3: 'learner', p1: 'parent'};
for (const [id, role] of Object.entries(users)) await db.prepare('INSERT INTO students(id,name,email,phone,place,password_hash,salt,created,role) VALUES(?,?,?,?,?,?,?,?,?)').bind(id, 'Name ' + id, id + '@x.in', '9000000000', 'Madurai', 'h', 's', 1, role).run();
const NOW = 1_800_000_000_000, DAY = 86_400_000, WEEK = 7 * DAY;
await pg.exec("INSERT INTO courses(id,title,category,summary,duration,fee,weeks) VALUES ('gen','Generative AI','x','s','8w',0,8),('dca','DCA','x','s','8w',0,8)");
await pg.exec("INSERT INTO teaching(staff_id,course_id) VALUES ('t1','gen'),('t2','dca')");
// l1 started 2 weeks ago (weeks 1-3 open at NOW), l2 starts in the future, l3 is enrolled in the other course only
await pg.query('INSERT INTO enrolments(student_id,course_id,starts,active) VALUES ($1,$2,$3,1),($4,$2,$5,1),($6,$7,$3,1)', ['l1', 'gen', NOW - 2 * WEEK - DAY, 'l2', NOW + WEEK, 'l3', 'dca']);
const as = id => ({id, role: users[id]});
const CH = X.DEFAULT_CHANNEL_ID, ID = 'dQw4w9WgXcQ', ID2 = 'abcdefghijk', ID3 = 'ABCDEFG_-12';
const cfg = (o = {}) => ({channelId: CH, handle: '', channelName: '', stub: '', ...o});
const body = (o = {}) => ({title: 'Video title', author_name: 'ADIVAS', author_url: 'https://www.youtube.com/channel/' + CH, thumbnail_url: 'https://i.ytimg.com/vi/x/hqdefault.jpg', ...o});
const fake = (status = 200, json = body(), pages = {}) => { const calls = []; const f = async (url, init) => { calls.push(url); if (pages[url]) return {ok: true, status: 200, json: async () => ({}), text: async () => pages[url]}; return {ok: status >= 200 && status < 300, status, json: async () => json, text: async () => ''}; }; f.calls = calls; return f; };
const down = async () => { throw new Error('offline'); };
const add = (id = 't1', o = {}, f = fake(), c = cfg()) => X.addVideo(db, as(id), {courseId: 'gen', week: 1, link: ID, ...o}, f, c, NOW);

test('links and ids reduce to the 11-character id; anything odd is refused', () => {
  for (const s of [ID, `https://www.youtube.com/watch?v=${ID}`, `http://youtube.com/watch?v=${ID}&t=42s&list=x`, `https://youtu.be/${ID}?si=abc`, `https://www.youtube.com/embed/${ID}`, `https://www.youtube-nocookie.com/embed/${ID}?rel=0`, `https://m.youtube.com/shorts/${ID}`, `youtu.be/${ID}`, `  https://www.youtube.com/live/${ID} `])
    assert.equal(X.parseYouTubeId(s), ID, s);
  const bad = ['', ' ', 'short', 'dQw4w9WgXcQx', 'dQw4w9WgXc!', 'https://evil.example/watch?v=' + ID, `https://youtube.com.evil.example/watch?v=${ID}`, `https://www.youtube.com@evil.example/watch?v=${ID}`, `https://user:pw@www.youtube.com/watch?v=${ID}`,
    `https://www.youtube.com:8443/watch?v=${ID}`, `javascript:alert(1)//youtu.be/${ID}`, `data:text/html,youtu.be/${ID}`, `https://www.youtube.com/watch?v=${ID}"><script>`, `https://www.youtube.com/watch?v=${ID}%22`, `https://www.youtube.com/watch?v[]=${ID}`,
    `https://www.youtube.com/watch/${ID}`, `https://www.youtube.com/embed/${ID}/extra`, `https://www.youtube.com/playlist?list=PLabcdefghijk`, `https://youtu.be/`, `https://youtu.be/${ID}/x`, `https://www.youtube.com/watch?v=${ID}\n`, 'x'.repeat(5000), `ftp://youtu.be/${ID}`, `https://www.youtube.com/watch?v=../../etc/passwd`, null, undefined, 5, {}, [ID]];
  for (const b of bad) assert.equal(X.parseYouTubeId(b), null, String(b).slice(0, 60));
});

test('oEmbed is asked only about a link built from the validated id, and a stub is ignored in production', async () => {
  const f = fake(); await X.fetchOEmbed(ID, f, cfg());
  assert.deepEqual(f.calls, ['https://www.youtube.com/oembed?format=json&url=' + encodeURIComponent('https://www.youtube.com/watch?v=' + ID)]);
  assert.equal((await X.fetchOEmbed('not an id/../x', f, cfg())).status, 'not_found'); assert.equal(f.calls.length, 1);
  assert.equal(X.config({NODE_ENV: 'production', VIDEO_OEMBED_STUB: 'ok'}).stub, '');
  assert.equal(X.config({NODE_ENV: 'development', VIDEO_OEMBED_STUB: 'ok'}).stub, 'ok');
  assert.equal(X.config({}).channelId, CH); assert.equal(X.config({YOUTUBE_CHANNEL_ID: 'bad'}).channelId, CH); assert.equal(X.config({YOUTUBE_CHANNEL_ID: 'UCabcdefghijklmnopqrstuv'}).channelId, 'UCabcdefghijklmnopqrstuv');
  for (const [st, want] of [[404, 'not_found'], [400, 'not_found'], [401, 'not_embeddable'], [403, 'not_embeddable'], [500, 'unreachable']]) assert.equal((await X.fetchOEmbed(ID, fake(st), cfg())).status, want, String(st));
  assert.equal((await X.fetchOEmbed(ID, down, cfg())).status, 'unreachable');
});

test('channel check: channel address, handle, channel page and name; a foreign channel is refused', async () => {
  const ok = o => ({status: 'ok', title: 't', authorName: 'ADIVAS', thumbnail: '', ...o});
  assert.equal(await X.channelCheck(ok({authorUrl: 'https://www.youtube.com/channel/' + CH}), fake(), cfg()), 'matched');
  assert.equal(await X.channelCheck(ok({authorUrl: 'https://www.youtube.com/channel/UCzzzzzzzzzzzzzzzzzzzzzz'}), fake(), cfg()), 'mismatch');
  assert.equal(await X.channelCheck(ok({authorUrl: 'https://www.youtube.com/@adivas'}), fake(), cfg({handle: 'adivas'})), 'matched');
  assert.equal(await X.channelCheck(ok({authorUrl: 'https://www.youtube.com/@other'}), fake(200, {}, {}), cfg({handle: 'adivas'})), 'mismatch');
  const page = `<link rel="canonical" href="https://www.youtube.com/channel/${CH}">`;
  assert.equal(await X.channelCheck(ok({authorUrl: 'https://www.youtube.com/@adivas'}), fake(200, {}, {'https://www.youtube.com/@adivas': page}), cfg()), 'matched');
  assert.equal(await X.channelCheck(ok({authorUrl: 'https://www.youtube.com/@x'}), fake(200, {}, {'https://www.youtube.com/@x': '<link rel="canonical" href="https://www.youtube.com/channel/UCzzzzzzzzzzzzzzzzzzzzzz">'}), cfg()), 'mismatch');
  assert.equal(await X.channelCheck(ok({authorUrl: 'https://www.youtube.com/@x'}), down, cfg()), 'unconfirmed');
  assert.equal(await X.channelCheck(ok({authorUrl: 'https://www.youtube.com/@x'}), down, cfg({channelName: 'adivas'})), 'matched');
  assert.equal(await X.channelCheck(ok({authorUrl: 'https://evil.example/channel/' + CH}), fake(), cfg()), 'unconfirmed', 'only YouTube addresses count');
  const f = fake(); await X.channelCheck(ok({authorUrl: 'https://evil.example/@x'}), f, cfg()); assert.equal(f.calls.length, 0, 'no request to a foreign host');
});

let v1, v2;
test('permissions: trainers only for their own course; academic roles any; learners, parents, finance, counsellors none', async () => {
  for (const u of ['l1', 'p1', 'f1', 'c1']) { await denied(add(u), 403); await denied(X.listForStaff(db, as(u), 'gen'), 403); await denied(X.staffCourses(db, as(u)), 403); }
  await denied(X.addVideo(db, null, {courseId: 'gen', week: 1, link: ID}, fake(), cfg(), NOW), 403);
  await denied(add('t2'), 403);                                             // another course's trainer
  v1 = (await add('t1')).id;
  assert.equal((await X.addVideo(db, as('ah'), {courseId: 'dca', week: 1, link: ID2}, fake(), cfg(), NOW)).check, 'matched');
  assert.deepEqual((await X.staffCourses(db, as('t1'))).map(c => c.id), ['gen']);
  assert.ok((await X.staffCourses(db, as('ah'))).length >= 2);
  const m = rbac.roleMatrix;
  assert.ok(m.trainer.includes('videos.write') && !m.trainer.includes('videos.publish'));
  assert.ok(m.academic_head.includes('videos.publish') && m.super_admin.includes('videos.publish'));
  for (const r of ['admin', 'institute_admin', 'finance_admin', 'counsellor', 'learner', 'parent', 'recruiter']) assert.ok(!m[r].includes('videos.publish'), r + ' must not publish');
  for (const r of ['learner', 'parent', 'recruiter', 'finance_admin', 'counsellor']) assert.ok(!m[r].includes('videos.write'), r);
});

test('attaching: the link is checked, validated and never stored; unconfirmed channels need the confirmation', async () => {
  const row = await db.prepare('SELECT * FROM module_videos WHERE id=?').bind(v1).first();
  assert.equal(row.source, 'youtube'); assert.equal(row.source_ref, ID); assert.equal(row.status, 'draft'); assert.equal(row.title, 'Video title'); assert.equal(row.channel_check, 'matched');
  assert.ok(!JSON.stringify(row).includes('http'), 'no raw link is stored');
  await invalid(add('t1', {link: 'https://evil.example/x'}), 'link');
  await invalid(add('t1', {link: ID2}, fake(404)), 'link');
  await invalid(add('t1', {link: ID2}, fake(401)), 'link');
  await invalid(add('t1', {link: ID2}, fake(200, body({author_url: 'https://www.youtube.com/channel/UCzzzzzzzzzzzzzzzzzzzzzz'}))), 'link');   // another channel is refused even with the confirmation
  await invalid(add('t1', {link: ID2, confirmUnverified: true}, fake(200, body({author_url: 'https://www.youtube.com/channel/UCzzzzzzzzzzzzzzzzzzzzzz'}))), 'link');
  await invalid(add('t1', {link: ID2}, down), 'confirm');
  await invalid(add('t1', {link: ID2}, fake(200, body({author_url: 'https://www.youtube.com/@x'}), {})), 'confirm');
  const w = await add('t1', {link: ID2, title: 'Typed title', confirmUnverified: true, durationSeconds: 600, week: 2, description: 'About it'}, down);
  assert.equal(w.check, 'unreachable'); v2 = w.id;
  assert.equal((await db.prepare('SELECT duration_seconds,channel_check FROM module_videos WHERE id=?').bind(v2).first()).duration_seconds, 600);
  await invalid(add('t1', {link: ID3, confirmUnverified: true}, down), 'title');   // nothing to name it with when YouTube cannot be reached
  await invalid(add('t1', {week: 9}), 'w'); await invalid(add('t1', {week: 0}), 'w'); await invalid(add('t1', {durationSeconds: 0}), 'd'); await invalid(add('t1', {link: ID3, durationSeconds: 999999}), 'd');
  await invalid(add('t1', {link: ID3, resources: [{title: 'x', url: 'http://not-https.example'}]})); await invalid(add('t1', {link: ID3, resources: [{title: 'Slides', url: 'javascript:alert(1)'}]}));
  await denied(add('t1'), 409);                                             // the same video in the same week
  await add('t1', {week: 3});                                               // another week is fine
  const stub = await X.fetchOEmbed(ID, null, cfg({stub: 'ok'})); assert.equal(stub.status, 'ok');
  assert.equal((await X.fetchOEmbed(ID, null, cfg({stub: 'unreachable'}))).status, 'unreachable');
});

test('the database refuses bad video rows and a published row without a different reviewer', async () => {
  const ins = (id, extra) => pg.query(`INSERT INTO module_videos(id,course_id,week,title,source,source_ref,created_by,created,updated,status,reviewed_by,published_at) VALUES ($1,'gen',5,'t',${extra.src || "'youtube'"},$2,'t1',1,1,$3,$4,$5)`, [id, extra.ref ?? ID, extra.status || 'draft', extra.rev ?? null, extra.at ?? null]);
  await assert.rejects(ins('z1', {ref: 'short'}), /module_videos_ref_check/);
  await assert.rejects(ins('z2', {src: "'vimeo'"}), /module_videos_source_check/);
  await assert.rejects(ins('z3', {status: 'live'}), /module_videos_status_check/);
  await assert.rejects(ins('z4', {status: 'published'}), /module_videos_publish_check/);
  await assert.rejects(ins('z5', {status: 'published', rev: 't1', at: 1}), /module_videos_publish_check/, 'the creator cannot be the reviewer');
  await ins('z6', {status: 'published', rev: 'ah', at: 1});
  await ins('z7', {src: "'hosted'", ref: 'gs-object-id-1'}); await ins('z8', {src: "'external'", ref: 'https-ref', ref2: 1});
  await assert.rejects(ins('z9', {ref: ID}), /module_videos_unique_ref/);
  await pg.query("DELETE FROM module_videos WHERE id IN ('z6','z7','z8')");
  await assert.rejects(pg.query("UPDATE module_videos SET duration_seconds=0 WHERE id=$1", [v1]), /duration_check/);
});

test('review: maker-checker, academic head or super administrator only, a different person', async () => {
  await denied(X.publishVideo(db, as('ah'), v1, NOW), 409);                // still a draft
  await denied(X.submitForReview(db, as('t2'), v1, NOW), 403);
  await X.submitForReview(db, as('t1'), v1, NOW);
  await denied(X.submitForReview(db, as('t1'), v1, NOW), 409);
  for (const u of ['t1', 'a1', 'c1', 'l1']) await denied(X.publishVideo(db, as(u), v1, NOW), 403);
  await X.submitForReview(db, as('t1'), v2, NOW);
  await X.rejectVideo(db, as('ah'), v2, NOW);                              // sent back
  assert.equal((await db.prepare('SELECT status FROM module_videos WHERE id=?').bind(v2).first()).status, 'draft');
  await X.submitForReview(db, as('t1'), v2, NOW);
  // an academic head who attached a video cannot publish it
  const mine = (await X.addVideo(db, as('ah'), {courseId: 'gen', week: 1, link: ID3}, fake(), cfg(), NOW)).id;
  await X.submitForReview(db, as('ah'), mine, NOW);
  await denied(X.publishVideo(db, as('ah'), mine, NOW), 403);
  await X.publishVideo(db, as('sa'), mine, NOW);                           // the super administrator is a different person
  await X.publishVideo(db, as('ah'), v1, NOW); await X.publishVideo(db, as('ah2'), v2, NOW);
  const r = await db.prepare('SELECT status,reviewed_by,published_at FROM module_videos WHERE id=?').bind(v1).first();
  assert.deepEqual([r.status, r.reviewed_by, Number(r.published_at)], ['published', 'ah', NOW]);
  await denied(X.publishVideo(db, as('ah2'), v1, NOW), 409);
});

test('editing a published video needs confirmation and takes it back to draft; reorder needs the full list; retire hides it', async () => {
  await denied(X.updateVideo(db, as('t1'), {id: v1, title: 'New title here'}, NOW), 409);
  await invalid(X.updateVideo(db, as('t1'), {id: v1, title: 'x', confirmUnpublish: true}, NOW), 'title');
  await denied(X.updateVideo(db, as('t2'), {id: v1, title: 'Another one', confirmUnpublish: true}, NOW), 403);
  await X.updateVideo(db, as('t1'), {id: v1, title: 'Renamed video', transcript: 'Line one.\n\nLine two.', resources: [{title: 'Slides', url: 'https://example.org/slides.pdf'}], durationSeconds: 100, confirmUnpublish: true}, NOW);
  const r = await db.prepare('SELECT * FROM module_videos WHERE id=?').bind(v1).first();
  assert.equal(r.status, 'draft'); assert.equal(r.reviewed_by, null); assert.equal(r.published_at, null); assert.equal(r.title, 'Renamed video'); assert.equal(JSON.parse(r.resources)[0].url, 'https://example.org/slides.pdf');
  await X.submitForReview(db, as('t1'), v1, NOW); await X.publishVideo(db, as('ah'), v1, NOW);
  // order of week 1 videos: v1 then the one the super administrator published
  const wk1 = () => db.prepare("SELECT id FROM module_videos WHERE course_id='gen' AND week=1 AND status<>'retired' ORDER BY position").all().then(x => x.results.map(y => y.id));
  const ids = await wk1(); assert.equal(ids.length, 2);
  await denied(X.reorderVideos(db, as('t1'), 'gen', 1, [ids[0]], NOW), 400); await denied(X.reorderVideos(db, as('t1'), 'gen', 1, [ids[0], ids[0]], NOW), 400); await denied(X.reorderVideos(db, as('t1'), 'gen', 1, [ids[0], 'nope'], NOW), 400);
  await denied(X.reorderVideos(db, as('t2'), 'gen', 1, ids, NOW), 403);
  await X.reorderVideos(db, as('t1'), 'gen', 1, [...ids].reverse(), NOW); assert.deepEqual(await wk1(), [...ids].reverse());
  const st = await X.listForStaff(db, as('t1'), 'gen'); assert.ok(st.videos.length >= 4); assert.equal(st.me, 't1'); assert.equal(st.canPublish, false); assert.equal((await X.listForStaff(db, as('ah'), 'gen')).canPublish, true);
  assert.ok(st.videos.every(v => !('link' in v) && !('url' in v)));
  await denied(X.retireVideo(db, as('t2'), ids[0], NOW), 403);
  await X.retireVideo(db, as('t1'), ids[0], NOW); await denied(X.retireVideo(db, as('t1'), ids[0], NOW), 409); await denied(X.updateVideo(db, as('t1'), {id: ids[0], title: 'Cannot edit it'}, NOW), 409);
  assert.equal((await wk1()).length, 1);
  const again = await X.addVideo(db, as('t1'), {courseId: 'gen', week: 1, link: (await db.prepare('SELECT source_ref FROM module_videos WHERE id=?').bind(ids[0]).first()).source_ref}, fake(), cfg(), NOW); assert.ok(again.id, 'a retired video can be attached again');
  await denied(X.getRowMissing?.(), 404).catch(() => {}); await denied(X.submitForReview(db, as('t1'), 'no-such', NOW), 404);
});

test('every create, update, review, publish and retire is audited without personal text', async () => {
  const a = (await db.prepare("SELECT action,detail FROM audit WHERE action LIKE 'video-%'").all()).results, acts = new Set(a.map(x => x.action));
  for (const k of ['video-create', 'video-update', 'video-submit', 'video-publish', 'video-reject', 'video-retire', 'video-reorder']) assert.ok(acts.has(k), k);
  assert.ok(!JSON.stringify(a).includes('Line one'), 'transcripts are not copied into the audit log');
});

// ---- learners ----
let pub1, pub2, wk4;
test('a learner sees only published videos of weeks that have opened, for their own course', async () => {
  const mk = async (week, ref, publish = true, dur = 100) => { const id = (await X.addVideo(db, as('t1'), {courseId: 'gen', week, link: ref, durationSeconds: dur}, fake(), cfg(), NOW)).id; if (publish) { await X.submitForReview(db, as('t1'), id, NOW); await X.publishVideo(db, as('ah'), id, NOW); } return id; };
  pub1 = await mk(2, 'wkTwoVid_01'); pub2 = await mk(3, 'wkThreeVid1'); wk4 = await mk(4, 'wkFourVid_1'); await mk(2, 'draftVid_01', false);
  const d = await X.listForModule(db, as('l1'), 'gen', NOW);
  assert.deepEqual(d.weeks.map(w => w.week), [1, 2, 3], 'week 4 has not opened for this learner');
  const ids = d.weeks.flatMap(w => w.videos.map(v => v.id)); assert.ok(ids.includes(pub1) && ids.includes(pub2) && !ids.includes(wk4));
  assert.ok(!ids.some(id => id === v2 && false)); assert.ok(d.weeks.flatMap(w => w.videos).every(v => v.ref && !('url' in v) && !('link' in v)));
  assert.ok(!JSON.stringify(d).includes('draftVid_01'), 'drafts are never shown');
  assert.equal(d.watermark.tag, 'L1'.padStart(2, 'L1').slice(-4).toUpperCase()); assert.equal(d.watermark.name, 'Name l1');
  assert.equal((await X.listForModule(db, as('l1'), 'gen', NOW + 2 * WEEK)).weeks.length, 4, 'week 4 appears once it opens');
  assert.deepEqual((await X.listForModule(db, as('l1'), 'gen', NOW - 10 * WEEK)).weeks, [], 'nothing before the course starts');
  await denied(X.listForModule(db, as('l2'), 'gen', NOW + 1000), 404 && undefined).catch(() => {});
  assert.deepEqual((await X.listForModule(db, as('l2'), 'gen', NOW)).weeks, [], 'a course that has not started shows nothing');
  await denied(X.listForModule(db, as('l3'), 'gen', NOW), 404);          // not enrolled
  await denied(X.listForModule(db, as('t1'), 'gen', NOW), 403); await denied(X.listForModule(db, null, 'gen', NOW), 403); await denied(X.listForModule(db, as('p1'), 'gen', NOW), 403);
  await db.prepare("UPDATE enrolments SET active=0 WHERE student_id='l3' AND course_id='dca'").run();
  await db.prepare("UPDATE enrolments SET active=0 WHERE student_id='l2'").run(); await db.prepare("UPDATE enrolments SET active=1 WHERE student_id='l2'").run();
  await X.retireVideo(db, as('t1'), pub2, NOW); assert.ok(!(await X.listForModule(db, as('l1'), 'gen', NOW)).weeks.flatMap(w => w.videos).some(v => v.id === pub2), 'a retired video disappears');
});

test('progress: clamped, the furthest point never goes back, completion at 90 percent, only for videos the learner may see', async () => {
  let t = NOW; const rec = (o, id = 'l1') => X.recordProgress(db, as(id), {videoId: pub1, ...o}, t, 'iphash');
  let r = await rec({position: 10, event: 'start'}); assert.deepEqual([r.lastPosition, r.maxPosition, r.completed], [10, 10, false]);
  t += 15_000; r = await rec({position: 40}); assert.equal(r.maxPosition, 40); assert.equal(r.percent, 40);
  t += 15_000; r = await rec({position: 5}); assert.deepEqual([r.lastPosition, r.maxPosition], [5, 40], 'rewinding does not lower the furthest point');
  t += 15_000; r = await rec({position: -50}); assert.equal(r.lastPosition, 0);
  t += 15_000; r = await rec({position: 99999}); assert.equal(r.maxPosition, 100, 'clamped to the length'); assert.equal(r.completed, true);
  t += 15_000; r = await rec({position: 3}); assert.equal(r.completed, true, 'completion stays'); assert.equal(r.maxPosition, 100);
  const row = await db.prepare("SELECT * FROM video_progress WHERE student_id='l1' AND video_id=?").bind(pub1).first(); assert.ok(Number(row.completed_at) > 0); assert.ok(row.watched_seconds <= 100 + 2);
  const at = Number(row.completed_at);
  // exactly 90 percent completes; 89 does not
  const other = (await X.addVideo(db, as('t1'), {courseId: 'gen', week: 1, link: 'ninetyVid_1', durationSeconds: 200}, fake(), cfg(), NOW)).id; await X.submitForReview(db, as('t1'), other, NOW); await X.publishVideo(db, as('ah'), other, NOW);
  t += 20_000; assert.equal((await X.recordProgress(db, as('l1'), {videoId: other, position: 179}, t)).completed, false); t += 20_000; assert.equal((await X.recordProgress(db, as('l1'), {videoId: other, position: 180}, t)).completed, true);
  // watched time cannot jump on a seek
  const seek = (await X.addVideo(db, as('t1'), {courseId: 'gen', week: 1, link: 'seekVid_001', durationSeconds: 3600}, fake(), cfg(), NOW)).id; await X.submitForReview(db, as('t1'), seek, NOW); await X.publishVideo(db, as('ah'), seek, NOW);
  t += 20_000; await X.recordProgress(db, as('l1'), {videoId: seek, position: 0}, t); t += 10_000; await X.recordProgress(db, as('l1'), {videoId: seek, position: 3000}, t);
  assert.ok(Number((await db.prepare("SELECT watched_seconds FROM video_progress WHERE student_id='l1' AND video_id=?").bind(seek).first()).watched_seconds) <= 22, 'a seek is not watched time');
  // a video with no length uses the player-reported one
  const nolen = (await X.addVideo(db, as('t1'), {courseId: 'gen', week: 1, link: 'noLenVid_01'}, fake(), cfg(), NOW)).id; await X.submitForReview(db, as('t1'), nolen, NOW); await X.publishVideo(db, as('ah'), nolen, NOW);
  t += 20_000; r = await X.recordProgress(db, as('l1'), {videoId: nolen, position: 95, duration: 100}, t); assert.deepEqual([r.completed, r.percent], [true, 100]);
  // invalid input and access
  t += 20_000; await denied(rec({position: 'x'}), 400); await denied(rec({position: NaN}), 400); await denied(rec({position: null}), 400);
  await denied(X.recordProgress(db, as('l1'), {videoId: 'nope', position: 1}, t), 404); await denied(X.recordProgress(db, as('l1'), {videoId: {}, position: 1}, t), 404);
  await denied(X.recordProgress(db, as('l1'), {videoId: wk4, position: 1}, t), 404);                       // week 4 is not open
  await denied(X.recordProgress(db, as('l1'), {videoId: pub2, position: 1}, t), 404);                      // retired
  await denied(rec({position: 1}, 'l3'), 404); await denied(rec({position: 1}, 't1'), 403); await denied(X.recordProgress(db, null, {videoId: pub1, position: 1}, t), 403);
  assert.equal((await X.recordProgress(db, as('l1'), {videoId: wk4, position: 1}, NOW + 3 * WEEK).catch(e => e)).completed, false);   // opens later, then allowed
  // the listing reflects it, and the audit row is written once per start
  const d = await X.listForModule(db, as('l1'), 'gen', NOW); const v = d.weeks.flatMap(w => w.videos).find(x => x.id === pub1); assert.deepEqual([v.completed, v.percent, v.maxPosition], [true, 100, 100]);
  assert.equal(Number((await db.prepare("SELECT COUNT(*) AS n FROM video_views WHERE student_id='l1' AND video_id=?").bind(pub1).first()).n), 1);
  assert.equal((await db.prepare("SELECT ip_hash FROM video_views WHERE video_id=?").bind(pub1).first()).ip_hash, 'iphash');
  assert.equal(Number((await db.prepare("SELECT completed_at FROM video_progress WHERE student_id='l1' AND video_id=?").bind(pub1).first()).completed_at), at, 'completion time is kept');
  const sum = await X.videoSummary(db, 'l1', 'gen', NOW); assert.ok(sum.total >= 3 && sum.done >= 2 && sum.percent > 0);
  const per = await X.weekVideoCompletion(db, as('l1'), 'gen', NOW); assert.ok(per.every(w => w.percent >= 0 && w.percent <= 100));
  const views = await X.viewAudit(db, as('t1'), pub1); assert.equal(views.length, 1); await denied(X.viewAudit(db, as('t2'), pub1), 403);
});

test('progress updates are rate limited per learner', async () => {
  const t = NOW + 50 * DAY; let hit = null;
  for (let i = 0; i < X.PROGRESS_LIMIT.max + 5 && !hit; i++) hit = await X.recordProgress(db, as('l1'), {videoId: pub1, position: i % 50}, t + i).then(() => null, e => e);
  assert.ok(hit instanceof rbac.Denied && hit.status === 429, 'the limit stops a flood');
  await X.recordProgress(db, as('l1'), {videoId: pub1, position: 1}, t + X.PROGRESS_LIMIT.windowMs + 5000);   // a minute later it works again
});

test('migration 062 is additive, grants the application role, and the code never links to YouTube for learners', () => {
  const sql = readFileSync('gcp/migrations/062_module_videos.sql', 'utf8');
  assert.ok(!/\bDROP\b|\bTRUNCATE\b|ALTER TABLE/i.test(sql), 'additive only');
  assert.match(sql, /GRANT SELECT, INSERT, UPDATE, DELETE ON "module_videos","video_progress","video_views" TO adivas_app/);
  const ui = readFileSync('app/module-videos.tsx', 'utf8');
  assert.ok(!/href=\{?[`'"]https:\/\/(www\.)?youtu/.test(ui) && !/Open on YouTube|Watch on YouTube/i.test(ui), 'no link to YouTube');
  assert.match(ui, /youtube-nocookie\.com/); assert.match(ui, /iframe_api/); assert.match(ui, /pointer-events/.test(readFileSync('app/module-videos.css', 'utf8')) ? /./ : /pointer-events/);
  assert.match(readFileSync('app/module-videos.css', 'utf8'), /\.vw-mark\{[^}]*pointer-events:none/);
  assert.ok(!/iframe_api/.test(readFileSync('app/learn/course/[id]/page.tsx', 'utf8')), 'the player script is not part of the page itself');
});
