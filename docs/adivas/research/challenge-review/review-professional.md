# Review: professional tier (135 questions, 9 subjects)

Set-level findings come first, then the per-question table. Only problems are listed.

## Set-level findings

1. **Longest-option giveaway (wording/quality).** In 67 of the 74 mcq items the correct answer is the longest option. Distractors are often one-line absurdities ("Ignore it", "Delete the column", "Random"). A test-wise reader scores well without the subject knowledge. Fix: rewrite distractors to similar length and plausibility. Correct-answer position is fine (index 0:22, 1:26, 2:22, 3:4), but only 4 correct answers sit in position 4, because most mcq items have 3 options.
2. **Cross-subject duplicates.** 9 of the 15 cloud-devops questions are word-for-word the hardware-security questions. 7 of the 15 digital-business questions are word-for-word the employability questions. A learner who takes both challenges sees the same questions twice.
3. **Subject mix.** Several sets are really two or three courses stitched together; see the subject rows.
4. **Heavy AI-verification repetition in fundamentals.** Five of 15 items are "check what the AI wrote".
5. **Sequence items with interchangeable steps** (marked ambiguous below) can mark a correct order wrong.

## Per-question table

| subject | course | id | severity | what is wrong | suggested fix |
|---|---|---|---|---|---|
| fundamentals | computer-basics / office-programme / dca | cb-p3, ob-p3, dc-p1 | wording (duplicate) | Three near-identical "AI drafts a refund/return policy reply, what do you do" items in one set. da-p3 and om-p3 are also AI-verification items. | Keep one (cb-p3). Replace ob-p3 and dc-p1 with office-skills or file-handling items. |
| fundamentals | office-programme | ob-p2 | ambiguous | Order "change password, 2-step, sign out sessions, report" is debatable. Reporting to IT usually comes early, and changing a password normally signs out other sessions. | Reorder to sign out sessions, change password, enable 2-step, report. Or turn it into a "which two actions" multi. |
| fundamentals | dom | dm-p1 | wording | Distractors are comic ("Send only half the rows", "Post it in a group chat"). | Use plausible ones, e.g. "Send it with a password on the file". |
| fundamentals | dmo | dm-p2 | level | Building a pending-fee query in Access is a niche, dated tool for a general fundamentals audience. | Use Excel or a generic database step flow. |
| fundamentals | office-skills | os-p1 | level | Difficulty 3 for a fairly standard Excel issue; the scenario text makes it easy. Distractors ("too wide", "too large") are filler. | Lower to difficulty 2, or add a plausible second cause (a number stored as text). |
| fundamentals | doa-coa | da-p3 | level | Marked difficulty 3 but is the easiest "verify the AI" item. Duplicates the theme of cb-p3. | Lower the difficulty and merge with the AI cluster. |
| programming | c-c-foundation | cf-p1 | wording | Distractors "Remove fclose so nothing is closed" and "bigger int" are not credible. | Add realistic ones such as "run as administrator". |
| programming | c-c-foundation | cf-p3 | ambiguous | Step 2 bundles "read warnings" with "print or debugger", and step 3 depends on it. Steps 2 and 3 can swap. | Split or simplify to 4 steps. |
| programming | dajp / ddn / java-full-stack | dj-p2, ddn-p4, jf-p1 | wording (duplicate) | Three questions test the same layered controller -> service -> repository idea. mf-p2 is a fourth request-flow ordering. | Keep dj-p2 only. Replace the others with a different topic (testing, git, Docker). |
| programming | advanced-java / dajp | ja-p3, dj-p1 | wording (duplicate) | Both ask "which HTTP status for a bad POST" (400 vs 409). | Keep one. |
| programming | set-level | all | level | One challenge mixes C, C++, Java, ASP.NET, MERN, Python/GenAI and frontend. A learner from one stack can answer only about 2 of 15. | Make questions language-neutral, or split into per-stack sets. |
| programming | frontend / python-genai | fe-p1, pg-p5 | wording | pg-p5 distractor "disable all testing because AI is smart" is a straw man. | Make it plausible. |
| ai-data | ai-ml / data-science | ml-p1, ds-p1 | wording (duplicate) | Both are "99% accuracy on rare-fraud data, check recall/precision". | Drop one; use a different ML concept (train/test leakage). |
| ai-data | generative-ai | gai-p4 | wording | Explanation says "Adding error handling is a second improvement", but no such option exists (stale text). | Delete that sentence. |
| ai-data | data-science | ds-p3 | ambiguous | Steps 2 and 3 (script, then fix seeds and versions) are interchangeable. | Merge or reorder with a clear dependency. |
| ai-data | data-analytics | da-p02 | ambiguous / subject | The order of "trim spaces" and "convert dates" is arbitrary. The question is Excel data-cleaning, not Power BI. | Accept either order, or make it a "which two" multi. Move it to a general data set. |
| ai-data | ai-ml | ml-p3, ml-p4 | wording | Distractors like "Random", "High, to avoid extra tests" are not credible. ml-p4 is labelled difficulty 3 but is easy. | Lower the difficulty and add plausible distractors. |
| ai-data | ai-ml | ml-p2 | wording | The distractor "Remove all customers from that area" is a discriminatory action presented as an option. | Replace it with "Drop the pincode and ship". |
| accounting | tally-prime / business-accounting / das | tp-p1, ba-p1, das-p1 | wording (duplicate) | The same bank-reconciliation question appears 3 times (identical text). | Keep one. Use ageing, depreciation, or inventory valuation for the others. |
| accounting | tally-prime / das | tp-p2, das-p2 | wording (duplicate) | The same GST net-payable question appears twice. The arithmetic is trivial for difficulty 3. | Keep one and set the difficulty to 2. |
| accounting | business-accounting / doas | ba-p3, do-p3 | wording (duplicate) | The same TDS ₹50,000 / 10% question appears twice. "Deduction rate" never names TDS, and the stem is vague. | Keep one. Say "TDS at an illustrative 10%" and mention checking current rates (the Income-tax Act 2025 renumbers sections from April 2026). |
| accounting | tally-prime / business-accounting | tp-p5, ba-p5 | wording (duplicate) | The same ₹75,000 credit question appears twice. | Keep one. |
| accounting | das | das-p6 | wording / ambiguous | "Supplier-reported data used for credit" is vague. This is GSTR-2B and ITC eligibility. The correct answer hedges ("review whether to claim"). | Name GSTR-2B. Make the correct option decisive (do not claim until it reflects in GSTR-2B). |
| accounting | doas | do-p7 | subject | Phishing and Invoice.exe is a cyber-security question, not accounting. It repeats fundamentals cb-p1. | Reframe as invoice-fraud checks (verify the bank-detail change) or remove it. |
| cad-design | autocad | acad-p4 | ambiguous | The two offset steps (outward/inward) are interchangeable, and steps 4 and 5 can swap. | Merge into "offset both ways" and keep the order of the others. |
| cad-design | 2d-3d-design / autocad | d23-p3, acad-p1 | wording (duplicate) | Both are "printed 1:50 sheet measures as 1:100, fix the viewport scale". | Keep acad-p1. |
| cad-design | 2d-3d-design / dcad | d23-p1, dc-p1 | wording (duplicate) | Both are compound-wall brickwork volume calculations. d23-p1 is difficulty 3 for simple arithmetic. | Keep dc-p1. |
| cad-design | ddtp | dt-p4 | ambiguous | "Preflight, then export the PDF" can reasonably be export then preflight the PDF. | State "preflight the exported PDF". |
| cad-design | set-level | dm-p1, dm-p3, dm-p4, hd-p2, dt-p2 | subject | Five of 15 questions are licensing, permission and AI-ethics scenarios. Only about 5 are about drawing or CAD (acad-p4, acad-p2, dc-p3, acad-p1, d23-p1). dm-p3 (filming customers in a shop) is video, not design. | Rebalance with drafting items (layers, dimensions, units). |
| cad-design | 2d-3d-design | d23-p3 | wording | The option "Redraw the cupboard 2 times bigger" is awkward. | Say "twice as large". |
| hardware-security | cloud-devops | cd-p4 | level / subject | The AWS-only term "CloudTrail" is shown as a given. A non-AWS learner may fail the item for vocabulary. | Say "cloud audit log (e.g. AWS CloudTrail)". |
| hardware-security | dcht | ht-p1 | level | One-long-two-short beep codes are BIOS-vendor-specific. Modern UEFI PCs rarely beep. The correct answer (read the manual) is fine. | Say "per the motherboard manual's beep-code table" and give the vendor. |
| hardware-security | dchnw / cyber-security | hn-p3, cs-p4 | wording (duplicate) | Both are "separate guest Wi-Fi from internal devices". | Keep one. |
| hardware-security | cloud-devops | la-p3, la-p1 | level | sudoers drop-in and sshd key migration are admin-level. Fine for a Linux admin, hard for a PC-repair technician in the same set. | Keep, but mark as expert-only or move to cloud-devops. |
| cloud-devops | multiple | ht-p2, cs-p2, ht-p3, cd-p4, hn-p2, hn-p1, la-p3, la-p1, cs-p3 | wording (duplicate) | Same 9 questions as hardware-security. | Give cloud-devops its own items (CI/CD, containers, IaC, monitoring). |
| cloud-devops | multiple | ht-p2, ht-p3, hn-p1, hn-p2 | subject | PC repair, a power-on fault, IP conflict and DNS ping are not cloud or DevOps. | Remove. |
| cloud-devops | cloud-devops | cd-p1 | wording (duplicate) | Same exposed-key scenario as programming ddn-p1 and ai-data gai-p4, which both appear in the same professional pool. | Keep in one subject. |
| cloud-devops | cloud-devops | cd-p5 | wording | "Delete unused volumes and addresses" is vague. | Say "unattached volumes and unused elastic IPs". |
| digital-business | multiple | mi-p2, rb-p1, rb-p2, ss-p3, ss-p2, rb-p3, ct-p2 | wording (duplicate) | Identical to employability. | See set-level finding 2. |
| digital-business | resume / interview / soft-skills / teaching | mi-p2, rb-p1, rb-p2, ss-p3, ss-p2, sj-p1, rb-p3, mi-p3, ct-p4, ct-p2 | subject | Only 5 of 15 (ec-*) are digital business or e-commerce. The rest are career-prep or teacher training. | Replace with SEO, ads, analytics, social media and e-commerce items. |
| digital-business | resume-building / software-job-readiness | rb-p1, sj-p1 | wording (duplicate) | Both are "how to handle a two-year career break" in the same set. | Keep rb-p1. |
| digital-business | pgdecom | ec-p1 | wording | "₹45,000 for 10 phones" means ₹4,500 a phone, which is unrealistic for a bulk-order risk scenario. | Use "10 smartphones, ₹1,20,000". |
| digital-business | pgdecom | ec-p5 | wording | "Show realistic delivery times" treats the symptom of late delivery rather than the cause. The explanation says each fix addresses the cause. | Reword the explanation. |
| digital-business | pgdctt | ct-p2, ct-p4 | subject / level | "Lesson for Class 11" and "observed practice lesson cycle" are school-teacher content. They do not suit a working-professional audience in a digital-business subject. | Remove or move to a teaching subject. |
| digital-business | ai-mock-interview | mi-p3 | wording | Distractors ("Tell me what the highest salary is") are comic. | Use plausible mistakes (quote a figure too early). |
| employability | ai-mock-interview | mi-p2 | ambiguous | "Discuss with reviewer" before "choose habits" and "rewrite" before "practise" are debatable. | Loosen. |
| employability | soft-skills | ss-p2 | level | "I handled 40 queries a day in my internship" is a fresher answer for a professional audience. | Use "in my previous role". |
| employability | job-readiness | sj-p4 | level | Aptitude-test methods (time and work, seating) are campus-placement preparation. | Use workplace reasoning. |
| employability | job-readiness | sj-p3 | ambiguous | "Bug and how you fixed it" before "Testing and deployment" is arguable. | Reword. |
| employability | pgdctt | ct-p5, ct-p1, ct-p2 | subject / level | Three teacher-training items (lab teaching, "Class 11"). | Replace with workplace situations. |
| employability | dit | di-p1 | subject | A DNS ping diagnosis is IT networking, not employability. It duplicates ht-p3. | Remove. |
| fundamentals / all | multiple | various | wording | Many stems have the "hasDiagram" flag set although the question needs no diagram (tp-p1, tp-p5, cb-p3 and others). | Check the diagram links. |

## What could not be judged

- Diagram questions (`hasDiagram` true, about 45 items) were judged on text alone. Where the stem says "the network below" (hn-p4), the diagram may carry the answer.
- Currency as of 2026: GST rates, TDS rates and sections, and DPDP details were not checked against current notifications. Questions use illustrative rates, which I found sufficient.
- Numerical answers I recomputed and found correct: bank reconciliation 86,250; GST net 3,000; TDS 45,000/5,000; compound wall 1.725 m3 and 9.13 m3; scale 1:100 vs 1:50; SUMX 430; average 80.75.
