import test from 'node:test';
import assert from 'node:assert/strict';
import {loadLib} from './load-ts.mjs';

const load = await loadLib(['taxonomy', 'genz-home']);
const G = await load('genz-home'), T = await load('taxonomy');

test('every "Ask ADIVAS" path and skill-map stop names a real catalogue programme', () => {
  const ids = new Set(T.courses.map(c => c.id));
  for (const id of G.allHomeIds()) assert.ok(ids.has(id), 'unknown programme ' + id);
  for (const g of G.goals) assert.equal(new Set(g.ids).size, 3, g.key + ' has three different steps');
});

test('typed goals find the expected path, and the map leads with AI programmes', () => {
  const find = t => G.matchGoal(G.goals, t)?.key;
  assert.equal(find('My son is 10, I want him to learn AI'), 'kids');
  assert.equal(find('I want to become a data analyst'), 'data');
  assert.equal(find('I run a small shop and want to use AI'), 'lead');
  assert.equal(find('accountant using Tally'), 'fin');
  assert.equal(find('I want to learn AI'), 'ai', 'a bare mention of AI falls back to the AI path');
  assert.equal(find('I like painting'), undefined, 'no match means no invented path');
  const hc = G.homeCourses();
  assert.ok(G.mapAI.every(id => hc[id].ai), 'every centre stop is an AI programme');
  assert.ok(!Object.values(hc).some(c => /Proposed programme/.test(c.summary)), 'summaries are shown without the internal approval note');
});
