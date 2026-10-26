import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync, readdirSync} from 'node:fs';

const dir = 'lib/syllabus-drafts/', files = readdirSync(dir).filter(f => f.endsWith('.json'));
const progs = JSON.parse(readFileSync('lib/programmes.data.json', 'utf8'));
const code = f => progs.find(p => p.slug === f.replace('.json', '')).code;

test('every syllabus file belongs to a programme and has sessions in order', () => {
  assert.equal(files.length, 10);
  for (const f of files) {
    const d = JSON.parse(readFileSync(dir + f, 'utf8'));
    assert.ok(code(f), f);
    assert.ok(d.sessions.length > 0, f);
    d.sessions.forEach((s, i) => { assert.equal(s.n, i + 1, f + ' session numbers run 1..n'); assert.ok(s.flow.length >= 3 && s.objectives.length >= 2, f + ' session ' + s.n); });
    const weeks = new Set(d.sessions.map(s => s.week));
    assert.ok(d.cases.every(c => weeks.has(c.week)), f + ' every planned week has sessions');
  }
});

test('assessment marks add up to 100 and the pass mark is never published', () => {
  for (const f of files) {
    const d = JSON.parse(readFileSync(dir + f, 'utf8'));
    assert.equal(d.assessment.reduce((a, x) => a + x.marks, 0), 100, f);
    assert.ok(!/pass mark|\b\d+% (or above|to pass)/i.test(JSON.stringify(d)), f + ' must not publish a pass mark');
  }
});

test('syllabus text makes no claim about jobs, recognition or fees, and has no trainer-only text', () => {
  const bad = /placement|salary|hiring|NSQF|NASSCOM|AICTE|CBSE|Anna University|accredit|approved|guarantee|expert panel|industry panel|practitioner-led|20\+ years|Detective|Tamil|Tanglish|₹|trainer note/i;
  for (const f of files) assert.ok(!bad.test(readFileSync(dir + f, 'utf8')), f);
  assert.ok(!bad.test(readFileSync('lib/programme-syllabus.ts', 'utf8').replace(/\/\*\*[\s\S]*?\*\//g, '')), 'programme-syllabus.ts (comments excluded)');
});

test('the programmes still marked draft are the ones awaiting trainer review, and the page shows the banner', () => {
  const drafts = files.filter(f => JSON.parse(readFileSync(dir + f, 'utf8')).draft).map(code).sort();
  assert.deepEqual(drafts, ['AIRT-DPDP', 'AML-DI', 'EAIA', 'EAID-KGE', 'FOUND-OSS', 'PAISE']);
  const page = readFileSync('app/school/programmes/[code]/page.tsx', 'utf8');
  assert.match(page, /sy\?\.draft &&/);
  assert.match(page, /!sy\.draft && <section/, 'draft pages hide the assessment');
});
