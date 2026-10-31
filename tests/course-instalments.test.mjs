import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const page = readFileSync(new URL('../app/school/courses/[id]/page.tsx', import.meta.url), 'utf8');

test('course page: no total hours; monthly instalments shown without an amount, only above 10,000', () => {
  assert.doesNotMatch(page, /Total hours/);
  assert.match(page, /fee > 10_000/, 'instalments only for courses above 10,000');
  const li = page.match(/\{instalments && <li[^\n]*<\/li>\}/)?.[0] ?? '';
  assert.match(li, /Monthly instalments/); assert.doesNotMatch(li, /rupees|₹|\{fee\}|CourseFee/, 'the instalment line carries no amount');
});
