import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync, existsSync} from 'node:fs';

const data = JSON.parse(readFileSync('lib/programmes.data.json', 'utf8'));
const src = f => readFileSync(f, 'utf8');
// Public pages and copy written for the planned programmes and the new school home.
const PUBLIC = ['app/school-home.tsx', 'app/programme-pathways.tsx', 'app/school/admissions/page.tsx', 'app/school/clinic/page.tsx', 'app/school/proof/page.tsx', 'app/school/programmes/page.tsx', 'app/school/programmes/[code]/page.tsx', 'app/school/diagnostic/page.tsx', 'app/diagnostic-funnel.tsx', 'app/next-hero.tsx', 'app/school/page.tsx'];

test('the twelve planned programmes are complete, and only a programme with a confirmed fee carries one', () => {
  assert.equal(data.length, 12);
  assert.deepEqual([...new Set(data.map(p => p.tier))].sort(), [1, 2, 3, 4]);
  for (const p of data) {
    assert.ok(p.code && p.slug === p.code.toLowerCase() && p.title && p.audience && p.stack && p.capstone, p.code);
    assert.ok(p.weeks.length >= 4 && p.weeks.every((w, i) => w.week === i + 1 && w.module && w.deliverable), p.code + ' weeks');
    assert.ok(!Object.keys(p).some(k => /price|₹/i.test(k)), p.code + ' must carry no price field');
    if ('fee' in p) assert.ok(p.code === 'FS-MSE-AI' && p.fee === 49900, p.code + ': only the confirmed fee of FS-MSE-AI (49,900, kept off the public site) may be set');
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
  const codes = ['FS-JAVA-AI', 'FS-PY-AI', 'AML-DI', 'PAISE', 'FS-MSE-AI'], t = src('lib/programmes.ts');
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

test('Agentic Software Engineering: 16 weeks, 208 hours, sixteen weekly modules, an entry diagnostic, its confirmed fee and no claim or placement wording', () => {
  const p = data.find(x => x.code === 'FS-MSE-AI');
  assert.ok(p, 'the programme exists');
  assert.equal(p.title, 'Agentic Software Engineering'); assert.equal(p.tagline, 'Integrating Agentic SDLC with Forward Deployed Engineering'); assert.equal(p.lede, 'From real business problems to complete software products.');
  assert.equal(p.slug, 'fs-mse-ai'); assert.equal(p.tier, 4); assert.equal(p.duration, '16 weeks');
  const h = p.hours.match(/(\d+) h \((\d+) C \/ (\d+) P\)/);
  assert.ok(h && +h[1] === 208 && +h[2] === 96 && +h[3] === 112 && +h[2] + +h[3] === +h[1], 'hours: 96 live + 112 independent (7 h a week) = 208');
  assert.equal(p.weeks.length, 16);
  const modules = [...new Set(p.weeks.map(w => w.module))];
  assert.equal(modules.length, 16, 'sixteen weekly modules');
  assert.ok(p.weeks.every(w => w.concepts && w.lab && w.deliverable), 'every week has concepts, a lab and a deliverable');
  assert.match(p.weeks[15].deliverable, /individual defences/i); assert.match(p.weeks[15].concepts, /defending your own work/i); assert.match(p.weeks[15].lab, /diagnose a live bug/i);
  assert.equal(new Set(p.weeks.map(w => w.lab)).size, 16, 'every week has its own lab'); assert.equal(new Set(p.weeks.map(w => w.concepts)).size, 16, 'every week has its own concepts');
  assert.equal(p.cap, '16 in teams of 4'); assert.match(p.audience, /entry diagnostic/i);
  assert.ok(p.outcomes.length >= 7 && p.intro && p.hardware, 'intro, outcomes and the hardware line are given');
  assert.equal(p.assessment.rows.length, 4); assert.match(p.assessment.passRule, /Proposed/); assert.equal(p.included, undefined, 'no inclusions are published until a counsellor confirms them');
  const all = JSON.stringify(p);
  assert.equal(p.fee, 49900, 'the owner-confirmed fee, shown only by a counsellor');
  assert.doesNotMatch(all.replace('"fee":49900', ''), /₹|\bfee\b|price|salary|placement|job-ready|professional certificate|first pilot|india's first/i, 'no pay, placement, certificate or pilot claim, and the fee is only the number');
  assert.match(src('app/school/programmes/[code]/page.tsx'), /p\.hardware \?\?/, 'the page shows the programme\'s own hardware line');
});

test('the week-by-week plan is for enrolled learners: visitors get a brochure behind a contact request', () => {
  const page = src('app/school/programmes/[code]/page.tsx'), api = src('app/api/brochure/route.ts');
  assert.match(page, /const locked = true/); assert.match(page, /BrochureButton/);
  assert.match(api, /readPayload/); assert.match(api, /createLead/); assert.match(api, /unlisted/);
  assert.ok(existsSync(new URL('../content/brochures/fs-mse-ai.pdf', import.meta.url)), 'the brochure file exists outside public/');
});

test('a hidden programme cannot be opened by its address', () => {
  assert.match(src('lib/programmes.ts'), /programmeBySlug = \(slug: string\) => listedProgrammes\.find/);
});

test('the programme fee is not shown on the public site', () => {
  assert.doesNotMatch(src('app/school/programmes/[code]/page.tsx'), /rupees\(|p\.fee/);
  assert.doesNotMatch(src('app/programme-catalogue.tsx'), /rupees\(|p\.fee/);
  assert.doesNotMatch(src('app/school/programmes/page.tsx'), /fee/);
});

test('the brochure form keeps its trap field inert and shows an error rather than failing silently', () => {
  const c = src('app/brochure-request.tsx');
  assert.match(c, /inert><input name="contact_extra"/); assert.doesNotMatch(c, /name="website"/);
  assert.match(c, /throw new Error\('We could not prepare the download/);
});

test('FS-MSE-AI carries all 48 sessions in order (18 SDLC / 10 FDE / 20 Studio), three a week, each fully described', () => {
  const p = data.find(x => x.code === 'FS-MSE-AI');
  const s = p.weeks.flatMap(w => w.sessions ?? []);
  assert.deepEqual(s.map(x => x.n), Array.from({length: 48}, (_, i) => i + 1));
  assert.ok(p.weeks.every(w => w.sessions.length === 3));
  for (const t of ['SDLC', 'FDE', 'Studio']) assert.equal(s.filter(x => x.type === t).length, {SDLC: 18, FDE: 10, Studio: 20}[t]);
  assert.ok(s.every(x => x.topic && x.target.length > 10 && x.practical.length > 10 && x.evidence), 'every session has a target, practical and evidence');
  assert.ok(!s.some(x => /Evidence:|PRACTICAL:|- [a-z]/.test(JSON.stringify(x))), 'no extraction artefacts');
});
