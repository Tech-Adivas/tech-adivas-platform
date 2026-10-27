import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync, readdirSync, statSync} from 'node:fs';
import {join} from 'node:path';
import {loadLib} from './load-ts.mjs';

const load = await loadLib(['seo', 'taxonomy', 'pdf-text', 'public-course-overview', 'course-content-server']);
const S = await load('seo'), T = await load('taxonomy'), P = await load('pdf-text'), O = await load('public-course-overview'), C = await load('course-content-server');

test('the public overview that feeds the syllabus PDF holds no private plan', () => {
  const content = C.loadCourseContent('tally-prime-gst'), overview = O.publicCourseOverview(content);
  assert.deepEqual(Object.keys(overview).sort(), ['assessedBy', 'concepts', 'draft', 'hours', 'hoursSplit', 'modules', 'outcome', 'outcomes', 'prerequisites', 'project', 'reviewed', 'samples', 'ship', 'tools', 'trial', 'version']);
  assert.ok(overview.assessedBy.every(x => !/[\d%]/.test(x)), 'what is assessed is published by name only, never with marks or weights');
  const text = JSON.stringify(overview);
  assert.ok(!('rubric' in (overview.ship || {})) && !('extension' in (overview.ship || {})), 'the project rubric and extension stay private');
  assert.ok(!text.includes(content.weeks[0].lab.slice(0, 40)) && !text.includes(content.weeks[0].checkpoint.slice(0, 40)), 'no weekly lab or checkpoint');
});

test('text reaches the PDF in characters its fonts can draw', () => {
  assert.equal(P.pdfText('Fee ₹8,900 – “quoted” … ok · தமிழ்'), 'Fee Rs 8,900 - "quoted" ... ok | ?????');
});

test('flagship search titles and descriptions only claim what the course teaches', () => {
  const ids = Object.keys(S.FLAGSHIP_SEO), titles = new Set();
  assert.deepEqual(ids.sort(), ['cloud-devops', 'data-analytics-power-bi', 'python-full-stack-genai']);
  for (const id of ids) {
    const c = T.publicCourseById(id), seo = S.courseSeo(c, 8900); assert.ok(c, id + ' is public');
    assert.ok(seo.title.length <= S.TITLE_MAX && /Madurai/.test(seo.title) && /\| ADIVAS$/.test(seo.title), seo.title); assert.ok(!titles.has(seo.title)); titles.add(seo.title);
    assert.ok(seo.description.length <= S.DESCRIPTION_MAX && /Madurai/.test(seo.description), id);
    assert.ok(S.flagshipH1(id).length > 20 && /Madurai/.test(S.flagshipH1(id)), id + ' heading');
    assert.doesNotMatch(seo.description, /GST/);
  }
  assert.ok(!/Python/.test(S.courseSeo(T.publicCourseById('data-analytics-power-bi')).description + S.flagshipH1('data-analytics-power-bi')), 'the data course teaches no Python');
});

test('every course in a catalogue category exists and is public', () => {
  const src = readFileSync('lib/course-categories.ts', 'utf8'), ids = [...src.matchAll(/'([a-z0-9-]+)'/g)].map(x => x[1]).filter(id => /-/.test(id));
  assert.ok(ids.length >= 20);
  for (const id of ids) assert.ok(T.publicCourseById(id), id + ' is a public course');
});

test('the old draft notices and the defensive placement line are gone from public pages and data', () => {
  const bad = /drafts? under academic review|draft under academic review|Proposed programme|academic approval and batch confirmation pending|not yet approved by the academic head|until at least \{?[^ ]* ?placements have passed/i;
  const hits = [];
  const walk = d => { for (const f of readdirSync(d)) { const p = join(d, f); if (statSync(p).isDirectory()) walk(p); else if (/\.(tsx?|css)$/.test(f)) { const s = readFileSync(p, 'utf8'); s.split('\n').forEach((l, i) => { if (bad.test(l) && !/\.replace\(/.test(l)) hits.push(`${p}:${i + 1}`); }); } } };
  walk('app'); walk('lib');
  assert.deepEqual(hits, []);
});

test('no stylesheet hides the whole page when printing, except while the resume sheet is on the page', () => {
  const bad = [];
  const walk = d => { for (const f of readdirSync(d)) { const p = join(d, f); if (statSync(p).isDirectory()) walk(p); else if (f.endsWith('.css')) readFileSync(p, 'utf8').split('\n').forEach((l, i) => { if (/(^|[\s{,])body\s\*\s*\{[^}]*visibility:\s*hidden/.test(l)) bad.push(`${p}:${i + 1}`); }); } };
  walk('app');
  assert.deepEqual(bad, [], 'an unscoped "body *{visibility:hidden}" print rule blanks every printed page');
});

test('every search field uses the shared "sf" look (single border, focus on the whole field)', () => {
  const missing = [];
  const walk = d => { for (const f of readdirSync(d)) { const p = join(d, f); if (statSync(p).isDirectory()) walk(p); else if (/\.tsx$/.test(f)) { const s = readFileSync(p, 'utf8'); for (const m of s.matchAll(/type="search"|role="combobox"/g)) { const before = s.slice(Math.max(0, m.index - 520), m.index); if (!/(className=[{"'][^}"']*\bsf\b|<span className="sf">|'sf )/.test(before)) missing.push(p + '@' + s.slice(0, m.index).split('\n').length); } } } };
  walk('app');
  assert.deepEqual(missing, [], 'put class "sf" on the element that holds the search input (app/styles/components/search.css)');
  assert.match(readFileSync('app/styles/theme-bright.css', 'utf8'), /:not\(\[type=search\]\):not\(\[role=combobox\]\):focus-visible/, 'the bright-theme blue input ring must not apply to search fields');
});
