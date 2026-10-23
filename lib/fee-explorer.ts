import {FEE_NOTE, rupees} from './fee-format';
import {modeLabel} from './batch-labels';
import type {PublicOffer, PublicPlan, PublicTerms, PublicMethod} from './commercial-public';

/**
 * Rules for the fee explorer (owner brief 39). Pure, so the rules can be tested and the page cannot drift from them.
 * Only data the repository holds is shown: the published course fee (course_fees), the modes of real open batches and the commercial terms that management has
 * entered AND a second person approved (lib/commercial-public.ts). Anything not approved is simply absent: the counsellor lines stay.
 * A total is shown only when the course fee and every extra charge are explicitly set; tax is never computed (GST as applicable is added).
 */
export type OpenBatch = {id: string; courseId: string; mode: string; startsOn: number};
export const MODE_ORDER = ['offline', 'online', 'hybrid'] as const;
export const NO_MODE_TEXT = 'Ask about online and classroom availability';
export const PAYMENT_TEXT = 'Ask Our Counsellor About Available Payment Options.';
export const REQUEST_FEE_TEXT = 'Request Fee Details';
export const IN_QUOTATION = 'Shared in your written quotation';

/** The modes a course really offers: those of its open batches and those approved in its course terms, nothing else. Empty means no mode choice is shown. */
export function modesFor(batches: readonly OpenBatch[], courseId: string, terms?: Pick<PublicTerms, 'online' | 'classroom'> | null): string[] {
  const have = new Set(batches.filter(b => b.courseId === courseId).map(b => b.mode));
  if (terms?.online === true) have.add('online');
  if (terms?.classroom === true) have.add('offline');
  return MODE_ORDER.filter(m => have.has(m));
}
/** The open batches of a course, in the chosen mode when one is chosen, earliest start first. */
export const batchesFor = (batches: readonly OpenBatch[], courseId: string, mode = '') =>
  batches.filter(b => b.courseId === courseId && (!mode || b.mode === mode)).sort((a, b) => a.startsOn - b.startsOn);

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
/** "Starts 12 November 2026" in India time. */
export function startLabel(ms: number): string {
  const d = new Date(ms + 19_800_000);
  return `Starts ${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
}

export type FeeView = {
  hasFee: boolean;
  /** "₹X" or null. */ amount: string | null;
  /** The note shown with a fee. */ note: string | null;
  /** The call to action when there is no published fee. */ requestLabel: string | null;
  /** Rows of the breakdown: the course fee and any approved charge carry amounts; every other row says it is shared in the written quotation. */
  rows: {label: string; value: string}[];
  /** True only when the course fee and every extra charge (exam, material, project evaluation) are explicitly set. An explicit 0 counts. */
  totalShown: boolean;
  /** The total before tax, in whole rupees, when shown. */ total: number | null;
  /** Said under the total, and under every fee breakdown. */ gstLine: string;
};
export const GST_LINE = 'GST as applicable is added';
const money = (v: unknown): v is number => typeof v === 'number' && Number.isInteger(v) && v >= 0;
/** An extra charge for a row: its amount, "No separate charge" for an explicit 0, or the written-quotation line when not stated. */
const chargeValue = (v: number | null | undefined, fallback: string) => (money(v) ? (v === 0 ? 'No separate charge' : rupees(v)) : fallback);
export function feeView(amount: number | undefined | null, terms?: Pick<PublicTerms, 'examFee' | 'examFeeNote' | 'materialFee' | 'projectEvaluationFee'> | null): FeeView {
  const ok = typeof amount === 'number' && Number.isInteger(amount) && amount > 0;
  const parts = terms ? [terms.examFee, terms.materialFee, terms.projectEvaluationFee] : [];
  const total = ok && terms && parts.every(money) ? (amount as number) + (parts as number[]).reduce((a, b) => a + b, 0) : null;
  const exam = terms && money(terms.examFee) ? chargeValue(terms.examFee, '') + (terms.examFeeNote ? '. ' + terms.examFeeNote : '') : 'Charged separately. Amount: ' + IN_QUOTATION.toLowerCase();
  return {
    hasFee: ok, amount: ok ? rupees(amount) : null, note: ok ? FEE_NOTE : null, requestLabel: ok ? null : REQUEST_FEE_TEXT, totalShown: total !== null, total, gstLine: GST_LINE,
    rows: [
      {label: 'Course fee', value: ok ? rupees(amount) : REQUEST_FEE_TEXT},
      {label: 'GST', value: 'As applicable, charged separately'},
      {label: 'Examination or assessment charge', value: exam},
      {label: 'Study material', value: chargeValue(terms?.materialFee, IN_QUOTATION)},
      {label: 'Project evaluation', value: chargeValue(terms?.projectEvaluationFee, IN_QUOTATION)},
      {label: 'Optional services', value: IN_QUOTATION},
      {label: 'Total payable', value: total !== null ? rupees(total) + ' before GST' : IN_QUOTATION},
    ],
  };
}

export const PAYMENT_LISTED_HEAD = 'Payment methods accepted';
/** Approved payment methods, or the counsellor line when none is approved. */
export const paymentView = (methods: readonly PublicMethod[]) => ({listed: methods.length > 0, text: methods.length ? PAYMENT_LISTED_HEAD : PAYMENT_TEXT, items: methods.map(m => ({id: m.id, label: m.label, instructions: m.instructions}))});

/** Approved instalment plans for a course (or for every course). The full payable amount is fee plus the stated charges, only when both are known; and no interest claim of our own. */
export function planViews(plans: readonly PublicPlan[], courseId: string, fee: number | undefined | null) {
  const hasFee = typeof fee === 'number' && Number.isInteger(fee) && fee > 0;
  return plans.filter(p => p.courseId === null || p.courseId === courseId).map(p => {
    const payable = hasFee && money(p.chargesAmount) ? (fee as number) + p.chargesAmount : null;
    return {id: p.id, name: p.name, count: `${p.instalments} instalments`, schedule: p.schedule, downPayment: p.downPayment, charges: p.charges, validTo: p.validTo, payable,
      payableText: payable !== null ? `Full amount payable on this plan: ${rupees(payable)} (course fee ${rupees(fee as number)}${p.chargesAmount ? ' plus charges ' + rupees(p.chargesAmount) : ', no plan charges'}). ${GST_LINE}.` : `The full amount payable on this plan is ${IN_QUOTATION.toLowerCase()}.`};
  });
}

/** Approved offers that apply to a course. */
export const offersFor = (offers: readonly PublicOffer[], courseId: string) => offers.filter(o => !o.courseIds.length || o.courseIds.includes(courseId));
const stamp = (ms: number) => { const d = new Date(ms + 19_800_000); return `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`; };
/** "Valid from 1 November 2026 to 30 November 2026", or '' when the offer has no dates. No countdown, no urgency wording. */
export const validityText = (from: number | null, to: number | null) => (from && to ? `Valid from ${stamp(from)} to ${stamp(to)}` : from ? `Valid from ${stamp(from)}` : to ? `Valid until ${stamp(to)}` : '');
/** Length in months only: under four weeks reads "Less than one month". */
export const monthsText = (weeks: number) => (weeks < 4 ? 'Less than one month' : `${Math.round((weeks / 4) * 10) / 10} months`);
export function offerView(o: PublicOffer) {
  const headline = [o.price !== null && rupees(o.price), o.discountAmount !== null && `${rupees(o.discountAmount)} off`, o.weeks && monthsText(o.weeks), o.creditPercent !== null && `${o.creditPercent}% credited towards a full programme`].filter(Boolean).join('. ');
  return {id: o.id, title: o.title, headline, eligibility: o.eligibility, validity: validityText(o.validFrom, o.validTo), href: '/school/offers/' + o.id};
}

export const modeText = (m: string) => (m === 'hybrid' ? 'Hybrid (classroom and online)' : modeLabel(m));

/** The context line stored with a quotation request: the choices only, no personal data. */
export const quotationContext = (mode: string, batch: OpenBatch | undefined, pick: {plan?: string; offer?: string} = {}) =>
  ['Written quotation request', mode && 'Mode: ' + modeText(mode), batch && 'Batch: ' + startLabel(batch.startsOn), pick.plan && 'Instalment plan: ' + pick.plan, pick.offer && 'Offer: ' + pick.offer].filter(Boolean).join('\n');
