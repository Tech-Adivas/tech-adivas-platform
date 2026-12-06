import {database, limited} from '@tech-adivas-tass/platform-kit/lib/security';
import {networkKey} from '@tech-adivas-tass/platform-kit/lib/platform';
import {publicBaseUrl} from '@tech-adivas-tass/platform-kit/lib/origin';
import {Denied} from '@tech-adivas-tass/platform-kit/lib/rbac';
import {isProvider} from '@/lib/gateway';
import {handleGatewayEvent} from '@/lib/online-enrolment';
import {fail, json, readJson} from '../../../_http';
export const dynamic = 'force-dynamic';

// Where a gateway sends its payment notification. The signature (header x-gateway-signature) is checked against the shared secret before anything is read or changed.
export async function POST(request: Request, ctx: {params: Promise<{provider: string}>}) {
  try {
    if (process.env.APP_SURFACE === 'engineering' || process.env.APP_SURFACE === 'tcps') return json({error: 'Not found.'}, 404);
    const {provider} = await ctx.params;
    if (!isProvider(provider)) return json({error: 'Not found.'}, 404);
    if (await limited('gateway-hook:' + networkKey(request), 600, 60_000)) throw new Denied(429, 'Too many requests.');
    const b = await readJson(request), signature = request.headers.get('x-gateway-signature') || '';
    const event = {provider, orderId: String(b.orderId || '').slice(0, 100), paymentId: String(b.paymentId || '').slice(0, 100), status: b.status, amountPaise: Number(b.amountPaise), timestamp: Number(b.timestamp)} as Parameters<typeof handleGatewayEvent>[1];
    if (!['success', 'failed', 'cancelled'].includes(String(event.status)) || !Number.isFinite(event.amountPaise) || !Number.isFinite(event.timestamp)) return json({error: 'Bad notification.'}, 400);
    return json(await handleGatewayEvent(database(), event, signature, publicBaseUrl(request)));
  } catch (e) { return fail(e); }
}
