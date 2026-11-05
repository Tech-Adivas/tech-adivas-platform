import test from 'node:test';
import assert from 'node:assert/strict';
import {loadLib} from './load-ts.mjs';
import {newDb} from './pg-adapter.mjs';

const load = await loadLib(['studio', 'rbac']);
const S = await load('studio'), rbac = await load('rbac');
const {db, pg} = await newDb();
const denied = (p, status) => assert.rejects(p, e => e instanceof rbac.Denied && (status === undefined || e.status === status));
const user = (id, role) => db.prepare('INSERT INTO students(id,name,email,phone,place,password_hash,salt,created,role,audience) VALUES(?,?,?,?,?,?,?,?,?,?)').bind(id, id, id + '@adivas.test', '9000000000', 'Madurai', 'h', 's', 1, role, 'college').run();
for (const [id, role] of [['head', 'academic_head'], ['t1', 'trainer'], ['t2', 'trainer'], ['fin', 'finance_admin']]) await user(id, role);
await pg.exec(`INSERT INTO courses(id,title,category,summary,duration,fee,weeks,active) VALUES ('c1','Course One','x','s','6w',0,6,1),('c2','Course Two','x','s','6w',0,6,1)`);
const head = {id: 'head', role: 'academic_head'}, t1 = {id: 't1', role: 'trainer'};

test('only course managers can see or change who edits a course', async () => {
  await denied(S.courseEditors(db, t1, 'c1'), 403); await denied(S.setCourseEditor(db, t1, 'c1', 't1', true), 403); await denied(S.courseEditors(db, {id: 'fin', role: 'finance_admin'}, 'c1'), 403);
  const d = await S.courseEditors(db, head, 'c1'); assert.equal(d.editors.length, 0); assert.equal(d.candidates.length, 2);
});

test('an assigned trainer sees and edits only the assigned course; removing the access takes it away', async () => {
  assert.equal((await S.listStudioCourses(db, t1)).length, 0);
  await S.setCourseEditor(db, head, 'c1', 't1', true);
  assert.deepEqual((await S.listStudioCourses(db, t1)).map(c => c.id), ['c1']);
  assert.equal((await S.courseEditors(db, head, 'c1')).editors[0].id, 't1');
  await S.setCourseEditor(db, head, 'c1', 't1', true);                       // repeating is harmless
  assert.equal((await S.courseEditors(db, head, 'c1')).editors.length, 1);
  await denied(S.listVersions(db, t1, 'c2'), 403);                           // another course stays out of reach
  await S.setCourseEditor(db, head, 'c1', 't1', false);
  assert.equal((await S.listStudioCourses(db, t1)).length, 0);
  assert.equal(Number((await pg.query("SELECT count(*) n FROM audit WHERE action IN ('course-editor-add','course-editor-remove')")).rows[0].n), 3);
});

test('only an active trainer can be assigned, and an unknown course is refused', async () => {
  await denied(S.setCourseEditor(db, head, 'c1', 'fin', true), 400);
  await denied(S.setCourseEditor(db, head, 'nope', 't1', true), 404);
});
