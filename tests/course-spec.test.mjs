import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync, readdirSync} from 'node:fs';
import {loadLib} from './load-ts.mjs';

const load = await loadLib(['public-course-overview', 'quarantine']);
const {publicCourseOverview} = await load('public-course-overview');

test('every course file can fill the standard page template, and what is assessed is named without marks', () => {
  for (const f of readdirSync('content/courses').filter(x => x.endsWith('.json'))) {
    const o = publicCourseOverview(JSON.parse(readFileSync('content/courses/' + f, 'utf8')));
    assert.ok(o.outcomes.length >= 3, f + ': at least three outcomes');
    assert.ok(o.modules.length > 0 && o.tools.length > 0 && o.assessedBy.length > 0, f + ': syllabus, tools and what is assessed');
    assert.ok(o.assessedBy.every(x => !/[\d%]/.test(x)), f + ': no marks or weights in the public assessment summary');
  }
});

test('the course page uses the shared template and keeps the lead form, fee and structured data', () => {
  const page = readFileSync('app/school/courses/[id]/page.tsx', 'utf8');
  for (const needle of ['CourseSpec', 'LeadForm', 'CourseFee', 'JsonLd', 'courseLd', 'flagshipH1']) assert.ok(page.includes(needle), needle);
  assert.ok(!/careerOutcomes/.test(readFileSync('app/course-spec.tsx', 'utf8') + readFileSync('lib/public-course-overview.ts', 'utf8')), 'career outcomes stay out of the public page');
});
