// The Future Lab demonstrations on the homepage: the arithmetic and data views behave as the screen says they do.
import test from 'node:test';
import assert from 'node:assert/strict';
import {loadLib} from './load-ts.mjs';
const F = await (await loadLib(['future-lab']))('future-lab');

test('Python demo: the same arithmetic as the displayed code, with Python-style output', () => {
  const r = F.runPython('250, 450, 300', 18); assert.equal(r.ok, true); assert.equal(r.output, '1180.0');
  assert.match(r.code, /print\(total\(\[250, 450, 300\], 0\.18\)\)/);
  assert.equal(F.runPython('199, 99.5', 12).output, '334.32');           // 298.5 * 1.12 = 334.32
  assert.equal(F.runPython('100', 5).output, '105.0'); assert.equal(F.runPython('0', 28).output, '0.0');
});
test('Python demo: bad input is explained, never executed', () => {
  for (const bad of ['', 'abc', '10, x', '-5', '1000001', '1,2,3,4,5,6,7,8,9,10,11,12,13']) { const r = F.runPython(bad, 18); assert.equal(r.ok, false, bad); assert.ok(r.error.length > 10); }
  assert.equal(F.runPython('100', 7).ok, false, 'only the listed GST rates');
  assert.equal(F.runPython('100; import os', 18).ok, false, 'nothing but numbers is accepted');
});
test('data demo: totals, best branch and change follow the selected month and branches', () => {
  const dec = F.dataView(2); assert.equal(dec.total, 198); assert.equal(dec.best, 'Chennai'); assert.equal(dec.changePct, 21.5);   // 198 vs 163
  assert.equal(F.dataView(0).changePct, null, 'the first month has nothing to compare with');
  const two = F.dataView(2, [false, true, true]); assert.equal(two.total, 110); assert.equal(two.best, 'Coimbatore'); assert.equal(two.changePct, 19.6);   // 110 vs 92
  const none = F.dataView(1, [false, false, false]); assert.equal(none.total, 0); assert.equal(none.best, 'None selected'); assert.equal(none.changePct, null);
});
test('workflow demo: complete details reach a counsellor; a missing phone stops it before anything is saved', () => {
  const ok = F.runWorkflow(true); assert.ok(ok.steps.every(s => s.state === 'done')); assert.match(ok.outcome, /follow-up/);
  const bad = F.runWorkflow(false); assert.deepEqual(bad.steps.map(s => s.state), ['done', 'stopped', 'skipped', 'skipped', 'skipped']);
});
test('AI check: three of the four prepared statements hold and one does not, with the evidence shown', () => {
  const r = F.AI_CLAIMS.map(c => [c.id, c.evaluate()]);
  assert.deepEqual(r.map(([id, x]) => [id, x.holds]), [['top', true], ['total', true], ['madurai', false], ['every', true]]);
  assert.match(r.find(([id]) => id === 'madurai')[1].evidence, /17\.5%/);
});
