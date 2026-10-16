import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {loadLib} from './load-ts.mjs';

const load = await loadLib(['course-content', 'validate', 'question-import', 'curriculum-overlay']);
const O = await load('curriculum-overlay'), CC = await load('course-content');
const course = id => JSON.parse(readFileSync(`content/courses/${id}.json`, 'utf8'));
const IDS = ['cyber-security', 'dca', 'python-foundation-programming-foundation-with-python'];

test('a course extracted as curriculum text and applied back is unchanged (so nothing structural can drift)', () => {
  for (const id of IDS) { const c = course(id), o = O.overlayFromCourse(c); assert.equal(JSON.stringify(O.applyOverlay(c, o)), JSON.stringify(c), id); }
});
test('the extracted curriculum text fits its own course: no errors', () => {
  for (const id of IDS) { const c = course(id), r = O.checkOverlay(O.overlayFromCourse(c), O.briefFromCourse(c)); assert.deepEqual(r.errors, [], id); }
});
test('a file that does not fit the course is refused, not partly applied', () => {
  const c = course('dca'), brief = O.briefFromCourse(c), o = O.overlayFromCourse(c);
  assert.ok(O.checkOverlay({...o, id: 'other-course'}, brief).errors.some(e => /id must be/.test(e)));
  assert.ok(O.checkOverlay({...o, weeks: o.weeks.slice(1)}, brief).errors.some(e => /weeks: exactly/.test(e)), 'a different number of weeks');
  assert.ok(O.checkOverlay({...o, labs: o.labs.slice(0, -1)}, brief).errors.some(e => /labs: exactly/.test(e)));
  const r = O.importFile(c, 'x.json', JSON.stringify({...o, weeks: o.weeks.slice(1)}));
  assert.equal(r.message, ''); assert.ok(r.errors.length); assert.equal(r.course, c, 'the draft is untouched');
});
test('quality problems are warnings, so an unfinished draft can still be saved; but a promise is always flagged', () => {
  const c = course('dca'), o = O.overlayFromCourse(c); o.weeks[0].title = 'Weekly deliverable: x evidence'; o.oneLineOutcome = 'We guarantee a job after this course for every single student.';
  const r = O.checkOverlay(o, O.briefFromCourse(c)); assert.deepEqual(r.errors, []);
  assert.ok(r.warnings.some(w => /generic template wording/.test(w)) && r.warnings.some(w => /prohibited claim/.test(w)));
});
test('the weekly plan CSV round-trips and only changes what the spreadsheet changed', () => {
  const c = course('python-foundation-programming-foundation-with-python'), csv = O.weeksToCsv(c), r = O.applyWeeksCsv(c, csv);
  assert.equal(r.applied, c.weeks.length); assert.deepEqual(r.errors, []); assert.equal(JSON.stringify(r.course), JSON.stringify(c));
  const edited = csv.replace(c.weeks[2].title, 'A new and clearer title for week three'), r2 = O.applyWeeksCsv(c, edited);
  assert.equal(r2.course.weeks[2].title, 'A new and clearer title for week three'); assert.equal(r2.course.weeks[2].hours, c.weeks[2].hours, 'hours never come from a file'); assert.equal(r2.course.weeks.length, c.weeks.length);
});
test('the syllabus CSV round-trips, numbers units in order and keeps hours and ids', () => {
  const c = course('cyber-security'), csv = O.modulesToCsv(c), r = O.applyModulesCsv(c, csv);
  assert.equal(r.applied, c.modules.length); assert.equal(JSON.stringify(r.course), JSON.stringify(c));
  const plain = csv.replace(c.syllabus.modules[0].units[0], 'A topic typed without its unit number'), r2 = O.applyModulesCsv(c, plain);
  assert.match(r2.course.syllabus.modules[0].units[0], /^Unit 1\.1: A topic typed without its unit number/);
  assert.equal(r2.course.syllabus.modules[0].hours, c.syllabus.modules[0].hours);
});
test('CSV problems are reported by row: unknown week, missing cells, wrong header', () => {
  const c = course('dca');
  const bad = O.applyWeeksCsv(c, 'week,title,topics,lab,deliverable,checkpoint\r\n99,T,"a\nb",l,d,c\r\n1,,,,,\r\n');
  assert.equal(bad.applied, 0); assert.ok(bad.errors.some(e => /week "99"/.test(e)) && bad.errors.some(e => /Week 1: .* all needed/.test(e)));
  assert.ok(O.applyWeeksCsv(c, 'foo,bar\r\n1,2\r\n').errors[0].includes('header row'));
  assert.ok(O.importFile(c, 'x.csv', 'foo,bar\r\n1,2\r\n').errors[0].includes('not a weekly plan'));
});
test('a course without an imported syllabus accepts only a full course file', () => {
  const c = course('computer-basics'); assert.equal(O.briefFromCourse(c), null);
  const r = O.importFile(c, 'o.json', JSON.stringify({id: 'computer-basics', weeks: [], modules: []})); assert.match(r.errors[0], /only a full course file/);
});
test('a full course file for this course replaces the draft; a file for another course is refused', () => {
  const c = course('dca'); const r = O.importFile(c, 'full.json', JSON.stringify(c)); assert.equal(r.errors.length, 0); assert.match(r.message, /Replaced the whole draft/);
  assert.match(O.importFile(c, 'full.json', JSON.stringify({...c, id: 'dcad'})).errors[0], /for "dcad"/);
  assert.deepEqual(CC.validateCourse(r.course, {id: 'dca', weeks: c.weeks.length}), []);
});
