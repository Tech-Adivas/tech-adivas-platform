import test from 'node:test';
import assert from 'node:assert/strict';
import {loadLib} from './load-ts.mjs';
import {newDb} from './pg-adapter.mjs';

// The admin course registry: permissions, validation, soft and hard delete, audit rows and compare-and-set conflicts.
const load = await loadLib(['rbac', 'courses', 'invalid', 'taxonomy', 'sites']);
const rbac = await load('rbac'), courses = await load('courses');
const {db, pg} = await newDb();
const now = Date.now();
const users = {sa: 'super_admin', ah: 'academic_head', t1: 'trainer', c1: 'counsellor', f1: 'finance_admin'};
for (const [id, role] of Object.entries(users)) await db.prepare('INSERT INTO students(id,name,email,phone,place,password_hash,salt,created,role) VALUES(?,?,?,?,?,?,?,?,?)').bind(id, 'Name ' + id, id + '@x.in', '9000000000', 'Madurai', 'h', 's', now, role).run();
const as = id => ({id, role: users[id]});
const good = {id: 'data-literacy', title: 'Data Literacy', category: 'Data', summary: 'Reading and questioning data in daily work.', weeks: 8};
const exp = r => ({title: r.title, category: r.category, summary: r.summary, weeks: r.weeks, active: r.active});
const row = async id => (await courses.listCourses(db, as('ah'))).courses.find(c => c.id === id);
const audits = async a => (await pg.query('SELECT * FROM audit WHERE action=$1', [a])).rows;
const refused = (p, s) => assert.rejects(p, e => e instanceof rbac.Denied && e.status === s);

test('permissions: only the academic head and super administrator may read or write', async () => {
  for (const u of ['t1', 'c1', 'f1']) { await refused(courses.listCourses(db, as(u)), 403); await refused(courses.createCourse(db, as(u), good), 403); }
  await assert.rejects(courses.listCourses(db, null), e => e.status === 401 || e.status === 403);
  assert.equal((await courses.listCourses(db, as('sa'))).canWrite, true);
  assert.equal((await courses.listCourses(db, as('ah'))).canWrite, true);
});

test('create: validates, starts off with fee 0, months-only label, audited, id unique', async () => {
  for (const bad of [{id: 'Bad Id'}, {id: 'x'}, {title: 'ab'}, {category: ''}, {summary: 'short'}, {weeks: 0}, {weeks: 105}, {weeks: 'x'}])
    await assert.rejects(courses.createCourse(db, as('ah'), {...good, ...bad}), e => e.status === 400);
  await courses.createCourse(db, as('ah'), good);
  const r = await row('data-literacy');
  assert.equal(r.active, false); assert.equal(r.site, 'Registry only'); assert.match(r.months, /month/); assert.doesNotMatch(r.months, /hour/i);
  assert.equal(Number((await pg.query("SELECT fee FROM courses WHERE id='data-literacy'")).rows[0].fee), 0);
  assert.equal((await audits('course-create')).length, 1);
  await assert.rejects(courses.createCourse(db, as('sa'), good), e => e.status === 400 && /already exists/.test(e.message));
});

test('edit: regenerates label, keeps id, audits, and a stale edit gets a 409', async () => {
  const r = await row('data-literacy');
  await courses.updateCourse(db, as('ah'), r.id, {...good, title: 'Data Literacy Plus', weeks: 12, active: true, expected: exp(r)});
  const n = await row('data-literacy');
  assert.equal(n.title, 'Data Literacy Plus'); assert.equal(n.weeks, 12); assert.equal(n.active, true); assert.notEqual(n.months, r.months);
  assert.equal((await audits('course-update')).length, 1);
  await refused(courses.updateCourse(db, as('sa'), r.id, {...good, title: 'Other', active: true, expected: exp(r)}), 409);
  assert.equal((await row('data-literacy')).title, 'Data Literacy Plus');
  await assert.rejects(courses.updateCourse(db, as('sa'), r.id, {...good, weeks: 500, active: true, expected: exp(n)}), e => e.status === 400);
  await refused(courses.updateCourse(db, as('t1'), r.id, {...good, active: true, expected: exp(n)}), 403);
});

test('deactivate and reactivate are reversible and audited; a stale toggle conflicts', async () => {
  const r = await row('data-literacy');
  await courses.deactivateCourse(db, as('ah'), r.id, {expected: exp(r)});
  assert.equal((await row(r.id)).active, false);
  await refused(courses.deactivateCourse(db, as('sa'), r.id, {expected: exp(r)}), 409);
  await courses.reactivateCourse(db, as('ah'), r.id, {expected: exp(await row(r.id))});
  assert.equal((await row(r.id)).active, true);
  assert.equal((await audits('course-deactivate')).length, 1); assert.equal((await audits('course-reactivate')).length, 1);
});

test('hard delete: needs the typed id, is refused with dependents, succeeds without, and is audited', async () => {
  await courses.createCourse(db, as('ah'), {...good, id: 'temp-one', title: 'Temporary One'});
  await assert.rejects(courses.deleteCourse(db, as('ah'), 'temp-one', 'nope'), e => e.status === 400);
  await pg.query("INSERT INTO batches(id,code,course_id,mode,trainer_id,capacity,starts_on,status,created) VALUES('b-t','B-T','temp-one','online','t1',10,$1,'planned',$1)", [now]).catch(async () => {
    await pg.query("INSERT INTO course_fees(course_id,amount,updated_by,updated) VALUES('temp-one',0,'sa',$1)", [now]); });
  const blocked = await courses.blockers(db, 'temp-one');
  assert.ok(blocked.length >= 1);
  await assert.rejects(courses.deleteCourse(db, as('sa'), 'temp-one', 'temp-one'), e => e instanceof rbac.Denied && e.status === 409 && /still used by/.test(e.message));
  assert.ok(await row('temp-one'));
  await pg.query("DELETE FROM batches WHERE course_id='temp-one'"); await pg.query("DELETE FROM course_fees WHERE course_id='temp-one'");
  await refused(courses.deleteCourse(db, as('t1'), 'temp-one', 'temp-one'), 403);
  await courses.deleteCourse(db, as('sa'), 'temp-one', 'temp-one');
  assert.equal(await row('temp-one'), undefined);
  assert.equal((await audits('course-delete')).length, 1);
});

test('a catalogue course can never be hard-deleted, only deactivated', async () => {
  await pg.query("INSERT INTO courses(id,title,category,summary,duration,fee,weeks) VALUES('dca','DCA','x','s','8w',0,8)");
  assert.equal(courses.inCatalogue('dca'), true);
  await refused(courses.deleteCourse(db, as('sa'), 'dca', 'dca'), 409);
  assert.ok(await row('dca'));
  const r = await row('dca'); assert.notEqual(r.site, 'Registry only');
  await courses.deactivateCourse(db, as('ah'), 'dca', {expected: exp(r)});
});
