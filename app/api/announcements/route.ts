import {database, sessionActor} from '@tech-adivas-tass/platform-kit/lib/security';
import {learnerAnnouncements, editAnnouncement, postAnnouncement, removeAnnouncement, staffAnnouncements} from '@/lib/announcements';
import {fail, json, readJson} from '../_http';
export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  try {
    if (process.env.APP_SURFACE === 'engineering') return json({error: 'Not found.'}, 404);
    const db = database(), actor = await sessionActor(), op = new URL(request.url).searchParams.get('op');
    return op === 'staff' ? json(await staffAnnouncements(db, actor)) : json({announcements: await learnerAnnouncements(db, actor, Number(new URL(request.url).searchParams.get('limit')) || 10)});
  } catch (e) { return fail(e); }
}

export async function POST(request: Request) {
  try {
    if (process.env.APP_SURFACE === 'engineering') return json({error: 'Not found.'}, 404);
    const b = await readJson(request, 8192), db = database(), actor = await sessionActor();
    if (b.action === 'post') return json(await postAnnouncement(db, actor, {batchId: b.batchId, title: b.title, body: b.body}));
    if (b.action === 'edit') return json(await editAnnouncement(db, actor, b.id, {title: b.title, body: b.body}));
    if (b.action === 'remove') return json(await removeAnnouncement(db, actor, b.id));
    return json({error: 'Unknown operation.'}, 400);
  } catch (e) { return fail(e); }
}
