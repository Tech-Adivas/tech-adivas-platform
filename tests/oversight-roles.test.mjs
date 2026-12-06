import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {loadLib} from './load-ts.mjs';

const load = await loadLib(['rbac', 'mfa', 'nav', 'roles', 'invite']);
const rbac = await load('rbac'), mfa = await load('mfa'), nav = await load('nav'), roles = await load('roles'), invite = await load('invite');
const src = f => readFileSync(f, 'utf8');

test('managing director, director and manager are read-only oversight roles that only a super administrator hands out', () => {
  for (const r of ['md', 'director', 'manager']) {
    assert.ok(rbac.staffRoles.includes(r) && roles.extraRoleChoices.includes(r), r);
    assert.deepEqual([...rbac.roleMatrix[r]].sort(), ['analytics.read', 'courses.read', 'leads.read_all', 'progress.read'], r);
    assert.ok(!rbac.roleMatrix[r].some(p => /write|approve|propose|fees|invoices|grant|publish|manage/.test(p)), r + ' has no edit or fee power');
    assert.equal(invite.mayCreateRole('institute_admin', r), false, 'an institute administrator cannot create ' + r);
    assert.equal(invite.mayCreateRole('super_admin', r), true);
    assert.ok(nav.linksFor(r).length > 0 && nav.linksFor(r).every(l => l.href.startsWith('/admin')), r + ' nav');
  }
});

test('only the super administrator and Finance logins are asked for an authenticator code at school sign-in', () => {
  for (const r of ['super_admin', 'finance_admin']) assert.equal(mfa.mfaApplies(r), true, r);
  for (const r of ['institute_admin', 'admin', 'academic_head', 'trainer', 'counsellor', 'learner', 'parent', 'md', 'director', 'manager']) assert.equal(mfa.mfaApplies(r), false, r);
  assert.doesNotMatch(src('app/api/portal/route.ts'), /companyFinance/, 'a company-finance grant must not force a code at school sign-in');
});

test('company cash flow asks for a code only when it is opened, and the shared session no longer drops grant holders elsewhere', () => {
  assert.match(src('node_modules/@tech-adivas-tass/platform-kit/src/lib/security.ts'), /APP_SURFACE==='finance'&&finance_granted&&!mfa_verified_at/);
  const route = src('app/api/finance-login/route.ts');
  assert.match(route, /mfa_verified_at FROM sessions/);
  assert.match(route, /\/learn\/finance-verify\?state=/);
  assert.match(src('app/finance/finance-client.tsx'), />Sign in<\/Link>/);
  assert.doesNotMatch(src('app/finance/finance-client.tsx'), /Sign in with your school account/);
});

test('the finance hand-off survives the school sign-in and the signed-out finance page offers Sign in', () => {
  const st = 'a'.repeat(64), next = '/api/finance-login?op=authorize&state=' + st;
  assert.equal(nav.safeNext(next, 'institute_admin'), next);
  assert.equal(nav.safeNext(next, 'learner'), null);
  assert.equal(nav.safeNext('/api/finance-login?op=authorize&state=short', 'institute_admin'), null);
  assert.equal(nav.safeNext('/api/finance-login?op=callback&state=' + st, 'institute_admin'), null);
  assert.match(src('app/api/finance-login/route.ts'), /\/learn\?next='\+encodeURIComponent\('\/api\/finance-login\?op=authorize&state='\+state\)/);
  assert.match(src('app/finance/finance-client.tsx'), /Sign in to Company finance/);
});
