import test from 'node:test';
import assert from 'node:assert/strict';
import {loadLib} from './load-ts.mjs';
import {newDb} from './pg-adapter.mjs';

const load = await loadLib(['intakes', 'taxonomy', 'programmes', 'batch-labels']);
const I = await load('intakes');
const {db, pg} = await newDb();
await pg.exec("INSERT INTO students(id,name,email,phone,place,password_hash,salt,created,role) VALUES ('t1','T','t@x.in','9','x','h','s',1,'trainer')");
await pg.exec("INSERT INTO courses(id,title,category,summary,duration,fee,weeks) VALUES ('generative-ai','Applied Generative AI with Python','x','s','8w',0,8),('cloud-devops','Cloud & DevOps','x','s','24w',0,24),('data-science','Data Science','x','s','24w',0,24),('dca','DCA','x','s','24w',0,24),('mern-full-stack','MERN Full Stack','x','s','24w',0,24)");
const DAY = 864e5, NOW = Date.UTC(2026, 10, 2, 6, 0);
const b = (id, course, status, starts, mode = 'offline') => pg.exec(`INSERT INTO batches(id,code,course_id,mode,trainer_id,capacity,starts_on,status,created) VALUES ('${id}','${id}','${course}','${mode}','t1',10,${starts},'${status}',1)`);

test('with no batches the hero still shows the planned programme', async () => {
  const r = await I.heroIntakes(db, NOW);
  assert.equal(r.length, 1); assert.equal(r[0].kind, 'programme'); assert.equal(r[0].status, 'planned'); assert.equal(r[0].title, 'Agentic Software Engineering');
  assert.deepEqual(await I.heroIntakes(null, NOW).then(x => x.map(i => i.kind)), ['programme'], 'no database: the programme alone');
});

test('ongoing first, then scheduled by date, then planned; hidden courses and finished batches are left out; one entry per course; the programme always has a place', async () => {
  await b('b1', 'generative-ai', 'running', NOW - 20 * DAY);
  await b('b2', 'cloud-devops', 'open', NOW + 9 * DAY, 'online');
  await b('b3', 'data-science', 'planned', NOW + 40 * DAY);
  await b('b4', 'dca', 'running', NOW - 5 * DAY);                       // a TCPS course: not public on the school site
  await b('b5', 'generative-ai', 'open', NOW + 3 * DAY);                // a second batch of the same course
  await b('b6', 'mern-full-stack', 'completed', NOW - 90 * DAY);        // finished
  await b('b7', 'mern-full-stack', 'open', NOW - 40 * DAY);             // an "open" batch whose start date has long passed
  const r = await I.heroIntakes(db, NOW);
  assert.deepEqual(r.map(x => x.status), ['ongoing', 'scheduled', 'planned', 'planned']);
  assert.deepEqual(r.map(x => x.kind), ['course', 'course', 'course', 'programme']);
  assert.equal(r[0].title, 'Applied Generative AI with Python'); assert.match(r[0].when, /^Started /);
  assert.equal(r[1].title, 'Cloud & DevOps'); assert.match(r[1].when, /^Starts /); assert.equal(r[1].mode, 'Online');
  assert.match(r[2].when, /^Planned for /);
  assert.ok(!r.some(x => /DCA|MERN/.test(x.title)), 'hidden and stale batches are not shown');
  assert.equal(r[3].href, '/school/programmes/fs-mse-ai');
});
