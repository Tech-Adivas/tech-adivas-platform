import test from 'node:test';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {loadLib} from './load-ts.mjs';

const load = await loadLib(['catalogue', 'taxonomy', 'course-fees.seed']);
const {catalogue} = await load('catalogue');
const t = await load('taxonomy');
const {initialFees} = await load('course-fees.seed');
const {proposedAIIds} = await load('proposed-ai-courses');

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
  assert.ok(nonDiplomaLevels.has('beginner') && nonDiplomaLevels.has('advanced'));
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
  assert.deepEqual(Object.keys(initialFees).sort(), catalogue.map(c => c.id).sort(), 'every course has a fee: the 54 from the October 2026 workbook and 15 approximate ones set on 2026-10-22');
  assert.equal(Object.keys(initialFees).length, catalogue.length);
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

test('course length is shown in months (four teaching weeks to a month), never as raw weeks', () => {
  const d = t.durationLabel;
  assert.equal(d(4), '1 month'); assert.equal(d(6), '1.5 months'); assert.equal(d(8), '2 months'); assert.equal(d(10), '2.5 months'); assert.equal(d(12), '3 months');
  assert.equal(d(18), '4.5 months'); assert.equal(d(22), '5.5 months'); assert.equal(d(24), '6 months'); assert.equal(d(48), '1 year'); assert.equal(d(2), '2 weeks'); assert.equal(d(1), '1 week'); assert.equal(d(0), '');
  assert.ok(t.durationBands.every(b => /month/.test(b.label)), 'filter bands are worded in months');
  assert.deepEqual(t.durationBands.map(b => b.id), ['short', 'medium', 'long', 'extended'], 'band ids and boundaries are unchanged');
  for (const c of catalogue) assert.doesNotMatch(c.duration.replace(/^1 week$/, ''), /weeks?\b/i, `${c.id} duration is in months: ${c.duration}`);
});

test('items shorter than a week read simply "1 week"', () => {
  for (const id of ['resume-building', 'ai-mock-interview']) { const c = catalogue.find(x => x.id === id); assert.equal(c.weeks, 1); assert.equal(c.duration, '1 week'); }
});

test('intensive pace is an arithmetic estimate at 18 hours a week and only shown when it is genuinely quicker', () => {
  assert.equal(t.INTENSIVE_HOURS_PER_WEEK, 18);
  assert.equal(t.intensiveWeeks(72, 10), 4);     // Core Java Foundation: 72 h
  assert.equal(t.intensiveWeeks(48, 8), 3);
  assert.equal(t.intensiveWeeks(288, 24), 16);
  assert.equal(t.intensiveWeeks(6, 1), null, 'a one-week course has no intensive variant');
  assert.equal(t.intensiveWeeks(36, 2), null, 'already as fast as the intensive pace');
  assert.equal(t.intensiveWeeks(0, 10), null);
});

test('course search forgives spacing, hyphens and joined words', async () => {
  const {courses, filterCourses} = await load('taxonomy');
  const ids = q => filterCourses(courses, {query: q}).map(c => c.id).sort().join();
  assert.ok(ids('e-commerce').includes('pgdecom'), 'e-commerce finds the e-commerce programme');
  assert.equal(ids('ecommerce'), ids('e-commerce')); assert.equal(ids('E Commerce'), ids('e-commerce'));
  assert.ok(ids('cybersecurity').includes('cyber-security') && ids('cyber security').includes('cyber-security'));
  assert.ok(ids('power bi').includes('data-analytics-power-bi') && ids('powerbi').includes('data-analytics-power-bi'));
  assert.ok(filterCourses(courses, {query: 'python foundation'}).some(c => c.id.startsWith('python-foundation')), 'every typed word must match, in any order');
  assert.equal(filterCourses(courses, {query: 'zzzzqq'}).length, 0);
  assert.equal(filterCourses(courses, {query: ''}).length, courses.length);
});

 test('entry levels use Beginner and legacy filters remain valid', () => {
 assert.deepEqual(t.levels.map(x => x.label), ['Beginner', 'Intermediate', 'Advanced', 'Professional Specialisation']);
 for (const level of ['basic', 'foundation', 'foundational']) assert.deepEqual(t.filterCourses(t.courses, {level}), t.filterCourses(t.courses, {level: 'beginner'}));
 assert.equal(t.courseById('generative-ai').level, 'intermediate');
 });


test('Tally catalogue and fallback retain the agreed eight-week, 100-hour programme', () => {
  const course=t.courseById('tally-prime-gst');
  const body=JSON.parse(readFileSync('content/courses/tally-prime-gst.json','utf8'));
  assert.equal(course.weeks,8);assert.equal(course.hours,100);assert.equal(course.hoursPerWeek,12.5);
  assert.equal(body.weeks.length,course.weeks);assert.deepEqual(body.weeks.map(w=>w.n),[1,2,3,4,5,6,7,8]);
  assert.equal(course.duration,'2 months · 100 training hrs');
});

test('Office has one programme with a beginner bridge and unchanged core duration', () => {
  assert.equal(t.courseById('complete-beginner-complete-beginner-office-programme'), undefined);
  assert.equal(t.courseById('ai-content-design'), undefined);   // retired 2026-10-25: merged into Digital Marketing with AI and AI for Sales and Marketing
  const c=t.courseById('office-office-skills-word-excel-powerpoint');
  assert.equal(c.title,'Office Productivity: Word, Excel & PowerPoint');
  assert.equal(c.weeks,8); assert.equal(c.hours,48);
  assert.match(c.summary,/beginner bridge/);
});
