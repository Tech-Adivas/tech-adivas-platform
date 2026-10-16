import test from 'node:test';
import assert from 'node:assert/strict';
import {loadLib} from './load-ts.mjs';
import {newDb} from './pg-adapter.mjs';

const load = await loadLib(['rbac', 'corporate-queries']);
const rbac = await load('rbac'), C = await load('corporate-queries');
const school = await newDb(), corp = await newDb();
const denied = p => assert.rejects(p, e => e instanceof rbac.Denied && e.status === 403);
const mk = (id, role, email, active = 1) => school.db.prepare('INSERT INTO students(id,name,email,phone,place,password_hash,salt,created,role,active) VALUES(?,?,?,?,?,?,?,?,?,?)').bind(id, 'N ' + id, email, '9000000000', 'p', 'h', 's', 1, role, active).run();
await mk('owner', 'admin', 'M.Achappan@TechAdivas.com'); await mk('boss', 'institute_admin', 'boss@x.test'); await mk('sa', 'super_admin', 'sa@x.test');
await mk('tr', 'trainer', 'm.achappan@techadivas.com'.replace('m.', 'trainer.')); await mk('off', 'admin', 'off@x.test', 0);
const as = (id, role) => ({id, role});
for (let i = 0; i < 30; i++) await corp.db.prepare('INSERT INTO enquiries(id,name,email,phone,interest,message,created) VALUES(?,?,?,?,?,?,?)').bind('q' + i, 'Visitor ' + i, `v${i}@x.test`, '9000000000', 'Engineering: Cloud & DevOps', 'Hello ' + i, 1000 + i).run();
const V = 'm.achappan@techadivas.com';

test('only the one named account can see corporate queries; everyone else, and an unset setting, is refused', async () => {
  const list = (actor, viewer = V) => C.listCorporateQueries(school.db, corp.db, actor, undefined, viewer);
  const r = await list(as('owner', 'admin')); assert.equal(r.queries.length, 25); assert.ok(r.next);
  for (const a of [null, as('boss', 'institute_admin'), as('sa', 'super_admin'), as('tr', 'trainer'), as('off', 'admin'), as('ghost', 'admin')]) await denied(list(a));
  await denied(list(as('owner', 'admin'), ''));                      // nobody is named: nobody can see them
  delete process.env.CORPORATE_QUERIES_VIEWER; await denied(C.listCorporateQueries(school.db, corp.db, as('owner', 'admin')));   // setting absent
  await denied(list(as('owner', 'learner')));                         // the named person must hold an administrator role
  assert.equal(await C.mayViewCorporateQueries(school.db, as('owner', 'admin'), V), true);
  assert.equal(await C.mayViewCorporateQueries(school.db, as('boss', 'institute_admin'), V), false);
});

test('results are newest first, paged without gaps or repeats, and each view is audited', async () => {
  const a = as('owner', 'admin');
  const p1 = await C.listCorporateQueries(school.db, corp.db, a, undefined, V), p2 = await C.listCorporateQueries(school.db, corp.db, a, p1.next, V);
  assert.equal(p1.queries[0].id, 'q29'); assert.equal(p2.queries.length, 5); assert.equal(p2.next, null);
  assert.deepEqual([...p1.queries, ...p2.queries].map(q => q.id), Array.from({length: 30}, (_, i) => 'q' + (29 - i)));
  for (const bad of ['x', -1, NaN, {}]) assert.ok((await C.listCorporateQueries(school.db, corp.db, a, bad, V)).queries.length === 25, 'a bad cursor falls back to the first page');
  assert.ok((await school.pg.query("SELECT count(*)::int n FROM audit WHERE action='corporate-queries-view' AND actor='owner'")).rows[0].n >= 2);
});

test('the viewer account can be deactivated or its email changed to lose access at once', async () => {
  await school.pg.query("UPDATE students SET active=0 WHERE id='owner'"); await denied(C.listCorporateQueries(school.db, corp.db, as('owner', 'admin'), undefined, V));
  await school.pg.query("UPDATE students SET active=1,email='someone.else@x.test' WHERE id='owner'"); await denied(C.listCorporateQueries(school.db, corp.db, as('owner', 'admin'), undefined, V));
});
