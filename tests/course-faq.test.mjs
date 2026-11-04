import test from 'node:test';
import assert from 'node:assert/strict';
import {loadLib} from './load-ts.mjs';
const load = await loadLib(['course-faq', 'seo']);
const F = await load('course-faq'), S = await load('seo');
test('course FAQ answers use only the page facts, and the markup matches them', () => {
  const qa = F.courseFaq({title: 'Python Full Stack', weeks: 20, hoursPerWeek: 6, fee: 39900, nextBatch: {mode: 'online', startsOn: Date.UTC(2026, 11, 1)}, instalments: true});
  assert.equal(qa.length, 4); assert.match(qa[1][1], /39,900/); assert.match(qa[1][1], /instalments/); assert.match(qa[2][1], /December 2026/);
  const none = F.courseFaq({title: 'X', weeks: 4, hoursPerWeek: 5, nextBatch: null, instalments: false});
  assert.match(none[1][1], /counsellor/); assert.doesNotMatch(none[1][1], /₹/); assert.match(none[2][1], /No batch date/);
  const ld = S.faqLd(qa); assert.equal(ld['@type'], 'FAQPage'); assert.equal(ld.mainEntity.length, 4);
});
test('course data carries level, time required and workload; school data carries a contact point', () => {
  const c = S.courseLd({id: 'x', title: 'X', description: 'd', weeks: 8, hours: 80, level: 'Beginner', batches: [{mode: 'online', startsOn: Date.UTC(2026, 11, 1), code: 'X-1'}]});
  assert.equal(c.timeRequired, 'PT80H'); assert.equal(c.educationalLevel, 'Beginner'); assert.equal(c.hasCourseInstance[0].courseWorkload, 'P8W');
  const s = S.schoolLd(); assert.equal(s.contactPoint.contactType, 'admissions'); assert.ok(s['@id']);
});
