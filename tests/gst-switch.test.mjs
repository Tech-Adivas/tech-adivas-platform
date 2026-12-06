import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {loadLib} from './load-ts.mjs';

// Owner decision 2026-10-23: GST does not apply at present. One switch, GST_APPLIES in lib/fee-format.ts, decides every learner-facing mention.
const load = await loadLib(['fee-format', 'fee-explorer', 'seo', 'site', 'taxonomy', 'sites']);
const FF = await load('fee-format'), F = await load('fee-explorer'), S = await load('seo');

test('with GST_APPLIES false no public fee string mentions GST', () => {
  assert.equal(FF.GST_APPLIES, false);
  assert.equal(FF.FEE_NOTE, 'Course fee only.');
  const strings = [FF.FEE_NOTE, FF.FEE_NOTE_SHORT, FF.PRICE_EXCLUSION, JSON.stringify(F.feeView(25000)), JSON.stringify(S.courseSeo({id: 'java-full-stack-ai', title: 'Java Full Stack Development with AI', weeks: 24, hours: 300, summary: 'Java.'}, 34900)), JSON.stringify(S.courseLd({id: 'x', title: 'X', description: 'D', fee: 8900}))];
  for (const t of strings) assert.doesNotMatch(t.replace(/"gstLine"/g, '"line"'), /gst|goods and services/i, t);
});
test('the switch is one constant, and the old wording is kept for when it is turned on', () => {
  const f = readFileSync('lib/fee-format.ts', 'utf8');
  assert.match(f, /export const GST_APPLIES = (true|false);/);
  assert.match(f, /GST_APPLIES \? 'Course fee only\. GST as applicable is charged separately\.' : 'Course fee only\.'/);
  for (const file of ['app/course-fee.tsx', 'lib/syllabus-pdf.ts', 'lib/seo.ts', 'lib/ask-facts.ts', 'lib/xray.ts', 'lib/fee-explorer.ts']) assert.doesNotMatch(readFileSync(file, 'utf8').replace(/GST_APPLIES[^\n]*/g, ''), /\+ GST<|\(GST extra\)'|'GST as applicable is added'/, file);
});
