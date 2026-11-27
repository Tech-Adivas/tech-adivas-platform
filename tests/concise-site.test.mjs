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
    for (const re of [/["'`]\/school\/career\b/, /["'`]\/school\/ai-pathways\b/, /["'`]\/school\/for\b/, /["'`]\/school\/placements\b/, /\/school\/routes\/(data-analytics-bi|workplace-ai|ai-digital-explorer-kids|school-ai-coding)/])
      assert.doesNotMatch(text, re, f + ' links to a retired page');
  }
});
test('the sitemap lists at most eight top-level school pages, all live', () => {
  const m = readFileSync('app/sitemap.ts', 'utf8').match(/const pages = \[(.*?)\];/)[1].match(/'[^']+'/g).map(x => x.slice(1, -1));
  assert.ok(m.every(p => p === '/school' || existsSync('app' + p + '/page.tsx')), m.join());
  const main = ['/school', '/school/courses', '/school/path', '/school/how-you-learn', '/school/diagnostic', '/school/help', '/school/contact'];
  assert.deepEqual(main.filter(p => !m.includes(p)), []);
  assert.ok(m.includes('/school/certificates'), 'Certificates is a sub-page of the site map');
  for (const gone of ['/school/career', '/school/ai-pathways']) assert.ok(!m.includes(gone), gone);
});
test('the header has four menu items (one with a Courses and Programmes submenu) and one button; the footer has eleven links in three columns, privacy and terms', () => {
  const header = edu.match(/<nav id="education-nav"[\s\S]*?<\/nav>/)[0];
  const links = [...header.matchAll(/<a href="(\/school\/[^"]+)">/g)].map(x => x[1]);
  assert.deepEqual(links, ['/school/courses', '/school/programmes', '/school/path', '/school/how-you-learn', '/school/help']);
  assert.ok(header.includes('href="/school/learning-paths"'), 'Learning Paths is the parent of the submenu');
  assert.equal((header.match(/nav-cta/g) || []).length, 1);
  const footer = edu.match(/<footer[\s\S]*<\/footer>/)[0], hrefs = [...footer.matchAll(/<a href="([^"]+)">/g), ...edu.matchAll(/\['(\/[^']+)', '[^']+'\]/g)].map(x => x[1]).filter(h => h !== '/school');
  assert.deepEqual(hrefs.sort(), ['/learn', '/school/certificates', '/school/diagnostic', '/school/contact', '/school/courses', '/school/programmes', '/school/help', '/school/how-you-learn', '/school/path', '/school/privacy', '/terms', '/school/proof', '/school/admissions'].sort());
  assert.ok(!/tcps/i.test(edu));
});
test('one fee wording: the published fee note, and "Ask a counsellor for the fee." when no fee is set', () => {
  const f = readFileSync('lib/fee-format.ts', 'utf8');
  assert.match(f, /GST_APPLIES = false/);   // owner decision 2026-10-23: GST does not apply at present
  assert.match(f, /FEE_NOTE = GST_APPLIES \? 'Course fee only\. GST as applicable is charged separately\.' : 'Course fee only\.'/);
  assert.match(f, /FEE_PENDING = 'Ask a counsellor for the fee\.'/);
  for (const file of source) assert.doesNotMatch(readFileSync(file, 'utf8'), /fee to be announced|fee will be announced|will be announced/i, file);
});
test('the home page: hero with a WhatsApp primary action, no team block, no Ask box, no quiz, no TCPS or accounting wording', () => {
  const home = readFileSync('app/school-home.tsx', 'utf8');
  assert.match(home, /<WhatsAppCta kind="hero" label="Get Fees &amp; Batch Details"/);
  assert.match(home, />Take the diagnostic</);
  assert.match(home, /<PathFinderUi /);                       // Find my course is the discovery section right below the hero
  assert.ok(home.indexOf('id="find"') > home.indexOf('sh-h1') && home.indexOf('id="find"') < home.indexOf('id="sh-why"'));
  assert.ok(!/className="sh-btn red"/.test(home), 'the red primary button is the WhatsApp component');
  for (const gone of ['PeopleSection', 'AskAdivas', 'TryIt', 'faqLd', 'flagshipRoutes', 'audiences']) assert.ok(!home.includes(gone), gone);
  assert.ok(!/sh-faq|Questions\.|cv-band|Your next step|View suggested courses|<Bars|faqs/.test(home), 'the home page has no FAQ block and no coloured next-step band');
  assert.ok(!/tcps|tally|\bgst\b|accounting/i.test(home + readFileSync('app/path-finder-ui.tsx', 'utf8') + readFileSync('app/whatsapp-cta.tsx', 'utf8') + readFileSync('lib/whatsapp.ts', 'utf8')));
});
