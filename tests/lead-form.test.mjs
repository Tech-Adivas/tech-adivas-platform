import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const src = readFileSync('app/lead-form.tsx', 'utf8');
test('LeadForm has no school defaults and no hard-coded org checks', () => {
  assert.doesNotMatch(src, /privacyHref\s*=\s*'/); assert.doesNotMatch(src, /org\s*=\s*'/); assert.doesNotMatch(src, /org\s*===/);
  assert.match(src, /privacyHref: string; org: string; site:/);
});
test('every LeadForm caller passes privacyHref, org and site', () => {
  for (const f of ['app/components.tsx', 'app/school/courses/[id]/page.tsx', 'app/school/routes/[id]/page.tsx', 'app/tcps/contact/page.tsx', 'app/tcps/courses/[id]/page.tsx']) {
    const tags = readFileSync(f, 'utf8').match(/<LeadForm\b[^>]*>/g) ?? [];
    assert.ok(tags.length, f);
    for (const t of tags) assert.match(t, /privacyHref=[\s\S]*org=[\s\S]*site=/, f);
  }
  assert.match(readFileSync('app/tcps/contact/page.tsx', 'utf8'), /courses=\{tcpsCourses/);
});
test('the sub-text does not say fees are shared when the page shows the fee', async () => {
  const m = src.match(/leadSubtext = \(feeShown: boolean\) => (.*);/);
  assert.ok(m); const fn = eval('(feeShown) => ' + m[1]);
  assert.equal(fn(true), 'Batch dates and timings are shared by a counsellor. No payment is needed to ask.');
  assert.equal(fn(false), 'Fees, batch dates and timings are shared by a counsellor. No payment is needed to ask.');
});
