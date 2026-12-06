import {database, limited} from '@tech-adivas-tass/platform-kit/lib/security';
import {networkKey} from '@tech-adivas-tass/platform-kit/lib/platform';
import {publicBaseUrl} from '@tech-adivas-tass/platform-kit/lib/origin';
import {Denied} from '@tech-adivas-tass/platform-kit/lib/rbac';
import {enrolStatus, enrolmentOptions, startEnrolment, getOrder, mockCheckout} from '@/lib/online-enrolment';
import {fail, json, readJson} from '../_http';
export const dynamic = 'force-dynamic';

// Public: a visitor enrolling in a course and paying through a gateway. Switched off (404) unless the gateway is enabled; see lib/gateway.ts.
export async function GET(request: Request) {
  try {
    if (process.env.APP_SURFACE === 'engineering' || process.env.APP_SURFACE === 'tcps') return json({error: 'Not found.'}, 404);
    const q = new URL(request.url).searchParams, op = q.get('op'), id = (q.get('id') || '').slice(0, 100), db = database();
    if (op === 'status') return json(enrolStatus());
    if (await limited('enrol-read:' + networkKey(request), 120, 60_000)) throw new Denied(429, 'Too many requests. Please wait a minute and try again.');
    if (op === 'course') return json(await enrolmentOptions(db, id));
    if (op === 'order') return json(await getOrder(db, id));
    return json({error: 'Unknown operation.'}, 400);
  } catch (e) { return fail(e); }
}

export async function POST(request: Request) {
  try {
    if (process.env.APP_SURFACE === 'engineering' || process.env.APP_SURFACE === 'tcps') return json({error: 'Not found.'}, 404);
    const b = await readJson(request), db = database(), s = (v: unknown, n = 100) => (typeof v === 'string' ? v.trim().slice(0, n) : '');
    const ip = networkKey(request), action = s(b.action, 20);
    if (action === 'start') {
      if (s(b.website)) return json({error: 'Please try again.'}, 400);                                  // honeypot field: bots fill it, people never see it
      if (await limited('enrol-start:' + ip, ip === 'gateway' ? 200 : 8, 3600000)) throw new Denied(429, 'Too many attempts. Please try again later or call us.');
      return json(await startEnrolment(db, b));
    }
    if (action === 'mock-pay') {
      if (await limited('enrol-pay:' + ip, ip === 'gateway' ? 300 : 20, 3600000)) throw new Denied(429, 'Too many attempts. Please try again later.');
      return json(await mockCheckout(db, s(b.orderId), b.outcome, publicBaseUrl(request)));
    }
    return json({error: 'Unknown operation.'}, 400);
  } catch (e) { return fail(e); }
}
