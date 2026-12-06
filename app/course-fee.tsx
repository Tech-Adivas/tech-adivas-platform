import {rupees, FEE_PENDING, GST_APPLIES} from '@/lib/fee-format';

/** A course fee for everyone: the approved amount, or "Ask a counsellor for the fee." for a course that has none yet. */
export function CourseFee({amount, row = false}: {amount?: number; row?: boolean}) {
  const value = typeof amount === 'number' ? rupees(amount) : FEE_PENDING;
  return row ? <div><dt>Course fee</dt><dd>{value}{GST_APPLIES && typeof amount === 'number' ? <small> + GST</small> : null}</dd></div> : <>{value}</>;
}
