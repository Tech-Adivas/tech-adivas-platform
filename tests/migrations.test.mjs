// Applies every migration, in order, to an in-process PostgreSQL (PGlite) and checks the academic constraints.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync, readdirSync} from 'node:fs';
import {PGlite} from '@electric-sql/pglite';
import {btree_gist} from '@electric-sql/pglite/contrib/btree_gist';

const db = new PGlite({extensions: {btree_gist}});
for (const f of readdirSync('gcp/migrations').filter(x => x.endsWith('.sql')).sort()) await db.exec(readFileSync('gcp/migrations/' + f, 'utf8'));
const now = Date.now();
const rejects = async (sql, params, pattern) => assert.rejects(() => db.query(sql, params), pattern);

await db.exec(`INSERT INTO students(id,name,email,phone,place,password_hash,salt,created,role) VALUES
 ('t1','Trainer One','t1@x.in','9000000001','Madurai','h','s',${now},'trainer'),
 ('t2','Trainer Two','t2@x.in','9000000002','Madurai','h','s',${now},'trainer'),
 ('a1','Admin','a@x.in','9000000003','Madurai','h','s',${now},'admin'),
 ('t3','Trainer Three','t3@x.in','9000000005','Madurai','h','s',${now},'trainer'),
 ('s1','Learner','s1@x.in','9000000004','Madurai','h','s',${now},'learner');
 INSERT INTO courses(id,title,category,summary,duration,fee,weeks) VALUES ('c1','Course','Other','s','8 weeks',1000,8);
 INSERT INTO rooms(id,name,kind,capacity) VALUES ('r1','Lab 1','lab',20),('r2','Room 2','classroom',30);
 INSERT INTO batches(id,code,course_id,mode,trainer_id,capacity,starts_on,created) VALUES ('b1','C1-AM','c1','offline','t1',20,${now},${now}),('b2','C1-PM','c1','online','t2',20,${now},${now});`);

const session = (id, batch, trainer, room, s, e, status = 'scheduled') =>
  db.query('INSERT INTO batch_sessions(id,batch_id,trainer_id,room_id,starts,ends,status) VALUES($1,$2,$3,$4,$5,$6,$7)', [id, batch, trainer, room, s, e, status]);

test('migrations apply cleanly and are idempotent-ordered', async () => {
  const r = await db.query("SELECT count(*)::int AS n FROM information_schema.tables WHERE table_schema='public'");
  assert.ok(r.rows[0].n >= 26);
});

test('one trainer cannot be booked into two overlapping sessions', async () => {
  await session('x1', 'b1', 't1', 'r1', 1000, 2000);
  await rejects('INSERT INTO batch_sessions(id,batch_id,trainer_id,room_id,starts,ends) VALUES($1,$2,$3,$4,$5,$6)', ['x2', 'b2', 't1', 'r2', 1500, 2500], /trainer_no_overlap/);
});

test('one room cannot host two overlapping sessions, even with different trainers', async () => {
  await rejects('INSERT INTO batch_sessions(id,batch_id,trainer_id,room_id,starts,ends) VALUES($1,$2,$3,$4,$5,$6)', ['x3', 'b2', 't2', 'r1', 1500, 2500], /room_no_overlap/);
});

test('back-to-back sessions are allowed and online sessions need no room', async () => {
  await session('x4', 'b1', 't1', 'r1', 2000, 3000);
  await session('x5', 'b2', 't2', null, 1000, 3000);
  await session('x6', 'b2', 't2', null, 1000, 3000, 'cancelled'); // cancelled sessions free the slot
});

test('a cancelled session releases its slot for rebooking', async () => {
  await db.query("UPDATE batch_sessions SET status='cancelled' WHERE id='x1'");
  await session('x7', 'b2', 't3', 'r1', 1000, 2000).catch(e => { throw new Error('room should be free: ' + e.message); });
});

test('sessions must end after they start', async () => {
  await rejects('INSERT INTO batch_sessions(id,batch_id,trainer_id,starts,ends) VALUES($1,$2,$3,$4,$5)', ['x8', 'b1', 't1', 9000, 9000], /session_time_check/);
});

test('attendance is unique per session and student, with a fixed vocabulary', async () => {
  await db.query("INSERT INTO attendance VALUES('x4','s1','present','t1',$1)", [now]);
  await rejects("INSERT INTO attendance VALUES('x4','s1','absent','t1',$1)", [now], /duplicate key/);
  await rejects("INSERT INTO attendance VALUES('x5','s1','maybe','t1',$1)", [now], /attendance_status_check/);
});

test('approved applications must record who decided and when', async () => {
  await rejects("INSERT INTO applications(id,student_id,course_id,status,created) VALUES('ap1','s1','c1','approved',$1)", [now], /approval_needs_decider_check/);
  await db.query("INSERT INTO applications(id,student_id,course_id,status,decided_by,decided_at,created) VALUES('ap2','s1','c1','approved','a1',$1,$1)", [now]);
});

test('leads and students are separate and lead status is controlled', async () => {
  await db.query("INSERT INTO leads(id,name,email,phone,created,updated) VALUES('l1','Visitor','v@x.in','9000000009',$1,$1)", [now]);
  assert.equal((await db.query("SELECT count(*)::int n FROM students WHERE email='v@x.in'")).rows[0].n, 0);
  await rejects("UPDATE leads SET status='bogus' WHERE id='l1'", [], /lead_status_check/);
});

test('assignment resubmissions are numbered attempts; duplicates are refused', async () => {
  await db.query("INSERT INTO assignments(id,course_id,week,title,brief,created) VALUES('as1','c1',1,'T','B',$1)", [now]);
  await db.query("INSERT INTO assignment_submissions(id,assignment_id,assignment_version,student_id,content,created) VALUES('sb1','as1',1,'s1','work',$1)", [now]);
  await rejects("INSERT INTO assignment_submissions(id,assignment_id,assignment_version,student_id,content,created) VALUES('sb2','as1',1,'s1','again',$1)", [now], /duplicate key/);
  await rejects("INSERT INTO assignment_submissions(id,assignment_id,assignment_version,student_id,attempt,content,created) VALUES('sbx','as1',1,'s1',2,'again',$1)", [now], /one_pending_submission/);   // attempt 1 is still awaiting review
  await db.query("UPDATE assignment_submissions SET status='needs_resubmission' WHERE id='sb1'");
  await db.query("INSERT INTO assignment_submissions(id,assignment_id,assignment_version,student_id,attempt,content,created) VALUES('sb3','as1',1,'s1',2,'again',$1)", [now]);
});

test('certificate verification codes are unique and one certificate exists per learner and course', async () => {
  await db.query("INSERT INTO certificates(id,student_id,course_id,verify_code,issued_by,issued_at) VALUES('ce1','s1','c1','CODE-A','a1',$1)", [now]);
  await rejects("INSERT INTO certificates(id,student_id,course_id,verify_code,issued_by,issued_at) VALUES('ce2','s1','c1','CODE-B','a1',$1)", [now], /duplicate key/);
});

test('learner receipts release weekly review score and feedback only after review; career notes stay private', async () => {
  const sql = readFileSync('app/api/lms/route.ts', 'utf8').match(/db\.prepare\(`(SELECT x\.id,x\.assessment_id[^`]+)`\)/)[1].replace('?', '$1');
  await db.exec(`INSERT INTO assessments(id,course_id,kind,week,title,definition,created) VALUES ('w1','c1','weekly',1,'Week 1','{}',${now}),('k1','c1','career',0,'Career','{}',${now});
   INSERT INTO submissions(id,student_id,assessment_id,answers,snapshot,report,created) VALUES ('u1','s1','w1','{}','{}','{}',${now}),('u2','s1','k1','{}','{}','{}',${now});`);
  let rows = (await db.query(sql, ['s1'])).rows;
  assert.ok(rows.every(r => r.feedback === null && r.review_score === null), 'nothing released before review');
  await db.exec(`UPDATE submissions SET review='Good work; revisit loops',review_score=8,reviewed_by='t1',reviewed_at=${now} WHERE id IN ('u1','u2')`);
  rows = (await db.query(sql, ['s1'])).rows;
  const weekly = rows.find(r => r.id === 'u1'), career = rows.find(r => r.id === 'u2');
  assert.equal(weekly.review_score, 8); assert.equal(weekly.feedback, 'Good work; revisit loops');
  assert.equal(career.feedback, null); assert.equal(career.review_score, null);
});

test('the Python course title migration renames only that course and its stored title copies', async () => {
  const id = 'python-foundation-programming-foundation-with-python';
  await db.query("INSERT INTO courses(id,title,category,summary,duration,fee,weeks) VALUES ($1,'Python foundation - Programming Foundation with Python','x','s','8 weeks',0,8),('python-full-stack-genai','Python Full Stack Development with AI','x','s','8 weeks',0,8) ON CONFLICT(id) DO UPDATE SET title=EXCLUDED.title", [id]);
  await db.query("INSERT INTO assessments(id,course_id,kind,week,title,definition,created) VALUES ('pf-w1',$1,'weekly',1,'Python foundation - Programming Foundation with Python · Week 1','{}',1),('pg-w1','python-full-stack-genai','weekly',1,'Python Full Stack Development with AI · Week 1','{}',1)", [id]);
  const {readFileSync} = await import('node:fs');
  await db.exec(readFileSync('gcp/migrations/030_python_foundation_title.sql', 'utf8'));
  assert.equal((await db.query('SELECT title FROM courses WHERE id=$1', [id])).rows[0].title, 'Python Foundation');
  assert.equal((await db.query("SELECT title FROM assessments WHERE id='pf-w1'")).rows[0].title, 'Python Foundation · Week 1');
  assert.equal((await db.query("SELECT title FROM courses WHERE id='python-full-stack-genai'")).rows[0].title, 'Python Full Stack Development with AI', 'unrelated Python courses keep their names');
  assert.equal((await db.query("SELECT title FROM assessments WHERE id='pg-w1'")).rows[0].title, 'Python Full Stack Development with AI · Week 1');
});

test('the months migration rewrites only the exact old duration text and keeps the numeric weeks', async () => {
  const {readFileSync} = await import('node:fs');
  await db.query("INSERT INTO courses(id,title,category,summary,duration,fee,weeks) VALUES ('computer-basics','Computer Basics','x','s','6 weeks · 60 training hrs',0,6),('soft-skills-career-development','Soft Skills','x','s','Custom text kept',0,8) ON CONFLICT (id) DO UPDATE SET duration = EXCLUDED.duration, weeks = EXCLUDED.weeks");
  await db.exec(readFileSync('gcp/migrations/032_duration_in_months.sql', 'utf8'));
  const a = (await db.query("SELECT duration, weeks FROM courses WHERE id='computer-basics'")).rows[0];
  assert.equal(a.duration, '1.5 months · 60 training hrs'); assert.equal(Number(a.weeks), 6);
  assert.equal((await db.query("SELECT duration FROM courses WHERE id='soft-skills-career-development'")).rows[0].duration, 'Custom text kept', 'a changed value is left alone');
  await db.query("INSERT INTO courses(id,title,category,summary,duration,fee,weeks) VALUES ('ai-mock-interview','AI Mock Interview','x','s','2 sessions · 2 hrs total',0,1) ON CONFLICT (id) DO UPDATE SET duration = EXCLUDED.duration");
  await db.exec(readFileSync('gcp/migrations/032_duration_in_months.sql', 'utf8'));
  assert.equal((await db.query("SELECT duration FROM courses WHERE id='ai-mock-interview'")).rows[0].duration, '1 week');   // the migration is safe to run again
});

test('the portfolio-project wording migration changes only summaries that say capstone, and is safe to run again', async () => {
  const {readFileSync} = await import('node:fs');
  await db.query("INSERT INTO courses(id,title,category,summary,duration,fee,weeks) VALUES ('pw-a','A','x','Tools, with a capstone project.','1 week',0,1),('pw-b','B','x','Plain summary.','1 week',0,1) ON CONFLICT (id) DO UPDATE SET summary=EXCLUDED.summary");
  for (let i = 0; i < 2; i++) await db.exec(readFileSync('gcp/migrations/033_portfolio_project_wording.sql', 'utf8'));
  assert.equal((await db.query("SELECT summary FROM courses WHERE id='pw-a'")).rows[0].summary, 'Tools, with a portfolio project.');
  assert.equal((await db.query("SELECT summary FROM courses WHERE id='pw-b'")).rows[0].summary, 'Plain summary.');
});

test('the application role can use every counter: a migration grants sequences to adivas_app (the audit counter once broke every audited action)', async () => {
  const sql = readFileSync('gcp/migrations/052_grant_sequences_to_app.sql', 'utf8');
  assert.match(sql, /GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO adivas_app/); assert.match(sql, /ALTER DEFAULT PRIVILEGES FOR ROLE/);
  const withCounters = readdirSync('gcp/migrations').filter(f => /\b(bigserial|serial|GENERATED (ALWAYS|BY DEFAULT) AS IDENTITY)\b/i.test(readFileSync('gcp/migrations/' + f, 'utf8')));
  for (const f of withCounters) assert.ok(f <= '052_grant_sequences_to_app.sql' || /GRANT USAGE, SELECT ON SEQUENCE(?:S)? [\w.]+ TO adivas_app/.test(readFileSync('gcp/migrations/' + f, 'utf8')), `${f} creates a counter after the grant migration; add a grant for it`);
});
