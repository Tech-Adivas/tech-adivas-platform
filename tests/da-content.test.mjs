// Integrity of the assembled Data Analytics & Power BI course and its question bank (run  node scripts/da/assemble.mjs  first).
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync, existsSync, statSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {loadLib} from './load-ts.mjs';
import {MODULES, build, LABS, COMPONENTS} from '../scripts/da/plan.mjs';
import {PACKS} from '../scripts/da/datasets.mjs';

const CC = await (await loadLib(['course-content']))('course-content');
const course = JSON.parse(readFileSync('content/courses/data-analytics-power-bi.json', 'utf8')), bank = JSON.parse(readFileSync('content/question-banks/data-analytics-power-bi.json', 'utf8'));
const facts = JSON.parse(readFileSync('content/datasets/data-analytics-power-bi/facts.json', 'utf8')), plan = build();
const everything = JSON.stringify([course, bank]);

test('the course passes the platform\'s own content validator and is a draft awaiting academic review', () => {
  assert.deepEqual(CC.validateCourse(course, {id: 'data-analytics-power-bi', weeks: 12}), []);
  assert.equal(course.status, 'draft'); assert.equal(course.meta.code, 'ADV-DA-201'); assert.equal(course.meta.guidedHours, 90);
});

test('nine modules, 98 lessons in plan order, 12 weeks of 7.5 hours, hours reconcile at every level', () => {
  assert.equal(course.modules.length, 9); assert.deepEqual(course.modules.map(m => m.hours), [6, 12, 12, 14, 18, 10, 6, 4, 8]);
  assert.deepEqual(course.lessons.map(l => l.id), plan.lessons.map(l => l.id));
  assert.equal(course.weeks.length, 12); assert.ok(course.weeks.every(w => w.hours === 7.5));
  assert.equal(course.lessons.reduce((a, l) => a + l.minutes, 0), 5400);
  assert.equal(course.lessons.filter(l => l.kind === 'theory').reduce((a, l) => a + l.minutes, 0), 1800);
  for (const m of course.modules) assert.equal(course.lessons.filter(l => l.module === m.id).reduce((a, l) => a + l.minutes, 0), m.hours * 60, m.id);
  assert.deepEqual(course.weeks.map(w => w.title), ['Analytics fundamentals and Excel introduction', 'Excel formulas, cleaning and PivotTables', 'Excel dashboard and SQL fundamentals', 'SQL joins, aggregations and business queries', 'Power BI Desktop and Power Query', 'Advanced Power Query and data modelling', 'Star schema and DAX fundamentals', 'DAX evaluation context and time intelligence', 'Advanced DAX and interactive visualisation', 'Dashboards, data storytelling and Power BI Service', 'Security, performance and AI-assisted analytics', 'Portfolio project and certification assessment']);
});

test('no empty lessons: every lesson carries the full structure', () => {
  for (const l of course.lessons) {
    assert.ok(l.explain.length >= 600 && l.objectives.length >= 3 && l.topics.length >= 2 && l.steps.length >= 3 && l.examples.length >= 1 && l.mistakes.length >= 2 && l.troubleshooting.length >= 2 && l.practice.length >= 2 && l.takeaways.length >= 3 && l.selfCheck.length === 3 && l.completion.length >= 40, l.id);
    for (const e of l.examples) assert.ok(e.code.length >= 5 && (e.lang !== 'sql' || /rows?[;)]/.test(e.expected)), `${l.id} ${e.title}`);
  }
});

test('at least 15 labs, each complete, with a rubric that sums to 100, known datasets and a weighted component', () => {
  assert.ok(course.labs.filter(l => l.kind === 'lab').length >= 15, 'labs'); assert.equal(course.labs.length, 21);
  const ds = new Set(course.datasets.map(d => d.id));
  for (const l of course.labs) {
    assert.ok(l.steps.length >= 6 && l.verification.length >= 4 && l.competencies.length >= 3 && l.software.length && l.prerequisites.length, l.code);
    assert.equal(l.rubric.reduce((a, r) => a + r.weight, 0), 100, l.code); for (const d of l.datasets) assert.ok(ds.has(d), l.code + ' ' + d);
    assert.ok(l.minutes >= 15 && l.week >= 1 && l.week <= 12, l.code);
  }
  for (const code of ['DA-L01', 'DA-L18', 'DA-EXAM', 'DA-CAP', 'DA-VIVA']) assert.ok(course.labs.find(l => l.code === code), code);
});

test('the grading framework and pass rules are exactly as specified', () => {
  const p = course.certification; assert.equal(p.overallPercent, 70);
  assert.deepEqual(p.components.map(c => [c.id, c.weight]), [['excel_sql', 20], ['pq_model', 20], ['dax_dash', 25], ['capstone', 25], ['viva', 10]]);
  assert.deepEqual(p.gates.map(g => [g.code, g.percent]), [['DA-EXAM', 60]]);
  assert.deepEqual(p.components.filter(c => c.mandatory).map(c => c.id).sort(), ['capstone', 'viva']); assert.ok(p.components.find(c => c.id === 'capstone').trainerApproval);
  assert.ok(p.components.find(c => c.id === 'dax_dash').items.includes('DA-EXAM'));
  const coded = p.components.flatMap(c => c.items); assert.equal(new Set(coded).size, coded.length, 'no item counts twice');
  assert.match(p.note, /not a Microsoft certificate/);
});

test('the question bank: 250 questions, the specified module split, unique, bilingual, with answer keys inside the key set', () => {
  assert.ok(bank.length >= 250);
  const per = {}; for (const q of bank) per[q.moduleRef] = (per[q.moduleRef] || 0) + 1;
  assert.deepEqual(per, {M1: 20, M2: 35, M3: 40, M4: 40, M5: 55, M6: 25, M7: 15, M8: 20});
  assert.equal(new Set(bank.map(q => q.id)).size, bank.length); assert.equal(new Set(bank.map(q => q.en.q + '|' + (q.en.scenario || ''))).size, bank.length, 'no duplicate questions');
  const lessonIds = new Set(plan.lessons.map(l => l.id));
  for (const q of bank) {
    assert.deepEqual(CC.validateQuestionShape(q, 12), [], q.bankId); assert.ok(lessonIds.has(q.lessonRef) && q.lessonRef.startsWith(q.moduleRef), q.bankId);
    assert.equal(q.week, plan.lessons.find(l => l.id === q.lessonRef).week); assert.ok(['college', 'professional'].includes(q.tier));
  }
  assert.deepEqual([...new Set(bank.map(q => q.type))].sort(), ['match', 'mcq', 'multi', 'sequence']);
  for (const d of [1, 2, 3]) assert.ok(bank.filter(q => q.difficulty === d).length >= 25, 'difficulty ' + d);
  const mcq = bank.filter(q => q.type === 'mcq'), pos = [0, 1, 2, 3].map(i => mcq.filter(q => q.answer === i).length);
  assert.ok(pos.every(n => n >= mcq.length * 0.15), 'correct answers are spread across positions: ' + pos);
  assert.ok(new Set(bank.map(q => q.style)).size >= 8, 'a range of question styles');
});

test('no unresolved tokens, placeholders or prohibited claims anywhere in the course or the bank', () => {
  assert.ok(!/\{\{\s*[a-z0-9]+:[^}]+\}\}/i.test(everything), 'unresolved token');   // {{"a", 1}} is valid Power Query M (a list of lists), not a token
  assert.ok(!/lorem ipsum|\bTODO\b|placeholder/i.test(everything));
  assert.ok(!/guarantee[sd]?\b|assured job|100% placement|accredited by|AICTE approved|\bNPTEL\b/i.test(everything), 'prohibited claim');
  assert.ok(!/microsoft[- ]certified|official microsoft cert/i.test(everything), 'must not claim Microsoft certification');
  assert.ok(!/(awards?|issues?|is) (a |an |the )?(official )?(microsoft|PL-300) (certificate|certification)/i.test(JSON.stringify(course.meta) + JSON.stringify(course.certification)), 'the ADIVAS certificate is not described as a Microsoft one');
});

test('public practice questions are separate from the graded bank', () => {
  const bankText = new Set(bank.map(q => q.en.q.toLowerCase())); for (const q of course.questions) assert.ok(!bankText.has(q.en.q.toLowerCase()), q.id);
  assert.ok(course.questions.length >= 12 && course.questions.filter(q => q.diagram).length >= 3);
});

test('dataset packs exist, are within the upload limits and contain what they say', () => {
  for (const p of PACKS) {
    const f = `content/datasets/data-analytics-power-bi/packs/${p.file}`; assert.ok(existsSync(f), p.id); assert.ok(statSync(f).size > 100 && statSync(f).size <= 10 * 1024 * 1024, p.id + ' size');
    if (p.file.endsWith('.zip')) { const names = execFileSync('unzip', ['-Z1', f]).toString().trim().split('\n'); assert.equal(names.length, p.from.length, p.id); }
  }
  assert.ok(course.datasets.length === PACKS.length);
});

test('trainer-only material never appears in learner-facing text, and the AI-drafts file contains no answer key', () => {
  const drafts = readFileSync('content/da/src/ai_drafts_to_verify.txt', 'utf8');
  assert.ok(!/answer key|defect|planted|deliberate|this is wrong|incorrect because/i.test(drafts), 'the DS-07 file must not give away its own defects');
  assert.ok(existsSync('content/da/src/trainer/DA-L18-answer-key.md'));
  const learnerText = JSON.stringify(course.lessons) + JSON.stringify(course.labs.map(({trainerNote, ...l}) => l));
  const key = readFileSync('content/da/src/trainer/DA-L18-answer-key.md', 'utf8');
  assert.ok(!learnerText.includes(key.slice(0, 80)));
  assert.equal(course.labs.filter(l => l.trainerNote).length >= 1, true, 'trainer notes exist, and the learner API strips them');
});
