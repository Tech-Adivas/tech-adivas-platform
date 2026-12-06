import {database, sessionActor} from '@tech-adivas-tass/platform-kit/lib/security';
import {myNotifications, unreadCount, markRead, setEmailPreference} from '@/lib/notifications';
import {fail, json, readJson} from '../_http';
export const dynamic = 'force-dynamic';

// Your own notifications only. The signed-in user is the only input that decides whose they are.
export async function GET(request: Request) {
  try {
    if (process.env.APP_SURFACE === 'engineering') return json({error: 'Not found.'}, 404);
    const url = new URL(request.url), op = url.searchParams.get('op'), db = database(), actor = await sessionActor();
    if (op === 'count') return json({unread: await unreadCount(db, actor)});
    return url.searchParams.get('scope') === 'all' ? json(await myNotifications(db, actor, 100, 'all')) : json(await myNotifications(db, actor));
  } catch (e) { return fail(e); }
}

export async function POST(request: Request) {
  try {
    if (process.env.APP_SURFACE === 'engineering') return json({error: 'Not found.'}, 404);
    const b = await readJson(request), db = database(), actor = await sessionActor();
    switch (typeof b.action === 'string' ? b.action : '') {
      case 'read': return json(await markRead(db, actor, typeof b.id === 'string' ? b.id.slice(0, 100) : undefined));
      case 'email': return json(await setEmailPreference(db, actor, b.enabled));
      default: return json({error: 'Unknown operation.'}, 400);
    }
  } catch (e) { return fail(e); }
}
