import {database, sessionActor, limited} from '@tech-adivas-tass/platform-kit/lib/security';
import {metered} from '@/lib/ai-usage';
import {providerFromEnv} from '@/lib/tutor';
import {interviewStatus, acceptConsent, startInterview, answerInterview, retryFeedback, getInterview, myInterviews, endInterview, deleteInterview} from '@/lib/interview';
import {getContent} from '@/lib/content-store';
import {Denied} from '@tech-adivas-tass/platform-kit/lib/rbac';
import {fail, json, readJson} from '../_http';
export const dynamic = 'force-dynamic';

const s = (v: unknown, n = 100) => (typeof v === 'string' ? v.trim().slice(0, n) : '');

// Mock interview practice. Private to the signed-in learner; sessions are always looked up by the session owner.
export async function GET(request: Request) {
  try {
    if (process.env.APP_SURFACE === 'engineering') return json({error: 'Not found.'}, 404);
    const p = new URL(request.url).searchParams, op = p.get('op'), db = database(), actor = await sessionActor();
    if (op === 'status') return json(await interviewStatus(db, actor));
    if (op === 'list') return json({sessions: await myInterviews(db, actor)});
    if (op === 'session') return json(await getInterview(db, actor, s(p.get('id'))));
    return json({error: 'Unknown operation.'}, 400);
  } catch (e) { return fail(e); }
}

export async function POST(request: Request) {
  try {
    if (process.env.APP_SURFACE === 'engineering') return json({error: 'Not found.'}, 404);
    const b = await readJson(request), db = database(), actor = await sessionActor();
    const act = s(b.action, 20);
    if (['start', 'answer', 'retry'].includes(act) && actor && await limited('interview:' + actor.id, 20, 60_000)) throw new Denied(429, 'Please slow down a little and try again in a minute.');
    switch (act) {
      case 'consent': return json(await acceptConsent(db, actor));
      case 'start': return json(await startInterview(db, actor, s(b.courseId), b.kind, getContent, metered(db, actor?.id ?? null, 'mock-interview', providerFromEnv())));
      case 'answer': return json(await answerInterview(db, actor, s(b.id), b.answer, getContent, metered(db, actor?.id ?? null, 'mock-interview', providerFromEnv())));
      case 'retry': return json(await retryFeedback(db, actor, s(b.id), getContent, metered(db, actor?.id ?? null, 'mock-interview', providerFromEnv())));
      case 'end': return json(await endInterview(db, actor, s(b.id)));
      case 'delete': return json(await deleteInterview(db, actor, s(b.id)));
      default: return json({error: 'Unknown operation.'}, 400);
    }
  } catch (e) { return fail(e); }
}
