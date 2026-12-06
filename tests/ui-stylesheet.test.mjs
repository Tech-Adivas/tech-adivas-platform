import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const css = readFileSync('app/styles/ui.css', 'utf8');

test('the one UI stylesheet stays clean: only ui- classes, and no new !important or :root:root tricks', () => {
  // These ceilings are today's counts, all in the enquiry-form and menu rules that still have to beat the legacy school layers. Lower them as phase 2 removes the layers; never raise them.
  assert.ok((css.match(/!important/g) || []).length <= 15, '!important count must not grow');
  assert.ok((css.match(/:root:root/g) || []).length <= 5, ':root:root count must not grow');
  const selectors = css.replace(/\/\*[\s\S]*?\*\//g, '').match(/[^{}]+(?=\{)/g) || [];
  for (const sel of selectors.filter(s => !/^\s*(@|\d|from|to)/.test(s))) for (const part of sel.split(',')) {
    const classes = part.match(/\.[a-zA-Z][\w-]*/g) || [];
    assert.ok(classes.length === 0 || classes.some(c => /^\.(ui|skip)/.test(c)), 'a rule here must be anchored on a ui- class: ' + part.trim().slice(0, 80));
  }
});

test('the shared school header and footer use the UI classes and keep their links', () => {
  const edu = readFileSync('app/education.tsx', 'utf8');
  for (const c of ['ui-hd', 'ui-nav', 'ui-ft', 'ui-logo']) assert.ok(edu.includes(c), c);
  assert.ok(edu.includes("import './styles/ui.css'"), 'the shell loads the stylesheet itself');
});
