import type {Db} from '@tech-adivas-tass/platform-kit/lib/db-types';
import {Denied, audit} from '@tech-adivas-tass/platform-kit/lib/rbac';
import {notify, recipientsWith} from './notifications';
import {createInvoice, recordPayment} from './fees';
import {inviteUser} from '@tech-adivas-tass/platform-kit/lib/invite';
import {addMember} from './ops';
import {buildSchedule, dayStart} from './instalments';
import {check, email as emailRule, name as nameRule, oneOf, phone as phoneRule, placeName} from '@tech-adivas-tass/platform-kit/lib/validate';
import {assertValid} from '@tech-adivas-tass/platform-kit/lib/invalid';
import {policyRequired, publishedPolicyFor, recordAcknowledgement} from './policy';
import {GST_APPLIES} from './fee-format';
import {PROVIDERS, gatewayMode, isProvider, createProviderOrder, mockEvent, verify, type GatewayEvent, type ProviderId} from './gateway';

/**
 * Online enrolment: a visitor chooses a course (and batch and payment plan), pays through a gateway, and on a confirmed payment this creates their learner account (with an invitation
 * to set a password), seats them in the batch, and raises the invoice with the payment recorded against it. Nothing is created before the gateway confirms the payment.
 */
/** Follows the one GST switch for learner-facing wording (lib/fee-format.ts): with it off the invoice carries no GST; with it on, the listed fee includes 18% GST. */
export const ONLINE_GST: {percent: number; mode: 'inclusive' | 'none'} = GST_APPLIES ? {percent: 18, mode: 'inclusive'} : {percent: 0, mode: 'none'};
const SYSTEM = 'system-online';
const asAdmin = {id: SYSTEM, role: 'institute_admin'} as const, asFinance = {id: SYSTEM, role: 'finance_admin'} as const;
const num = (v: unknown) => Number(v ?? 0);
const DAY = 86_400_000, ORDER_TTL = 60 * 60_000;
const text = (v: unknown, n: number) => (typeof v === 'string' ? v.trim().slice(0, n) : '');

export function enrolStatus() { const g = gatewayMode(); return {enabled: g.enabled, mode: g.mode, providers: g.enabled ? PROVIDERS.map(p => ({id: p.id, label: p.label, note: p.note})) : []}; }
const needOn = () => { if (!gatewayMode().enabled) throw new Denied(404, 'Not found.'); };

/** What the enrolment page shows for a course: its fee, the batches with seats and the instalment plans a learner can choose. */
export async function enrolmentOptions(db: Db, courseId: string, now = Date.now()) {
  needOn();
  const c = await db.prepare('SELECT c.id,c.title,f.amount AS fee FROM courses c JOIN course_fees f ON f.course_id=c.id WHERE c.id=? AND c.active=1 AND f.amount>0').bind(courseId).first<any>();
  if (!c) throw new Denied(404, 'This course is not open for online enrolment.');
  const fee = num(c.fee);
  const batches = (await db.prepare(`SELECT b.id,b.code,b.mode,b.starts_on,b.capacity,(SELECT count(*) FROM batch_members m WHERE m.batch_id=b.id AND m.status='active')::int AS used FROM batches b WHERE b.course_id=? AND b.status IN ('planned','open') ORDER BY b.starts_on`).bind(courseId).all<any>()).results
    .map(b => ({id: b.id, code: b.code, mode: b.mode, starts_on: num(b.starts_on), seats: num(b.capacity) - num(b.used)})).filter(b => b.seats > 0);
  const live = '(valid_from IS NULL OR valid_from <= ?) AND (valid_to IS NULL OR valid_to >= ?)';
  const plans = (await db.prepare(`SELECT id,name,instalments,down_payment_percent,interval_days FROM instalment_plans WHERE status='approved' AND (course_id IS NULL OR course_id=?) AND ${live} ORDER BY instalments`).bind(courseId, now, now).all<any>()).results
    .map(p => { const first = buildSchedule(fee, {instalments: num(p.instalments), down_payment_percent: num(p.down_payment_percent), interval_days: num(p.interval_days)}, dayStart(now) ?? 0)[0].amount; return {id: p.id, name: p.name, instalments: num(p.instalments), down_payment_percent: num(p.down_payment_percent), interval_days: num(p.interval_days), first_payment: first}; });
  const pol = await publishedPolicyFor(db, courseId);
  return {course: {id: c.id, title: c.title}, fee, gst: ONLINE_GST, batches, plans, policy: pol ? {version: pol.version, title: pol.title, body: pol.body, hash: pol.contentHash} : null, policyRequired: !!(await policyRequired(db, courseId)), ...enrolStatus()};
}

/** Creates the payment order and returns where to send the learner to pay. Validates everything; creates no account yet. */
export async function startEnrolment(db: Db, input: Record<string, unknown>, now = Date.now()) {
  needOn();
  const {values: v} = assertValid(check({name: nameRule(input.name), email: emailRule(input.email), phone: phoneRule(input.phone), place: placeName(input.place || 'Not given', 'Place'),
    audience: oneOf(text(input.audience, 20) || 'college', ['school', 'college', 'professional'] as const, 'Who is joining')}));
  const courseId = text(input.courseId, 100), provider = text(input.provider, 20), batchId = text(input.batchId, 100) || null, planId = text(input.planId, 100) || null;
  if (!isProvider(provider)) throw new Denied(400, 'Choose how you would like to pay.');
  const o = await enrolmentOptions(db, courseId, now);
  if (o.batches.length && !batchId) throw new Denied(400, 'Choose a batch.');
  if (batchId && !o.batches.some(b => b.id === batchId)) throw new Denied(409, 'That batch is full or no longer open. Please choose another.');
  const plan = planId ? o.plans.find(p => p.id === planId) : null;
  if (planId && !plan) throw new Denied(409, 'That payment plan is not available for this course.');
  const email = v.email.toLowerCase();
  const existing = await db.prepare('SELECT id,role FROM students WHERE lower(email)=?').bind(email).first<any>();
  if (existing && existing.role !== 'learner') throw new Denied(409, 'This email address cannot be used to enrol. Please use another one, or contact us.');
  if (existing && await db.prepare("SELECT 1 AS ok FROM invoices WHERE student_id=? AND course_id=? AND status<>'cancelled'").bind(existing.id, courseId).first()) throw new Denied(409, 'You are already enrolled in this course. Sign in to see your fees.');
  if (o.policyRequired && input.policyAccepted !== true) throw new Denied(400, 'Please read the enrolment and refund policy and tick the confirmation before you pay.');
  const amount = plan ? plan.first_payment : o.fee, id = crypto.randomUUID(), po = createProviderOrder(provider as ProviderId);
  await db.prepare(`INSERT INTO payment_orders(id,provider,mode,status,amount,fee_amount,course_id,batch_id,plan_id,name,email,phone,place,audience,provider_order_id,created,expires)
    VALUES(?,?,?,'created',?,?,?,?,?,?,?,?,?,?,?,?,?)`).bind(id, provider, 'mock', amount, o.fee, courseId, batchId, planId, v.name, email, v.phone, v.place, v.audience, po.providerOrderId, now, now + ORDER_TTL).run();
  if (o.policyRequired) await recordAcknowledgement(db, {capacity: (['self', 'parent', 'guardian', 'employer'] as const).find(c => c === text(input.capacity, 12)) || 'self', channel: 'online_enrolment', name: text(input.acceptorName, 120) || v.name, email, orderId: id, courseId, batchId, confirmed: input.policyAccepted}, now);
  await audit(db, {id: 'public', role: 'visitor'}, 'online-order-create', id, {course: courseId, provider, amount});
  return {orderId: id, amount, checkoutUrl: `/pay/mock?order=${id}`};
}

/** What the checkout and result pages show about an order (the order id is a random value only its owner has). */
export async function getOrder(db: Db, orderId: string) {
  needOn();
  const o = await db.prepare('SELECT o.id,o.provider,o.status,o.amount,o.fee_amount,o.name,o.email,o.receipt_no,o.invoice_id,o.failure_reason,o.expires,o.provider_order_id,c.title AS course,b.code AS batch FROM payment_orders o JOIN courses c ON c.id=o.course_id LEFT JOIN batches b ON b.id=o.batch_id WHERE o.id=?').bind(orderId).first<any>();
  if (!o) throw new Denied(404, 'Order not found.');
  const inv = o.invoice_id ? await db.prepare('SELECT invoice_no FROM invoices WHERE id=?').bind(o.invoice_id).first<any>() : null;
  const p = PROVIDERS.find(x => x.id === o.provider)!;
  return {id: o.id, provider: o.provider, provider_label: p.label, provider_order_id: o.provider_order_id, status: o.status, amount: num(o.amount), fee: num(o.fee_amount), name: o.name, email: o.email, course: o.course, batch: o.batch || '', receipt_no: o.receipt_no || '', invoice_no: inv?.invoice_no || '', failure: o.failure_reason || '', expired: o.status === 'created' && num(o.expires) < Date.now(), mode: 'mock'};
}

/** The mock hosted page's buttons: it plays the part of the gateway and sends the signed notification a real provider would. */
export async function mockCheckout(db: Db, orderId: string, outcome: unknown, baseUrl: string, now = Date.now()) {
  needOn();
  if (outcome !== 'success' && outcome !== 'failed' && outcome !== 'cancelled') throw new Denied(400, 'Unknown outcome.');
  const o = await db.prepare('SELECT provider,provider_order_id,amount,expires,status FROM payment_orders WHERE id=?').bind(orderId).first<any>();
  if (!o) throw new Denied(404, 'Order not found.');
  if (o.status === 'created' && num(o.expires) < now) throw new Denied(409, 'This payment page has expired. Please start again.');
  const {event, signature} = mockEvent(o.provider, o.provider_order_id, num(o.amount) * 100, outcome, now);
  const r = await handleGatewayEvent(db, event, signature, baseUrl, now);
  return {status: r.status};
}

async function review(db: Db, orderId: string, why: string, now: number) {
  await db.prepare("UPDATE payment_orders SET status='review',failure_reason=? WHERE id=?").bind(why.slice(0, 300), orderId).run();
  const o = await db.prepare('SELECT name,email,amount,provider,provider_payment_id FROM payment_orders WHERE id=?').bind(orderId).first<any>();
  await notify(db, await recipientsWith(db, 'invoices.write'), {kind: 'enrol.review', title: `Online payment needs a person: ${o.name} paid ₹${num(o.amount).toLocaleString('en-IN')}`, body: `${why} Payment ${o.provider}:${o.provider_payment_id}. Enrol them by hand or refund.`, link: '/admin/invoices', dedupeKey: `enrol-review:${orderId}`}, now);
  return {status: 'review' as const};
}

/**
 * The gateway's notification, whether it came from the mock checkout or the webhook route. The signature and amount are checked, the payment id is accepted once, and a repeat is harmless.
 */
export async function handleGatewayEvent(db: Db, event: GatewayEvent, signature: string, baseUrl: string, now = Date.now()): Promise<{status: string}> {
  needOn();
  if (!isProvider(event.provider) || !verify(event, signature)) throw new Denied(403, 'The payment notification could not be verified.');
  const o = await db.prepare('SELECT * FROM payment_orders WHERE provider=? AND provider_order_id=?').bind(event.provider, event.orderId).first<any>();
  if (!o) throw new Denied(404, 'Order not found.');
  if (['paid', 'review', 'failed', 'cancelled'].includes(o.status)) return {status: o.status};              // already handled: a repeat changes nothing
  if (event.status !== 'success') {
    await db.prepare("UPDATE payment_orders SET status=?,failure_reason=? WHERE id=? AND status='created'").bind(event.status === 'cancelled' ? 'cancelled' : 'failed', event.status === 'cancelled' ? 'Cancelled by the learner' : 'The payment was not completed', o.id).run();
    return {status: event.status === 'cancelled' ? 'cancelled' : 'failed'};
  }
  if (event.amountPaise !== num(o.amount) * 100) throw new Denied(409, 'The amount does not match the order.');
  const claim = await db.prepare("UPDATE payment_orders SET status='processing',processing_at=?,provider_payment_id=? WHERE id=? AND (status='created' OR (status='processing' AND processing_at<?))").bind(now, event.paymentId, o.id, now - 60_000).run()
    .catch((e: any) => { if (e?.code === '23505') throw new Denied(409, 'This payment was already used.'); throw e; });
  if (!claim.meta.changes) return {status: 'processing'};
  return finish(db, o.id, event.paymentId, baseUrl, now);
}

/** After a confirmed payment: account, seat, application, invoice, payment. Each step records its result on the order, so a retry carries on where it stopped. */
async function finish(db: Db, orderId: string, paymentId: string, baseUrl: string, now: number) {
  const o = await db.prepare('SELECT o.*,c.title FROM payment_orders o JOIN courses c ON c.id=o.course_id WHERE o.id=?').bind(orderId).first<any>();
  try {
    let studentId: string | null = o.student_id;
    if (!studentId) {
      const ex = await db.prepare('SELECT id,role,active FROM students WHERE lower(email)=?').bind(o.email).first<any>();
      if (ex) { if (ex.role !== 'learner' || num(ex.active) !== 1) return review(db, orderId, 'This email belongs to a different kind of account.', now); studentId = ex.id; }
      else studentId = (await inviteUser(db, asAdmin, {name: o.name, email: o.email, phone: o.phone, place: o.place || 'Not given', role: 'learner', audience: o.audience}, baseUrl, now)).id;
      await db.prepare('UPDATE payment_orders SET student_id=? WHERE id=?').bind(studentId, orderId).run();
    }
    if (o.batch_id) {
      try { await addMember(db, asAdmin, o.batch_id, studentId!); }
      catch (e) { if (!(e instanceof Denied) || !/already/i.test(e.message)) { if (e instanceof Denied) return review(db, orderId, `The seat could not be given: ${e.message}`, now); throw e; } }
    }
    let applicationId: string | null = o.application_id;
    if (!applicationId) {
      applicationId = crypto.randomUUID();
      await db.prepare(`INSERT INTO applications(id,student_id,course_id,status,fee_confirmed,decided_by,decided_at,created,created_by,reference,preferred_batch_id,batch_id,fee_amount,audience,note,enrolled_by,enrolled_at,updated)
        VALUES(?,?,?,'enrolled',1,?,?,?,?,?,?,?,?,?,'Online enrolment',?,?,?)`).bind(applicationId, studentId, o.course_id, SYSTEM, now, now, SYSTEM, 'ON-' + orderId.slice(0, 8).toUpperCase(), o.batch_id, o.batch_id, num(o.fee_amount), o.audience, SYSTEM, now, now).run();
      await db.prepare('UPDATE payment_orders SET application_id=? WHERE id=?').bind(applicationId, orderId).run();
      await db.prepare('UPDATE batch_members SET application_id=? WHERE batch_id=? AND student_id=? AND application_id IS NULL').bind(applicationId, o.batch_id, studentId).run();
    }
    let invoiceId: string | null = o.invoice_id;
    if (!invoiceId) {
      try { invoiceId = (await createInvoice(db, asFinance, studentId!, o.course_id, num(o.fee_amount), '', {planId: o.plan_id || undefined, startOn: now, gstPercent: ONLINE_GST.percent, taxMode: ONLINE_GST.mode})).id; }
      catch (e) { if (e instanceof Denied) return review(db, orderId, `The invoice could not be raised: ${e.message}`, now); throw e; }
      await db.prepare('UPDATE payment_orders SET invoice_id=? WHERE id=?').bind(invoiceId, orderId).run();
    }
    await db.prepare('UPDATE policy_acceptances SET student_id=?,application_id=?,invoice_id=? WHERE order_id=? AND student_id IS NULL').bind(studentId, applicationId, invoiceId, orderId).run();
    let receipt: string = o.receipt_no || '';
    if (!receipt) {
      try { receipt = (await recordPayment(db, asFinance, invoiceId!, {amount: num(o.amount), method: 'other', reference: `${o.provider}:${paymentId}`, note: 'Online payment (test mode: no money was collected)', receivedOn: now}, now)).receiptNo; }
      catch (e) { if (e instanceof Denied && /already recorded/.test(e.message)) receipt = 'recorded'; else if (e instanceof Denied) return review(db, orderId, `The payment could not be recorded: ${e.message}`, now); else throw e; }
    }
    await db.prepare("UPDATE payment_orders SET status='paid',paid_at=?,receipt_no=? WHERE id=?").bind(now, receipt, orderId).run();
    await audit(db, asFinance, 'online-enrol', orderId, {student: studentId, course: o.course_id, invoice: invoiceId, amount: num(o.amount), provider: o.provider});
    await notify(db, await recipientsWith(db, 'invoices.write'), {kind: 'enrol.online', title: `New online enrolment: ${o.name} in ${o.title} (₹${num(o.amount).toLocaleString('en-IN')} paid)`, link: '/admin/invoices', dedupeKey: `enrol-online:${orderId}`}, now);
    return {status: 'paid'};
  } catch (e) {
    await db.prepare("UPDATE payment_orders SET processing_at=? WHERE id=? AND status='processing'").bind(now - 120_000, orderId).run();   // let the gateway's retry carry on from the last finished step
    throw e;
  }
}
