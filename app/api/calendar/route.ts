import {database, sessionActor, limited} from '@tech-adivas-tass/platform-kit/lib/security';
import {publicBaseUrl} from '@tech-adivas-tass/platform-kit/lib/origin';
import {Denied} from '@tech-adivas-tass/platform-kit/lib/rbac';
import {calendarFeed, rotateCalendarToken, revokeCalendarToken, hasCalendarToken} from '@/lib/calendar';
import {fail, json, readJson} from '../_http';
export const dynamic = 'force-dynamic';

// GET ?token=...  the private calendar feed (.ics). No session: the secret token is the credential, so unknown tokens look exactly like missing pages.
// GET (signed in)  whether a feed link exists.   POST rotate / revoke  (signed in) creates or removes the link.
export async function GET(request: Request) {
  try {
    if (process.env.APP_SURFACE === 'engineering') return json({error: 'Not found.'}, 404);
    const token = (new URL(request.url).searchParams.get('token') || '').slice(0, 100), db = database();
    if (!token) { const actor = await sessionActor(); return json({exists: await hasCalendarToken(db, actor)}); }
    if (await limited('calendar:' + token.slice(0, 12), 120, 3600_000)) return new Response('Too many requests', {status: 429});
    const feed = await calendarFeed(db, token);
    if (!feed) return new Response('Not found', {status: 404, headers: {'Cache-Control': 'no-store'}});
    return new Response(feed.ics, {headers: {'Content-Type': 'text/calendar; charset=utf-8', 'Content-Disposition': 'inline; filename="adivas-schedule.ics"', 'Cache-Control': 'private, max-age=300', 'X-Content-Type-Options': 'nosniff'}});
  } catch (e) { return fail(e); }
}
export async function POST(request: Request) {
  try {
    if (process.env.APP_SURFACE === 'engineering') return json({error: 'Not found.'}, 404);
    const b = await readJson(request), db = database(), actor = await sessionActor();
    if (actor && await limited('calendar-write:' + actor.id, 20, 3600_000)) throw new Denied(429, 'Too many requests. Please try again later.');
    if (b.action === 'rotate') { const {token} = await rotateCalendarToken(db, actor); return json({url: `${publicBaseUrl(request)}/api/calendar?token=${token}`}); }
    if (b.action === 'revoke') return json(await revokeCalendarToken(db, actor));
    return json({error: 'Unknown operation.'}, 400);
  } catch (e) { return fail(e); }
}
