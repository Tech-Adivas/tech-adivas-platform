# Commercial terms: guide for administrators

Screen: Staff workspace, Finance, **Commercial terms** (/admin/commercial). Who can use it: Finance, the Academic head and the Super administrator. Counsellors, trainers, learners and institute administrators cannot open it.

## The rule
Nothing is shown to visitors until it has been **entered, proposed and approved by a different person**. The person who last wrote or proposed an item can never approve it. The database refuses it too. Visitors see only approved items that are inside their dates. Every step is in the audit log.

Item life: Draft, then Proposed (shown as "Waiting for approval"), then Approved. Retired items are off the public site for good and stay on record. An approved item cannot be edited: retire it and write a new one. Each item shows a line "Visible to visitors: yes or no" with the dates that apply.

Nothing is entered by the system, except two draft offers. Until you enter and approve a value, the public site says what it said before: "Ask Our Counsellor About Available Payment Options.", "Ask about online and classroom availability", "Shared in your written quotation".

## 1. How to work an item
1. Add or edit the item, then Save draft.
2. Press **Propose for approval**. The proposal is refused while any required wording is empty or says "To be confirmed".
3. A different authorised person opens the same screen and presses **Approve**. If you see "Waiting for another authorised person", you cannot approve it.
4. To stop showing it, press **Retire**.

## 2. Payment methods
Enter a name (for example UPI) and how to pay. When approved, the fee explorer lists it under "Payment methods accepted". With none approved the counsellor line stays. Enter only methods management has confirmed.

## 3. Instalment plans
Enter: plan name, course (or all school courses), number of instalments (2 to 60), schedule and due dates, down payment, charges (write "No extra charges" if none), total charges in rupees (0 if none) and optional dates.
The fee explorer then shows the plan with the **full amount payable**: course fee plus the total charges you entered, and "GST as applicable is added". If you leave the total charges amount empty, the page says the full amount is shared in the written quotation. The site never says "0% interest" unless you write it in the plan text.

## 4. Course terms (per course)
Online available, classroom available (yes, no or not stated), exam fee, study material fee, project evaluation fee. Blank means not stated. **0 means no charge.** Online or classroom "yes" adds that mode to the learning mode choice alongside real open batches. Charges are shown per course. A **Total payable** appears only when the course fee is published and all three charges are set. GST is never calculated: the page always adds "GST as applicable is added". Saving a change returns that course's terms to draft and hides them until approved again.

## 5. Offers
Types: Starter Sprint, Scholarship voucher, Other. Two drafts exist already:
- **Starter Sprint**: price 2999, 3 weeks, 100 percent credited. Visitors see the length as months ("Less than one month").
- **Scholarship voucher**: discount 1500, no quantity, no dates.

For each, replace "To be confirmed by management" with the real eligibility, refund policy and terms, and set courses (empty means all school courses), number of places, dates and whether it can be combined with other offers. When approved and in date, a small card appears on the fee explorer and links to **/school/offers/<id>** (terms, refund policy, eligibility, validity, Enquire on WhatsApp). Offer pages are 404 unless approved and in date, and are added to the sitemap only then. There is no countdown and no urgency wording.

## 6. Enquiries
If a visitor picks a plan or an offer in the fee explorer, its name is added to the WhatsApp message and the written quotation request. If they pick none, nothing is added.

## 7. Still open (owner decisions)
Accepted payment methods; instalment terms; exam, material and project evaluation amounts; online and classroom availability per course; Starter Sprint and voucher terms; GST treatment (needs expert advice, so the site only says "as applicable").

> Owner decision (release 76): no exam fee. Learner-facing text says "Course fee only. GST as applicable is charged separately."; there is no exam-fee component and no "Total payable" line. The `exam_fee` and `exam_fee_note` columns stay in the database untouched and are ignored (no input in the admin Commercial terms screen, nothing public); no migration was added.

## GST (2026-10-23)
GST does not apply at present. Every learner-facing fee note, card, assistant fact, SEO description, quotation and the syllabus PDF follows one switch: `GST_APPLIES` in `lib/fee-format.ts` (currently `false`: the note is "Course fee only."). Set it to `true` to bring back "Course fee only. GST as applicable is charged separately." everywhere. Invoices and receipts in the signed-in portal are separate and were not changed.
