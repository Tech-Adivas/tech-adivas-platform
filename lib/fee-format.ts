/** Fee wording shared by server and browser code. No imports: this file must stay safe to use from client components. */
export const rupees = (n: number) => '₹' + n.toLocaleString('en-IN');
/** Shown in place of a fee when none is published for a course. */
export const FEE_PENDING = 'Ask a counsellor for the fee.';
/** Said wherever a fee is shown: the fee covers the course only. Confirmed by the institute (2026-10-22): GST as applicable and the examination fee are charged separately; there is no material fee. */
export const FEE_NOTE = 'Course fee only. GST as applicable and the examination fee are charged separately.';
export const FEE_NOTE_SHORT = 'GST as applicable and exam fee extra';
