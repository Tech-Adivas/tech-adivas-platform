import test from 'node:test';
import assert from 'node:assert/strict';
import {loadLib} from './load-ts.mjs';

const load = await loadLib(['catalogue', 'taxonomy', 'sites']);
const s = await load('sites');
const t = await load('taxonomy');

test('the TCPS course list has no duplicates and every id is a real course', () => {
  assert.equal(new Set(s.TCPS_COURSE_IDS).size, s.TCPS_COURSE_IDS.length);
  assert.equal(s.tcpsCourses.length, s.TCPS_COURSE_IDS.length);
});

test('every course left off the school site is on the TCPS site, and none is on both', () => {
  for (const id of t.PUBLIC_HIDDEN) assert.ok(s.isTcpsCourse(id), id);
  for (const c of t.publicCourses) assert.ok(!s.isTcpsCourse(c.id), c.id);
});

test('TCPS pages carry no link to the school site', () => {
  assert.ok(!/\/school\b/.test(JSON.stringify(s.TCPS_SITE)));
});

test('TCPS wording uses the shared phone and address constants and shows no placeholder note', async () => {
  const site = await load('site');
  assert.equal(s.TCPS_SITE.phone, site.CONTACT_PHONE);
  assert.ok(s.TCPS_SITE.address.includes(site.OFFICE_ADDRESS.line1));
  assert.equal(s.TCPS_SITE.placeholderNote, undefined);
  assert.ok(!/adivas/i.test(JSON.stringify(s.TCPS_SITE)));
});

test('the surface decides the site, never the request', () => {
  const keep = process.env.APP_SURFACE;
  try {
    for (const [surface, site] of [['tcps', 'tcps'], ['education', 'school'], ['engineering', 'corporate'], [undefined, null]]) {
      if (surface) process.env.APP_SURFACE = surface; else delete process.env.APP_SURFACE;
      assert.equal(s.siteOfSurface(), site);
      assert.equal(s.isTcps(), surface === 'tcps');
    }
  } finally { if (keep === undefined) delete process.env.APP_SURFACE; else process.env.APP_SURFACE = keep; }
});
