/** Fee wording shared by server and browser code. No imports: this file must stay safe to use from client components. */
export const rupees = (n: number) => '₹' + n.toLocaleString('en-IN');
/** Shown in place of a fee when none is published for a course. */
export const FEE_PENDING = 'Ask a counsellor for the fee.';
/** ONE switch for tax wording (owner decision 2026-10-23: GST does not apply at present). With false, no learner-facing text mentions GST; set it to true to bring back
 *  'Course fee only. GST as applicable is charged separately.' everywhere (fee note, cards, assistant facts, SEO, quotations, PDF). Invoices in the portal are separate. */
export const GST_APPLIES = false;
/** Said wherever a fee is shown: the fee covers the course only. */
export const FEE_NOTE = GST_APPLIES ? 'Course fee only. GST as applicable is charged separately.' : 'Course fee only.';
export const FEE_NOTE_SHORT = GST_APPLIES ? 'GST as applicable extra' : '';
/** ' (GST extra)' after a price, or nothing. */
export const PRICE_EXCLUSION = GST_APPLIES ? ' (GST extra)' : '';
/** The sentence after a breakdown, or nothing. */
export const GST_LINE = GST_APPLIES ? 'GST as applicable is added' : '';
