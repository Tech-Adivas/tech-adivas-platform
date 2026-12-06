import {database} from '@tech-adivas-tass/platform-kit/lib/security';
import {limited} from '@tech-adivas-tass/platform-kit/lib/security';
import {captureEnabled, captureConfigured, captureWhatsApp, validSignature, verifyChallenge} from '@/lib/whatsapp-capture';
import {fail, json} from '../_http';
export const dynamic = 'force-dynamic';

/** Meta's webhook for the WhatsApp Business Cloud API. GET answers the one-time verification; POST receives signed message deliveries. Education site only. */
const off = () => process.env.APP_SURFACE === 'engineering' || process.env.APP_SURFACE === 'tcps' || process.env.APP_SURFACE === 'finance';
const plain = (body: string, status: number) => new Response(body, {status, headers: {'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store'}});

export async function GET(request: Request) {
  if (off() || !captureEnabled() || !process.env.WHATSAPP_VERIFY_TOKEN) return plain('Not found', 404);
  const challenge = verifyChallenge(new URL(request.url).searchParams, process.env.WHATSAPP_VERIFY_TOKEN);
  return challenge === null ? plain('Forbidden', 403) : plain(challenge, 200);
}

export async function POST(request: Request) {
  try {
    if (off() || !captureEnabled()) return plain('Not found', 404);    // switched off: the address does not exist
    if (!captureConfigured()) return plain('WhatsApp capture is not set up', 503);
    if (await limited('wa-hook', 600, 60_000)) return plain('Slow down', 429);
    const raw = await request.text();
    if (raw.length > 262_144) return plain('Too large', 413);
    if (!validSignature(raw, request.headers.get('x-hub-signature-256'), process.env.WHATSAPP_APP_SECRET)) return plain('Forbidden', 403);
    let payload: unknown; try { payload = JSON.parse(raw); } catch { return plain('Bad request', 400); }
    await captureWhatsApp(database(), payload);
    return plain('ok', 200);          // always 200 after a valid signature, so Meta does not keep re-sending messages we already stored
  } catch (e) { return fail(e); }
}
