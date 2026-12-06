import {database, limited} from '@tech-adivas-tass/platform-kit/lib/security';
import {registerChallenger} from '@/lib/challenge-signup';
import {gradeChallenge} from '@/lib/challenge';
import {checkEmailCode, consumeEmailToken} from '@/lib/verify';
import {contentProvider} from '@/lib/content-store';
import {networkKey} from '@tech-adivas-tass/platform-kit/lib/platform';
import {Denied} from '@tech-adivas-tass/platform-kit/lib/rbac';
import {fail, json, readJson} from '../_http';
export const dynamic = 'force-dynamic';

/**
 * Unlocks a diagnostic roadmap. The browser never receives a result before this call: it sends its answers with a 6-digit email code,
 * and the server checks the code, saves the sign-up, grades the answers and returns the roadmap only (no marks, percentage or review).
 */
export async function POST(request: Request) {
  try {
    if (process.env.APP_SURFACE === 'engineering' || process.env.APP_SURFACE === 'tcps') return json({error: 'Not found.'}, 404);
    const b = await readJson(request, 16384), db = database(), ip = networkKey(request);
    if (await limited('diagnostic-unlock:' + ip, ip === 'gateway' ? 300 : 20, 3600000)) throw new Denied(429, 'Too many requests. Please try again later.');
    if (typeof b.website === 'string' && b.website.trim()) return json({error: 'Something went wrong. Please try again.'}, 400);   // hidden field a person never fills
    const answers = b.answers && typeof b.answers === 'object' && !Array.isArray(b.answers) ? b.answers as Record<string, unknown> : null;
    const graded: any = typeof b.ticket === 'string' && answers ? gradeChallenge(b.ticket, answers, Date.now(), await contentProvider()) : null;
    if (!graded) throw new Denied(400, 'This diagnostic has expired. Please start a new one.');
    const proof = await checkEmailCode(db, b.email, b.code);
    if (!await consumeEmailToken(db, b.email, proof.token)) throw new Denied(400, 'That code could not be used. Ask for a new one.');
    await registerChallenger(db, b, ip);
    const {summary: _summary, ...roadmap} = graded.roadmap;   // the summary sentence quotes the number of correct answers
    return json({strengths: graded.strengths, toDevelop: graded.toDevelop, roadmap});
  } catch (e) { return fail(e); }
}
