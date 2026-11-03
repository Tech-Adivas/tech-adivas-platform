import test from 'node:test';
import assert from 'node:assert/strict';
import {loadLib} from './load-ts.mjs';

const load = await loadLib(['catalogue', 'taxonomy', 'course-fees.seed']);
const {catalogue} = await load('catalogue');
const t = await load('taxonomy');
const {initialFees} = await load('course-fees.seed');

test('every catalogue record is classified exactly once and none is duplicated', () => {
  assert.equal(t.courses.length, catalogue.length);
  assert.equal(new Set(t.courses.map(c => c.id)).size, catalogue.length);
});

test('program type, subject and level are valid and independent attributes', () => {
  const types = new Set(t.programTypes.map(x => x.id)), subs = new Set(t.subjects.map(x => x.id)), lvls = new Set(t.levels.map(x => x.id));
  for (const c of t.courses) {
    assert.ok(types.has(c.programType), c.id + ' program type');
    assert.ok(subs.has(c.subject), c.id + ' subject');
    assert.ok(lvls.has(c.level), c.id + ' level');
  }
  // Not all diplomas are basic and not all non-diplomas are advanced.
  const diplomaLevels = new Set(t.courses.filter(c => c.programType === 'diploma').map(c => c.level));
  const nonDiplomaLevels = new Set(t.courses.filter(c => !['diploma', 'advanced-diploma'].includes(c.programType)).map(c => c.level));
  assert.ok(diplomaLevels.size >= 3, 'diplomas span several levels');
  assert.ok(nonDiplomaLevels.has('foundation') && nonDiplomaLevels.has('advanced'));
});

test('public course data carries no fee fields; hours, weeks and titles are unchanged from verified records', () => {
  for (const c of t.courses) {
    const src = catalogue.find(x => x.id === c.id);
    assert.equal('fee' in c, false, c.id + ' must not expose a fee');
    assert.equal('fee' in src, false);
    assert.equal(c.hours, src.hours); assert.equal(c.weeks, src.weeks); assert.equal(c.title, src.title);
  }
});

test('the internal fee seed covers every course and preserves Cloud & DevOps at 34,900', () => {
  assert.deepEqual(Object.keys(initialFees).sort(), catalogue.map(c => c.id).sort());
  assert.equal(initialFees['cloud-devops'], 34900);
  assert.ok(Object.values(initialFees).every(n => Number.isInteger(n) && n > 0));
});

test('Cloud & DevOps is a single record', () => {
  const matches = t.courses.filter(c => /cloud\s*&\s*devops/i.test(c.title));
  assert.equal(matches.length, 1);
  assert.equal(matches[0].subject, 'cloud-devops');
  assert.equal(matches[0].level, 'advanced');
});

test('example classifications from the brief', () => {
  assert.deepEqual([t.courseById('python-foundation-programming-foundation-with-python').subject, t.courseById('python-foundation-programming-foundation-with-python').level], ['programming', 'beginner']);
  assert.equal(t.courseById('das').subject, 'accounting');
  assert.equal(t.courseById('das').programType, 'diploma');
});

test('filters combine and are independent', () => {
  const advProg = t.filterCourses(t.courses, {subject: 'programming', level: 'advanced'});
  assert.ok(advProg.length > 0 && advProg.every(c => c.subject === 'programming' && c.level === 'advanced'));
  assert.equal(t.filterCourses(t.courses, {}).length, t.courses.length);
  assert.equal(t.filterCourses(t.courses, {query: 'tally'}).every(c => /tally/i.test(c.title + c.summary + c.topics.join(' '))), true);
  const short = t.filterCourses(t.courses, {duration: 'short'});
  assert.ok(short.length && short.every(c => c.weeks <= 8));
  assert.equal(t.filterCourses(t.courses, {query: 'zzzz-no-match'}).length, 0);
});

test('related courses share the subject and never include the course itself', () => {
  for (const c of t.courses) {
    for (const r of t.relatedCourses(c)) { assert.equal(r.subject, c.subject); assert.notEqual(r.id, c.id); }
  }
});

test('no placement guarantee, accreditation or institutional-affiliation claims in catalogue text', () => {
  const text = JSON.stringify(catalogue);
  assert.doesNotMatch(text, /guarantee|100% placement|IIT|NPTEL|accredited by|AICTE approved/i);
});
