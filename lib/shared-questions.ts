/**
 * Approved questions one course may borrow from another without copying them. A borrowed question keeps its own row, key, review state and author;
 * the borrowing course sees it under the week in which its own syllabus has taught that content, so the weekly-quiz rule
 * (only approved questions from that week or earlier) still holds in the borrowing course's own weeks.
 *
 * Diploma in Accounting (das, 24 weeks) covers the whole Tally Prime + GST syllabus. Each source week is placed at the LATEST DAS week
 * that teaches every part of it (from the DAS week titles, theory and labs), so nothing is asked before DAS has taught it.
 * Questions with no mapping are not shared. The mapping is a draft for the academic head to confirm (docs/adivas/38-DAS-TALLY-SHARED-QUESTIONS.md).
 */
export type QuestionShare = {
  from: string;
  /** Institute bank modules (questions.module_ref, T01..T12, numbered by the earlier 10-week plan) to the borrowing course's week. */
  modules: Record<string, number>;
  /** Exceptions inside a module: `${module_ref}|${skill}` to week. */
  skills?: Record<string, number>;
  /** Questions without a module_ref carry the source course's current week number (Tally: the 8-week plan) — that week to the borrowing course's week. */
  weeks: Record<number, number>;
};

export const questionShares: Record<string, QuestionShare[]> = {
  das: [{
    from: 'tally-prime-gst',
    modules: {
      T01: 3,    // accounting foundations, source documents, accrual basis: DAS weeks 1-3
      T02: 5,    // company setup, groups and ledgers: DAS weeks 4-5
      T03: 7,    // daily vouchers, advances, bill allocation, credit notes: DAS weeks 6-7
      T04: 12,   // inventory flow, FIFO and weighted average, counts, godowns: DAS weeks 8-12
      T05: 15,   // GST classification, input tax credit, reverse charge: DAS weeks 13-15
      T06: 15,   // GST transactions and configuration in TallyPrime: DAS weeks 14-15
      T07: 20,   // receivables, payables, payment proposals, bank reconciliation: DAS weeks 18-20
      T08: 16,   // GST returns and purchase reconciliation: DAS week 16
      T09: 16,   // e-invoice and e-way bill: DAS week 16
      T10: 22,   // financial reports, month-end adjustments, cost centres: DAS weeks 5, 21-22
      T11: 23,   // imported transactions, edit history, backups: DAS weeks 4, 7, 20, 23
      T12: 24,   // integrated company case: DAS week 24 portfolio project
    },
    skills: {
      'T02|GST and inventory master review': 14,   // GST masters are set up in DAS week 14
    },
    weeks: {1: 3, 2: 5, 3: 6, 4: 7, 5: 16, 6: 12, 7: 20, 8: 22},
  }],
};

export const sharesFor = (courseId: string): QuestionShare[] => questionShares[courseId] ?? [];

/** The borrowing course's week for a source question, or null when it is not shared. */
export function sharedWeek(share: QuestionShare, q: {week: number; module_ref?: string | null; skill?: string | null}): number | null {
  const mod = String(q.module_ref || '');
  if (mod) return share.skills?.[`${mod}|${q.skill || ''}`] ?? share.modules[mod] ?? null;
  return share.weeks[Number(q.week)] ?? null;
}
