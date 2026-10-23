import {rupees, FEE_PENDING} from '@/lib/fee-format';

/** A course fee for everyone: the approved amount, or "Ask a counsellor for the fee." for a course that has none yet. */
export function CourseFee({amount, row = false}: {amount?: number; row?: boolean}) {
  const value = typeof amount === 'number' ? rupees(amount) : FEE_PENDING;
  return row ? <div><dt>Course fee</dt><dd>{value}{typeof amount === 'number' ? <small> + GST and exam fee</small> : null}</dd></div> : <>{value}</>;
}
