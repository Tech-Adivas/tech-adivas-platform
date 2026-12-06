# Tally Prime + GST questions in DAS (Diploma in Accounting Software)

Local only, not deployed. No migration and no copied rows.

## What changed
- `lib/shared-questions.ts` says DAS (`das`, 24 weeks) may borrow **approved** questions from Tally Prime + GST (`tally-prime-gst`). Each borrowed question keeps its own row, answer key, review state and author. It is reviewed and edited only in the Tally course.
- `lib/quiz.ts`:
  - `listQuestions('das')` adds approved Tally questions, shown under the DAS week (`week`), with `sourceWeek` and `sharedFrom` set. Drafts and questions under review are never shared.
  - `setQuizPool` accepts a shared question in a DAS quiz. A DAS weekly quiz uses the DAS week: it accepts approved questions from that DAS week or earlier, and refuses a question already in another DAS weekly quiz. Questions from any other course are still refused.
- The question bank page shows a "Shared from Tally Prime + GST (week N there)" label. The quiz builder needed no change because it already filters by `week`.
- Learners: a published DAS quiz draws from that pool. Attempts, grading and results work the same as for any other quiz. Tally learners are not enrolled in DAS and cannot open DAS quizzes.
- Test: `tests/shared-questions.test.mjs`.

## Why the mapping uses modules, not week numbers
Tally questions in the database use two week numberings:
- Institute bank questions (`module_ref` T01–T12) still carry the **earlier 10-week plan**. Migration 034 changed the course to 8 weeks but did not renumber questions.
- Questions without a module (the four-week quiz pack `fwq-20261015-tg-*`, staff-authored ones) use the **current 8-week plan**.

So bank questions are mapped by module, and the rest by 8-week plan week. Each mapping goes to the **latest** DAS week that teaches the whole topic, based on the DAS week titles, theory and labs. That way nothing is asked before DAS has taught it.

| Tally source | DAS week | DAS evidence |
|---|---|---|
| T01 accounting foundations | 3 | W1–3 equation, double entry, TB, accrual |
| T02 company setup and masters | 5 | W4–5 company creation, ledgers |
| T02 "GST and inventory master review" | 14 | W14 GST masters |
| T03 daily vouchers, advances, credit notes | 7 | W6–7 voucher types, debit/credit notes |
| T04 inventory, FIFO/WA, counts, godowns | 12 | W8–12 |
| T05 GST classification, ITC, reverse charge | 15 | W13–15 |
| T06 GST transactions in TallyPrime | 15 | W14–15 |
| T07 receivables, payables, bank reconciliation | 20 | W18–20 |
| T08 GST returns, ITC reconciliation, IMS, GSTR-1A | 16 | W16 returns and reconciliation |
| T09 e-invoice and e-way bill | 16 | W16 names e-invoice and e-way bill |
| T10 reports, month-end, cost centres | 22 | W5, W21–22 |
| T11 imports, edit history, backups | 23 | W4, W7, W20, W23 |
| T12 integrated company case | 24 | W24 portfolio project |
| 8-week plan weeks 1–8 | 3, 5, 6, 7, 16, 12, 20, 22 | same topics as above |

## Needs academic review
1. Confirm the mapping above, especially:
   - T03 at week 7: supplier payable settlement is taught in depth in DAS week 18.
   - T08 at week 16: DAS week 16 does not name IMS or GSTR-1A.
   - T11 at week 23: DAS does not name "AI review of imported transactions".
2. Tally bank questions are still drafts in a fresh database. Only approved ones are shared, so the Tally reviewers' approvals decide what DAS gets.
3. The 143 week-tagged practice questions from release 28 are now only in `content/archive/pre-eight-week-duration-sync/tally-prime-gst.json`. The current `content/courses/tally-prime-gst.json` has 13. They are course-content practice questions, not question-bank rows, so this change does not share them. Decide whether to re-tag them to the 8-week plan before they are used anywhere.
4. The Skill Challenge needed no change. DAS and Tally are both in the `accounting` subject, so the challenge already draws from both courses' content questions.
5. Prepared quiz pools (`fwq-20261015-tg-week-1..4`) are keyed to Tally quiz ids. A DAS quiz can pick the same approved questions in the builder (DAS weeks 3, 5, 6, 7).
6. **Weekly quizzes need more case variety.** With every bank question approved in a local test, all 399 map into DAS: week 3 gets 48, 5 gets 8, 7 gets 56, 12 gets 48, 14 gets 8, 15 gets 64, 16 gets 47, 20 gets 56, 22 gets 24, 23 gets 16 and 24 gets 24. But a 20-question quiz needs 20 separate numerical cases, and the week 3 (T01) questions come from only 6 cases. So a 20-question DAS weekly quiz cannot be built from the bank alone: add the reviewed four-week-pack or newly written questions. Whole-course quizzes (diagnostic, module or final) work today.

## Local verification (2026-10-16)
- `pnpm run test`: 545 passed before this file was added, plus 4 in `tests/shared-questions.test.mjs`.
- `tsc`: no errors outside `app/admin/batches`, which another session is editing.
- Local demo: the academic head saw the shared questions, a week-5 question was refused in a week-3 quiz, and a whole-course DAS quiz was approved by a second person and published. The DAS learner saw it and started an attempt with 20 Tally questions.
