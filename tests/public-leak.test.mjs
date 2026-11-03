// Scans the PRODUCTION BUILD output that is served to visitors. Run after `next build`; skipped when there is no build.
import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync, readdirSync, readFileSync, statSync} from 'node:fs';
import {join} from 'node:path';
import {loadLib} from './load-ts.mjs';

const load = await loadLib(['course-fees.seed']);
const {initialFees} = await load('course-fees.seed');
const walk = d => readdirSync(d).flatMap(n => { const p = join(d, n); return statSync(p).isDirectory() ? walk(p) : [p]; });
const built = existsSync('.next/static') && existsSync('.next/server/app/school');

test('built public pages and client bundles contain no fee data', { skip: !built && 'no production build present' }, () => {
  const files = [...walk('.next/static'), ...walk('.next/server/app/school')].filter(f => /\.(html|js|json|rsc|txt|segment)$/.test(f) || /\.rsc$/.test(f));
  assert.ok(files.length > 50, 'expected to scan many files');
  const fees = new Set(Object.values(initialFees).filter(n => n >= 1000));
  const problems = [];
  for (const f of files) {
    const text = readFileSync(f, 'utf8');
    if (/course-fees\.seed|initialFees/.test(text)) problems.push(f + ': references the fee seed');
    if (/"fee"\s*:\s*\d{3,}/.test(text)) problems.push(f + ': contains a "fee" field');
    // A real course-fee value, formatted or plain, appearing within 40 characters of a fee/price/₹ cue.
    for (const n of fees) {
      const pat = new RegExp('(?<![\\d.,])(' + n + '|' + n.toLocaleString('en-IN') + ')(?![\\d])', 'g');
      for (const m of text.matchAll(pat)) {
        const ctx = text.slice(Math.max(0, m.index - 40), m.index + 10);
        if (/\bfees?\b|\bprice\b/i.test(ctx)) { problems.push(f + ': fee-like value ' + n + ' near "' + ctx.replace(/\s+/g, ' ') + '"'); break; }
      }
    }
  }
  assert.deepEqual(problems, []);
});

test('no API route returns the legacy courses.fee column or SELECT * from courses', () => {
  const walkSrc = d => readdirSync(d).flatMap(n => { const p = join(d, n); return statSync(p).isDirectory() ? (n === 'node_modules' ? [] : walkSrc(p)) : [p]; });
  for (const f of walkSrc('app/api')) {
    const t = readFileSync(f, 'utf8');
    assert.doesNotMatch(t, /SELECT\s+\*\s+FROM\s+courses/i, f);
    assert.doesNotMatch(t, /\bc\.\*/, f);
  }
});
