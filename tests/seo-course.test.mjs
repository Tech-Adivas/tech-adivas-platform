import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {loadLib} from './load-ts.mjs';

// Search titles and descriptions for every course page, and the sitemap rules that keep search engines trusting the site.
const load = await loadLib(['site', 'seo', 'taxonomy', 'catalogue']);
const S = await load('seo'), T = await load('taxonomy');

test('every course has a unique, in-limit search title and description that name the city and use real catalogue facts', () => {
  const seen = {titles: new Map(), descriptions: new Map()};
  for (const c of T.publicCourses) {
    const m = S.courseSeo(c);
    assert.ok(m.title.length <= S.TITLE_MAX, `${c.id}: title ${m.title.length} chars: ${m.title}`);
    assert.ok(m.title.length >= 25, `${c.id}: title too short: ${m.title}`);
    assert.match(m.title, /Madurai/, c.id); assert.match(m.title, /\| ADIVAS$/, c.id);
    assert.ok(m.description.length <= S.DESCRIPTION_MAX && m.description.length >= 100, `${c.id}: description ${m.description.length} chars`);
    assert.match(m.description, /Madurai/, c.id); assert.match(m.description, new RegExp(T.durationLabel(c.weeks)), c.id); assert.ok(!/training hours/.test(m.description), c.id);
    assert.ok(!seen.titles.has(m.title), `duplicate title for ${c.id} and ${seen.titles.get(m.title)}: ${m.title}`); seen.titles.set(m.title, c.id);
    assert.ok(!seen.descriptions.has(m.description), `duplicate description for ${c.id} and ${seen.descriptions.get(m.description)}`); seen.descriptions.set(m.description, c.id);
  }
});
test('titles read naturally: a course gets "course in Madurai", a diploma or certificate does not say "course" twice', () => {
  assert.equal(S.courseSeo({title: 'Tally Prime + GST', weeks: 8, hours: 100, summary: 'Accounting fundamentals.'}).title, 'Tally Prime + GST course in Madurai (2 months) | ADIVAS');
  const dip = S.courseSeo({title: 'DCA - Diploma in Computer Applications', weeks: 24, hours: 300, summary: 'Office, programming basics and databases.'}).title;
  assert.match(dip, /^Diploma in Computer Applications in Madurai/); assert.ok(!/course/.test(dip));
  assert.equal(S.courseSeo({title: 'DOA / COA - Diploma in Office Automation / Certificate in Office Applications', weeks: 24, hours: 300, summary: 'Office.'}).title, 'DOA / COA course in Madurai | ADIVAS', 'a very long name falls back to the short code');
});
test('structured data for the course list and the contact page', () => {
  const l = S.courseListLd([{id: 'a', name: 'A'}, {id: 'b', name: 'B'}]); assert.equal(l['@type'], 'CollectionPage'); assert.equal(l.mainEntity.numberOfItems, 2); assert.match(l.mainEntity.itemListElement[1].url, /\/school\/courses\/b$/);
  const c = S.schoolContactLd(); assert.equal(c['@type'], 'ContactPage'); assert.equal(c.mainEntity['@type'], 'EducationalOrganization'); assert.ok(c.mainEntity.address.addressLocality === 'Madurai' && c.mainEntity.telephone);
});
test('the sitemap lists only indexable public pages and does not invent change dates', () => {
  const src = readFileSync('app/sitemap.ts', 'utf8');
  assert.ok(!/curriculum/.test(src), 'the learner syllabus is behind sign-in and noindex: it must not be in the sitemap');
  assert.ok(!/lastModified:\s*built/.test(src) && !/\?\?\s*built/.test(src), 'a lastmod that changes on every request teaches search engines to ignore it');
  const robots = readFileSync('app/robots.ts', 'utf8'); for (const p of ['/learn', '/admin', '/trainer', '/api/']) assert.ok(robots.includes(p), p);
});

test('every public module shows what the learner has made by its end (the last week\'s deliverable), and nothing from the private weekly plan beyond that', async () => {
  const {loadLib: ll} = await import('./load-ts.mjs');
  const load2 = await ll(['public-course-overview', 'quarantine', 'course-content']);
  const {publicCourseOverview} = await load2('public-course-overview');
  const {readdirSync, readFileSync: rf} = await import('node:fs');
  let modules = 0;
  for (const f of readdirSync('content/courses').filter(x => x.endsWith('.json'))) {
    const c = JSON.parse(rf('content/courses/' + f, 'utf8')), o = publicCourseOverview(c);
    for (const m of o.modules) { modules++; assert.ok(m.finish && m.finish.length >= 15 && m.finish.length <= 151, `${c.id} / ${m.title}: "${m.finish}"`); }
    const text = JSON.stringify(o); for (const w of c.weeks.slice(0, 3)) assert.ok(!w.lab || !text.includes(w.lab), `${c.id}: a weekly lab leaked into the public overview`);
  }
  assert.ok(modules > 300);
});

test('an approved fee appears in the description, and the course keeps a unique in-limit description with it', () => {
  const base = {title: 'Tally Prime + GST', weeks: 8, hours: 100, summary: 'Accounting fundamentals, TallyPrime vouchers, GST examples, inventory and reconciliation.'};
  const withFee = S.courseSeo(base, 8900), without = S.courseSeo(base);
  assert.match(withFee.description, /fee ₹8,900/); assert.ok(!/fee ₹/.test(without.description));
  assert.ok(withFee.description.length <= S.DESCRIPTION_MAX); assert.equal(withFee.title, without.title, 'the title does not change with the fee');
  const seen = new Set(); for (const c of T.publicCourses) { const d = S.courseSeo(c, 39900).description; assert.ok(d.length <= S.DESCRIPTION_MAX, c.id); assert.ok(!seen.has(d), 'duplicate ' + c.id); seen.add(d); }
  const ld = S.courseLd({id: 'x', title: 'X', description: 'D', fee: 8900}); assert.deepEqual([ld.offers.price, ld.offers.priceCurrency], [8900, 'INR']); assert.equal(S.courseLd({id: 'x', title: 'X', description: 'D'}).offers, undefined);
});

test('a price never appears without its exclusion: GST and the exam fee are extra', () => {
  for (const c of T.publicCourses) for (const fee of [990, 8900, 39900]) {
    const d = S.courseSeo(c, fee).description;
    if (d.includes('₹')) assert.match(d, /GST and exam fee extra/, `${c.id}: price shown without the exclusion: ${d}`);
    assert.ok(d.length <= S.DESCRIPTION_MAX, c.id);
  }
  assert.match(S.courseSeo({title: 'Tally Prime + GST', weeks: 8, hours: 100, summary: 'x'.repeat(200)}, 8900).description, /course fee ₹8,900 \(GST and exam fee extra\)/);
  assert.match(S.courseLd({id: 'x', title: 'X', description: 'D', fee: 8900}).offers.description, /GST as applicable and the examination fee are charged separately/);
});

test('switched-off diplomas are out of public lists but advanced programming diplomas stay; every course is in a group', () => {
  for (const id of ['dca', 'pgdca-hdca', 'adse', 'das']) { assert.ok(T.courseById(id), id + ' still exists for enrolled learners'); assert.ok(!T.publicCourseById(id), id + ' hidden'); }
  for (const id of ['dacp', 'dpdt', 'dajp']) { assert.ok(T.courseById(id), id + ' still exists'); assert.ok(!T.publicCourseById(id), id + ' is off the school site (AI and full-stack only)'); }
  for (const c of T.publicCourses) assert.ok(['ai', 'skills'].includes(T.groupOf(c)), c.id);
  assert.ok(T.publicCourses.some(c => T.groupOf(c) === 'ai') && T.publicCourses.some(c => T.groupOf(c) === 'skills'));
  assert.ok(!T.publicCourses.some(c => ['diploma', 'advanced-diploma'].includes(c.programType)));
});
