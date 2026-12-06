import test from 'node:test';
import assert from 'node:assert/strict';
import {loadLib} from './load-ts.mjs';

const {sameOrigin, expectedOrigin} = await (await loadLib(['origin']))('origin');
// Behind Cloud Run the standalone server reports request.url as its bind address, so the public host must come from headers.
const req = (headers, url = 'http://0.0.0.0:8080/api/portal') => new Request(url, {method: 'POST', headers});

test('accepts the public origin even though request.url shows the bind address (Cloud Run)', () => {
  assert.equal(sameOrigin(req({origin: 'https://learn.techadivas.com', host: 'learn.techadivas.com', 'x-forwarded-proto': 'https'})), true);
  assert.equal(expectedOrigin(req({host: 'learn.techadivas.com', 'x-forwarded-proto': 'https'})), 'https://learn.techadivas.com');
});

test('rejects a foreign site, a missing Origin, a scheme downgrade and a different port', () => {
  assert.equal(sameOrigin(req({origin: 'https://evil.example', host: 'learn.techadivas.com', 'x-forwarded-proto': 'https'})), false);
  assert.equal(sameOrigin(req({host: 'learn.techadivas.com', 'x-forwarded-proto': 'https'})), false);
  assert.equal(sameOrigin(req({origin: 'http://learn.techadivas.com', host: 'learn.techadivas.com', 'x-forwarded-proto': 'https'})), false);
  assert.equal(sameOrigin(req({origin: 'https://learn.techadivas.com:8443', host: 'learn.techadivas.com', 'x-forwarded-proto': 'https'})), false);
});

test('local development over http still works', () => {
  assert.equal(sameOrigin(req({origin: 'http://localhost:3112', host: 'localhost:3112'}, 'http://localhost:3112/api/portal')), true);
});

test('ALLOWED_ORIGINS adds exact extra origins only', () => {
  process.env.ALLOWED_ORIGINS = 'https://staging.techadivas.com';
  assert.equal(sameOrigin(req({origin: 'https://staging.techadivas.com', host: 'learn.techadivas.com', 'x-forwarded-proto': 'https'})), true);
  assert.equal(sameOrigin(req({origin: 'https://staging.techadivas.com.evil.io', host: 'learn.techadivas.com', 'x-forwarded-proto': 'https'})), false);
  delete process.env.ALLOWED_ORIGINS;
});
