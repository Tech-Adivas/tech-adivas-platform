// "Discover your learning path": suggestions are deterministic, explained, level-appropriate and respect school learners.
import test from 'node:test';
import assert from 'node:assert/strict';
import {loadLib} from './load-ts.mjs';
const load = await loadLib(['taxonomy', 'catalogue', 'path-finder']);
const T = await load('taxonomy'), P = await load('path-finder');
const base = {stage: 'college', interests: [], knowledge: 'new', duration: 'any', skills: [], goal: 'explore'};

test('the same answers always give the same suggestions, each with reasons', () => {
  const a = {...base, interests: ['programming'], skills: ['python']}, r1 = P.suggest(T.courses, a), r2 = P.suggest(T.courses, a);
  assert.deepEqual(r1.map(s => s.course.id), r2.map(s => s.course.id)); assert.ok(r1.length >= 1 && r1.length <= 4);
  for (const s of r1) { assert.ok(s.reasons.length >= 1 && s.score > 0); assert.equal(s.course.subject, 'programming'); }
  assert.match(r1[0].course.title, /Python/i, 'a stated skill outranks the rest');
});
test('knowledge steers the level: beginners are not sent to advanced programmes first', () => {
  const nov = P.suggest(T.courses, {...base, interests: ['programming'], knowledge: 'new'}), pro = P.suggest(T.courses, {...base, interests: ['programming'], knowledge: 'confident'});
  const rank = c => T.levels.find(l => l.id === c.level).rank;
  assert.ok(rank(nov[0].course) <= 2, nov[0].course.title); assert.ok(rank(pro[0].course) >= 3, pro[0].course.title);
});
test('school students are never offered advanced, corporate or career-accelerator programmes', () => {
  for (const subject of T.subjects.map(s => s.id)) for (const k of ['new', 'some', 'confident']) for (const s of P.suggest(T.courses, {...base, stage: 'school', interests: [subject], knowledge: k}, 10)) {
    assert.ok(!['advanced-diploma', 'advanced-specialisation', 'corporate', 'career-accelerator'].includes(s.course.programType), s.course.id); assert.ok(T.levels.find(l => l.id === s.course.level).rank <= 3, s.course.id);
  }
});
test('duration preference is used and explained; no interests still gives broad suggestions', () => {
  const short = P.suggest(T.courses, {...base, duration: 'short'}, 10); assert.ok(short.length > 0); assert.ok(short.filter(s => s.course.weeks <= 8).length >= short.filter(s => s.course.weeks > 8).length);
  assert.ok(P.suggest(T.courses, {...base, duration: 'short', interests: ['fundamentals']})[0].reasons.some(r => /months? fits the length/.test(r)));
});
test('every skill choice matches at least one real programme, and study-next only goes upward', () => {
  for (const s of P.SKILLS) assert.ok(T.courses.some(c => s.words.some(w => ` ${c.title} ${c.summary} ${c.topics.join(' ')} `.toLowerCase().includes(w))), s.id + ' matches no programme');
  const rank = c => T.levels.find(l => l.id === c.level).rank;
  for (const c of T.courses) for (const n of P.studyNext(c)) { assert.ok(rank(n) > rank(c)); assert.equal(n.subject, c.subject); }
});
test('the reasons never promise outcomes', () => {
  const text = JSON.stringify(P.suggest(T.courses, {...base, goal: 'first-job', interests: ['ai-data']}, 10));
  assert.ok(!/guarantee|assured|placement|will get a job|salary/i.test(text));
});

test('prerequisites: a newcomer is never offered an advanced programme (e.g. Advanced C & C++)', () => {
  for (const duration of ['any', 'short', 'medium', 'long']) {
    const r = P.suggest(T.courses, {...base, interests: ['programming'], duration}, 20);
    assert.ok(!r.some(s => s.course.id === 'advanced-c-c'), 'Advanced C & C++ offered to a newcomer');
    for (const s of r) assert.equal(s.course.level, 'beginner');
  }
  const some = P.suggest(T.courses, {...base, interests: ['programming'], knowledge: 'some'}, 20);
  for (const s of some) assert.ok(['beginner', 'intermediate'].includes(s.course.level));
});
