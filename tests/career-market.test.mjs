import test from 'node:test';
import assert from 'node:assert/strict';
import {COURSE_ROLES} from '../lib/career-market.ts';

test('every course shows one or two professional role titles, with no pay figures', () => {
  for (const [course, roles] of Object.entries(COURSE_ROLES)) {
    assert.ok(roles.length >= 1 && roles.length <= 2, course);
    for (const r of roles) assert.ok(typeof r === 'string' && r.length > 2 && !/[₹\d]|lakh|salary|pay/i.test(r), course + ': ' + r);
  }
});

test('role titles are professional: no assistant, trainee or intern titles', () => {
  for (const t of Object.values(COURSE_ROLES).flat()) assert.ok(!/assistant|trainee|intern\b|junior/i.test(t), t);
});

test('courses that are not a job route show no roles', () => {
  for (const id of ['ai-explorers-kids', 'ai-creative-coding-teens', 'ai-everyday-basics', 'ai-mock-interview', 'resume-building', 'ai-for-teachers', 'ai-for-managers', 'ai-prompt-engineering', 'c-c-foundation', 'c-c-foundation-advanced-combined-programme', 'advanced-c-c']) assert.equal(COURSE_ROLES[id], undefined, id);
});
