import test from 'node:test';
import assert from 'node:assert/strict';
import {loadLib} from './load-ts.mjs';

const load = await loadLib(['catalogue', 'taxonomy', 'course-search']);
const T = await load('taxonomy'), S = await load('course-search');
const ids = (q, opts) => S.searchCourses(T.publicCourses, q, opts).items.map(c => c.id);

test('"java" finds the Java programmes first and does not drag in JavaScript ones', () => {
  const r = ids('java');
  assert.ok(r.length >= 1 && r.includes('java-full-stack-ai'));
  assert.ok(!r.includes('mern-full-stack') && !r.includes('frontend-development-with-ai'), 'java is not javascript');
  assert.ok(/java/i.test(T.courseById(r[0]).title), 'a title match comes first');
});

test('part-typed words, one wrong letter and short names all work', () => {
  assert.ok(ids('jav').includes('java-full-stack-ai'), 'part-typed');
  assert.ok(ids('pyton').includes('python-full-stack-genai'), 'one wrong letter');
  assert.ok(ids('js').includes('mern-full-stack'), 'js means javascript');
  assert.ok(ids('ml').includes('ai-machine-learning'), 'ml means machine learning');
  assert.ok(ids('powerbi').includes('data-analytics-power-bi') && ids('power bi').includes('data-analytics-power-bi'), 'power bi, joined or apart');
});

test('short words never match the start of an unrelated longer word', () => {
  assert.deepEqual(ids('dotnet'), [], '"net" is not "network" or "internet"');
  for (const id of ids('cad')) assert.ok(/cad|design|drawing/i.test(JSON.stringify(T.courseById(id)).slice(0, 3000)), id + ' is about CAD');
  assert.ok(ids('seo').every(id => /market|seo/i.test(JSON.stringify(T.courseById(id)))), 'seo only finds marketing programmes');
});

test('every word must match; a miss falls back to the closest programmes, and nonsense finds nothing', () => {
  assert.deepEqual(ids('zzzzqq'), []);
  const strict = S.searchCourses(T.publicCourses, 'ethical hacking', {loose: false});
  const loose = S.searchCourses(T.publicCourses, 'ethical hacking');
  assert.equal(strict.partial, false);
  assert.ok(loose.items.length >= strict.items.length);
  assert.equal(S.searchCourses(T.publicCourses, '').items.length, T.publicCourses.length, 'an empty search lists everything');
  assert.deepEqual(ids('python full stack').slice(0, 1), ['python-full-stack-genai'], 'the best match is first');
});

test('the catalogue filter uses the same search and still honours the other filters', () => {
  const all = T.filterCourses(T.publicCourses, {query: 'java'}).map(c => c.id);
  assert.deepEqual(all, ids('java', {loose: false}));
  const beginner = T.filterCourses(T.publicCourses, {query: 'ai', level: 'beginner'});
  assert.ok(beginner.length >= 1 && beginner.every(c => c.level === 'beginner'));
});
