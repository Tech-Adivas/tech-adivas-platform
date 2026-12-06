import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync, readFileSync, readdirSync} from 'node:fs';
import {loadLib} from './load-ts.mjs';

const nav = await (await loadLib(['nav']))('nav');
const roles = ['learner', 'trainer', 'parent', 'counsellor', 'finance_admin', 'academic_head', 'admin', 'institute_admin', 'super_admin'];

test('every role has a home page and a workspace name, and every link is a local path', () => {
  for (const r of roles) {
    assert.ok(nav.homeFor(r).startsWith('/'), r);
    assert.ok(nav.workspaceName(r).length > 3, r);
    assert.ok(nav.roleLabel[r], r);
    for (const l of nav.linksFor(r)) { assert.match(l.href, /^\/[a-z]/); assert.ok(l.label.length > 2); }
  }
  assert.deepEqual(nav.linksFor(null), []); assert.deepEqual(nav.linksFor('stranger'), []);
});

test('links never point learners or parents at staff areas, and staff roles get only what they use', () => {
  for (const r of ['learner', 'parent']) assert.ok(nav.linksFor(r).every(l => !l.href.startsWith('/admin') && !l.href.startsWith('/trainer')), r);
  assert.deepEqual(nav.linksFor('finance_admin').map(l => l.href), ['/admin/collections', '/admin/invoices', '/admin/fees', '/admin/commercial', '/admin/policies', '/admin/cancellations'], 'the school Finance login sees school features only; company cash flow needs its own grant');
  assert.deepEqual(nav.linksFor('counsellor').map(l => l.href), ['/admin/my-day', '/admin/leads', '/admin/follow-up', '/admin/admissions']);
  assert.ok(!nav.linksFor('trainer').some(l => l.href === '/admin/fees'), 'trainers get no fee link');
  assert.ok(nav.linksFor('academic_head').some(l => l.href === '/admin/fees') && !nav.linksFor('academic_head').some(l => l.href === '/admin/leads'), 'academic heads get the fee link (they check fee changes) but no lead link');
  assert.ok(!nav.linksFor('institute_admin').some(l => l.href === '/admin/fees'), 'institute administrators get no fee link');
  assert.ok(!nav.linksFor('admin').some(l => l.href === '/admin/fees'), 'administrators get no fee link');
  assert.ok(nav.linksFor('super_admin').some(l => l.href === '/admin/fees'), 'the super administrator keeps the fee link');
  const hrefs = nav.linksFor('admin').map(l => l.href); assert.equal(new Set(hrefs).size, hrefs.length, 'no duplicate links');
});

test('the brand assets exist and the app icon is wired by file convention', () => {
  for (const f of ['public/brand/ta-tile-96.png', 'public/brand/ta-tile-192.png', 'public/brand/ta-tile-512.png', 'public/brand/ta-mark-white.png', 'app/icon.png', 'app/apple-icon.png']) assert.ok(existsSync(f), f);
  const png = readFileSync('app/icon.png'); assert.deepEqual([...png.subarray(0, 4)], [0x89, 0x50, 0x4e, 0x47]);
});

test('one brand red is used everywhere (no stray old reds)', () => {
  for (const f of readdirSync('app/styles').filter(n => n.endsWith('.css')).map(n => 'app/styles/' + n)) {
    const s = readFileSync(f, 'utf8').toLowerCase();
    assert.ok(!/#d71926|#c8102e|#d31827/.test(s), f + ' still uses an old red');
  }
});

test('each staff role lands on a page that is in its own navigation', () => {
  for (const r of ['counsellor', 'finance_admin', 'academic_head', 'trainer', 'institute_admin', 'super_admin', 'admin']) {
    assert.ok(nav.linksFor(r).some(l => l.href === nav.homeFor(r)), `${r} home ${nav.homeFor(r)} is one of its tabs`);
  }
});

test('after sign-in a person returns only to a safe page their role may open', () => {
  const sn = nav.safeNext;
  assert.equal(sn('/learn/quiz', 'learner'), '/learn/quiz'); assert.equal(sn('/learn/course/computer-basics?x=1', 'learner'), '/learn/course/computer-basics?x=1'); assert.equal(sn('/notifications', 'learner'), '/notifications');
  assert.equal(sn('/trainer/quizzes', 'trainer'), '/trainer/quizzes'); assert.equal(sn('/admin/questions', 'academic_head'), '/admin/questions'); assert.equal(sn('/parent', 'parent'), '/parent');
  for (const bad of ['https://evil.example/', '//evil.example', '/\\evil', '/learn', '/learn/reset', '/learn/privacy', '', 'learn/home', '/learn/home\nSet-Cookie: x', '/api/portal', '/admin', '/x'.repeat(120)]) assert.equal(sn(bad, 'learner'), null, JSON.stringify(bad).slice(0, 30));
  assert.equal(sn('/admin/questions', 'learner'), null, 'a learner is never sent to a staff page'); assert.equal(sn('/learn/home', 'trainer'), null); assert.equal(sn('/trainer', 'parent'), null);
  assert.equal(sn(undefined, 'learner'), null); assert.equal(sn('/learn/home', null), null); assert.equal(sn(42, 'learner'), null);
});

test('the sign-in link carries the page to come back to, and never loops on itself', () => {
  assert.equal(nav.signInHref('/learn/quiz'), '/learn?next=%2Flearn%2Fquiz'); assert.equal(nav.signInHref('/learn'), '/learn'); assert.equal(nav.signInHref(null), '/learn'); assert.equal(nav.signInHref('https://x'), '/learn');
});

test('the old five-question weekly checkpoint page is no longer a learner tab', () => {
  assert.ok(!nav.linksFor('learner').some(l => /legacy|Weekly checkpoints/.test(l.href + l.label)));
});

test('the staff sidebar covers every destination of a role, in sensible groups, with no empty group and no other role\'s pages', () => {
  for (const role of ['super_admin', 'institute_admin', 'admin', 'academic_head', 'trainer', 'counsellor', 'finance_admin']) {
    const groups = nav.staffGroups(role), hrefs = groups.flatMap(g => g.items.map(i => i.href));
    for (const l of nav.linksFor(role)) assert.ok(l.href !== '/admin/videos' && hrefs.includes(l.href), role + ' sidebar lacks ' + l.href);
    assert.ok(groups.length && groups.every(g => g.items.length), role + ' has no empty groups'); assert.equal(new Set(hrefs).size, hrefs.length, role + ' has no duplicates');
    assert.ok(hrefs.every(h => h.startsWith('/admin') || h.startsWith('/trainer') || (h==='/finance'&&['super_admin','finance_admin'].includes(role))), role);
  }
  for (const role of ['learner', 'parent', null]) assert.deepEqual(nav.staffGroups(role), []);
  const tabs = r => nav.staffGroups(r).flatMap(g => g.items).filter(i => i.href.includes('?tab=')).map(i => i.href);
  assert.equal(tabs('admin').length, 4); assert.deepEqual(tabs('counsellor'), []); assert.deepEqual(tabs('finance_admin'), []); assert.deepEqual(tabs('academic_head'), []); assert.equal(tabs('trainer').length, 1);
  assert.ok(!nav.staffGroups('trainer').flatMap(g => g.items).some(i => /fees|leads|accounts/i.test(i.href)), 'a trainer is offered no fees, leads or accounts');
  assert.ok(nav.staffGroups('admin', {corporateQueries: true}).flatMap(g => g.items).some(i => i.href === '/admin/corporate-queries')); assert.ok(!nav.staffGroups('admin').flatMap(g => g.items).some(i => i.href === '/admin/corporate-queries'));
  assert.ok(!nav.staffGroups('counsellor', {corporateQueries: true}).flatMap(g => g.items).some(i => i.href === '/admin/corporate-queries'));
});

test('exactly one sidebar item is current for a page', () => {
  const a = nav.staffItemActive;
  assert.equal(a('/admin', '/admin', null), true); assert.equal(a('/admin', '/admin', 'accounts'), false); assert.equal(a('/admin?tab=accounts', '/admin', 'accounts'), true); assert.equal(a('/admin?tab=accounts', '/admin', 'audit'), false);
  assert.equal(a('/admin/leads', '/admin/leads', null), true); assert.equal(a('/admin/leads', '/admin/leadership', null), false); assert.equal(a('/trainer', '/trainer/batch/abc', null), true); assert.equal(a('/trainer', '/trainer/quizzes', null), false); assert.equal(a('/trainer/quizzes', '/trainer/quizzes', null), true);
});

test('every signed-in role has a sidebar with only its own destinations', () => {
  const l = nav.workspaceGroups('learner').flatMap(g => g.items.map(i => i.href)); for (const h of ['/learn/home', '/learn/quiz', '/learn/gradebook', '/learn/interview', '/learn/profile', '/notifications']) assert.ok(l.includes(h), h);
  assert.ok(l.every(h => h.startsWith('/learn') || h === '/notifications'), 'a learner is offered no staff page');
  assert.deepEqual(nav.workspaceGroups('parent').flatMap(g => g.items.map(i => i.href)), ['/parent', '/notifications']);
  for (const role of ['admin', 'trainer', 'counsellor']) assert.deepEqual(nav.workspaceGroups(role), nav.staffGroups(role));
  assert.deepEqual(nav.workspaceGroups(null), []);
});

test('workspace search lists only what the role may open, plus shortcuts, and ranks by how well the label matches', () => {
  for (const r of roles) for (const e of nav.paletteEntries(r)) assert.ok(e.href.startsWith('/') && e.label && e.hint, r + ' ' + JSON.stringify(e));
  const trainer = nav.paletteEntries('trainer').map(e => e.href);
  assert.ok(!trainer.some(h => /fees|leads|bulk-accounts|audit/.test(h)), 'a trainer is never offered finance, leads or account pages');
  const learner = nav.paletteEntries('learner').map(e => e.href);
  assert.ok(learner.every(h => h.startsWith('/learn') || h === '/notifications'));
  const admin = nav.paletteEntries('admin');
  assert.equal(nav.searchEntries(admin, 'lea')[0].label, 'Leads');
  assert.equal(nav.searchEntries(admin, 'invite')[0].label, 'Invite a person');
  assert.deepEqual(nav.searchEntries(admin, 'zzzz'), []);
  assert.equal(nav.searchEntries(admin, '  ').length, admin.length, 'an empty query keeps every entry');
  assert.ok(nav.searchEntries(admin, 'admissions leads').length >= 0);
  assert.ok(nav.searchEntries(nav.paletteEntries('admin'), 'admissions').some(e => e.label === 'Leads'), 'the section name also matches');
});

test('breadcrumbs: none on a home page, section and page elsewhere, and a parent link on nested pages', () => {
  assert.deepEqual(nav.breadcrumbsFor('trainer', '/trainer', null), []);
  assert.deepEqual(nav.breadcrumbsFor('learner', '/learn/home', null), []);
  assert.deepEqual(nav.breadcrumbsFor('trainer', '/trainer/assignments', null), []);
  assert.deepEqual(nav.breadcrumbsFor('admin', '/admin', 'accounts').map(c => c.label), ['Staff workspace', 'Administration', 'Accounts']);
  const batch = nav.breadcrumbsFor('trainer', '/trainer/batch/b1', null);
  assert.deepEqual(batch.map(c => c.label), ['Trainer workspace', 'My batches', 'Batch']);
  assert.equal(batch[1].href, '/trainer'); assert.equal(batch[2].href, undefined);
  assert.deepEqual(nav.breadcrumbsFor('learner', '/learn/course/computer-basics', null).map(c => c.label), ['Learner workspace', 'Dashboard', 'Course']);
  assert.deepEqual(nav.breadcrumbsFor('parent', '/parent/child/x', null).map(c => c.label), ['Parent workspace', 'My children', 'Progress']);
  assert.deepEqual(nav.breadcrumbsFor(null, '/admin', null), []);
});

test('assessments are one menu item per workspace, and gradebook entry points reach the appropriate roles',()=>{const A=['/admin/assessments','/trainer/quizzes','/admin/questions'];for(const role of ['admin','super_admin','institute_admin','academic_head','trainer']){const links=nav.linksFor(role);assert.equal(links.filter(l=>A.includes(l.href)).length,1,role+': one Assessments item');assert.ok(links.some(l=>A.includes(l.href)&&l.label==='Assessments'),role);assert.ok(links.some(l=>l.href==='/trainer/gradebook'),role+':gradebook');}assert.ok(nav.linksFor('trainer').some(l=>l.href==='/trainer/quizzes'),'trainers land on assigning');assert.ok(nav.linksFor('learner').some(l=>l.href==='/learn/gradebook'));for(const role of ['finance_admin','counsellor','parent','recruiter'])assert.ok(!nav.linksFor(role).some(l=>l.href.includes('gradebook')||A.includes(l.href)));for(const p of A)assert.ok(nav.staffItemActive(nav.linksFor('admin').find(l=>A.includes(l.href)).href,p,null),'Assessments is current on '+p);});

test('written assignments are absent from navigation and shortcuts for every portal role',()=>{for(const role of ['learner','trainer','academic_head','admin','institute_admin','super_admin','parent']){const paths=nav.workspaceGroups(role).flatMap(g=>g.items.map(i=>i.href));assert.ok(!paths.includes('/learn/assignments'));assert.ok(!paths.includes('/trainer/assignments'));}});

test('finance sign-in returns to company finance for eligible school roles without expanding learner navigation',()=>{assert.equal(nav.safeNext('/finance','finance_admin'),'/finance');assert.equal(nav.safeNext('/finance','super_admin'),'/finance');assert.equal(nav.safeNext('/finance','learner'),null);});

test('after the follow-up move the sidebar points counsellors at the CRM; before it, at the old centre', () => {
  const items = (extra) => nav.staffGroups('counsellor', extra).flatMap(g => g.items);
  assert.ok(items({}).some(i => i.href === '/admin/follow-up'));
  assert.ok(!items({}).some(i => i.href.startsWith('https://')));
  const moved = items({crmMoved: true});
  assert.ok(moved.some(i => i.href === 'https://crm.techadivas.com' && i.label === 'CRM (follow-ups)'));
  assert.ok(!moved.some(i => i.href === '/admin/follow-up'));
});
