import test from 'node:test';
import assert from 'node:assert/strict';
import {ROLE_PAY, COURSE_ROLES, rolePay, courseRoles} from '../lib/career-market.ts';

test('every role shown for a course has market pay data with a source', () => {
  for (const [course, roles] of Object.entries(COURSE_ROLES)) {
    assert.ok(roles.length >= 1 && roles.length <= 2, course);
    for (const r of roles) {
      const p = ROLE_PAY[r];
      assert.ok(p, `${course}: no pay data for ${r}`);
      assert.ok(p.typical[0] > 0 && p.typical[0] < p.typical[1], r);
      if (p.start) assert.ok(p.start.range[0] <= p.start.range[1] && p.start.range[1] <= p.typical[1], r + ' starting band sits at or below the typical range');
      assert.match(p.updated, /^\d{1,2} Oct 2026$/);
      assert.match(p.slug, /^[a-z-]+$/);
    }
  }
});

test('role titles are professional: no assistant, trainee or intern titles', () => {
  const titles = [...Object.keys(ROLE_PAY), ...Object.values(COURSE_ROLES).flat()];
  for (const t of titles) assert.ok(!/assistant|trainee|intern\b|junior/i.test(t), t);
});

test('courses that are not a job route show no roles', () => {
  for (const id of ['ai-explorers-kids', 'ai-creative-coding-teens', 'ai-everyday-basics', 'ai-mock-interview', 'resume-building', 'ai-for-teachers', 'ai-for-managers', 'ai-prompt-engineering', 'c-c-foundation', 'c-c-foundation-advanced-combined-programme', 'advanced-c-c']) assert.equal(COURSE_ROLES[id], undefined, id);
});

test('pay is shown as a market range for the role, in lakh a year, with its source, never as a promise', () => {
  const r = rolePay('Data Analyst');
  assert.equal(r.typical, '₹6.5–7.2 lakh');
  assert.equal(r.start.range, '₹3.5–5.1 lakh');
  assert.match(r.note, /AmbitionBox, India, 1\.5 lakh salaries, updated 24 Oct 2026/);
  assert.equal(r.href, 'https://www.ambitionbox.com/profile/data-analyst-salary-salary'.replace('-salary-salary', '-salary'));
  assert.equal(courseRoles('data-science').length, 2);
  assert.deepEqual(courseRoles('resume-building'), []);
  assert.ok(!/guarantee|assured|promise/i.test(JSON.stringify(courseRoles('data-science'))));
});
