import {database, limited, sessionActor} from '@tech-adivas-tass/platform-kit/lib/security';
import {networkKey} from '@tech-adivas-tass/platform-kit/lib/platform';
import {Denied} from '@tech-adivas-tass/platform-kit/lib/rbac';
import {askQuestion, askInsights, MAX_QUESTION} from '@/lib/ask';
import {xrayAdvert, MAX_ADVERT} from '@/lib/xray';
import {STATIC_FACTS, courseFacts, batchFacts} from '@/lib/ask-facts';
import {publicFees} from '@/lib/public-fees';
import {openBatches} from '@/lib/ops';
import {fail, json, readJson} from '../_http';
export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  try {
    if (process.env.APP_SURFACE === 'engineering') return json({error: 'Not found.'}, 404);
    if (new URL(request.url).searchParams.get('op') !== 'insights') return json({error: 'Unknown operation.'}, 400);
    return json(await askInsights(database(), await sessionActor()));
  } catch (e) { return fail(e); }
}

/** Public. Same-origin JSON only; limited per visitor; nothing identifying is stored (see lib/ask.ts and lib/xray.ts). */
export async function POST(request: Request) {
  try {
    if (process.env.APP_SURFACE === 'engineering') return json({error: 'Not found.'}, 404);
    const b = await readJson(request, MAX_ADVERT + 600), db = database();
    const mode = b.mode === 'xray' ? 'xray' : 'ask', ip = networkKey(request), shared = ip === 'gateway';
    if (await limited('ask-day:' + ip, shared ? 2000 : 150, 24 * 3600_000) || await limited(`ask-${mode}:` + ip, shared ? 300 : mode === 'xray' ? 10 : 20, 10 * 60_000)) throw new Denied(429, 'You have asked a lot of questions. Please try again in a few minutes, or call us.');
    const fees = await publicFees();
    if (mode === 'xray') return json(await xrayAdvert(db, b.text, fees));
    let batches: any[] = []; try { batches = (await openBatches(db, 10)).map(x => ({...x, starts_on: Number(x.starts_on), seats_left: Math.max(0, Number(x.seats_left))})); } catch { batches = []; }
    const facts = [...STATIC_FACTS, ...courseFacts(fees), ...batchFacts(batches)];
    return json(await askQuestion(db, typeof b.q === 'string' ? b.q.slice(0, MAX_QUESTION + 50) : '', {facts, lang: b.lang === 'ta' ? 'ta' : 'en'}));
  } catch (e) { return fail(e); }
}
