#!/usr/bin/env node
// SEO crawl: reads a site's sitemap and checks every page the way a search engine sees it (status, speed, title, description, canonical, headings,
// social tags, structured data, images, links, duplicates). No dependencies; read-only.
//   node scripts/seo-audit.mjs https://school.techadivas.com            (default: the school site)
//   node scripts/seo-audit.mjs https://www.techadivas.com --json out.json
import {writeFileSync} from 'node:fs';
const site = (process.argv[2] || 'https://school.techadivas.com').replace(/\/$/, ''), jsonOut = process.argv.includes('--json') ? process.argv[process.argv.indexOf('--json') + 1] : '';
const decode = s => s.replace(/&amp;/g, '&').replace(/&#x27;|&#39;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>');
const attr = (tag, name) => { const m = tag.match(new RegExp(`\\b${name}\\s*=\\s*("([^"]*)"|'([^']*)')`, 'i')); return m ? decode(m[2] ?? m[3]) : ''; };
const metas = html => [...html.matchAll(/<meta\b[^>]*>/gi)].map(m => m[0]);
const metaBy = (ms, key, val) => { const t = ms.find(x => attr(x, key).toLowerCase() === val); return t ? attr(t, 'content') : ''; };
const text = html => decode(html.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>|<noscript[\s\S]*?<\/noscript>/gi, ' ').replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();

async function page(url) {
  const t0 = performance.now(); let res, html = '';
  try { res = await fetch(url, {redirect: 'follow', headers: {'User-Agent': 'ADIVAS-SEO-audit/1.0', 'Accept-Encoding': 'gzip, br'}}); html = await res.text(); } catch (e) { return {url, error: String(e.message || e)}; }
  const ttfbMs = Math.round(performance.now() - t0), ms = metas(html), title = decode((html.match(/<title[^>]*>([\s\S]*?)<\/title>/i) || [])[1] || '').trim();
  const canonical = attr((html.match(/<link\b[^>]*rel=["']canonical["'][^>]*>/i) || [''])[0], 'href'), robots = metaBy(ms, 'name', 'robots');
  const h1 = [...html.matchAll(/<h1\b[^>]*>([\s\S]*?)<\/h1>/gi)].map(m => text(m[1])), h2 = [...html.matchAll(/<h2\b/gi)].length;
  const ld = [...html.matchAll(/<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)].map(m => { try { return JSON.parse(m[1]); } catch { return {__invalid: true}; } });
  const types = ld.flatMap(j => (Array.isArray(j) ? j : j['@graph'] ? j['@graph'] : [j])).flatMap(j => j.__invalid ? ['INVALID-JSON'] : [].concat(j['@type'] || []));
  const imgs = [...html.matchAll(/<img\b[^>]*>/gi)].map(m => m[0]), links = [...html.matchAll(/<a\b[^>]*href=["']([^"'#]+)["']/gi)].map(m => m[1]);
  const host = new URL(url).host, internal = links.filter(h => h.startsWith('/') || h.includes(host));
  return {url, finalUrl: res.url, status: res.status, ttfbMs, bytes: html.length, encoding: res.headers.get('content-encoding') || 'none', cache: res.headers.get('cache-control') || '',
    title, titleLen: title.length, description: metaBy(ms, 'name', 'description'), canonical, robots, lang: (html.match(/<html[^>]*\blang=["']([^"']+)/i) || [])[1] || '', viewport: !!metaBy(ms, 'name', 'viewport'),
    h1, h2, ogTitle: metaBy(ms, 'property', 'og:title'), ogDesc: metaBy(ms, 'property', 'og:description'), ogImage: metaBy(ms, 'property', 'og:image'), twitter: metaBy(ms, 'name', 'twitter:card'),
    ldTypes: types, imgCount: imgs.length, imgNoAlt: imgs.filter(i => !/\balt=/.test(i)).length, internalLinks: new Set(internal).size, words: text(html).split(' ').length, hreflang: /hreflang=/.test(html)};
}

const sm = await (await fetch(site + '/sitemap.xml')).text(), urls = [...sm.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m => m[1].trim());
const lastmods = [...sm.matchAll(/<lastmod>([^<]+)<\/lastmod>/g)].map(m => m[1]);
console.log(`Crawling ${urls.length} URLs from ${site}/sitemap.xml ...`);
const results = []; let i = 0;
await Promise.all(Array.from({length: 6}, async () => { while (i < urls.length) { const u = urls[i++]; results.push(await page(u)); } }));
results.sort((a, b) => a.url.localeCompare(b.url));

const issues = [], add = (sev, url, msg) => issues.push({sev, url, msg});
const dup = (key) => { const m = new Map(); for (const r of results) if (r[key] && !r.error) m.set(r[key], [...(m.get(r[key]) || []), r.url]); return [...m].filter(([, v]) => v.length > 1); };
for (const r of results) {
  if (r.error) { add('high', r.url, 'fetch failed: ' + r.error); continue; }
  const path = r.url.replace(site, '') || '/';
  if (r.status !== 200) add('high', path, `status ${r.status}`);
  if (r.finalUrl !== r.url) add('med', path, `sitemap URL redirects to ${r.finalUrl}`);
  if (!r.title) add('high', path, 'missing <title>'); else if (r.titleLen < 25) add('med', path, `title short (${r.titleLen})`); else if (r.titleLen > 65) add('low', path, `title long (${r.titleLen}): may be cut in results`);
  if (!r.description) add('high', path, 'missing meta description'); else if (r.description.length < 70) add('med', path, `description short (${r.description.length})`); else if (r.description.length > 165) add('low', path, `description long (${r.description.length})`);
  if (!r.canonical) add('high', path, 'missing canonical'); else if (r.canonical.replace(/\/$/, '') !== r.url.replace(/\/$/, '')) add('med', path, `canonical differs: ${r.canonical}`);
  if (/noindex/i.test(r.robots)) add('high', path, 'noindex on a sitemap page');
  if (r.h1.length !== 1) add('med', path, `${r.h1.length} <h1> elements (want exactly 1)`);
  if (!r.ogTitle || !r.ogImage) add('med', path, 'missing Open Graph title or image'); if (!r.twitter) add('low', path, 'missing twitter:card');
  if (!r.ldTypes.length) add('med', path, 'no structured data'); if (r.ldTypes.includes('INVALID-JSON')) add('high', path, 'invalid JSON-LD');
  if (!r.viewport) add('high', path, 'missing viewport'); if (r.lang !== 'en' && r.lang !== 'en-IN') add('low', path, `html lang="${r.lang}"`);
  if (r.imgNoAlt) add('med', path, `${r.imgNoAlt} of ${r.imgCount} images lack alt`);
  if (r.words < 200) add('med', path, `thin content (${r.words} words in the HTML)`);
  if (r.ttfbMs > 800) add('med', path, `slow response (${r.ttfbMs} ms)`); if (r.encoding === 'none') add('low', path, 'response not compressed');
  if (r.internalLinks < 3) add('low', path, `few internal links (${r.internalLinks})`);
}
for (const [t, us] of dup('title')) add('high', us.join(' , '), `duplicate title: "${t.slice(0, 60)}"`);
for (const [d, us] of dup('description')) add('med', us.join(' , '), `duplicate description: "${d.slice(0, 60)}"`);
if (new Set(lastmods).size === 1 && lastmods.length > 5) add('med', '/sitemap.xml', `every <lastmod> is identical (${lastmods[0]}): search engines learn to ignore it`);
const order = {high: 0, med: 1, low: 2};
issues.sort((a, b) => order[a.sev] - order[b.sev]);
const ok = results.filter(r => !r.error);
const avg = k => Math.round(ok.reduce((a, r) => a + r[k], 0) / Math.max(1, ok.length));
console.log(`\nPages: ${ok.length}   average response ${avg('ttfbMs')} ms   average words ${avg('words')}   structured data on ${ok.filter(r => r.ldTypes.length).length}   Open Graph on ${ok.filter(r => r.ogImage).length}`);
const types = {}; for (const r of ok) for (const t of r.ldTypes) types[t] = (types[t] || 0) + 1; console.log('Structured data types:', JSON.stringify(types));
for (const sev of ['high', 'med', 'low']) { const L = issues.filter(x => x.sev === sev); console.log(`\n${sev.toUpperCase()} (${L.length})`); const by = {}; for (const x of L) (by[x.msg.replace(/\d+/g, 'N').replace(/https?:\/\/\S+/, 'URL').replace(/"[^"]*"/, '"…"')] ||= []).push(x); for (const [m, xs] of Object.entries(by)) console.log(`  ${xs.length}×  ${m}   e.g. ${xs[0].url.slice(0, 70)} :: ${xs[0].msg.slice(0, 90)}`); }
if (jsonOut) writeFileSync(jsonOut, JSON.stringify({site, results, issues}, null, 1));
