import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {loadCourseContent} from '../lib/course-content-server.ts';
import {cardFacts} from '../lib/course-card-facts.ts';

test('card lines come from the course itself, with roles when its career line names them and skills otherwise', () => {
  const ds = cardFacts(loadCourseContent('data-science'));
  assert.match(ds.ship, /churn/i);
  assert.match(ds.roles, /junior data analyst/);
  assert.equal(ds.skills, undefined);
  const ai = cardFacts(loadCourseContent('ai-machine-learning'));
  assert.ok(ai.ship && !ai.roles && ai.skills.split(' · ').length === 3);
  assert.deepEqual(cardFacts(null), {});
});

test('card lines carry no pay or job-count figures', () => {
  for (const id of ['data-science', 'cloud-devops', 'digital-marketing', 'generative-ai']) {
    const f = JSON.stringify(cardFacts(loadCourseContent(id)));
    assert.ok(!/₹|lpa|salary|package|openings|guarantee/i.test(f), id);
  }
});

test('submitting a quiz does not ask "are you sure"', () => {
  const src = readFileSync(new URL('../app/learn/quiz/page.tsx', import.meta.url), 'utf8');
  assert.ok(!/window\.confirm|\bconfirm\(/.test(src));
});
