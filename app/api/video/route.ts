import {createHash} from 'node:crypto';
import {database, sessionActor, limited} from '@tech-adivas-tass/platform-kit/lib/security';
import {networkKey} from '@tech-adivas-tass/platform-kit/lib/network';
import {addVideo, updateVideo, reorderVideos, submitForReview, publishVideo, rejectVideo, retireVideo, listForStaff, listForModule, staffCourses, previewLink, recordProgress, viewAudit} from '@/lib/video';
import {Denied} from '@tech-adivas-tass/platform-kit/lib/rbac';
import {moduleVideosEnabled} from '@/lib/features';
import {fail, json, readJson} from '../_http';
export const dynamic = 'force-dynamic';

// Module videos. Staff operations (list, courses, preview, add, update, reorder, submit, publish, reject, retire, views) and learner operations (module, progress).
// Every operation re-checks the signed-in person and their role on the server; nothing here is public or cached, and learners never receive a video link.
const s = (v: unknown, n = 100) => (typeof v === 'string' ? v.trim().slice(0, n) : '');
const hashIp = (request: Request) => createHash('sha256').update('video:' + networkKey(request) + ':' + (process.env.IP_HASH_SALT || 'adivas')).digest('hex').slice(0, 24);

export async function GET(request: Request) {
  try {
    if (!moduleVideosEnabled() || process.env.APP_SURFACE === 'engineering' || process.env.APP_SURFACE === 'tcps') return json({error: 'Not found.'}, 404);
    const p = new URL(request.url).searchParams, op = p.get('op'), db = database(), actor = await sessionActor();
    if (actor && await limited('videoapi:' + actor.id, 240, 60_000)) throw new Denied(429, 'Too many requests. Please wait a minute and try again.');
    switch (op) {
      case 'module': return json(await listForModule(db, actor, s(p.get('course'))));
      case 'courses': return json({courses: await staffCourses(db, actor)});
      case 'list': return json(await listForStaff(db, actor, s(p.get('course'))));
      case 'preview': return json(await previewLink(db, actor, p.get('link')));
      case 'views': return json({views: await viewAudit(db, actor, s(p.get('id')))});
      default: return json({error: 'Unknown operation.'}, 400);
    }
  } catch (e) { return fail(e); }
}

export async function POST(request: Request) {
  try {
    if (!moduleVideosEnabled() || process.env.APP_SURFACE === 'engineering' || process.env.APP_SURFACE === 'tcps') return json({error: 'Not found.'}, 404);
    const b = await readJson(request, 70_000), db = database(), actor = await sessionActor();
    if (actor && await limited('videoapi:' + actor.id, 240, 60_000)) throw new Denied(429, 'Too many requests. Please wait a minute and try again.');
    switch (s(b.op, 20)) {
      case 'add': return json(await addVideo(db, actor, b as any));
      case 'update': return json(await updateVideo(db, actor, b as any));
      case 'reorder': return json(await reorderVideos(db, actor, b.courseId, b.week, b.ids));
      case 'submit': return json(await submitForReview(db, actor, b.id));
      case 'publish': return json(await publishVideo(db, actor, b.id));
      case 'reject': return json(await rejectVideo(db, actor, b.id));
      case 'retire': return json(await retireVideo(db, actor, b.id));
      case 'progress': return json(await recordProgress(db, actor, b as any, Date.now(), hashIp(request)));
      default: return json({error: 'Unknown operation.'}, 400);
    }
  } catch (e) { return fail(e); }
}
