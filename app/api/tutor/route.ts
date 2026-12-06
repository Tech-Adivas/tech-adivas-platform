import {database, sessionActor, limited} from '@tech-adivas-tass/platform-kit/lib/security';
import {metered} from '@/lib/ai-usage';
import {providerFromEnv} from '@/lib/tutor';
import {askTutor, tutorHistory, clearConversation, reportAnswer, reportsPage, resolveReport, tutorAvailable} from '@/lib/tutor';
import {getContent} from '@/lib/content-store';
import {Denied} from '@tech-adivas-tass/platform-kit/lib/rbac';
import {fail, json, readJson} from '../_http';
export const dynamic = 'force-dynamic';

const s = (v: unknown, n = 100) => (typeof v === 'string' ? v.trim().slice(0, n) : '');

// AI tutor. The signed-in learner is the only identity used; course access is checked against their enrolment.
export async function GET(request: Request) {
  try {
    if (process.env.APP_SURFACE === 'engineering') return json({error: 'Not found.'}, 404);
    const p = new URL(request.url).searchParams, op = p.get('op'), db = database(), actor = await sessionActor();
    if (op === 'status') return json({available: tutorAvailable()});
    if (op === 'history') return json(await tutorHistory(db, actor, s(p.get('course'))));
    if (op === 'reports') return json(await reportsPage(db, actor, {course: s(p.get('course')), page: p.get('page')}));
    return json({error: 'Unknown operation.'}, 400);
  } catch (e) { return fail(e); }
}

export async function POST(request: Request) {
  try {
    if (process.env.APP_SURFACE === 'engineering') return json({error: 'Not found.'}, 404);
    const b = await readJson(request), db = database(), actor = await sessionActor();
    switch (s(b.action, 20)) {
      case 'ask':
        if (actor && await limited('tutor:' + actor.id, 10, 60_000)) throw new Denied(429, 'Please slow down a little and try again in a minute.');
        return json(await askTutor(db, actor, s(b.courseId), b.message, getContent, metered(db, actor?.id ?? null, 'tutor', providerFromEnv())));
      case 'clear': return json(await clearConversation(db, actor, s(b.courseId)));
      case 'report': return json(await reportAnswer(db, actor, s(b.messageId), b.reason));
      case 'resolve': return json(await resolveReport(db, actor, s(b.id), b.note));
      default: return json({error: 'Unknown operation.'}, 400);
    }
  } catch (e) { return fail(e); }
}
