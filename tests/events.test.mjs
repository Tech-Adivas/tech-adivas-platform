// Anonymous website counters: validated, aggregated per India day, readable only by those who manage batches, and they store nothing about anyone.
import test from 'node:test';
import assert from 'node:assert/strict';
import {loadLib} from './load-ts.mjs';
import {newDb} from './pg-adapter.mjs';
const load = await loadLib(['rbac', 'events']), rbac = await load('rbac'), E = await load('events');
const {db, pg} = await newDb(), T = Date.UTC(2031, 5, 10, 20, 0);          // 20:00 UTC is already the next India day (01:30 IST)
await pg.exec("INSERT INTO courses(id,title,category,summary,duration,fee,weeks) VALUES ('c1','Course One','x','s','6w',0,6),('c2','Course Two','x','s','6w',0,6)");
for (const [id, role] of [['a1', 'admin'], ['l1', 'learner'], ['c1u', 'counsellor'], ['t1', 'trainer']]) await db.prepare('INSERT INTO students(id,name,email,phone,place,password_hash,salt,created,role,audience) VALUES(?,?,?,?,?,?,?,?,?,?)').bind(id, id, id + '@x.in', '9' + id.charCodeAt(0) + id.length + '000000', 'M', 'h', 's', T, role, 'professional').run();
const denied = (p, s) => assert.rejects(p, e => e instanceof rbac.Denied && (s === undefined || e.status === s));

test('events are counted per India day and event, and nothing else is stored', async () => {
  await E.recordEvent(db, 'course_view', 'c1', T); await E.recordEvent(db, 'course_view', 'c1', T); await E.recordEvent(db, 'course_view', 'c2', T); await E.recordEvent(db, 'path_done', '', T);
  const rows = (await pg.query('SELECT * FROM site_events ORDER BY name,ref')).rows;
  assert.deepEqual(rows.map(r => [r.day, r.name, r.ref, Number(r.hits)]), [['2031-06-11', 'course_view', 'c1', 2], ['2031-06-11', 'course_view', 'c2', 1], ['2031-06-11', 'path_done', '', 1]]);
  assert.deepEqual((await pg.query("SELECT column_name FROM information_schema.columns WHERE table_name='site_events' ORDER BY column_name")).rows.map(r => r.column_name), ['day', 'hits', 'name', 'ref'], 'no person, address, session or device column exists');
});
test('unknown events, unknown courses and malformed references are refused', async () => {
  for (const [n, r] of [['login', ''], ['course_view', 'nope'], ['course_view', '../etc'], ['course_view', ''], ['path_done', 'c1'], [undefined, 'c1'], ['course_view', 5]]) await denied(E.recordEvent(db, n, r, T), 400);
  assert.equal(Number((await pg.query('SELECT count(*)::int AS n FROM site_events')).rows[0].n), 3);
});
test('the funnel joins the counters with the real records, and only batch managers can read it', async () => {
  await pg.exec(`INSERT INTO leads(id,name,email,phone,phone_norm,place,source,status,request_type,message,consent_at,created,updated) VALUES ('ld1','A','a@x.in','9000000001','9000000001','M','website','new','counselling','',1,${T},${T}),('ld2','B','b@x.in','9000000002','9000000002','M','website','new','enquiry','',1,${T},${T})`);
  await pg.exec(`INSERT INTO applications(id,lead_id,course_id,status,created) VALUES ('ap1','ld1','c1','submitted',${T})`);
  const f = await E.funnel(db, {id: 'a1', role: 'admin'}, 30, T + 1000);
  assert.deepEqual([f.courseViews, f.pathDone, f.enquiries, f.counselling, f.applications, f.approved], [3, 1, 2, 1, 1, 0]); assert.equal(f.topCourses[0].title, 'Course One');
  for (const [id, role] of [['l1', 'learner'], ['t1', 'trainer'], ['c1u', 'counsellor']]) await denied(E.funnel(db, {id, role}, 30, T), 403); await denied(E.funnel(db, null, 30, T));
});
test('old days fall out of the window', async () => {
  const f = await E.funnel(db, {id: 'a1', role: 'admin'}, 30, T + 40 * 86400000); assert.equal(f.courseViews, 0); assert.equal(f.enquiries, 0);
});
