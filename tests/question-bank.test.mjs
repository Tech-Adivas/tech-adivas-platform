import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync, readFileSync} from 'node:fs';
import {loadLib} from './load-ts.mjs';

const present = existsSync('content/question-banks/computer-basics.json');
const load = await loadLib(['course-content', 'quiz', 'db-types']).catch(() => null);
const cc = await load('course-content');
const COURSES = {'computer-basics': {weeks: 6, count: 200}, 'tally-prime-gst': {weeks: 10, count: 399}, 'business-accounting': {weeks: 18, count: 799}};
const read = id => JSON.parse(readFileSync(`content/question-banks/${id}.json`, 'utf8'));

test('the 2026 question banks all pass the platform quality gate', { skip: !present && 'banks not generated' }, () => {
  for (const [id, {weeks, count}] of Object.entries(COURSES)) {
    const list = read(id); assert.equal(list.length, count, id + ' count');
    assert.equal(new Set(list.map(q => q.id)).size, list.length, id + ': ids are unique');
    assert.equal(new Set(list.map(q => q.en.q.toLowerCase())).size, list.length, id + ': no repeated English question');
    for (const q of list) {
      const problems = cc.validateQuestionShape({...q, id: q.bankId}, weeks);
      assert.deepEqual(problems, [], q.id);
      assert.ok(q.id.startsWith(id + ':') && q.moduleRef && q.week >= 1 && q.week <= weeks, q.id + ' course, module and week');
      assert.ok(q.answer >= 0 && q.answer < 4 && q.en.options.length === 4 && q.ta.options.length === 4, q.id + ' answer');
    }
    const answers = [0, 1, 2, 3].map(a => list.filter(q => q.answer === a).length); assert.ok(Math.max(...answers) - Math.min(...answers) <= Math.ceil(list.length * 0.02) + 1, id + ' answer positions are balanced ' + answers);
  }
});

test('numerical cases are grouped, and shared Tally questions exist in both courses', { skip: !present && 'banks not generated' }, () => {
  const t = read('tally-prime-gst'), b = read('business-accounting');
  const groups = new Set(t.filter(q => q.style === 'numerical_case').map(q => q.caseGroup)); assert.ok(groups.size >= 20 && !groups.has(''), 'numerical questions carry their case group');
  const shared = new Set(t.map(q => q.bankId)); assert.ok(b.filter(q => shared.has(q.bankId)).length >= 390, 'the Tally questions are repeated in Business Accounting under their own ids');
  assert.ok(!t.some(q => q.id.startsWith('business-accounting')) && b.every(q => q.id.startsWith('business-accounting:')));
});

test('an attempt takes at most one question from each case group', async () => {
  const quiz = await load('quiz');
  const pool = [...Array.from({length: 30}, (_, i) => ({id: 'n' + i, case_group: 'CASE-' + (i % 6)})), ...Array.from({length: 25}, (_, i) => ({id: 'c' + i, case_group: ''}))];
  const order = pool.map((_, i) => i).sort((a, b) => ((a * 7919) % 53) - ((b * 7919) % 53));
  const drawn = quiz.drawQuestions(pool, 20, order);
  assert.equal(drawn.length, 20); assert.equal(new Set(drawn.map(q => q.id)).size, 20);
  const grouped = drawn.filter(q => q.case_group).map(q => q.case_group); assert.equal(new Set(grouped).size, grouped.length, 'no case appears twice');
  assert.equal(quiz.distinctUnits(pool), 6 + 25);
  const few = Array.from({length: 24}, (_, i) => ({id: 'x' + i, case_group: 'ONE'}));
  assert.equal(quiz.drawQuestions(few, 20, few.map((_, i) => i)).length, 20, 'when there are too few cases an attempt is still full');
  assert.equal(quiz.distinctUnits(few), 1);
});

test('the quality gate accepts short options in any position (regression)', () => {
  const q = {id: 'x', week: 1, tier: 'college', type: 'mcq', skill: 'Email', difficulty: 1, marks: 1, answer: 3,
    en: {q: 'Which field is visible to all?', explain: 'To is shown to everyone.', options: ['Bcc', 'Cc', 'Reply', 'To']}, ta: {q: 'எல்லோருக்கும் தெரியும் புலம்?', explain: 'To எல்லோருக்கும் தெரியும்.', options: ['Bcc', 'Cc', 'பதில்', 'To']}};
  assert.deepEqual(cc.validateQuestionShape(q, 6), []);
});
