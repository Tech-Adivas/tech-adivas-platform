import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readdirSync, statSync} from 'node:fs';
import {join} from 'node:path';
import {plan} from '../scripts/audit-plan.mjs';

// Every page in app/ is visited by the UI checks, so a new page cannot ship unseen by ui-audit, css-diff and css-important.
test('the UI audit plan covers every page route', () => {
  const routes = [];
  const walk = d => { for (const e of readdirSync(d)) { const p = join(d, e); if (statSync(p).isDirectory()) walk(p); else if (e === 'page.tsx') routes.push('/' + d.replace(/^app\/?/, '')); } };
  walk('app');
  const accts = ['learner@', 'trainer@', 'parent@', 'recruiter@', 'counsellor@', 'finance@', 'academic@', 'institute@'].map(email => ({email}));
  const paths = plan(accts).flatMap(g => g.paths).map(p => (p.includes(' >> ') ? p.split(' >> ')[1].replace(/\/$/, '/x') : p).split('?')[0]);
  const pattern = r => new RegExp('^' + r.replace(/\/$/, '').replace(/\[[^\]]+\]/g, '[^/]+') + '/?$');
  const missing = routes.map(r => r.replace(/\/$/, '') || '/').filter(r => !paths.some(p => pattern(r === '/' ? '/' : r).test(p.replace(/\/$/, '') || '/')));
  assert.deepEqual(missing, [], 'pages not in scripts/audit-plan.mjs: ' + missing.join(', '));
});
