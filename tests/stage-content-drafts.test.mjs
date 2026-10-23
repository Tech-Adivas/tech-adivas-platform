import test from 'node:test';
import assert from 'node:assert/strict';
import {newDb} from './pg-adapter.mjs';
import {stageDrafts} from '../gcp/scripts/stage-content-drafts.mjs';

const {pg} = await newDb(), now = Date.now();
const q = async (sql, p = []) => (await pg.query(sql, p)).rows;
await pg.exec(`INSERT INTO students(id,name,email,phone,place,password_hash,salt,created,role) VALUES ('owner','Owner','owner@x.in','9000000001','x','h','s',${now},'super_admin'),('ah','Head','ah@x.in','9000000002','x','h','s',${now},'academic_head');
 INSERT INTO courses(id,title,category,summary,duration,fee,weeks) VALUES ('c1','C1','Other','s','24w',0,24),('c2','C2','Other','s','24w',0,24),('c3','C3','Other','s','24w',0,24),('c4','C4','Other','s','24w',0,24);`);
const live = (id, body) => pg.query("INSERT INTO course_content_versions(id,course_id,version,status,body,created_by,created,updated,reviewed_by,reviewed_at,published_by,published_at) VALUES ($1,$2,1,'published',$3,'owner',1,1,'ah',1,'ah',1)", ['v-' + id, id, JSON.stringify(body)]);
await live('c1', {id: 'c1', status: 'published', version: '1.0', title: 'old'});
await live('c2', {id: 'c2', status: 'published', version: '1.0', title: 'same'});
await pg.query("INSERT INTO course_content_versions(id,course_id,version,status,body,created_by,created,updated) VALUES ('open-c3','c3',1,'draft','{}','owner',1,1)");
const files = {c1: {id: 'c1', status: 'draft', version: '0.4', title: 'new'}, c2: {id: 'c2', status: 'draft', version: '0.4', title: 'same'}, c3: {id: 'c3', title: 'x'}, c4: {id: 'c4', title: 'fresh'}, ghost: {id: 'ghost', title: 'g'}};
const run = apply => stageDrafts(q, {courses: ['c1', 'c2', 'c3', 'c4', 'ghost'], authorEmail: 'OWNER@x.in', apply, readBody: async id => files[id], now});

test('check changes nothing and reports what apply would do', async () => {
  const r = await run(false), by = Object.fromEntries(r.map(x => [x.id, x]));
  assert.equal(by.c1.result, 'would stage'); assert.equal(by.c1.basedOn, 1); assert.equal(by.c4.result, 'would stage'); assert.equal(by.c4.basedOn, null);
  assert.match(by.c2.reason, /identical/); assert.match(by.c3.reason, /in progress/); assert.match(by.ghost.reason, /no active course/);
  assert.equal((await q("SELECT count(*)::int AS n FROM course_content_versions WHERE status='draft'"))[0].n, 1, 'only the pre-existing draft');
});

test('apply stages drafts only, leaves published versions alone, and is safe to repeat', async () => {
  const r = await run(true); assert.deepEqual(r.filter(x => x.result === 'staged').map(x => x.id).sort(), ['c1', 'c4']);
  const d = await q("SELECT course_id,version,status,created_by,based_on,body FROM course_content_versions WHERE course_id IN ('c1','c4') AND status='draft' ORDER BY course_id");
  assert.equal(d.length, 2); assert.equal(Number(d[0].version), 2); assert.equal(d[0].based_on, 'v-c1'); assert.equal(d[0].created_by, 'owner');
  assert.equal(JSON.parse(d[0].body).status, 'draft'); assert.equal(JSON.parse(d[0].body).version, '2.0-draft'); assert.equal(JSON.parse(d[0].body).title, 'new');
  assert.equal((await q("SELECT status FROM course_content_versions WHERE id='v-c1'"))[0].status, 'published', 'the published version is untouched');
  assert.equal((await q("SELECT count(*)::int AS n FROM audit WHERE action='content-draft-staged'"))[0].n, 2);
  const again = await run(true); assert.equal(again.filter(x => x.result === 'staged').length, 0, 'a second run stages nothing new');
  assert.equal(again.filter(x => x.result === 'skipped' && /already matches/.test(x.reason)).length, 2, 'an unchanged staged draft is left alone');
});

test('an unknown author account stops the run', async () => {
  await assert.rejects(() => stageDrafts(q, {courses: ['c1'], authorEmail: 'nobody@x.in', apply: true, readBody: async id => files[id], now}), /author account was not found/);
});

test('a draft this job staged is refreshed with a newer file; a draft someone else started or edited is never overwritten', async () => {
  files.c1 = {id: 'c1', status: 'draft', version: '0.5', title: 'newer'};
  const before = (await run(false)).find(x => x.id === 'c1'); assert.equal(before.result, 'would refresh');
  const r = (await run(true)).find(x => x.id === 'c1'); assert.equal(r.result, 'refreshed');
  assert.equal(JSON.parse((await q("SELECT body FROM course_content_versions WHERE course_id='c1' AND status='draft'"))[0].body).title, 'newer');
  assert.equal((await q("SELECT count(*)::int AS n FROM course_content_versions WHERE course_id='c1'"))[0].n, 2, 'refreshed in place, no extra version');
  await pg.query("UPDATE course_content_versions SET status='under_review',change_summary='edited by the academic head' WHERE course_id='c4'");
  assert.match((await run(true)).find(x => x.id === 'c4').reason, /in progress/);
});
