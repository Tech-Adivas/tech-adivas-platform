import {database, sessionActor} from '@tech-adivas-tass/platform-kit/lib/security';
import {outboxSummary} from '@tech-adivas-tass/platform-kit/lib/outbox';
import {fail, json} from '../_http';
export const dynamic = 'force-dynamic';

// Delivery status of outgoing email for administrators (counts and masked addresses; never message bodies).
export async function GET() {
  try {
    if (process.env.APP_SURFACE === 'engineering') return json({error: 'Not found.'}, 404);
    return json(await outboxSummary(database(), await sessionActor()));
  } catch (e) { return fail(e); }
}
