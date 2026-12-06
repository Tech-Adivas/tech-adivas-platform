import {database, sessionActor} from '@tech-adivas-tass/platform-kit/lib/security';
import {questionCoverage} from '@/lib/question-coverage';
import {fail, json} from '../_http';
export const dynamic = 'force-dynamic';

/** GET /api/question-coverage — academic staff see question coverage per course (counts only). */
export async function GET() {
  try {
    if (process.env.APP_SURFACE === 'engineering') return json({error: 'Not found.'}, 404);
    return json(await questionCoverage(database(), await sessionActor()));
  } catch (e) { return fail(e); }
}
