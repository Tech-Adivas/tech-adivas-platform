import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';

const cfg = await import('../next.config.mjs');

test('only public marketing pages are offered to shared caches, never anything personal', () => {
  const pages = cfg.publicPages;
  assert.ok(pages.length > 5);
  for (const p of pages) {
    assert.ok(!/^\/(learn|admin|trainer|parent|recruiter|api|verify|passport|notifications)(\/|$)/.test(p), 'private area listed for caching: ' + p);
    const file = p === '/' ? 'app/page.tsx' : `app/${p.replace(/^\//, '').replace(/:id/, '[id]')}/page.tsx`;
    assert.ok(existsSync(file), p + ' does not match a page file (' + file + ')');
  }
  assert.ok(!pages.includes('/school/courses/:id/practice'), 'no per-person page');
});

test('browsers always revalidate, so nobody keeps old page scripts after a release', async () => {
  const rules = await cfg.default.headers();
  const hit = rules.filter(r => r.headers.some(h => h.key === 'Cache-Control'));
  assert.equal(hit.length, cfg.publicPages.length);
  for (const r of hit) { const v = r.headers.find(h => h.key === 'Cache-Control').value; assert.match(v, /^public, max-age=0, s-maxage=\d+, stale-while-revalidate=\d+$/); }
  assert.ok(!rules.some(r => r.headers.some(h => h.key === 'Cache-Control' && /immutable|max-age=[1-9]/.test(h.value))), 'no long browser cache for pages');
});

test('every public TCPS page is offered to shared caches and no per-person path is', () => {
  const pages = cfg.publicPages;
  for (const p of ['/tcps', '/tcps/courses', '/tcps/courses/:id', '/tcps/contact', '/tcps/privacy']) assert.ok(pages.includes(p), p + ' missing');
  assert.ok(!pages.some(p => /^\/(learn|admin|api|verify|passport|notifications)(\/|$)/.test(p)));
});
