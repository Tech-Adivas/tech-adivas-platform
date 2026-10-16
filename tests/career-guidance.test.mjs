import test from 'node:test';
import assert from 'node:assert/strict';
import {loadLib} from './load-ts.mjs';

const load = await loadLib(['catalogue', 'taxonomy', 'career-guidance']);
const G = await load('career-guidance'), T = await load('taxonomy');
const AUD = ['school', 'college', 'professional'];
const answerAll = (aud, f) => Object.fromEntries(G.questionsFor(aud).map(q => [q.id, q.kind === 'context' ? G.optionsFor(q, aud)[0].id : f(q)]));

test('every audience answers exactly 15 questions, across several categories, all in English and Tamil', () => {
  for (const aud of AUD) {
    const qs = G.questionsFor(aud);
    assert.equal(qs.length, 15, aud + ' has ' + qs.length);
    assert.equal(new Set(qs.map(q => q.id)).size, qs.length, 'ids are unique');
    assert.deepEqual([...new Set(qs.map(q => q.kind))].sort(), ['activity', 'context', 'goal']);
    for (const q of qs) {
      for (const lang of ['en', 'ta']) assert.ok(G.textOf(q, aud, lang).trim().length > 10, `${q.id} ${aud} ${lang}`);
      if (q.kind === 'context') { const o = G.optionsFor(q, aud); assert.ok(o.length >= 3); for (const x of o) for (const lang of ['en', 'ta']) assert.ok(G.textOf(x, aud, lang).length > 2); }
    }
  }
  const tamil = /[஀-௿]/;
  for (const aud of AUD) for (const q of G.questionsFor(aud)) assert.match(G.textOf(q, aud, 'ta'), tamil, q.id + ' Tamil text must be Tamil');
  assert.deepEqual(G.questionsFor('school').filter(q => q.kind === 'goal').map(q => G.textOf(q, 'school', 'en')).some(t => /school work|school/i.test(t)), true);
  assert.notEqual(G.textOf(G.goals[1], 'school', 'en'), G.textOf(G.goals[1], 'professional', 'en'), 'wording differs by audience');
});

test('the experience and time questions offer the same choices to everyone, worded for the level', () => {
  const exp = G.contexts.find(c => c.id === 'exp'), time = G.contexts.find(c => c.id === 'time');
  for (const aud of AUD) { assert.equal(G.optionsFor(exp, aud).length, 4); assert.equal(G.optionsFor(time, aud).length, 4); }
});

test('scoring follows the answers: a strong interest surfaces that subject first, with real programmes', () => {
  for (const aud of AUD) {
    const r = G.score(aud, answerAll(aud, q => (q.subject === 'cloud-devops' ? 5 : q.subject === 'accounting' ? 4 : 1)));
    assert.equal(r.complete, true); assert.equal(r.top[0].subject, 'cloud-devops'); assert.equal(r.top[1].subject, 'accounting');
    for (const t of r.top) { assert.ok(t.picks.length >= 1 && t.picks.length <= 2); for (const p of t.picks) assert.ok(T.courseById(p.id), p.id + ' is a real programme'); }
  }
});

test('answers are validated: missing, out-of-range and junk values never crash or inflate a score', () => {
  const r0 = G.score('college', {});
  assert.equal(r0.complete, false); assert.equal(r0.missing, G.total('college')); assert.equal(r0.unclear, true, 'no answers means no strong signal');
  const r1 = G.score('college', {'a-programming': 99, 'g-programming': 'x', 'exp': 'weird', 'time': {}});
  assert.ok(r1.top.every(t => t.percent <= 100));
  assert.equal(G.score('college', answerAll('college', () => 3)).unclear, true, 'all-neutral answers give no strong signal');
});

test('experience and audience limit the starting level; school never sees junior-excluded or corporate programmes wrongly', () => {
  const rank = l => T.levels.find(x => x.label === l).rank;
  const novice = G.score('college', answerAll('college', q => (q.subject === 'programming' ? 5 : 1)).constructor === Object ? {...answerAll('college', q => (q.subject === 'programming' ? 5 : 1)), exp: 'none'} : {});
  for (const t of novice.top) for (const p of t.picks) assert.ok(rank(p.level) <= 2, p.title + ' is too advanced for a newcomer');
  for (const aud of AUD) {
    const r = G.score(aud, answerAll(aud, () => 5));
    for (const t of r.top) for (const p of t.picks) {
      const c = T.courseById(p.id);
      if (aud !== 'school') assert.notEqual(c.programType, 'junior'); if (aud !== 'professional') assert.notEqual(c.programType, 'corporate');
    }
  }
});

test('the result carries no fees and no personal data', () => {
  const r = G.score('professional', answerAll('professional', () => 4));
  assert.ok(!/fee|₹|price/i.test(JSON.stringify(r)));
  assert.deepEqual(Object.keys(r).sort(), ['complete', 'missing', 'top', 'unclear']);
});

test('the questions are written for each level: no statement or question is identical across school, college and professional', () => {
  const qs = G.questionsFor('school');
  for (const q of qs) {
    for (const lang of ['en', 'ta']) {
      const t = AUD.map(a => G.textOf(q, a, lang));
      assert.equal(new Set(t).size, 3, `${q.id} (${lang}) must be worded differently for each level`);
    }
  }
  const likert = qs.filter(q => q.kind !== 'context');
  assert.equal(likert.length, 13);
  const exp = G.contexts.find(c => c.id === 'exp');
  const expLabels = a => G.optionsFor(exp, a).map(o => G.textOf(o, a, 'en')).join('|');
  assert.equal(new Set(AUD.map(expLabels)).size, 3, 'experience choices are phrased for each level');
  // the wording matches the level
  assert.match(G.textOf(G.activity[1], 'school', 'en'), /games|animations|websites/i);
  assert.match(G.textOf(G.activity[3], 'professional', 'en'), /work/i);
  assert.match(G.textOf(G.goals[1], 'college', 'en'), /developer/i);
});
