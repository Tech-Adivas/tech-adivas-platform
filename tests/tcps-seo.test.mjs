import test from 'node:test';
import assert from 'node:assert/strict';
import {loadLib} from './load-ts.mjs';

const load = await loadLib(['catalogue', 'taxonomy', 'sites', 'seo', 'site', 'tcps-seo', 'proposed-ai-courses']);
const s = await load('sites');
const k = await load('tcps-seo');
const c = s.tcpsCourses[0];

test('course data states a price only when a fee is published', () => {
  assert.equal(k.courseLd(c, '6 months').offers, undefined);
  assert.equal(k.courseLd(c, '6 months', 8900).offers.price, '8900');
  assert.ok(!/Rs \d/.test(k.faqs(c, '6 months')[1].a));
  assert.match(k.faqs(c, '6 months', 8900)[1].a, /8,900/);
});

test('the FAQ and organisation data carry no claims beyond the page', () => {
  const text = JSON.stringify([k.faqLd(k.faqs(c, '6 months')), k.orgLd()]);
  assert.ok(!/verified|placement|guarantee|scholarship|instal/i.test(text));
  assert.match(text, /Madurai/);
});

test('the footer names no locality list and the placeholder constant is not shown on pages', () => {
  assert.equal(k.LOCALITIES, undefined);
  assert.equal(s.TCPS_SITE.placeholderNote, undefined);
});

test('every TCPS page gets a canonical on the TCPS host, and home is the bare address', () => {
  process.env.CANONICAL_URL = 'https://tcps.example.test';
  try {
    const home = k.tcpsMeta({title: 'T', description: 'D', path: '/tcps', absolute: true});
    assert.equal(home.alternates.canonical, 'https://tcps.example.test/');
    const course = k.tcpsMeta({title: 'T', description: 'D', path: '/tcps/courses/' + c.id});
    assert.equal(course.alternates.canonical, 'https://tcps.example.test/tcps/courses/' + c.id);
    const text = JSON.stringify([home, course]);
    assert.ok(!/ADIVAS/i.test(text));
    assert.equal(course.openGraph.siteName, s.TCPS_SITE.name);
  } finally { delete process.env.CANONICAL_URL; }
});

test('every TCPS course page title stays within 60 characters including the site suffix', () => {
  for (const course of s.tcpsCourses) {
    const t = k.tcpsTitle(`${course.title} in Madurai`), full = typeof t === 'string' ? t + ' · TCPS Anna Nagar' : t.absolute;
    assert.ok(full.length <= 60, `${course.id}: ${full.length} characters`);
  }
});
