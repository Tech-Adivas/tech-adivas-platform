import test from 'node:test';
import assert from 'node:assert/strict';
import {loadLib} from './load-ts.mjs';

const load = await loadLib(['course-categories', 'taxonomy', 'catalogue']);
const {categories, categoryOf} = await load('course-categories');
const {publicCourses} = await load('taxonomy');

test('every public course is in exactly one catalogue category, and no category lists a course that is not public', () => {
  const ids = new Set(publicCourses.map(c => c.id));
  for (const c of publicCourses) assert.ok(categoryOf(c.id), c.id + ' has no category');
  const all = categories.flatMap(c => [...c.ids]);
  assert.equal(new Set(all).size, all.length, 'a course is listed twice');
  for (const id of all) assert.ok(ids.has(id), id + ' is not a public course');
});
