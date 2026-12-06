import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {loadCourseContent} from '../lib/course-content-server.ts';
import {cardFacts} from '../lib/course-card-facts.ts';
import {COURSE_ROLES} from '../lib/career-market.ts';
const facts = id => cardFacts(loadCourseContent(id), COURSE_ROLES[id]);

test('card lines come from the course itself, with roles when its career line names them and skills otherwise', () => {
  const ds = facts('data-science');
  assert.match(ds.ship, /churn/i);
  assert.equal(ds.roles, 'Data Scientist · Data Analyst');
  const ai = facts('ai-prompt-engineering');
  assert.ok(ai.ship && !ai.roles && ai.skills.split(' · ').length === 3, 'no roles line: the card shows skills');
  assert.deepEqual(cardFacts(null), {});
});

test('card lines carry no pay or job-count figures', () => {
  for (const id of ['data-science', 'cloud-devops', 'digital-marketing', 'generative-ai']) {
    const f = JSON.stringify(facts(id));
    assert.ok(!/₹|lpa|salary|package|openings|guarantee/i.test(f), id);
  }
});

test('submitting a quiz does not ask "are you sure"', () => {
  const src = readFileSync(new URL('../app/learn/quiz/page.tsx', import.meta.url), 'utf8');
  assert.ok(!/window\.confirm|\bconfirm\(/.test(src));
});

test('the 14 courses that lead to entry-level roles show roles; the 11 that do not, show none', () => {
  const withRoles = ['data-analytics-power-bi', 'ai-machine-learning', 'business-accounting', 'tally-prime-gst', 'ai-for-finance', 'computer-basics',
    'ai-agents-builder', 'ai-security-reliability', 'rag-quality-evaluation', 'ai-business-data-analysis', 'ops-supply-chain-analytics', 'ai-workflow-automation', 'ai-productivity', 'ai-for-hr'];
  const without = ['ai-explorers-kids', 'ai-creative-coding-teens', 'ai-everyday-basics', 'ai-mock-interview', 'resume-building', 'ai-for-teachers', 'ai-for-managers',
    'ai-prompt-engineering', 'c-c-foundation', 'c-c-foundation-advanced-combined-programme', 'advanced-c-c'];
  for (const id of withRoles) { const r = facts(id).roles; assert.ok(r && r.length >= 8 && !/placement|promise|supervis|authoris|assistant|trainee|intern\b/i.test(r), id + ': ' + r); }
  for (const id of without) { const f = facts(id); assert.equal(f.roles, undefined, id); assert.ok(f.skills, id + ' shows skills instead'); }
});
