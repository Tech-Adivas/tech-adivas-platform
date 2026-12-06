import {database, limited} from '@tech-adivas-tass/platform-kit/lib/security';
import {networkKey} from '@tech-adivas-tass/platform-kit/lib/platform';
import {recordEvent} from '@/lib/events';
import {Denied} from '@tech-adivas-tass/platform-kit/lib/rbac';
import {fail, readJson} from '../_http';
export const dynamic = 'force-dynamic';

/** Anonymous visit counters (see lib/events.ts). Nothing from the request is stored except the event name and course. Do Not Track and Global Privacy Control are honoured. */
export async function POST(request: Request) {
  try {
    if (process.env.APP_SURFACE === 'engineering') return new Response(null, {status: 404});
    if (request.headers.get('sec-gpc') === '1' || request.headers.get('dnt') === '1') return new Response(null, {status: 204});
    const ip = networkKey(request);
    if (await limited('event:' + ip, ip === 'gateway' ? 2000 : 120, 3600000)) return new Response(null, {status: 204});     // quietly ignore floods
    const b = await readJson(request, 512);
    await recordEvent(database(), b.name, b.ref);
    return new Response(null, {status: 204});
  } catch (e) { if (e instanceof Denied && e.status === 400) return new Response(null, {status: 400}); return fail(e); }
}
