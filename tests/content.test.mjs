import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync, readFileSync} from 'node:fs';
import {loadLib} from './load-ts.mjs';

const load = await loadLib(['catalogue', 'course-content']);
const {catalogue} = await load('catalogue');
const {validateCourse} = await load('course-content');

test('every catalogue course has authored content', () => {
  const missing = catalogue.filter(c => !existsSync(`content/courses/${c.id}.json`)).map(c => c.id);
  assert.deepEqual(missing, []);
});

for (const c of catalogue) {
  test(`content passes the quality gate: ${c.id}`, { skip: !existsSync(`content/courses/${c.id}.json`) && 'not authored' }, () => {
    const data = JSON.parse(readFileSync(`content/courses/${c.id}.json`, 'utf8'));
    assert.deepEqual(validateCourse(data, {id: c.id, weeks: c.weeks}), []);
    assert.equal(data.status === 'approved', false, 'AI-assisted drafts must not be marked approved without human review');
  });
}

test('the validator rejects broken content', () => {
  const good = JSON.parse(readFileSync('content/courses/computer-basics.json', 'utf8'));
  const weeks = 4;
  const bad = structuredClone(good); bad.questions[0].answer = 9;
  assert.ok(validateCourse(bad, {id: 'computer-basics', weeks}).some(e => /answer index/.test(e)));
  const noTamil = structuredClone(good); noTamil.questions[0].ta.q = 'English only text here';
  assert.ok(validateCourse(noTamil, {id: 'computer-basics', weeks}).some(e => /Tamil/.test(e)));
  const claim = structuredClone(good); claim.careerOutcomes[0] = 'Guaranteed placement';
  assert.ok(validateCourse(claim, {id: 'computer-basics', weeks}).some(e => /prohibited claim/.test(e)));
  const short = structuredClone(good); short.weeks.pop();
  assert.ok(validateCourse(short, {id: 'computer-basics', weeks}).some(e => /expected 4 entries/.test(e)));
});
