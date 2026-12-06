import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {loadLib} from './load-ts.mjs';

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

test('only the signed-in learner course page and the staff video screen may load YouTube; no public page can', async () => {
  const rules = await cfg.default.headers(), csp = src => rules.filter(r => r.source === src || r.source === '/:path*').flatMap(r => r.headers).filter(h => h.key === 'Content-Security-Policy').pop()?.value || '';
  for (const p of [...cfg.publicPages, '/learn', '/learn/home', '/admin', '/api/video']) assert.ok(!/youtube|ytimg/.test(csp(p)), 'YouTube allowed on ' + p);
  assert.ok(!/youtube|ytimg/.test(cfg.csp(false)));
  for (const p of cfg.videoPages) assert.ok(!/youtube|ytimg/.test(csp(p)), 'static policy never allows YouTube (the proxy adds it only while the feature is on): ' + p);
  const F = await (await loadLib(['features']))('features'), prod = F.videoPolicy({NODE_ENV: 'production'});
  assert.equal(F.videoPolicy(process.env), cfg.csp(true), 'proxy policy equals csp(true)');
  for (const p of cfg.videoPages) { const v = prod; assert.match(v, /frame-src https:\/\/www\.youtube-nocookie\.com/); assert.match(v, /script-src [^;]*https:\/\/www\.youtube\.com/); assert.match(v, /img-src [^;]*https:\/\/i\.ytimg\.com/); assert.match(v, /frame-ancestors 'none'/); assert.match(v, /connect-src 'self';/); }
  assert.ok(cfg.videoPages.every(p => p.startsWith('/learn/course/') || p === '/admin/videos'), 'only the course page and the staff screen');
  assert.ok(!/youtube-nocookie/.test(cfg.csp(false)) && /frame-src/.test(cfg.csp(true)));
});
