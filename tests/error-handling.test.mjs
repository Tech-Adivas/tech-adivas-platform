import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read = p => readFileSync(new URL('../' + p, import.meta.url), 'utf8');

test('the fetch wrapper words offline, busy, rate-limit and timeout failures for people', () => {
  const s = read('node_modules/@tech-adivas-tass/platform-kit/src/ui/error-shield.tsx');
  for (const m of ['OFFLINE_ERROR', 'BUSY_ERROR', 'SLOW_DOWN_ERROR', 'TIMEOUT_ERROR']) assert.match(s, new RegExp(m));
  assert.match(s, /\[429, 502, 503, 504\]/, 'non-JSON gateway answers are reworded');
  assert.match(s, /AbortError/, 'an aborted request is left alone');
  assert.match(s, /className="net-banner"/, 'offline notice');
});
test('the error page tells an offline visitor to check the connection and keeps the retry', () => {
  const s = read('app/error.tsx');
  assert.match(s, /You appear to be offline/); assert.match(s, /reset\(\)/);
});
test('the static outage page is self-contained, not indexed and shows the phone number', () => {
  const s = read('public/outage.html');
  assert.match(s, /noindex/); assert.match(s, /79044 90016/); assert.doesNotMatch(s, /<script|<link[^>]+href=/i);
});
