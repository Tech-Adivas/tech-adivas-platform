import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const read = f => readFileSync(new URL('../' + f, import.meta.url), 'utf8');

test('the copy guard covers the learner area and public course pages, never staff', () => {
  const shell = read('app/staff-shell.tsx');
  assert.match(shell, /role === 'learner' && <ContentGuard watermark=\{who\} \/>/);
  assert.match(read('app/school/courses/[id]/page.tsx'), /<ContentGuard \/>/);
  assert.match(read('app/school/courses/[id]/curriculum/page.tsx'), /actor\?\.role==='learner'&&<ContentGuard/);
});

test('the guard keeps fields and code samples usable and prints nothing', () => {
  const tsx = read('app/content-guard.tsx'), css = read('app/content-guard.css');
  assert.match(tsx, /input,textarea,select,pre,code/);
  for (const e of ['copy', 'cut', 'contextmenu', 'dragstart', 'selectstart']) assert.ok(tsx.includes("'" + e + "'"));
  assert.match(css, /pointer-events:none/);
  assert.match(css, /@media print/);
});
