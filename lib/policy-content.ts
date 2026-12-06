/** Proposed Version 1.0 of the Student Enrolment, Fee Payment, Cancellation & Refund Policy. A DRAFT for management: it is not legally reviewed or approved, and is only ever created as a draft. */
export const POLICY_TITLE = 'Student Enrolment, Fee Payment, Cancellation & Refund Policy';
export const ACK_STATEMENT = "I confirm that I have reviewed and understood the Student Enrolment, Fee Payment, Cancellation & Refund Policy applicable to my enrolment, including the requirement to provide at least 48 hours' advance written notice to qualify for the institution's voluntary 100% cancellation refund, and I agree to the applicable terms.";
export const KEY_STATEMENT = '100% refund for written cancellation requests received at least 48 hours before the first scheduled training session.';
export const KEY_FOLLOWUP = 'Cancellation requests received later are reviewed under the applicable policy and law.';

export const POLICY_V1_BODY = `## 1. Scope and applicability
This policy applies to enrolments in courses, workshops and professional training programmes offered by Adivas School of Future Technologies.
Programme fees, delivery schedules, learning resources and applicable conditions must be disclosed before enrolment.
Course-specific terms must be accessible to the student before payment and must comply with applicable law.

## 2. Enrolment and admission
Admission is confirmed after the student completes the necessary registration formalities and satisfies the agreed initial payment conditions.
Before payment, the student must have access to:
- Programme name and duration.
- Training start date and delivery mode.
- Total programme fees.
- Applicable discounts, if any.
- Initial amount payable.
- Remaining instalment schedule.
- Included learning services and resources.
- Cancellation and refund policy.
- Batch transfer conditions.
- Certification requirements.

## 3. Fee payment terms
1. Payments may be accepted through authorised UPI, bank transfers, cash, cheques, debit cards, credit cards, approved EMI arrangements or other supported payment methods.
2. Fees are payable according to the agreed instalment schedule.
3. Payment receipts are issued following successful confirmation or settlement.
4. Pending payments, failed transfers and uncleared cheques are not treated as settled funds.
5. Duplicate or excess payments will be refunded following verification.
6. Separately chargeable services must be disclosed and agreed before payment.
7. Changes to agreed payment obligations require a valid contractual or legal basis.

## 4. Cancellation and refund policy
### A. Full refund: at least 48 hours before commencement
Students are eligible for a 100% refund of the programme fees paid if a written cancellation request is received at least 48 hours before the first scheduled training session.
The cancellation request must be submitted through the student portal or an authorised institutional communication channel.
The date and time of receipt must be recorded.
The calculation uses the actual scheduled commencement time applicable to the enrolment and the institution's Asia/Kolkata timezone.
### B. Cancellation within 48 hours of commencement
Cancellation requests received less than 48 hours before commencement do not automatically qualify for the institution's voluntary 100% cancellation refund.
Requests are reviewed individually, considering the circumstances and applicable legal requirements.
Any refund or remedy required by law will be provided.
### C. Withdrawal after commencement
Withdrawal requests submitted after training begins are reviewed according to the student's applicable enrolment agreement, institutional policy and legal requirements.
If applicable law requires a particular refund treatment, it will be applied.
No provision of this policy eliminates mandatory legal or consumer remedies.
### D. Cancellation by Adivas
If Adivas cancels a programme before commencement, the student may choose:
- A 100% refund of fees paid; or
- Transfer to an alternative suitable batch, with the student's agreement.
If Adivas cannot complete an ongoing programme as promised, appropriate remedies will be provided in accordance with applicable law.
### E. Refund processing
Eligible refunds will ordinarily be processed within 10 calendar days after receipt of the completed request and necessary payment information, or sooner when required by law.
Refund decisions are recorded and communicated to the student.

## 5. Batch transfers and deferrals
Students may request one complimentary batch transfer before commencement, subject to seat availability and programme compatibility.
Requests made after commencement are reviewed individually.
Any related changes to training schedules, service entitlements or payment arrangements are documented.

## 6. Finance and EMI payments
Third-party EMI and financing arrangements are governed by the relevant finance agreement in addition to the institutional training agreement.
Cancellation of a training programme does not automatically cancel an external finance agreement.
Where necessary, refunds involving finance providers are reconciled and coordinated with those providers.

## 7. Learning resources and certification
Adivas will provide the learning services, resources and assessments included in the enrolled programme.
Certificates are issued only when the student meets the applicable attendance, assessment and completion requirements.
Payment of fees alone does not guarantee certification, employment or a specific salary outcome.

## 8. Refund requests and grievances
Students may submit requests through the authorised student portal or institutional support channel.
Contact: 7904490016
Written requests will ordinarily be acknowledged within two working days.
An initial decision or response will ordinarily be provided within seven working days.
Disputed decisions can be escalated to authorised management.

## 9. Exceptional circumstances
Medical emergencies, serious personal hardship and other exceptional circumstances may be reviewed individually.
Authorised management may approve additional refunds, transfers or deferrals.
This discretionary process does not restrict statutory rights.

## 10. Policy acceptance
Students and appropriate authorised payers have access to the applicable policy before payment.
Adivas maintains an auditable record of acknowledgement, policy version, enrolment and the identity of the accepting person.
Previously accepted policy versions remain retrievable.

## 11. Applicable law
This policy is subject to applicable Indian and Tamil Nadu laws.
Mandatory legal requirements prevail over inconsistent institutional terms.`;

/** Points management and counsel must settle before this policy is published. These are open questions, not legal conclusions. */
export const LEGAL_GATE = [
  'Consumer-protection law: confirm which Indian consumer-protection rules apply to training fees, and whether any mandatory refund, disclosure or grievance rule conflicts with sections 3 to 9.',
  'Tamil Nadu coaching-centre rules: confirm whether they apply to this institution and to each course (for example school-age or exam-preparation courses), and what they require about refunds, fee disclosure and registration.',
  'Section 4.C (no formula after commencement): if any rule requires a proportionate refund after training starts, the policy and the system must support it. A person decides each such case until counsel confirms.',
  'The 48-hour full refund is a voluntary commitment; confirm that wording does not read as a cap on rights the student already has by law.',
  'Acknowledgement by checkbox is a record of disclosure only. It is not treated as a waiver of statutory rights.',
  'Minors and school students: confirm who may accept on their behalf (parent or guardian) and what proof is needed.',
  'GST status and the legal billing entity: take from approved company records (INSTITUTE_GSTIN); not assumed here.',
  'Third-party EMI: confirm the finance providers\' own terms and how refunds are reconciled with them.',
];
