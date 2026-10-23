# Written quotation: what exists and the proposed schema (internal, not public)

## What is built now (no schema change)
- A visitor asks for a written quotation in the fee explorer (/school/courses, /school/contact). The request goes through the existing lead form and `createLead`: request type `fee_request`, source `fee-explorer`, consent recorded with site and notice version, course in `interest_course_id`, and the chosen mode and batch as plain text in the lead message. Counsellors see it in Admin, Leads.
- Staff can already read the published course fee through `fees.quote` / `fees.read` (lib/fees.ts) and can raise an invoice once a person is a learner (`invoices`, `invoice_payments`).
- No quotation reference is generated: `leads` has no reference column and there is no quotations table. Adding either needs a migration, which this release does not make.

## Proposed (needs approval and a migration)
Table `quotations`: `id`, `reference` (unique, `Q-YYYYMMDD-nnnn`, sequence per day), `lead_id`, `course_id`, `mode`, `batch_id`, `issued_by`, `issued_at`, `valid_until`, `status` (draft, issued, accepted, expired, withdrawn), `counsellor_contact`.
Table `quotation_lines`: `quotation_id`, `kind` (course_fee, gst, exam_fee, study_material, project_evaluation, optional_service, approved_discount), `label`, `amount`, `basis` (for example the GST rule applied).
Table `quotation_milestones`: `quotation_id`, `due_on`, `amount`, `label`.
Rules: course fee comes only from `course_fees`; every discount needs an approval record; total payable is the sum of the lines and is shown only when every line and the tax rule are confirmed; validity is a date; the PDF carries the reference and counsellor contact; a status change is audited. No message is sent without consent.
Staff action: a "Prepare quotation" button on a lead, gated by `fees.quote`.
