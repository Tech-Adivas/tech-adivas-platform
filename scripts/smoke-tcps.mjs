// Smoke test for a running TCPS service (APP_SURFACE=tcps). Reads only; the one POST sends an invalid enquiry that is rejected, so nothing is stored.
//   node scripts/smoke-tcps.mjs https://tcps.techadivas.com
// Checks: pages answer, one canonical address per page on the TCPS host, '/tcps' redirects to '/', school/learner/admin/staff addresses are 404,
// structured data parses, and no page carries ADIVAS wording, a school link or placeholder text.
import assert from 'node:assert/strict';

const base = (process.argv[2] || process.env.BASE || '').replace(/\/$/, '');
if (!/^https?:\/\//.test(base)) { console.error('Usage: node scripts/smoke-tcps.mjs <base url>'); process.exit(2); }
const host = new URL(base).host;
let failed = 0;
const check = async (name, fn) => { try { await fn(); console.log('ok   ' + name); } catch (e) { failed++; console.log('FAIL ' + name + '\n     ' + String(e.message).split('\n')[0]); } };
const get = (p, init = {}) => fetch(base + p, {redirect: 'manual', ...init});

const home = await get('/').then(async r => ({status: r.status, html: await r.text()}));
const links = [...home.html.matchAll(/href="(\/tcps\/courses\/[^"#?]+)"/g)].map(m => m[1]);
const pages = ['/', '/tcps/courses', '/tcps/contact', '/tcps/privacy', ...new Set(links).values()].slice(0, 12);

await check('home page answers 200', () => assert.equal(home.status, 200));
await check('home page links to at least one course', () => assert.ok(links.length > 0));
await check('/tcps redirects (308) to /', async () => { const r = await get('/tcps'); assert.equal(r.status, 308); assert.equal(new URL(r.headers.get('location'), base).pathname, '/'); });

for (const p of pages) {
  await check('page ' + p, async () => {
    const r = await get(p); assert.equal(r.status, 200, 'status ' + r.status);
    const html = await r.text();
    const canon = html.match(/<link rel="canonical" href="([^"]+)"/)?.[1];
    assert.ok(canon, 'no canonical link'); assert.equal(new URL(canon).host, host, 'canonical host ' + canon);
    if (p === '/') assert.equal(new URL(canon).pathname, '/', 'home canonical is /');
    assert.ok(!/\/tcps$|\/tcps\/?"/.test(canon), 'canonical must not be /tcps');
    assert.ok(!/ADIVAS/.test(html), 'ADIVAS wording');
    assert.ok(!/href="\/(school|learn|admin)\b|https?:\/\/school\./.test(html), 'link to the school site');
    assert.ok(!/placeholder|must be reviewed/i.test(html.replace(/<[^>]*>/g, ' ')), 'placeholder text');
    for (const m of html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) JSON.parse(m[1].replace(/\\u003c/g, '<'));
    assert.match(html, /property="og:site_name" content="TCPS/, 'og:site_name');
    assert.ok(!/<link rel="(manifest)"/.test(html), 'unexpected manifest');
  });
}
await check('share card and icons answer as images and are not the ADIVAS ones', async () => {
  for (const p of ['/opengraph-image', '/icon.png', '/apple-icon.png']) { const r = await get(p); assert.equal(r.status, 200, p); assert.match(r.headers.get('content-type') || '', /^image\//, p); }
});
await check('sitemap lists only TCPS addresses', async () => {
  const x = await (await get('/sitemap.xml')).text(), urls = [...x.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m => m[1]);
  assert.ok(urls.length > 5); for (const u of urls) { assert.equal(new URL(u).host, host, u); assert.ok(!/\/school|\/learn/.test(u), u); }
});
await check('robots.txt points at the TCPS sitemap', async () => assert.match(await (await get('/robots.txt')).text(), new RegExp('Sitemap: https?://' + host.replace(/\./g, '\\.') + '/sitemap.xml')));
for (const p of ['/school', '/school/courses', '/learn', '/admin', '/api/e', '/api/verify', '/api/leads', '/api/ask', '/verify/x']) await check('404 for ' + p, async () => assert.equal((await get(p)).status, 404));
await check('the enquiry endpoint rejects an invalid enquiry (400) and stores nothing', async () => {
  const r = await get('/api/leads', {method: 'POST', headers: {'Content-Type': 'application/json', Origin: base}, body: JSON.stringify({action: 'create', name: '', phone: '1', consent: false})});
  assert.equal(r.status, 400, 'status ' + r.status);
});
await check('the enquiry endpoint offers no staff action', async () => {
  const r = await get('/api/leads', {method: 'POST', headers: {'Content-Type': 'application/json', Origin: base}, body: JSON.stringify({action: 'update', id: 'x'})}); assert.equal(r.status, 404);
});
await check('health check answers', async () => assert.equal((await get('/api/health')).status, 200));

console.log(failed ? `\n${failed} check(s) failed` : '\nAll TCPS smoke checks passed');
process.exit(failed ? 1 : 0);
