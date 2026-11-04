import {createHmac, randomBytes, timingSafeEqual} from 'node:crypto';

/**
 * Payment gateway adapters. Today every provider is a MOCK: the order, the hosted checkout and the signed notification are simulated inside this app, with each provider's own
 * id style and signature scheme, so the real gateway can replace an adapter later without changing the enrolment code. No money moves in mock mode.
 *
 * Safety: the mock gateway is off unless GATEWAY_MODE=mock. In production it also needs GATEWAY_MOCK_ACK=no-money-is-collected, because a mock "payment" enrols a learner and marks an invoice paid.
 */
export type ProviderId = 'razorpay' | 'cashfree' | 'zohopayments' | 'jodo';
export type GatewayEvent = {provider: ProviderId; orderId: string; paymentId: string; status: 'success' | 'failed' | 'cancelled'; amountPaise: number; timestamp: number};

export const PROVIDERS: {id: ProviderId; label: string; orderPrefix: string; paymentPrefix: string; note: string}[] = [
  {id: 'razorpay', label: 'Razorpay', orderPrefix: 'order_', paymentPrefix: 'pay_', note: 'Cards, UPI, netbanking and wallets'},
  {id: 'cashfree', label: 'Cashfree Payments', orderPrefix: 'cf_order_', paymentPrefix: 'cf_pay_', note: 'UPI, cards and netbanking'},
  {id: 'zohopayments', label: 'Zoho Payments', orderPrefix: 'zps_', paymentPrefix: 'zpay_', note: 'UPI and cards'},
  {id: 'jodo', label: 'Jodo', orderPrefix: 'jodo_ord_', paymentPrefix: 'jodo_txn_', note: 'UPI and instalment-friendly payments'},
];
export const isProvider = (v: unknown): v is ProviderId => PROVIDERS.some(p => p.id === v);

export function gatewayMode(): {enabled: boolean; mode: 'mock' | 'off'} {
  const on = process.env.GATEWAY_MODE === 'mock' && (process.env.NODE_ENV !== 'production' || process.env.GATEWAY_MOCK_ACK === 'no-money-is-collected');
  return {enabled: on, mode: on ? 'mock' : 'off'};
}

const secret = () => createHmac('sha256', process.env.MFA_ENCRYPTION_KEY || 'local-development-only').update('gateway-mock-v1').digest();
const id = (n: number) => randomBytes(n).toString('base64url').replace(/[-_]/g, 'x').slice(0, n);

/** The text each provider signs. The status is always part of it, so a "failed" signature can never be replayed as "success". */
function canonical(e: GatewayEvent): string {
  switch (e.provider) {
    case 'razorpay': return `${e.orderId}|${e.paymentId}|${e.status}|${e.amountPaise}`;                // like Razorpay's order_id|payment_id, plus the status and amount
    case 'cashfree': return `${e.timestamp}.${e.orderId}.${e.paymentId}.${e.status}.${e.amountPaise}`;   // like Cashfree's timestamp + body
    case 'zohopayments': return `${e.orderId}.${e.paymentId}.${e.amountPaise}.${e.status}`;
    case 'jodo': return `${e.orderId}:${e.paymentId}:${e.status}:${e.amountPaise}`;
  }
}
export function sign(e: GatewayEvent): string {
  const mac = createHmac('sha256', secret()).update(canonical(e));
  return e.provider === 'cashfree' ? mac.digest('base64') : mac.digest('hex');           // Cashfree sends base64, the others hex
}
export function verify(e: GatewayEvent, signature: string): boolean {
  const want = Buffer.from(sign(e)), got = Buffer.from(String(signature || ''));
  return want.length === got.length && timingSafeEqual(want, got);
}

/** What the provider returns when an order is created. */
export function createProviderOrder(provider: ProviderId) {
  const p = PROVIDERS.find(x => x.id === provider)!;
  return {providerOrderId: p.orderPrefix + id(14)};
}
export function newPaymentId(provider: ProviderId) { return PROVIDERS.find(x => x.id === provider)!.paymentPrefix + id(14); }

/** The notification a provider would send after the learner pays (or fails or cancels) on its hosted page. */
export function mockEvent(provider: ProviderId, orderId: string, amountPaise: number, status: GatewayEvent['status'], now = Date.now()): {event: GatewayEvent; signature: string} {
  const event: GatewayEvent = {provider, orderId, paymentId: newPaymentId(provider), status, amountPaise, timestamp: now};
  return {event, signature: sign(event)};
}
