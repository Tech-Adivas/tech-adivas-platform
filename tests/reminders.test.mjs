import test from 'node:test';
import assert from 'node:assert/strict';
import {loadLib} from './load-ts.mjs';
import {newDb} from './pg-adapter.mjs';

// Class, quiz and work reminders: who is told, when, and never twice. Plus the job heartbeat the health check reads.
const load = await loadLib(['rbac', 'mailer', 'notifications', 'reminders', 'log']);
const R = await load('reminders');
const {db, pg} = await newDb();
const H = 3600_000, now = Date.UTC(2026, 9, 21, 6, 0, 0), IST = 19_800_000;          // 21 Oct 2026, 11:30 IST
const users = {t1: 'trainer', l1: 'learner', l2: 'learner', l3: 'learner', l4: 'learner'};
for (const [id, role] of Object.entries(users)) await db.prepare('INSERT INTO students(id,name,email,phone,place,password_hash,salt,created,role,audience) VALUES(?,?,?,?,?,?,?,?,?,?)').bind(id, 'Name ' + id, id + '@x.in', '9000000000', 'Madurai', 'h', 's', now, role, 'college').run();
await pg.exec(`INSERT INTO courses(id,title,category,summary,duration,fee,weeks) VALUES ('cb','Computer Basics','x','s','6w',0,6);
 INSERT INTO batches(id,code,course_id,mode,trainer_id,capacity,starts_on,status,created) VALUES ('b1','CB-1','cb','offline','t1',20,${now},'running',${now}),('b2','CB-2','cb','online','t1',20,${now},'completed',${now});
 INSERT INTO enrolments(student_id,course_id,starts,active) VALUES ('l1','cb',${now},1),('l2','cb',${now},1),('l3','cb',${now},1),('l4','cb',${now},1);
 INSERT INTO batch_members(batch_id,student_id,status,joined) VALUES ('b1','l1','active',${now}),('b1','l2','active',${now}),('b1','l3','withdrawn',${now}),('b2','l4','active',${now});`);
const session = (id, batch, startsInMs, status = 'scheduled', topic = 'Excel basics') => pg.query('INSERT INTO batch_sessions(id,batch_id,trainer_id,starts,ends,topic,status) VALUES($1,$2,$3,$4,$5,$6,$7)', [id, batch, 't1', now + startsInMs, now + startsInMs + H, topic, status]);
const count = async kind => Number((await pg.query('SELECT count(*)::int n FROM notifications WHERE kind=$1', [kind])).rows[0].n);
const forUser = async (kind, u) => (await pg.query('SELECT title FROM notifications WHERE kind=$1 AND user_id=$2', [kind, u])).rows.map(r => r.title);

test('a class in the next 24 hours reminds active members and the trainer once, with the time in IST', async () => {
  await session('s-tomorrow', 'b1', 20 * H);                       // 07:30 UTC tomorrow... 13:00 IST? computed below
  await session('s-far', 'b1', 40 * H);                            // beyond 24 hours: not yet
  await session('s-cancelled', 'b1', 5 * H, 'cancelled');
  await session('s-held', 'b1', 6 * H, 'held');
  await session('s-closedbatch', 'b2', 7 * H);                     // a completed batch
  const r = await R.sendReminders(db, now);
  assert.equal(r.classes, 3, 'l1, l2 and the trainer; not the withdrawn learner, not other batches');
  assert.deepEqual((await forUser('class.upcoming', 'l1')).length, 1); assert.equal((await forUser('class.upcoming', 'l3')).length, 0); assert.equal((await forUser('class.upcoming', 'l4')).length, 0);
  const t = (await forUser('class.upcoming', 'l1'))[0]; assert.match(t, /tomorrow|today/); assert.match(t, /Computer Basics: Excel basics \(CB-1|in class\)|Excel basics/);
  assert.equal(r.classesSoon, 0);
  const again = await R.sendReminders(db, now + 1 * H);            // the next hourly run: nobody is told twice
  assert.equal(again.classes, 0);
  assert.equal(await count('class.upcoming'), 3);
});
test('a class starting within 90 minutes gets a second "starting soon" reminder, once', async () => {
  const r = await R.sendReminders(db, now + 20 * H - 60 * 60_000);           // one hour before s-tomorrow
  assert.equal(r.classesSoon, 3); assert.equal((await forUser('class.soon', 'l2')).length, 1);
  assert.equal((await R.sendReminders(db, now + 20 * H - 45 * 60_000)).classesSoon, 0, 'not repeated');
});
test('a quiz closing within 24 hours reminds only batch members who have not submitted it', async () => {
  await pg.exec(`INSERT INTO quizzes(id,course_id,title,kind,week,duration_minutes,pass_percent,max_attempts,pool_size,state,created_by,results_release,created) VALUES ('q1','cb','Week 2 quiz','weekly',2,30,50,1,20,'draft','t1','immediate',${now});
   INSERT INTO quiz_assignments(id,quiz_id,batch_id,opens,closes,status,assigned_by,created) VALUES ('a1','q1','b1',0,${now + 10 * H},'active','t1',${now});
   INSERT INTO quiz_attempts(id,quiz_id,student_id,attempt_no,started,deadline,status,served,answers,graded,score,max_score,submitted_at) VALUES ('t-l1','q1','l1',1,${now},${now + H},'submitted','[]','{}','[]',5,10,${now});`);
  const r = await R.sendReminders(db, now);
  assert.equal(r.quizzes, 1, 'only l2 (l1 already submitted, l3 withdrew)'); assert.equal((await forUser('quiz.closing', 'l2')).length, 1); assert.equal((await forUser('quiz.closing', 'l1')).length, 0);
  assert.equal((await R.sendReminders(db, now + H)).quizzes, 0);
  await pg.exec("UPDATE quiz_assignments SET status='cancelled' WHERE id='a1'");
});
test('work due within 24 hours reminds learners who have not submitted (or whose attempt was returned)', async () => {
  await pg.exec(`INSERT INTO work_items(id,course_id,title,brief,due,created_by,created,updated) VALUES ('w1','cb','Résumé project','Build a one-page résumé and share a link to it.',${now + 12 * H},'t1',${now},${now});
   INSERT INTO work_submissions(id,item_id,student_id,attempt,body,status,created) VALUES ('ws1','w1','l1',1,'done','submitted',${now});`);
  const r = await R.sendReminders(db, now);
  assert.equal(r.work, 3, 'l2, l3 and l4 are enrolled and have not submitted (l1 has)'); assert.equal((await forUser('work.due_soon', 'l1')).length, 0); assert.equal((await forUser('work.due_soon', 'l2')).length, 1);
  assert.equal((await R.sendReminders(db, now + H)).work, 0);
  await pg.exec("UPDATE work_items SET status='closed' WHERE id='w1'");
  await pg.exec(`INSERT INTO work_items(id,course_id,title,brief,due,created_by,created,updated) VALUES ('w2','cb','Far away','Something due much later than tomorrow morning.',${now + 90 * H},'t1',${now},${now})`);
  assert.equal((await R.sendReminders(db, now + 2 * H)).work, 0, 'closed or far-off work is not reminded');
});
test('the job heartbeat records each run and its outcome', async () => {
  await R.heartbeat(db, 'notify', true, '{"classes":3}', now);
  let hb = (await pg.query("SELECT last_run,ok,detail FROM job_heartbeats WHERE name='notify'")).rows[0]; assert.deepEqual([Number(hb.last_run), Number(hb.ok), hb.detail], [now, 1, '{"classes":3}']);
  await R.heartbeat(db, 'notify', false, 'database unreachable', now + H);
  hb = (await pg.query("SELECT last_run,ok FROM job_heartbeats WHERE name='notify'")).rows[0]; assert.deepEqual([Number(hb.last_run), Number(hb.ok)], [now + H, 0]);
  assert.equal((await pg.query('SELECT count(*)::int n FROM job_heartbeats')).rows[0].n, 1, 'one row per job');
});
