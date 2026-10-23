# Management proposals (internal only: nothing here is shown publicly)

**Status (release 72): the capability for items 1 to 5 is built. The values are not entered.** Management enters each item on Commercial terms (/admin/commercial), a different authorised person approves it, and only then does the public site show it. Until then the site keeps its counsellor wording. Step by step: docs/adivas/43-COMMERCIAL-TERMS-GUIDE.md. Migration 061 seeds only two draft offers (Starter Sprint, Scholarship voucher) with every term set to "To be confirmed by management"; they cannot be proposed until that text is replaced.

## 1. Rs 2,999 three-week Starter Sprint, fully credited to a full programme
- Feasibility: needs a three-week slice of an existing course (about 12 sessions). The best fit is the first module group of a beginner course such as Generative AI or Data Analytics with Power BI; trainer and lab seats must be free in the same weeks.
- Delivery cost, trainer and lab capacity, upgrade validity (suggest 30 days), refund policy and eligibility: not known, owner input needed.
- Revenue: the credit means the Sprint is a deposit, not extra revenue, unless people do not upgrade. Approval needed from management.
- Test: see experiment C. Run only after approval.
- Implemented: draft offer `starter-sprint` (price 2999, three weeks, 100 percent credit). To publish: complete eligibility, refund policy, terms and dates, propose, and have a second person approve (guide 43, section 5).

## 2. Rs 1,500 enrolment scholarship voucher
Decide: eligibility, number of vouchers, courses, expiry date, stacking with other offers (suggest none), who approves each redemption (suggest finance admin, recorded against the invoice). Commercial impact is 1,500 per redeemed voucher. No countdown or fake scarcity on the site.
- Implemented: draft offer `scholarship-voucher` (discount 1500, no quantity, no dates). Enter the eligibility, number of vouchers, courses, dates, stacking, refund policy and terms; then propose and approve (guide 43, section 5).

## 3. Instalments
What exists: `invoices` (one amount, status due, paid, cancelled) and `invoice_payments` (append-only ledger of payments and refunds, part payments, receipt numbers). There is no instalment plan, schedule or due-date table. A compliant disclosure must show each amount, due date, any fee or interest, the total paid, and what happens on a missed date. Do not advertise 0% interest.
- Implemented: instalment plans (guide 43, section 3). A plan states the number of instalments, schedule, down payment and charges. The public page shows the full payable amount (course fee plus the stated total charges), and "GST as applicable is added". The site never says 0% interest unless management writes it in the plan text.

## 4. Payment methods
The ledger records: cash, UPI, card, bank transfer, cheque, other (lib/fees.ts). That is what staff can record, not what is confirmed for public use. Public text stays "Ask Our Counsellor About Available Payment Options." until management confirms the list.
- Implemented: payment methods (guide 43, section 2). Approved methods are listed on the fee explorer; with none approved the counsellor line stays.

## 5. Online batches, classroom delivery, fee components
- Online and classroom availability: shown only where an open batch has that mode (batches.mode: online, offline, hybrid). Management to confirm per course.
- Classroom structure (for example instruction and lab hours): not stated for any course until course data says so.
- Fee components: GST is "as applicable" and the examination fee is charged separately (confirmed 2026-10-22). Amounts for exam, study material, project evaluation and optional services are not in the system.
- Implemented: course terms (guide 43, section 4) hold online and classroom availability and the exam, material and project evaluation charges per course. A total payable appears only when the course fee and all three charges are set (an explicit 0 counts). Tax is never computed.

## 6. Unconfirmed business inputs
Reference prices IT Diploma 28,000; Accounting Diploma 22,000; Cloud and DevOps Diploma 34,900; One-Month Short Course 5,500 (they match no school course, so are not used); accepted payment methods; instalment plan; online availability per course; examination charges; study material and project evaluation charges; Starter Sprint and voucher terms.

## 7. Experiments and funnel
- A: transparent fee call to action versus general counselling call to action.
- B: finder results with optional WhatsApp versus the previous results.
- C: Starter Sprint versus direct enquiry (only after approval).
Primary metrics: qualified enquiries and admissions. Small-traffic guidance: split visitors by day or week, run at least 4 to 6 weeks, treat results as directional until each arm has about 30 qualified enquiries, change one thing at a time.
Funnel: course page views, fee enquiry clicks, finder starts, finder completions, result views, recommended course selections, WhatsApp counselling clicks, qualified leads, admissions. The first seven are anonymous counters (site_events, no person). Leads and admissions are identifiable records and stay separate. Private finder answers are never sent to the CRM.
Event codes: goal/fee-start, goal/fee-enquiry, goal/explore-courses, goal/result-view, whatsapp_click/fee, path_start, path_done, goal/rec:<course>, whatsapp_click/path.

> Owner decision (release 76): no exam fee. Learner-facing text says "Course fee only. GST as applicable is charged separately."; there is no exam-fee component and no "Total payable" line. The `exam_fee` and `exam_fee_note` columns stay in the database untouched and are ignored (no input in the admin Commercial terms screen, nothing public); no migration was added.
