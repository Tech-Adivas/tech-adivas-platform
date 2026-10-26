import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync, existsSync} from 'node:fs';

const data = JSON.parse(readFileSync('lib/programmes.data.json', 'utf8'));
const src = f => readFileSync(f, 'utf8');
// Public pages and copy written for the planned programmes and the new school home.
const PUBLIC = ['app/school-home.tsx', 'app/programme-pathways.tsx', 'app/school/admissions/page.tsx', 'app/school/clinic/page.tsx', 'app/school/proof/page.tsx', 'app/school/programmes/page.tsx', 'app/school/programmes/[code]/page.tsx', 'app/school/diagnostic/page.tsx', 'app/diagnostic-funnel.tsx', 'app/next-hero.tsx', 'app/school/page.tsx'];

test('the eleven planned programmes are complete and carry no fee', () => {
  assert.equal(data.length, 11);
  assert.deepEqual([...new Set(data.map(p => p.tier))].sort(), [1, 2, 3, 4]);
  for (const p of data) {
    assert.ok(p.code && p.slug === p.code.toLowerCase() && p.title && p.audience && p.stack && p.capstone, p.code);
    assert.ok(p.weeks.length >= 4 && p.weeks.every((w, i) => w.week === i + 1 && w.module && w.deliverable), p.code + ' weeks');
    assert.ok(!Object.keys(p).some(k => /fee|price|₹/i.test(k)), p.code + ' must carry no fee field');
  }
});

test('no framework alignment or approval claim is published until someone has verified it', () => {
  const banned = /NSQF|NCVET|NASSCOM|CBSE|AICTE|NPTEL|Anna University|accredit|approved by|affiliated|recogni[sz]ed by|guarantee/i;
  assert.doesNotMatch(JSON.stringify(data), banned, 'programme data');
  for (const f of PUBLIC) assert.doesNotMatch(src(f), banned, f);
});

test('the copy says only what is true today: no expert panel, no practitioner-led, no blanket cohort number', () => {
  for (const f of PUBLIC.concat('lib/seo.ts')) {
    const t = src(f);
    assert.doesNotMatch(t, /expert panel|Practitioner-led|Most programmes admit/i, f);
  }
});

test('the cohort cap shown on a programme page is the programme\'s own cap', () => {
  assert.match(src('app/school/programmes/[code]/page.tsx'), /capLabel\(p\.cap\)/);
  assert.match(src('lib/programmes.ts'), /Up to \$\{/);
  assert.ok(data.every(p => /^\d+/.test(p.cap)), 'every programme has a numeric cap');
});

test('each planned programme that overlaps a live course says how it differs, and names a real course', () => {
  const codes = ['FS-JAVA-AI', 'FS-PY-AI', 'AML-DI', 'PAISE'], t = src('lib/programmes.ts');
  for (const c of codes) {
    const m = t.match(new RegExp("'" + c + "': \\{courseId: '([a-z0-9-]+)', difference: '([^']+)'"));
    assert.ok(m, c + ' has an overlap note');
    assert.ok(existsSync('content/courses/' + m[1] + '.json'), c + ' names a course that exists: ' + m[1]);
    assert.ok(data.some(p => p.code === c), c + ' is a planned programme');
  }
});

test('planned programmes keep their own words, apart from the current courses\' Portfolio Project and Checkpoint', () => {
  const t = src('app/programme-pathways.tsx');
  assert.match(t, /capstone/); assert.match(t, /Portfolio Project/); assert.match(t, /Checkpoint/);
});
