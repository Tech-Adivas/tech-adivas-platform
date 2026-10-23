import test from 'node:test';
import assert from 'node:assert/strict';
import {loadLib} from './load-ts.mjs';
const load = await loadLib(['taxonomy', 'catalogue', 'path-finder', 'course-content-server']);
const T = await load('taxonomy'), P = await load('path-finder'), C = await load('course-content-server');

// "Find my course": three questions, up to three courses, only what the school teaches, never a course written for another audience.
const pool = T.publicCourses.map(c => ({id: c.id, title: c.title, level: c.level, weeks: c.weeks, outcome: C.loadCourseContent(c.id)?.oneLineOutcome ?? c.summary, tiers: [...new Set((C.loadCourseContent(c.id)?.audiences ?? []).map(a => a.tier))]}));
const everyAnswer = () => P.STAGES.flatMap(s => P.INTERESTS.flatMap(i => P.KNOWLEDGE.map(k => ({stage: s.id, interest: i.id, knowledge: k.id}))));

test('the same answers always give the same courses, at most three', () => {
  for (const a of everyAnswer()) { const r1 = P.findCourses(pool, a), r2 = P.findCourses(pool, a); assert.deepEqual(r1.map(s => s.course.id), r2.map(s => s.course.id)); assert.ok(r1.length <= 3, JSON.stringify(a)); }
});
test('every question has an answer that gives at least one course', () => {
  for (const a of everyAnswer()) assert.ok(P.findCourses(pool, a).length >= 1, JSON.stringify(a));
});
test('a young learners\' course is never shown to a college student or a working professional', () => {
  const schoolOnly = pool.filter(c => c.tiers.length === 1 && c.tiers[0] === 'school').map(c => c.id);
  assert.ok(schoolOnly.length >= 2, 'the data has young-learner courses');
  for (const a of everyAnswer()) for (const s of P.findCourses(pool, a)) { assert.ok(!schoolOnly.includes(s.course.id), s.course.id); assert.ok(s.course.tiers.includes(a.stage), `${s.course.id} is not written for ${a.stage}`); }
  assert.ok(P.INTERESTS.every(i => i.ids.every(id => !schoolOnly.includes(id))), 'no interest lists a young-learner course');
});
test('only courses the school teaches are offered: every interest lists real public courses', () => {
  const ids = new Set(T.publicCourses.map(c => c.id));
  for (const i of P.INTERESTS) { assert.ok(i.ids.length >= 1); for (const id of i.ids) assert.ok(ids.has(id), `${i.id}: ${id} is not a public course`); }
  assert.deepEqual(P.INTERESTS.map(i => i.id), ['ai', 'fullstack', 'data', 'cloud']);
  assert.ok(!/tally|digital marketing|accounting|office/i.test(JSON.stringify([P.INTERESTS, P.STAGES, P.KNOWLEDGE])));
});
test('knowledge steers the level: a confident learner is not sent to a beginner course, a newcomer meets the easiest first', () => {
  const rank = c => T.levels.find(l => l.id === c.level).rank;
  for (const stage of ['college', 'professional']) for (const interest of ['ai', 'fullstack', 'data']) {
    const conf = P.findCourses(pool, {stage, interest, knowledge: 'confident'}), nov = P.findCourses(pool, {stage, interest, knowledge: 'new'});
    assert.ok(conf.every(s => s.course.level !== 'beginner')); assert.ok(rank(nov[0].course) <= rank(conf[0].course), `${stage}/${interest}`);
  }
});
test('prerequisites: a newcomer is never offered Advanced C & C++, and results carry one plain line each', () => {
  for (const a of everyAnswer()) for (const s of P.findCourses(pool, a)) { assert.notEqual(s.course.id, 'advanced-c-c'); assert.ok(s.course.outcome.length > 10); }
});
test('the AI answers lead with AI development courses, not workplace-AI courses', () => {
  const r = P.findCourses(pool, {stage: 'professional', interest: 'ai', knowledge: 'some'}).map(s => s.course.id);
  assert.ok(!r.some(id => ['ai-for-hr', 'ai-for-finance', 'ai-for-teachers', 'ai-for-sales-marketing', 'ai-for-managers', 'ai-productivity'].includes(id)), r.join());
});
test('suitsSchool still keeps advanced and career-accelerator programmes out of the young learners\' tab', () => {
  for (const c of T.publicCourses.filter(c => c.level === 'advanced' || c.programType === 'career-accelerator')) assert.equal(P.suitsSchool(c), false, c.id);
});
