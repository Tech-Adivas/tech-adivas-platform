import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync, readdirSync, statSync, existsSync} from 'node:fs';
import {join} from 'node:path';

// The concise school site: eight top-level pages, a slim header and footer, no links to retired pages, one fee wording.
const walk = d => readdirSync(d).flatMap(e => { const p = join(d, e); return statSync(p).isDirectory() ? (['node_modules', '.next', 'tcps'].includes(e) ? [] : walk(p)) : [p]; });
const source = [...walk('app'), ...walk('lib')].filter(f => /\.(tsx?|css)$/.test(f) && !f.includes('/admin/') && !f.includes('/api/courses/'));
const edu = readFileSync('app/education.tsx', 'utf8');

test('the retired pages have no page file and no link to them anywhere in the app', () => {
  for (const d of ['career', 'ai-pathways', 'for', 'placements']) assert.ok(!existsSync('app/school/' + d), d);
  for (const id of ['data-analytics-bi', 'workplace-ai', 'ai-digital-explorer-kids', 'school-ai-coding']) assert.ok(!readFileSync('lib/flagship-routes.ts', 'utf8').includes(`id: '${id}'`), id);
  for (const f of source) {
    const text = readFileSync(f, 'utf8');
    for (const re of [/["'`]\/school\/career\b/, /["'`]\/school\/ai-pathways\b/, /["'`]\/school\/placements\b/, /["'`]\/school\/for\b/, /\/school\/routes\/(data-analytics-bi|workplace-ai|ai-digital-explorer-kids|school-ai-coding)/])
      assert.doesNotMatch(text, re, f + ' links to a retired page');
  }
});
test('the sitemap lists at most eight top-level school pages, all live', () => {
  const m = readFileSync('app/sitemap.ts', 'utf8').match(/const pages = \[(.*?)\];/)[1].match(/'[^']+'/g).map(x => x.slice(1, -1));
  assert.ok(m.every(p => p === '/school' || existsSync('app' + p + '/page.tsx')), m.join());
  const main = ['/school', '/school/courses', '/school/path', '/school/how-you-learn', '/school/certificates', '/school/challenge', '/school/help', '/school/contact'];
  assert.deepEqual(main.filter(p => !m.includes(p)), []);
  for (const gone of ['/school/career', '/school/placements', '/school/ai-pathways']) assert.ok(!m.includes(gone), gone);
});
test('the header has five links and one button; the footer has six links and privacy', () => {
  const header = edu.match(/<nav id="education-nav"[\s\S]*?<\/nav>/)[0];
  const links = [...header.matchAll(/<a href="(\/school\/[^"]+)">/g)].map(x => x[1]);
  assert.deepEqual(links, ['/school/courses', '/school/path', '/school/how-you-learn', '/school/certificates', '/school/help']);
  assert.equal((header.match(/nav-cta/g) || []).length, 1);
  const footer = edu.match(/<footer[\s\S]*<\/footer>/)[0], hrefs = [...footer.matchAll(/<a href="([^"]+)">/g)].map(x => x[1]).filter(h => h !== '/school');
  assert.deepEqual(hrefs.sort(), ['/learn', '/school/challenge', '/school/contact', '/school/courses', '/school/help', '/school/path', '/school/privacy'].sort());
  assert.ok(!/tcps/i.test(edu));
});
test('one fee wording: the published fee note, and "Ask a counsellor for the fee." when no fee is set', () => {
  const f = readFileSync('lib/fee-format.ts', 'utf8');
  assert.match(f, /FEE_NOTE = 'Course fee only\. GST as applicable and the examination fee are charged separately\.'/);
  assert.match(f, /FEE_PENDING = 'Ask a counsellor for the fee\.'/);
  for (const file of source) assert.doesNotMatch(readFileSync(file, 'utf8'), /fee to be announced|fee will be announced|will be announced/i, file);
});
test('the home page has one main action, no team block, no Ask box and no quiz', () => {
  const home = readFileSync('app/school-home.tsx', 'utf8');
  assert.equal((home.match(/className="sh-btn red"/g) || []).length, 1);
  assert.match(home, />Find my course </);
  for (const gone of ['PeopleSection', 'AskAdivas', 'TryIt', 'faqLd', 'flagshipRoutes', 'audiences']) assert.ok(!home.includes(gone), gone);
});
