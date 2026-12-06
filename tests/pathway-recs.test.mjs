import test from 'node:test';
import assert from 'node:assert/strict';
import {loadLib} from './load-ts.mjs';

const load = await loadLib(['pathway-recs', 'taxonomy', 'programmes']);
const R = await load('pathway-recs'), T = await load('taxonomy'), P = await load('programmes');

test('every answer in the home page picker lands on a page that exists', () => {
  const all = R.pathwayRecs();
  assert.equal(Object.keys(all).length, 12, 'four profiles times three answers');
  for (const [key, r] of Object.entries(all)) {
    assert.notEqual(r.href, '/school/courses', key + ' fell back to the course list: its course or programme is not public');
    if (r.kind === 'course') assert.ok(T.publicCourseById(r.href.split('/').pop()), key + ' course is public: ' + r.href);
    else assert.ok(P.listedProgrammes.some(p => '/school/programmes/' + p.slug === r.href), key + ' programme is listed: ' + r.href);
    assert.ok(r.title && r.meta && r.cta, key + ' has a title, length and button text');
  }
});

test('hidden programmes are never recommended, and a removed course falls back to the course list', () => {
  for (const r of Object.values(R.recommendations).flatMap(x => Object.values(x))) if (r.kind === 'programme') assert.ok(!P.unlisted.has(r.id.toUpperCase()) , 'listed only');
  assert.equal(R.resolveRec({kind: 'course', id: 'no-such-course'}).href, '/school/courses');
  assert.equal(R.resolveRec({kind: 'programme', id: 'aml-di'}).href, '/school/courses');
});
