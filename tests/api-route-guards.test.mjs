import test from 'node:test';
import assert from 'node:assert/strict';
import {readdirSync, readFileSync, statSync} from 'node:fs';
import {join} from 'node:path';

/**
 * Every API route must either call a guard (a signed-in actor, a permission or role check) or be on this list of routes that are public on purpose,
 * each with the control that protects it. A new route that is neither fails here, so an unguarded endpoint cannot be added by accident.
 */
const PUBLIC = {
  'app/api/brochure/route.ts': 'public brochure request: honeypot, contact verification and rate limit',
  'app/api/challenge/route.ts': 'public skill challenge: rate limit, no account data',
  'app/api/diagnostic/route.ts': 'public diagnostic: rate limit, no account data',
  'app/api/e/route.ts': 'anonymous site events: allow-listed names, rate limit',
  'app/api/enrol/route.ts': 'public enrolment start: validation and rate limit',
  'app/api/gateway/webhook/[provider]/route.ts': 'payment provider webhook: signature check',
  'app/api/crm-link/route.ts': 'independent CRM link: HMAC signature, five minute window, each message once, refuses everything when the secrets are not set',
  'app/api/whatsapp/route.ts': 'WhatsApp Business webhook: verify token on GET, X-Hub-Signature-256 on POST, refuses everything when the secret is not set',
  'app/api/health/route.ts': 'uptime check: no personal data',
  'app/api/notifications/deliver/route.ts': 'scheduler job: shared secret, 404 otherwise',
  'app/api/verify/route.ts': 'public certificate and contact verification: rate limit, same answer for unknown codes',
};
const GUARD = /sessionActor\(|requirePermission|requireAcademicApprover|currentStudent\(|staffIdentity|isAdminRole|currentUser|sessionRecord|businessIdentity\(/;
const routes = [];
const walk = d => { for (const f of readdirSync(d)) { const p = join(d, f); if (statSync(p).isDirectory()) walk(p); else if (f === 'route.ts') routes.push(p.split('\\').join('/')); } };
walk('app/api');

test('every API route is guarded, or public on purpose and listed here', () => {
  const unguarded = routes.filter(r => !GUARD.test(readFileSync(r, 'utf8')) && !(r in PUBLIC));
  assert.deepEqual(unguarded, [], 'add a guard (sessionActor with requirePermission in the service) or list the route above with its protection');
});
test('the public list has no stale entries and does not hide a guarded route', () => {
  for (const r of Object.keys(PUBLIC)) { assert.ok(routes.includes(r), r + ' no longer exists'); assert.ok(!GUARD.test(readFileSync(r, 'utf8')), r + ' now has a guard: remove it from the public list'); }
});
