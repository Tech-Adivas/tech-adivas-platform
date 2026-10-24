import test from 'node:test';
import assert from 'node:assert/strict';
import {generateKeyPairSync} from 'node:crypto';
import {loadLib} from './load-ts.mjs';
import {newDb} from './pg-adapter.mjs';

// Live sessions option A: Meet link creation (stubbed Google), attendance on join, recording attached to the module as a Drive video behind enrolment and week release.
const load = await loadLib(['rbac', 'invalid', 'validate', 'learning', 'video', 'online', 'live-meet']);
const rbac = await load('rbac'), M = await load('live-meet'), O = await load('online'), V = await load('video');
const {db, pg} = await newDb();
const MIN = 60_000, H = 60 * MIN, DAY = 24 * H, WEEK = 7 * DAY, now = Date.UTC(2026, 9, 21, 6, 0, 0);
const users = {t1: 'trainer', t2: 'trainer', ah: 'academic_head', ah2: 'academic_head', c1: 'counsellor', l1: 'learner', l2: 'learner', l3: 'learner'};
for (const [id, role] of Object.entries(users)) await db.prepare('INSERT INTO students(id,name,email,phone,place,password_hash,salt,created,role,audience) VALUES(?,?,?,?,?,?,?,?,?,?)').bind(id, 'Name ' + id, id + '@x.in', '9000000000', 'Madurai', 'h', 's', now, role, 'college').run();
await pg.exec(`INSERT INTO courses(id,title,category,summary,duration,fee,weeks) VALUES ('gen','Generative AI','x','s','8w',0,8);
 INSERT INTO teaching(staff_id,course_id) VALUES ('t1','gen');
 INSERT INTO batches(id,code,course_id,mode,trainer_id,capacity,starts_on,status,created) VALUES ('b1','GAI-1','gen','online','t1',20,${now},'running',${now});
 INSERT INTO batch_members(batch_id,student_id,status,joined) VALUES ('b1','l1','active',${now}),('b1','l2','active',${now});
 INSERT INTO batch_sessions(id,batch_id,trainer_id,starts,ends,topic,status) VALUES ('s1','b1','t1',${now + H},${now + 2 * H},'Prompting','scheduled'),('s2','b1','t1',${now + 5 * H},${now + 6 * H},'Agents','scheduled'),('sc','b1','t1',${now + 9 * H},${now + 10 * H},'X','cancelled'),('old','b1','t1',${now - 3 * H},${now - 2 * H},'Old','held');`);
// l1 started 1 day ago (week 1 open), l2 enrolled but starts later (nothing open)
await pg.query('INSERT INTO enrolments(student_id,course_id,starts,active) VALUES ($1,$2,$3,1),($4,$2,$5,1)', ['l1', 'gen', now - DAY, 'l2', now + 3 * WEEK]);
const as = id => ({id, role: users[id]});
const denied = (p, status) => assert.rejects(p, e => e instanceof rbac.Denied && (status === undefined || e.status === status));
const invalid = (p, field) => assert.rejects(p, e => e.fields && (!field || field in e.fields));
const stub = M.stubClient();

test('config: no credentials means stub outside production and off in production; credentials come only from the environment', () => {
  assert.equal(M.config({}).mode, 'stub'); assert.equal(M.config({NODE_ENV: 'production'}).mode, 'off'); assert.equal(M.config({}).subject, 'admin@techadivas.com');
  assert.equal(M.config({NODE_ENV: 'production', LIVE_GOOGLE_SA_JSON: 'not json'}).mode, 'off');
  const {privateKey} = generateKeyPairSync('rsa', {modulusLength: 2048, privateKeyEncoding: {type: 'pkcs8', format: 'pem'}, publicKeyEncoding: {type: 'spki', format: 'pem'}});
  const c = M.config({NODE_ENV: 'production', LIVE_GOOGLE_SA_JSON: JSON.stringify({client_email: 'sa@p.iam.gserviceaccount.com', private_key: privateKey}), LIVE_GOOGLE_SUBJECT: 'Admin@TechAdivas.com'});
  assert.equal(c.mode, 'live'); assert.equal(c.subject, 'admin@techadivas.com');
  assert.throws(() => M.liveClient(M.config({NODE_ENV: 'production'})), e => e instanceof rbac.Denied && e.status === 503);
});

test('live client signs a delegated token, creates the event with a Meet request, and searches Drive', async () => {
  const {privateKey} = generateKeyPairSync('rsa', {modulusLength: 2048, privateKeyEncoding: {type: 'pkcs8', format: 'pem'}, publicKeyEncoding: {type: 'spki', format: 'pem'}});
  const calls = [];
  const f = async (url, init = {}) => { calls.push({url, init}); const res = j => ({ok: true, status: 200, json: async () => j, text: async () => ''});
    if (url.startsWith('https://oauth2')) return res({access_token: 'tok', expires_in: 3600});
    if (url.includes('/calendar/')) return res({id: 'evt1', hangoutLink: 'https://meet.google.com/abc-defg-hij'});
    return res({files: [{id: 'File123456', name: 'ADIVAS GAI-1 - Prompting (2026) - Recording', createdTime: '2026-10-21T08:00:00Z', mimeType: 'video/mp4'}]}); };
  const c = M.liveClient(M.config({LIVE_GOOGLE_SA_JSON: JSON.stringify({client_email: 'sa@p.iam.gserviceaccount.com', private_key: privateKey})}), f);
  const r = await c.createMeeting({summary: 'ADIVAS GAI-1 - Prompting', description: 'd', start: now, end: now + H, requestId: 'r1'});
  assert.deepEqual(r, {eventId: 'evt1', meetUrl: 'https://meet.google.com/abc-defg-hij', code: 'abc-defg-hij'});
  const tok = calls[0]; assert.match(tok.init.body, /grant_type=urn/); const claim = JSON.parse(Buffer.from(tok.init.body.split('assertion=')[1].split('.')[1], 'base64url'));
  assert.equal(claim.sub, 'admin@techadivas.com'); assert.match(claim.scope, /calendar\.events/); assert.match(claim.scope, /drive\.readonly/);
  const ev = calls[1]; assert.equal(ev.init.headers.Authorization, 'Bearer tok'); assert.match(ev.url, /conferenceDataVersion=1&sendUpdates=none/);
  assert.equal(JSON.parse(ev.init.body).conferenceData.createRequest.conferenceSolutionKey.type, 'hangoutsMeet'); assert.equal(JSON.parse(ev.init.body).attendees, undefined);
  const files = await c.findRecordings({namePrefix: "it's", after: now}); assert.equal(files[0].id, 'File123456'); assert.match(decodeURIComponent(calls.at(-1).url), /name contains 'it\\'s'/);
  assert.equal(calls.filter(x => x.url.startsWith('https://oauth2')).length, 1, 'token is reused');
  const bad = M.liveClient(M.config({LIVE_GOOGLE_SA_JSON: JSON.stringify({client_email: 'a', private_key: privateKey})}), async () => ({ok: false, status: 400, json: async () => ({}), text: async () => ''}));
  await denied(bad.createMeeting({summary: 's', description: '', start: 0, end: 1, requestId: 'x'}), 503);
});

test('Drive links and ids are parsed strictly', () => {
  const id = 'AbCdEfGhIjK_-123';
  for (const s of [id, `https://drive.google.com/file/d/${id}/view?usp=sharing`.split('?')[0], `https://drive.google.com/file/d/${id}/preview`, `https://drive.google.com/open?id=${id}`]) assert.equal(M.parseDriveId(s), id, s);
  for (const s of ['', 'short', `http://drive.google.com/file/d/${id}/view`, `https://evil.example/file/d/${id}/view`, `https://drive.google.com@evil.example/file/d/${id}/view`, `https://drive.google.com/file/d/${id}/view/../x`, null, 5]) assert.equal(M.parseDriveId(s), null, String(s));
});

test('scheduling: who may, one link per class unless replaced, cancelled and ended classes refused, audited', async () => {
  await denied(M.scheduleMeet(db, as('l1'), {sessionId: 's1'}, stub, now), 403);
  await denied(M.scheduleMeet(db, as('c1'), {sessionId: 's1'}, stub, now), 403);
  await denied(M.scheduleMeet(db, as('t2'), {sessionId: 's1'}, stub, now), 404);   // not the batch's trainer
  await denied(M.scheduleMeet(db, null, {sessionId: 's1'}, stub, now));
  await denied(M.scheduleMeet(db, as('t1'), {sessionId: 'sc'}, stub, now), 409);
  await denied(M.scheduleMeet(db, as('t1'), {sessionId: 'old'}, stub, now), 409);
  await invalid(M.scheduleMeet(db, as('t1'), {sessionId: 's1', week: 9}, stub, now), 'week');
  const r = await M.scheduleMeet(db, as('t1'), {sessionId: 's1', week: 1}, stub, now);
  assert.match(r.code, /^[a-z]{3}-[a-z]{4}-[a-z]{3}$/);
  const row = await db.prepare('SELECT * FROM batch_sessions WHERE id=?').bind('s1').first();
  assert.equal(row.meeting_url, 'https://meet.google.com/' + r.code); assert.equal(row.module_week, 1); assert.equal(row.meet_source, 'stub'); assert.equal(row.meet_created_by, 't1'); assert.ok(row.meet_event_id);
  await denied(M.scheduleMeet(db, as('t1'), {sessionId: 's1'}, stub, now + 1), 409);
  const r2 = await M.scheduleMeet(db, as('ah'), {sessionId: 's1', replace: true}, stub, now + 2); assert.notEqual(r2.code, r.code);
  assert.ok(await db.prepare("SELECT 1 AS ok FROM audit WHERE action='live-meet-create' AND resource=?").bind('s1').first());
});

test('join: opens through the existing window, records attendance (present, then late), never overwrites a trainer mark', async () => {
  await denied(O.joinSession(db, as('l1'), 's1', now), 409);                       // window not open yet
  const early = await O.joinSession(db, as('l1'), 's1', now + H - 10 * MIN);
  assert.match(early.url, /^https:\/\/meet\.google\.com\//); assert.equal(early.host, 'meet.google.com');
  assert.equal((await db.prepare("SELECT status,source,marked_by FROM attendance WHERE session_id='s1' AND student_id='l1'").first()).status, 'present');
  await pg.exec("UPDATE attendance SET status='excused',source='trainer' WHERE session_id='s1' AND student_id='l1'");
  await O.joinSession(db, as('l1'), 's1', now + H + MIN);
  assert.deepEqual({...await db.prepare("SELECT status,source FROM attendance WHERE session_id='s1' AND student_id='l1'").first()}, {status: 'excused', source: 'trainer'});
  await O.joinSession(db, as('l2'), 's1', now + H + 20 * MIN);
  assert.equal((await db.prepare("SELECT status FROM attendance WHERE session_id='s1' AND student_id='l2'").first()).status, 'late');
  await denied(O.joinSession(db, as('l3'), 's1', now + H), 404);                    // not in the batch
  await O.joinSession(db, as('t1'), 's1', now + H);                                 // trainer opening it records nothing
  assert.equal(Number((await db.prepare("SELECT COUNT(*) AS n FROM attendance WHERE session_id='s1'").first()).n), 2);
  // a hand-pasted link keeps the old behaviour: a click is only a hint
  await pg.exec("UPDATE batch_sessions SET meeting_url='https://zoom.us/j/1' WHERE id='s2'");
  await O.joinSession(db, as('l1'), 's2', now + 5 * H); assert.equal(await db.prepare("SELECT 1 AS ok FROM attendance WHERE session_id='s2'").first() ?? undefined, undefined);
  const j = await M.sessionJoins(db, as('t1'), 's1'); assert.equal(j.joins.length, 2); await denied(M.sessionJoins(db, as('l1'), 's1'), 403);
});

test('recording: candidates, attach as draft, review and publish by another person, then visible only to enrolled learners in a released week', async () => {
  await denied(M.recordingCandidates(db, as('l1'), 's1', stub), 403);
  await denied(M.recordingCandidates(db, as('t2'), 's1', stub), 404);
  const {files} = await M.recordingCandidates(db, as('t1'), 's1', stub); assert.equal(files.length, 1);
  await invalid(M.attachRecording(db, as('t1'), {sessionId: 's1', file: 'nope'}, stub, now), 'file');
  await invalid(M.attachRecording(db, as('t1'), {sessionId: 's1', file: 'AbCdEfGhIjKlMnOp'}, stub, now), 'file');   // not in Drive
  await denied(M.attachRecording(db, as('c1'), {sessionId: 's1', file: files[0].id}, stub, now), 403);
  const a = await M.attachRecording(db, as('t1'), {sessionId: 's1', file: files[0].id, title: 'Prompting live class'}, stub, now); assert.equal(a.week, 1);
  const row = await db.prepare('SELECT * FROM module_videos WHERE id=?').bind(a.id).first();
  assert.equal(row.source, 'drive'); assert.equal(row.status, 'draft'); assert.equal(row.session_id, 's1'); assert.equal(row.created_by, 't1');
  await denied(M.attachRecording(db, as('t1'), {sessionId: 's1', file: files[0].id}, stub, now), 409);
  assert.equal((await V.listForModule(db, as('l1'), 'gen', now)).total, 0, 'a draft is not shown');
  await V.submitForReview(db, as('t1'), a.id, now);
  await denied(V.publishVideo(db, as('t1'), a.id, now), 403);
  await V.publishVideo(db, as('ah'), a.id, now);
  const seen = await V.listForModule(db, as('l1'), 'gen', now);
  assert.equal(seen.total, 1); assert.equal(seen.weeks[0].videos[0].source, 'drive'); assert.equal(seen.weeks[0].videos[0].ref, files[0].id);
  await denied(V.listForModule(db, as('l3'), 'gen', now), 404);                    // not enrolled
  assert.equal((await V.listForModule(db, as('l2'), 'gen', now)).total, 0);         // enrolled, week not released
  assert.equal((await V.listForModule(db, as('l1'), 'gen', now - 2 * DAY)).total, 0);
  assert.ok(await db.prepare("SELECT 1 AS ok FROM audit WHERE action='live-recording-attach'").first());
  // the database refuses a malformed Drive id and publishing without a different reviewer
  await assert.rejects(pg.query("INSERT INTO module_videos(id,course_id,week,title,source,source_ref,created_by,created,updated) VALUES ('bad','gen',2,'t','drive','x y','t1',1,1)"));
});

test('remove: clears the link and the event', async () => {
  await M.scheduleMeet(db, as('t1'), {sessionId: 's2', week: 2, replace: true}, stub, now);
  await denied(M.removeMeet(db, as('t2'), 's2', stub), 404);
  await M.removeMeet(db, as('t1'), 's2', stub);
  const row = await db.prepare('SELECT meeting_url,meet_event_id FROM batch_sessions WHERE id=?').bind('s2').first(); assert.equal(row.meeting_url, null); assert.equal(row.meet_event_id, null);
  await denied(M.removeMeet(db, as('t1'), 's2', stub), 409);
});
