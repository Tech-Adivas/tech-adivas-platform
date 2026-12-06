import {database} from '@tech-adivas-tass/platform-kit/lib/security';
import {receive} from '@/lib/crm-link';
import {fail, json} from '../_http';
export const dynamic = 'force-dynamic';
/** Signed messages from the independent Adivas CRM (a request to start an admission application). The signature is the credential; there is no session. Education site only. */
export async function POST(request: Request) {
  try {
    if (process.env.APP_SURFACE === 'engineering' || process.env.APP_SURFACE === 'tcps' || process.env.APP_SURFACE === 'finance') return json({error: 'Not found.'}, 404);
    const h = request.headers;
    return json(await receive(database(), {id: h.get('x-link-id'), ts: h.get('x-link-timestamp'), sig: h.get('x-link-signature')}, await request.text()));
  } catch (e) { return fail(e); }
}
