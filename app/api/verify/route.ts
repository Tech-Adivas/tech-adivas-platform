import {database, limited} from '@tech-adivas-tass/platform-kit/lib/security';
import {networkKey} from '@tech-adivas-tass/platform-kit/lib/platform';
import {Denied} from '@tech-adivas-tass/platform-kit/lib/rbac';
import {sendEmailCode, checkEmailCode, phoneVerificationEnabled} from '@/lib/verify';
import {fail, json, readJson} from '../_http';
export const dynamic = 'force-dynamic';

/** What can be verified right now. The form uses this so it never promises a phone check that does not exist. */
export async function GET() {
  if (process.env.APP_SURFACE === 'engineering') return json({error: 'Not found.'}, 404);
  return json({email: true, phone: phoneVerificationEnabled()});
}

export async function POST(request: Request) {
  try {
    if (process.env.APP_SURFACE === 'engineering') return json({error: 'Not found.'}, 404);
    const b = await readJson(request, 2048), db = database(), action = typeof b.action === 'string' ? b.action : '';
    const ip = networkKey(request);
    if (await limited('verify:' + ip, ip === 'gateway' ? 300 : 20, 3600000)) throw new Denied(429, 'Too many requests. Please try again later.');
    if (action === 'send-email') return json(await sendEmailCode(db, b.email));
    if (action === 'check-email') return json(await checkEmailCode(db, b.email, b.code));
    return json({error: 'Not found.'}, 404);
  } catch (e) { return fail(e); }
}
