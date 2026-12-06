import {database, sessionActor} from '@/lib/security';
import {usageReport} from '@/lib/ai-usage';
import {tutorAvailable} from '@/lib/tutor';
import {fail, json} from '../_http';
export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    if (process.env.APP_SURFACE === 'engineering') return json({error: 'Not found.'}, 404);
    return json({...(await usageReport(database(), await sessionActor())), configured: tutorAvailable()});
  } catch (e) { return fail(e); }
}
