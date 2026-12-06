// Release switches (lib/features.ts): module videos ship OFF and come on only when MODULE_VIDEOS_ENABLED is set.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {loadLib} from './load-ts.mjs';

const load = await loadLib(['features', 'nav']);
const F = await load('features'), nav = await load('nav');

test('module videos are off by default and on only for an explicit yes', () => {
  assert.equal(F.moduleVideosEnabled({}), false);
  for (const v of ['', ' ', '0', 'false', 'no', 'off', 'enabled', '2', 'y']) assert.equal(F.moduleVideosEnabled({MODULE_VIDEOS_ENABLED: v}), false, '"' + v + '"');
  for (const v of ['1', 'true', 'TRUE', 'yes', 'on', ' On ']) assert.equal(F.moduleVideosEnabled({MODULE_VIDEOS_ENABLED: v}), true, '"' + v + '"');
});

test('the staff Module videos link is hidden unless the server turns the feature on', () => {
  for (const role of ['trainer', 'academic_head', 'admin', 'institute_admin', 'super_admin']) {
    assert.ok(!nav.linksFor(role).some(l => l.href === '/admin/videos'), role + ' links off');
    assert.ok(nav.linksFor(role, {moduleVideos: true}).some(l => l.href === '/admin/videos'), role + ' links on');
    assert.ok(!nav.staffGroups(role).flatMap(g => g.items).some(i => i.href === '/admin/videos'), role + ' sidebar off');
    assert.ok(nav.staffGroups(role, {moduleVideos: true}).flatMap(g => g.items).some(i => i.href === '/admin/videos'), role + ' sidebar on');
    assert.ok(!nav.paletteEntries(role).some(e => e.href === '/admin/videos'), role + ' search off');
  }
});

test('every server entry point to module videos checks the switch', () => {
  const route = readFileSync('app/api/video/route.ts', 'utf8');
  assert.equal((route.match(/!moduleVideosEnabled\(\)/g) || []).length, 2, 'GET and POST both refuse while off');
  assert.match(readFileSync('app/api/learn/route.ts', 'utf8'), /moduleVideosEnabled\(\) \? await videoSummary/, 'the dashboard summary does not read video tables while off');
  assert.match(readFileSync('app/learn/course/[id]/page.tsx', 'utf8'), /useCourseVideos\(String\(id\), !!d\?\.moduleVideos\)/, 'the course page asks the server whether to show videos');
  assert.match(readFileSync('proxy.ts', 'utf8'), /!videos&&isVideoAddress\(path\)/);
});
