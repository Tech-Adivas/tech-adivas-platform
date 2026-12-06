import test from 'node:test';
import assert from 'node:assert/strict';
import {loadLib} from './load-ts.mjs';
import {newDb} from './pg-adapter.mjs';

// Traffic sources and landing pages: fixed codes only, never a URL, address or campaign name.
const load = await loadLib(['rbac', 'landing', 'events']);
const L = await load('landing'), E = await load('events'), rbac = await load('rbac');
const {db, pg} = await newDb();
const own = 'school.techadivas.com';

test('referrers become fixed source words', () => {
  const c = (ref, q = '') => L.classifySource(ref, q, own);
  assert.equal(c('https://www.google.com/'), 'google'); assert.equal(c('https://www.google.co.in/search?q=x'), 'google'); assert.equal(c('https://www.bing.com/'), 'bing');
  assert.equal(c('https://duckduckgo.com/'), 'search'); assert.equal(c('https://l.facebook.com/l.php?u=x'), 'social'); assert.equal(c('https://www.instagram.com/'), 'social'); assert.equal(c('https://t.co/abc'), 'social');
  assert.equal(c('https://wa.me/917904490016'), 'whatsapp'); assert.equal(c('', '?utm_source=whatsapp'), 'whatsapp');
  assert.equal(c('', '?gclid=abc'), 'paid'); assert.equal(c('https://www.google.com/', '?utm_medium=cpc'), 'paid');
  assert.equal(c('', '?utm_source=newsletter&utm_medium=email'), 'campaign'); assert.equal(c('https://example-blog.in/post'), 'referral');
  assert.equal(c(''), 'direct'); assert.equal(c('https://school.techadivas.com/school'), 'direct', 'a click inside the site is not a new visit'); assert.equal(c('not a url'), 'direct');
});
test('the first page becomes a fixed page word', () => {
  for (const [p, want] of [['/school', 'home'], ['/', 'home'], ['/school/courses', 'courses'], ['/school/courses/tally-prime-gst', 'course'], ['/school/courses/tally-prime-gst/curriculum', 'other'], ['/school/challenge', 'challenge'], ['/school/contact/', 'contact'], ['/school/routes/ai', 'routes'], ['/school/for/parents', 'other'], ['/school/career', 'other'], ['/admin', 'other']]) assert.equal(L.pageKey(p), want, p);
});
test('only "source:page" from the fixed lists is accepted, counted per day, and shown to staff who manage batches', async () => {
  for (const bad of ['', 'google', 'google:', 'x:home', 'google:../etc', 'google:home:extra', 'GOOGLE:home', 'https://evil.example:home', 'google:' + 'a'.repeat(80)]) await assert.rejects(E.recordEvent(db, 'landing', bad), e => e instanceof rbac.Denied && e.status === 400, bad);
  const now = Date.UTC(2026, 9, 21, 6, 0, 0);
  for (const r of ['google:course', 'google:course', 'google:home', 'direct:home', 'whatsapp:course', 'google:course']) await E.recordEvent(db, 'landing', r, now);
  await pg.exec("INSERT INTO students(id,name,email,phone,place,password_hash,salt,created,role) VALUES('a1','A','a1@x.in','9000000000','m','h','s',1,'admin'),('l1','L','l1@x.in','9000000000','m','h','s',1,'learner')");
  const f = await E.funnel(db, {id: 'a1', role: 'admin'}, 30, now);
  assert.deepEqual(f.landings.map(r => [r.source, r.page, r.n]), [['google', 'course', 3], ['direct', 'home', 1], ['google', 'home', 1], ['whatsapp', 'course', 1]]);
  assert.equal(f.intent.landing, undefined, 'landings are not mixed into the click counters'); assert.ok(f.landingByDay.every(r => r.day === '2026-10-21'));
  await assert.rejects(E.funnel(db, {id: 'l1', role: 'learner'}, 30, now), e => e instanceof rbac.Denied && e.status === 403);
});
