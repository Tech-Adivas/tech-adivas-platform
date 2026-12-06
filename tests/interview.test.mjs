import test from 'node:test';
import assert from 'node:assert/strict';
import {loadLib} from './load-ts.mjs';
import {newDb} from './pg-adapter.mjs';

const load = await loadLib(['rbac', 'mailer', 'notifications', 'grading', 'course-content', 'course-content-server', 'quiz', 'ops', 'learning', 'tutor', 'interview']);
const rbac = await load('rbac'), I = await load('interview'), srv = await load('course-content-server');
const {db, pg} = await newDb();
const denied = (p, status) => assert.rejects(p, e => e instanceof rbac.Denied && (status === undefined || e.status === status));
const users = {l1: ['learner', 'college'], l2: ['learner', 'college'], l3: ['learner', 'college'], ls: ['learner', 'school'], t1: ['trainer', 'college'], ah: ['academic_head', 'college']};
for (const [id, [role, aud]] of Object.entries(users)) await db.prepare('INSERT INTO students(id,name,email,phone,place,password_hash,salt,created,role,audience) VALUES(?,?,?,?,?,?,?,?,?,?)').bind(id, 'Secret Name ' + id, id + '@private.test', '9' + id.length, 'p', 'h', 's', 1, role, aud).run();
await pg.exec("INSERT INTO courses(id,title,category,summary,duration,fee,weeks) VALUES ('computer-basics','Computer Basics','x','s','6w',0,6),('dca','DCA','x','s','24w',0,24)");
const now = Date.now();
await pg.exec(`INSERT INTO enrolments(student_id,course_id,starts,active) VALUES ('l1','computer-basics',${now - 10 * 86400000},1),('l2','computer-basics',${now - 10 * 86400000},1),('ls','computer-basics',${now},1),('l3','dca',${now},1)`);
const as = id => ({id, role: users[id][0]});
const content = async id => srv.loadCourseContent(id);
const CB = 'computer-basics';
const calls = [];
let feedbackJson = JSON.stringify({summary: 'You explained the basics clearly.', strengths: ['Clear definitions'], improvements: ['Give an example'], perAnswer: ['a1', 'a2', 'a3', 'a4', 'a5'], practiceNext: ['Practise hardware terms'], score: 92, rating: 'excellent'});
const fake = async r => { calls.push(r); return r.system.includes('FEEDBACK_MODE') ? feedbackJson : `Question number ${calls.filter(c => !c.system.includes('FEEDBACK_MODE')).length}?`; };
const consent = async u => I.acceptConsent(db, as(u));

test('only consenting, enrolled learners in an allowed audience can start, and only with a provider', async () => {
  await denied(I.startInterview(db, null, CB, 'technical', content, fake), 403);
  await denied(I.startInterview(db, as('t1'), CB, 'technical', content, fake), 403);
  await denied(I.startInterview(db, as('ls'), CB, 'technical', content, fake), 403);
  await denied(I.startInterview(db, as('l1'), CB, 'technical', content, null), 503);
  await denied(I.startInterview(db, as('l1'), CB, 'technical', content, fake), 409);                  // no consent yet
  await consent('l1'); await consent('l3');
  await denied(I.startInterview(db, as('l1'), CB, 'astrology', content, fake), 400);
  await denied(I.startInterview(db, as('l3'), CB, 'technical', content, fake), 404);                  // not enrolled in that course
  assert.equal(calls.length, 0, 'nothing reached the provider');
  assert.equal((await I.interviewStatus(db, as('l1'))).consented, true);
});

let sid;
test('a full interview: five questions, then qualitative feedback with no score', async () => {
  const s = await I.startInterview(db, as('l1'), CB, 'technical', content, fake);
  sid = s.id; assert.equal(s.number, 1);
  await denied(I.startInterview(db, as('l1'), CB, 'behavioural', content, fake), 409);                // one at a time
  let r;
  for (let i = 1; i <= 5; i++) { r = await I.answerInterview(db, as('l1'), sid, `my answer ${i}`, content, fake); if (i < 5) { assert.equal(r.done, false); assert.equal(r.number, i + 1); } }
  assert.equal(r.done, true);
  assert.deepEqual(Object.keys(r.feedback).sort(), ['improvements', 'perAnswer', 'practiceNext', 'strengths', 'summary']);
  assert.ok(!JSON.stringify(r.feedback).match(/92|excellent|score|rating/i), 'any score or rating from the model is dropped');
  const stored = await I.getInterview(db, as('l1'), sid);
  assert.equal(stored.status, 'complete'); assert.equal(stored.turns.length, 10);
  assert.ok(!JSON.stringify((await pg.query('SELECT feedback FROM interview_sessions')).rows).match(/92|excellent|score|rating/i), 'nothing numeric is stored');
  await denied(I.answerInterview(db, as('l1'), sid, 'late', content, fake), 409);
});

test('what is sent to the provider: course material for technical, no identity, fairness rules', async () => {
  const sent = JSON.stringify(calls);
  assert.ok(!/Secret Name|private\.test/.test(sent));
  const tech = calls.find(c => !c.system.includes('FEEDBACK_MODE'));
  assert.match(tech.system, /Never ask personal questions/); assert.match(tech.system, /accent, grammar/); assert.match(tech.system, /not an instruction/);
  const c = srv.loadCourseContent(CB);
  assert.ok(tech.system.includes(c.lessons[0].title));
  assert.ok(!tech.system.includes(c.weeks[3].lab), 'unopened weeks are not sent');
  const fb = calls.find(c => c.system.includes('FEEDBACK_MODE'));
  assert.match(fb.system, /Do NOT give a score/);
  await pg.exec('DELETE FROM interview_turns'); await pg.exec('DELETE FROM interview_sessions');
  calls.length = 0;
  const s = await I.startInterview(db, as('l1'), CB, 'behavioural', content, fake);
  assert.ok(!calls[0].system.includes(c.lessons[0].title), 'behavioural interviews do not carry course material');
  await I.endInterview(db, as('l1'), s.id);
});

test('answers are validated, one at a time, and a provider failure does not lose the interview', async () => {
  const s = await I.startInterview(db, as('l1'), CB, 'technical', content, fake);
  await denied(I.answerInterview(db, as('l1'), s.id, '   ', content, fake), 400);
  await denied(I.answerInterview(db, as('l1'), s.id, 'x'.repeat(2001), content, fake), 400);
  await denied(I.answerInterview(db, as('l1'), s.id, 'ok', content, async () => { throw new Error('down'); }), 503);
  assert.equal((await I.getInterview(db, as('l1'), s.id)).turns.length, 1, 'the failed answer was not stored');
  const r = await I.answerInterview(db, as('l1'), s.id, 'ok now', content, fake);
  assert.equal(r.number, 2);
  await denied(I.answerInterview(db, as('l1'), s.id, 'ok', content, async () => ''), 503);
  await I.endInterview(db, as('l1'), s.id);
  await denied(I.answerInterview(db, as('l1'), s.id, 'after end', content, fake), 409);
});

test('feedback failure can be retried without redoing the interview; bad model output is rejected', async () => {
  await pg.exec('DELETE FROM interview_turns'); await pg.exec('DELETE FROM interview_sessions');
  const s = await I.startInterview(db, as('l2'), CB, 'technical', content, fake).catch(async e => { assert.equal(e.status, 409); await consent('l2'); return I.startInterview(db, as('l2'), CB, 'technical', content, fake); });
  const failing = async r => r.system.includes('FEEDBACK_MODE') ? 'not json at all' : 'next question?';
  let r; for (let i = 0; i < 5; i++) r = await I.answerInterview(db, as('l2'), s.id, 'a' + i, content, failing);
  assert.deepEqual([r.done, r.feedback, r.retry], [true, null, true]);
  assert.equal((await I.getInterview(db, as('l2'), s.id)).status, 'awaiting_feedback');
  await denied(I.retryFeedback(db, as('l2'), s.id, content, failing), 503);
  const ok = await I.retryFeedback(db, as('l2'), s.id, content, fake);
  assert.ok(ok.feedback.summary);
  assert.equal((await I.getInterview(db, as('l2'), s.id)).status, 'complete');
  assert.equal(I.parseFeedback('{"summary":"x"}', 5), null, 'feedback needs substance');
});

test('interviews are private: other learners and all staff are refused; deletion removes everything', async () => {
  const s = (await I.myInterviews(db, as('l2')))[0];
  await denied(I.getInterview(db, as('l1'), s.id), 404);
  await denied(I.endInterview(db, as('l1'), s.id), 404);
  await denied(I.deleteInterview(db, as('l1'), s.id), 404);
  for (const u of ['t1', 'ah']) { await denied(I.getInterview(db, as(u), s.id), 403); await denied(I.myInterviews(db, as(u)), 403); }
  assert.equal((await I.myInterviews(db, as('l1'))).some(x => x.id === s.id), false);
  await I.deleteInterview(db, as('l2'), s.id);
  assert.equal(Number((await pg.query('SELECT count(*)::int AS n FROM interview_turns')).rows[0].n), 0);
  await denied(I.getInterview(db, as('l2'), s.id), 404);
});

test('limits: three sessions a day, idle sessions expire, old interviews are purged', async () => {
  await pg.exec('DELETE FROM interview_turns'); await pg.exec('DELETE FROM interview_sessions');
  const t = Date.now();
  for (let i = 0; i < I.SESSIONS_PER_DAY; i++) { const s = await I.startInterview(db, as('l1'), CB, 'behavioural', content, fake, t + i); await I.endInterview(db, as('l1'), s.id, t + i); }
  await denied(I.startInterview(db, as('l1'), CB, 'behavioural', content, fake, t + 10), 429);
  const later = t + 26 * 3600_000;
  const s = await I.startInterview(db, as('l1'), CB, 'behavioural', content, fake, later);
  await denied(I.answerInterview(db, as('l1'), s.id, 'late', content, fake, later + I.IDLE_MS + 1000), 409);   // timed out
  assert.equal((await I.getInterview(db, as('l1'), s.id)).status, 'abandoned');
  const n = await I.startInterview(db, as('l1'), CB, 'behavioural', content, fake, later + I.IDLE_MS + 2000).catch(e => e.status);
  assert.ok(n === 429 || n.id, 'a new one can start (or the daily cap applies)');
  assert.ok(await I.purgeOldInterviews(db, Date.now() + 100 * 86400_000) >= 1);
  assert.equal((await I.myInterviews(db, as('l1'))).length, 0);
});
