/**
 * Course fees shown to everyone. The fee is the approved amount in `course_fees` (changed only through the fee proposal and approval workflow on the Fees page);
 * a course without an approved fee shows "Ask a counsellor for the fee.". Only the amount is read here: proposals, reasons and who approved them stay private (lib/fees.ts).
 * A failure to reach the database simply means no fees are shown, never an error page.
 */
export {rupees, FEE_PENDING} from './fee-format';

export async function publicFees(): Promise<Record<string, number>> {
  try {
    const {database} = await import('@tech-adivas-tass/platform-kit/lib/platform');
    const rows = (await database().prepare('SELECT course_id,amount FROM course_fees').all<{course_id: string; amount: unknown}>()).results;
    return Object.fromEntries(rows.map(r => [r.course_id, Number(r.amount)] as const).filter(([, a]) => Number.isInteger(a) && a > 0 && a <= 10_000_000));
  } catch { return {}; }
}
