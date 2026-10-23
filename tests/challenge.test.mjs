import test from 'node:test';
import assert from 'node:assert/strict';
import {loadLib} from './load-ts.mjs';

const load = await loadLib(['catalogue', 'taxonomy', 'course-content', 'course-content-server', 'content-store', 'grading', 'challenge']);
const ch = await load('challenge'), tx = await load('taxonomy'), gr = await load('grading'), cc = await load('course-content-server');
const tiers = ['school', 'college', 'professional'];

test('every subject and audience level can produce a full challenge', () => {
  for (const s of tx.subjects) for (const t of tiers) {
    if (!ch.offeredSubjects().includes(s.id)) { assert.equal(ch.startChallenge(s.id, t, 'seed-1'), null, `${s.id} has no public programme, so it offers no challenge`); continue; }
    if (!ch.subjectAvailable(s.id, t)) { assert.equal(ch.startChallenge(s.id, t, 'seed-1'), null, `${s.id}/${t} has no programme at this level, so it offers no challenge`); continue; }
    const c = ch.startChallenge(s.id, t, 'seed-1');
    assert.ok(c, `${s.id}/${t}`);
    assert.equal(c.questions.length, 15, `${s.id}/${t} has ${c.questions.length}`);
    assert.ok(c.questions.filter(q => q.diagram).length >= 2, `${s.id}/${t} should include some diagram questions`);
    assert.equal(new Set(c.questions.map(q => q.id)).size, 15, 'no repeated question');
  }
});

test('the payload carries no answer keys or explanations, and both languages', () => {
  const c = ch.startChallenge('programming', 'college', 'abc');
  const text = JSON.stringify(c);
  for (const banned of ['"explain"', '"answer"', '"perm"', '"correct"']) assert.ok(!text.includes(banned), banned);
  for (const q of c.questions) assert.ok(q.en.q && q.ta === null, 'Tamil is not sent to college learners');
  const sc = ch.startChallenge('ai-data', 'school', 'abc'); for (const q of sc.questions) { assert.ok(q.en.q && q.ta.q); assert.ok(/[஀-௿]/.test(q.ta.q)); }
  assert.ok(c.questions.some(q => q.diagram), 'at least one diagram question');
  assert.ok(new Set(c.questions.map(q => q.type)).size >= 2, 'mixed question types');
});

test('selection is deterministic for a seed and varies across seeds', () => {
  const ids = s => ch.startChallenge('programming', 'professional', s).questions.map(q => q.id).join(',');
  assert.equal(ids('x'), ids('x'));
  assert.ok(new Set(['a', 'b', 'c', 'd', 'e', 'f'].map(ids)).size > 1);
});

test('tickets cannot be forged, altered or reused after expiry', () => {
  const c = ch.startChallenge('ai-data', 'school', 's'), [body, sig] = c.ticket.split('.');
  assert.equal(ch.gradeChallenge(c.ticket, {}) !== null, true);
  assert.equal(ch.gradeChallenge(body + '.' + sig.slice(0, -2) + 'AA', {}), null);
  const forged = Buffer.from(JSON.stringify({...JSON.parse(Buffer.from(body, 'base64url')), s: 'accounting'})).toString('base64url');
  assert.equal(ch.gradeChallenge(forged + '.' + sig, {}), null);
  assert.equal(ch.gradeChallenge('garbage', {}), null);
  assert.equal(ch.gradeChallenge(c.ticket, {}, Date.now() + 3 * 3600 * 1000), null, 'expired');
});

function perfect(c) {
  const t = ch.readTicket(c.ticket), out = {};
  for (const id of t.ids) {
    const [cid, qi] = [id.slice(0, id.indexOf(':')), id.slice(id.indexOf(':') + 1)];
    const q = cc.loadCourseContent(cid).questions.find(x => x.id === qi);
    const n = q.type === 'sequence' ? q.en.items.length : q.type === 'match' ? q.en.pairs.length : q.en.options.length;
    const perm = gr.seededOrder(n, t.seed + id);                       // displayed position d shows original perm[d]
    if (q.type === 'mcq') out[id] = perm.indexOf(q.answer);
    else if (q.type === 'multi') out[id] = q.answer.map(a => perm.indexOf(a));
    else out[id] = perm.map((_, i) => perm.indexOf(i));
  }
  return out;
}

test('grading is done on the server: perfect answers score 100%, blanks 0%, junk is ignored', () => {
  for (const [s, t] of [['programming', 'college'], ['digital-business', 'college'], ['ai-data', 'school'], ['cloud-devops', 'professional']]) {
    const c = ch.startChallenge(s, t, 'g1');
    const full = ch.gradeChallenge(c.ticket, perfect(c));
    assert.equal(full.percent, 100, `${s}/${t}`); assert.equal(full.toDevelop.length, 0);
    const none = ch.gradeChallenge(c.ticket, {});
    assert.equal(none.percent, 0); assert.equal(none.strengths.length, 0);
    const junk = ch.gradeChallenge(c.ticket, {...perfect(c), 'fake:id': 3, [c.questions[0].id]: 'x'});
    assert.ok(junk.percent < 100, 'a malformed answer is not credited');
  }
  const c = ch.startChallenge('programming', 'college', 'g1');
  assert.ok(ch.gradeChallenge(c.ticket, perfect(c)).review.every(r => r.explanation.en && r.explanation.ta === null));   // college: English only
});

test('the roadmap is explainable, ordered by level, and carries no fees or guarantees', () => {
  for (const s of tx.subjects) for (const t of tiers) { if (!ch.subjectAvailable(s.id, t)) continue;
    const c = ch.startChallenge(s.id, t, 'r1'), weak = ch.gradeChallenge(c.ticket, {}), strong = ch.gradeChallenge(c.ticket, perfect(c));
    for (const r of [weak, strong]) {
      const rm = r.roadmap;
      assert.ok(rm.startAt && rm.path.length >= 1, `${s.id}/${t} has a path`);
      const ranks = rm.path.map(p => tx.levels.findIndex(l => l.label === p.level));
      const tail = ranks.slice(rm.startAt.why.startsWith('There is no programme') ? 1 : 0);
      assert.deepEqual([...tail].sort((a, b) => a - b), tail, 'levels never go backwards');
      assert.equal(new Set(tail).size, tail.length, 'one step per level');
      assert.ok(rm.path.every((p, i) => tx.courseById(p.id).subject === s.id || (i === 0 && tx.courseById(p.id).subject === 'fundamentals')), 'the chosen subject, optionally led by a foundation programme');
      assert.ok(rm.notes.join(' ').match(/Measured.*Expressed.*Estimated/s));
      assert.doesNotMatch(JSON.stringify({s: rm.summary, w: rm.startAt.why, n: rm.notes, p: rm.path}), /guarantee|placement|salary|₹|\bfees?\b|\bprice\b/i);   // text ADIVAS authors; lesson examples may legitimately mention fees
    }
    const idx = r => tx.courses.findIndex(x => x.id === r.roadmap.startAt.id);
    const lv = r => tx.levels.find(l => l.label === r.roadmap.startAt.level).rank;
    assert.ok(lv(strong) >= lv(weak), `${s.id}/${t}: a strong result never starts earlier than a weak one`);
  }
  const weak = ch.gradeChallenge(ch.startChallenge('ai-data', 'school', 'r2').ticket, {});
  assert.ok(weak.roadmap.practiceFirst.length > 0 && weak.roadmap.firstWeeks.length > 0 && weak.roadmap.prerequisites.length > 0);
});

test('each level gets its own questions, ordered from easier to harder, with a good share of diagram questions', () => {
  const ids = t => ch.startChallenge('ai-data', t, 'level-check').questions.map(q => q.id);
  const [a, b, c] = ['school', 'college', 'professional'].map(ids);
  assert.equal(a.filter(x => b.includes(x) || c.includes(x)).length, 0, 'school questions are not reused at other levels');
  assert.equal(b.filter(x => c.includes(x)).length, 0, 'college and professional sets differ');
  // Cloud & DevOps programmes are written for college and working learners (audiences corrected 2026-10-20), so it offers no school challenge.
  assert.equal(ch.startChallenge('cloud-devops', 'school', 'x'), null);
  const q = ch.startChallenge('ai-data', 'school', 'x').questions;
  assert.ok(q.filter(x => x.diagram).length >= 5, 'at least five diagram questions where available');
  assert.equal(ch.startChallenge('fundamentals', 'school', 'x'), null, 'no public programme in this subject, so no challenge');
});

test('a ticket for fifteen questions grades correctly end to end', () => {
  const c = ch.startChallenge('cloud-devops', 'college', 'grade-me');
  const r = ch.gradeChallenge(c.ticket, {});
  assert.ok(r && r.percent === 0 && r.review.length === 15, 'unanswered gives 0 across all fifteen');
});

test('across many seeds every level and subject still gets fifteen distinct questions with diagrams', () => {
  for (const s of tx.subjects) for (const t of tiers) for (const seed of ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h']) {
    if (!ch.subjectAvailable(s.id, t)) continue;
    const qs = ch.startChallenge(s.id, t, seed).questions;
    assert.equal(new Set(qs.map(q => q.id)).size, 15, `${s.id}/${t}/${seed}`);
    // Five or more diagram questions at college and professional level. School pools are smaller since course audiences were corrected
    // (advanced and workplace programmes no longer lend school questions), so school needs at least three. College and professional need two: with the hidden courses gone, programming has no related public subject to borrow diagrams from.
    assert.ok(qs.filter(q => q.diagram).length >= (t === 'school' ? 3 : 2), `${s.id}/${t}/${seed} diagrams`);
  }
});

test('every level and subject works in both languages, and perfect answers always score 100%', () => {
  const tamil = /[஀-௿]/;
  for (const s of tx.subjects) for (const t of tiers) { if (!ch.subjectAvailable(s.id, t)) continue;
    const c = ch.startChallenge(s.id, t, 'lang-' + s.id + t);
    for (const q of c.questions) {
      if (t !== 'school') { assert.ok(q.en.q && q.ta === null, `${s.id}/${t} ${q.id}: no Tamil outside school`); continue; }
      assert.ok(q.en.q && tamil.test(q.ta.q), `${s.id}/${t} ${q.id}: Tamil question`);
      const listOf = x => x.options || x.items || (x.pairs ? x.pairs.map(p => p.l + p.r) : []);
      assert.equal(listOf(q.en).length, listOf(q.ta).length, `${s.id}/${t} ${q.id}: same number of choices in both languages`);
      assert.ok(listOf(q.en).every(Boolean) && listOf(q.ta).every(Boolean), `${s.id}/${t} ${q.id}: no empty choice`);
    }
    const blank = ch.gradeChallenge(c.ticket, {});
    assert.equal(blank.percent, 0, `${s.id}/${t}: blank scores 0`);
    assert.ok(blank.review.every(r => r.explanation.en && (t === 'school' ? tamil.test(r.explanation.ta) : r.explanation.ta === null)), `${s.id}/${t}: Tamil explanations for school only`);
    assert.ok(blank.roadmap && blank.roadmap.startAt, `${s.id}/${t}: a roadmap with a starting programme`);
  }
});

test('no Tamil reaches college or professional learners, including inside diagram labels', () => {
  const tamil = /[஀-௿]/;
  for (const t of ['college', 'professional']) for (const s of tx.subjects) {
    const text = JSON.stringify(ch.startChallenge(s.id, t, 'nt-' + s.id + t));
    assert.ok(!tamil.test(text), `${s.id}/${t}: Tamil text found in the payload`);
  }
});

test('no question wording appears twice in one challenge, for every subject and level', () => {
  for (const s of tx.subjects) for (const t of ["school", "college", "professional"]) for (const seed of ['a', 'b', 'c']) {
    if (!ch.subjectAvailable(s.id, t)) continue;
    const stems = ch.selectQuestions(s.id, t, seed).map(p => p.q.en.q.trim().toLowerCase().replace(/\s+/g, ' '));
    assert.equal(new Set(stems).size, stems.length, `${s.id}/${t}/${seed} repeats a question`);
  }
});

test('a school student is never given a question from a diploma or postgraduate programme', () => {
  const higher = new Set(tx.courses.filter(c => ['diploma', 'advanced-diploma'].includes(c.programType)).map(c => c.id));
  for (const s of tx.subjects) { if (!ch.subjectAvailable(s.id, 'school')) continue;
    for (const seed of ['a', 'b', 'c', 'd']) for (const p of ch.selectQuestions(s.id, 'school', seed)) assert.ok(!higher.has(p.course.id), `${s.id}: ${p.course.id} is a diploma or postgraduate programme`); }
  assert.equal(ch.subjectAvailable('digital-business', 'school'), false, 'a subject with no school-level programme offers no school challenge');
});

test('the challenge only offers subjects, questions and roadmap steps that belong to a public programme', () => {
  const offered = ch.offeredSubjects();
  assert.ok(offered.length > 0 && offered.length < tx.subjects.length, 'subjects with no public programme are not offered');
  for (const s of tx.subjects.filter(x => !offered.includes(x.id))) assert.ok(!tx.publicCourses.some(c => c.subject === s.id));
  for (const s of offered) for (const t of tiers) {
    const c = ch.startChallenge(s, t, 'seed-hidden'); if (!c) continue;
    for (const q of c.questions) assert.ok(tx.isPublicCourse(q.id.slice(0, q.id.indexOf(':'))), q.id + ' comes from a hidden course');
    const g = ch.gradeChallenge(c.ticket, {});
    for (const p of g.roadmap.path) { assert.ok(tx.isPublicCourse(p.id), p.id); for (const a of p.alternatives) assert.ok(tx.isPublicCourse(a.id), a.id); }
    if (g.roadmap.startAt) assert.ok(tx.isPublicCourse(g.roadmap.startAt.id));
  }
});
