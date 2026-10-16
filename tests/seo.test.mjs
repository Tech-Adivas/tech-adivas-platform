import test from 'node:test';
import assert from 'node:assert/strict';
import {loadLib} from './load-ts.mjs';

const S = await (await loadLib(['seo']))('seo');
const withEnv = (env, fn) => { const old = {}; for (const k of Object.keys(env)) { old[k] = process.env[k]; if (env[k] === undefined) delete process.env[k]; else process.env[k] = env[k]; } try { return fn(); } finally { for (const k of Object.keys(env)) { if (old[k] === undefined) delete process.env[k]; else process.env[k] = old[k]; } } };

test('the canonical base prefers CANONICAL_URL, then SITE_URL, never a test domain', () => {
  assert.equal(withEnv({CANONICAL_URL: 'https://www.techadivas.com/', SITE_URL: 'https://techadivas.com'}, S.siteBase), 'https://www.techadivas.com');
  assert.equal(withEnv({CANONICAL_URL: undefined, SITE_URL: 'https://school.techadivas.com'}, S.siteBase), 'https://school.techadivas.com');
  assert.ok(!/chatgpt|orange-lotus/.test(withEnv({CANONICAL_URL: undefined, SITE_URL: undefined}, S.siteBase)));
});

test('page metadata carries a canonical path, share cards and a title and description of sensible length', () => {
  const m = S.pageMeta({title: 'Career guidance', description: 'A free 20-question guide.', path: '/school/career'});
  assert.equal(m.alternates.canonical, '/school/career'); assert.equal(m.openGraph.url, '/school/career'); assert.equal(m.twitter.card, 'summary_large_image');
  assert.equal(S.pageMeta({title: 'Home', description: 'd', path: '/', absoluteTitle: true}).title.absolute, 'Home');
  assert.deepEqual(S.pageMeta({title: 'x', description: 'd', path: '/x', noindex: true}).robots, {index: false, follow: false});
  for (const surface of ['engineering', undefined]) {
    const r = withEnv({APP_SURFACE: surface, SITE_URL: 'https://example.test'}, S.rootMeta);
    assert.ok(r.title.default.length <= S.TITLE_MAX && r.description.length <= S.DESCRIPTION_MAX, `${surface} defaults fit search results`);
    assert.equal(r.metadataBase.href, 'https://example.test/');
  }
});

test('structured data is well formed, uses the real address, and states no prices or ratings', () => {
  const env = {SITE_URL: 'https://www.techadivas.com', CANONICAL_URL: undefined};
  const docs = withEnv(env, () => [S.organizationLd(), S.websiteLd('Tech Adivas'), S.schoolLd(), S.contactLd(), S.breadcrumbLd([{name: 'A', path: '/'}, {name: 'B', path: '/b'}]),
    S.faqLd([['Q?', 'A.']]), S.servicesLd([{name: 'S', description: 'd', path: '/services#s'}])]);
  for (const d of docs) { assert.equal(d['@context'], 'https://schema.org'); assert.ok(d['@type']); JSON.parse(JSON.stringify(d)); }
  const org = docs[0]; assert.equal(org.address.postalCode, '625020'); assert.equal(org.address.addressLocality, 'Madurai'); assert.match(org.logo, /^https:\/\/www\.techadivas\.com\/brand\//);
  assert.equal(docs[4].itemListElement[1].item, 'https://www.techadivas.com/b');
  assert.ok(!/price|offers|aggregateRating|review|₹/i.test(JSON.stringify(docs)), 'no invented prices, ratings or reviews');
});

import {readFileSync} from 'node:fs';
test('pages are rendered at request time, so canonical links use the real domain and never the build-time address', () => {
  assert.match(readFileSync('app/layout.tsx', 'utf8'), /export const dynamic = "force-dynamic"/);
  for (const f of ['app/robots.ts', 'app/sitemap.ts', 'app/opengraph-image.tsx']) assert.match(readFileSync(f, 'utf8'), /force-dynamic/, f);
});
