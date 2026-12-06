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

test('the hours a programme advertises add up to its session plan (the rest must be named, such as self-study or field work)', () => {
  const mins = r => { const m = r.match(/(\d+)[–-](\d+)/); return m ? +m[2] - +m[1] : 0; };
  for (const f of files) {
    const d = JSON.parse(readFileSync(dir + f, 'utf8')), p = progs.find(x => x.slug === f.replace('.json', ''));
    const sum = d.sessions.reduce((a, s) => a + s.flow.reduce((b, [r]) => b + mins(r), 0), 0) / 60, declared = +p.hours.match(/(\d+) h/)[1];
    const named = p.hours.match(/\((\d+) C \/ \d+ [SP]\)/);
    if (p.code === 'FOUND-OSS') assert.ok(sum < declared && /field work/.test(p.hours), 'OSS: the rest is field work');
    else if (named) assert.equal(sum, +named[1], p.code + ': the in-class hours match the session plan');
    else assert.equal(sum, declared, p.code + ': advertised hours match the session plan');
  }
});

test('public pages do not invite school-age learners into the adults-only first cohorts', () => {
  const hero = readFileSync('app/next-hero.tsx', 'utf8'), data = JSON.stringify(progs.find(p => p.code === 'FOUND-PSDA'));
  assert.ok(!/Classes 9/.test(hero) && !/Class 11/.test(data), 'no school-age wording on the PSDA page or the hero');
  assert.match(data, /aged 18 and over/);
  assert.match(readFileSync('app/school/admissions/page.tsx', 'utf8'), /aged 18 and over/);
  assert.match(JSON.stringify(progs.find(p => p.code === 'AML-DI')), /parent or guardian consent process/);
});
