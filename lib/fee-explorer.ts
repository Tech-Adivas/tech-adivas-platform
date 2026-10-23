import {FEE_NOTE, rupees} from './fee-format';
import {modeLabel} from './batch-labels';

/**
 * Rules for the fee explorer (owner brief 39). Pure, so the rules can be tested and the page cannot drift from them.
 * Only data the repository holds is shown: the published course fee (course_fees) and the modes of real open batches.
 * No payment-method list, no instalments, no discount, and no total: none of those is confirmed (docs/adivas/42-MANAGEMENT-PROPOSALS.md).
 */
export type OpenBatch = {id: string; courseId: string; mode: string; startsOn: number};
export const MODE_ORDER = ['offline', 'online', 'hybrid'] as const;
export const NO_MODE_TEXT = 'Ask about online and classroom availability';
export const PAYMENT_TEXT = 'Ask Our Counsellor About Available Payment Options.';
export const REQUEST_FEE_TEXT = 'Request Fee Details';
export const IN_QUOTATION = 'Shared in your written quotation';

/** The modes a course really offers: those of its open batches, nothing else. Empty means no mode choice is shown. */
export function modesFor(batches: readonly OpenBatch[], courseId: string): string[] {
  const have = new Set(batches.filter(b => b.courseId === courseId).map(b => b.mode));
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
  /** Rows of the breakdown: only the course fee carries an amount; every other row says it is shared in the written quotation, or what is confirmed. */
  rows: {label: string; value: string}[];
  /** Always false: a total is never calculated, because the tax rules and exam charges are not confirmed. */
  totalShown: false;
};
export function feeView(amount: number | undefined | null): FeeView {
  const ok = typeof amount === 'number' && Number.isInteger(amount) && amount > 0;
  return {
    hasFee: ok, amount: ok ? rupees(amount) : null, note: ok ? FEE_NOTE : null, requestLabel: ok ? null : REQUEST_FEE_TEXT, totalShown: false,
    rows: [
      {label: 'Course fee', value: ok ? rupees(amount) : REQUEST_FEE_TEXT},
      {label: 'GST', value: 'As applicable, charged separately'},
      {label: 'Examination or assessment charge', value: 'Charged separately. Amount: ' + IN_QUOTATION.toLowerCase()},
      {label: 'Study material', value: IN_QUOTATION},
      {label: 'Project evaluation', value: IN_QUOTATION},
      {label: 'Optional services', value: IN_QUOTATION},
      {label: 'Total payable', value: IN_QUOTATION},
    ],
  };
}

export const modeText = (m: string) => (m === 'hybrid' ? 'Hybrid (classroom and online)' : modeLabel(m));

/** The context line stored with a quotation request: the choices only, no personal data. */
export const quotationContext = (mode: string, batch: OpenBatch | undefined) =>
  ['Written quotation request', mode && 'Mode: ' + modeText(mode), batch && 'Batch: ' + startLabel(batch.startsOn)].filter(Boolean).join('\n');
