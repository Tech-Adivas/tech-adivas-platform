# Second review of the AI courses (20 courses)

Date: 2026-10-22. Five read-only reviewers each read whole course files (weeks, lessons, project, outcomes, questions, sources), recomputed every number and code output they could, and checked every marked answer. Nothing was changed by this review. Items marked **NEEDS-EXPERT** could not be verified from the files and must be checked by a named person.

Verdict: **none of the 20 is ready for academic approval yet.** Most findings are fixable in days, not weeks. The arithmetic is sound almost everywhere.

## 1. What is sound
- Every marked numeric answer the reviewers recomputed is correct, except the four listed in section 2 (wrong explanation or cause).
- All 18 source links in the large AI programmes return 200. The three Content and Design sources also pass.
- Labs use made-up data, name a human check, and teach AI limits and privacy. No unsafe advice was found. Security labs are on the learner's own test app with a signed scope.
- The Teachers course arithmetic (4+6+6=16, 4+6+9=19) and the RAG metrics (MRR 0.4375, 0.55, 0.54) are right.

## 2. Wrong or misleading content (High), fix first
| Course | Where | Problem | Fix |
|---|---|---|---|
| AI Productivity | weeks 3 and 8, college-3, professional-1 | "Saturday 8 November" is a Saturday only in 2025 (Sunday in 2026) | Use a date that is a Saturday in the batch year, for example Saturday 14 November 2026, in every place |
| AI Productivity | week 5 lab, three questions | GST slab 12% presented as normal; the 12% slab was largely removed in the September 2025 rationalisation (NEEDS-EXPERT) | Use 5% and 18%, or label the rate "from the sheet, illustrative" |
| AI for Finance | aif-s2 explanation | Invoice total shown 17,950; rows sum to 17,750 and the correct total is 17,700 | Correct the explanation or the table |
| AI Workflow Automation | college-3 and week 3 lesson | ₹4.50 × 500 = ₹2,250; the stated cause for ₹225 (a per-100 slip) does not produce that number | Change the cause to "decimal point slipped (4.50 read as 0.45)" and re-key |
| AI Security and Reliability | week 3 and college-3 | `^ORD-\d{4}$` in Python also accepts Tamil digits and a trailing newline | Teach `fullmatch` with `[0-9]{4}` (a good local lesson) |
| AI Security and Reliability | professional-6 | Sequence order is not unique | Fix the order and the explanation |
| AI Security and Reliability | week 3 | Uses the 2023 OWASP name "Insecure output handling"; the 2025 list says "Improper Output Handling", and four 2025 items are missing (NEEDS-EXPERT) | Update names and add a short coverage list |
| RAG | week 2 example, college-3 | The worked example says the 300-character chunk loses a rule that the lab's 50-character overlap actually keeps | Move the rule's position or change the option |
| RAG | weeks 3 and 4 | Week 3 records the top 3 results only but week 4 needs ranks beyond 3 and precision at 3 can never exceed 0.33 | Record the top 10; allow 1 to 3 expected chunks per question |
| RAG | week 6 | A 14/6 split makes one question worth 16.7 points; "fall by more than 5 points" equals one question | Use the rule "no unanswerable question gets an answer and no passing question now fails"; reword professional-7 |
| Digital Marketing | week 3 homework | Asks for a message to "happy customers" for a review, which is review gating and breaks Google's rules | "Ask all recent customers, with no reward and no filtering" |
| AI for Managers, HR, Sales | DPDP and employment | DPDP Act presented as in force and consent as the only basis; "illegal" overstated for caste or religion questions (NEEDS-EXPERT) | Hedge as the HR course does: "awareness of principles; legal questions go to counsel" |
| AI for Managers | college-3 | The table exists only in the diagram, not in the question text | Put the three figures in the question |
| AI for HR | weeks 3 and 7 | Masking lists differ and the fairness check needs a group column the course never keeps | Keep a separate unmasked group column held by the trainer |
| AI for Teachers | no `sources` at all; week 5 | Class 8 "Chola period" and a Tamil term claim are unverified (NEEDS-EXPERT) | Add sources (state textbooks, DPDP Act); name the real class and unit |
| AI Explorers for Kids | week 8 | "Connect to a Scratch project" has no official bridge from Teachable Machine | Name the tool or remove |
| AI Content and Design | W2 and W4 theory | "Image generators fail on text, hands, logos" is outdated | Say they can still fail on Tamil and fine text; verify every output |
| AI Mock Interview | whole course | A 2-hour workshop presented as a course with a pass mark and viva | Rename "AI Mock Interview Workshop", drop the pass mark and viva |
| Generative AI | week 3 example | UPI "50 billion rupees a minute" is about 100 times too high | Use a different claim or check NPCI figures |
| Python Full Stack + GenAI | 24 of 26 lessons | Template filler text (same real-world paragraph, same mistakes) | Write real lessons or delete the fillers |
| AI Agents Builder | questions and sources | No question for week 5 (approval gate) or week 10; no sources; aab-p2 treats "log tool calls" as a control | Add questions and sources; fix the option |

## 3. Cross-cutting problems (Medium)
1. **Outcome tagging.** In most rebuilt courses every week is tagged O1 to O3, and the outcomes O2 to O4 are boilerplate ("Verify outputs against source evidence"). The reviewers proposed week-by-week mappings (Security: W1 O1, W2 O2, W3-4 O3, W5-6 O4, W7-8 O5; Workflow and RAG similar; Agents: W1 O1, W2 O2, W3-4 O3, W5-6 O4, ...). Outcomes need rewriting per course, then the weeks and questions retagged.
2. **Tamil on college and professional questions is an English copy.** This is by design (the validator needs the slot and the app strips it), but the Tamil toggle shows English on those questions. Hide the toggle for those tiers, or translate.
3. **Every lesson diagram is the same "Input, Check, Review" stub.** It teaches nothing. Replace with a real diagram per week, or remove it from lessons.
4. **Few lessons.** Several courses have lessons for only 2 of 6 to 10 weeks (Managers, HR, Sales, Kids, Teens, Agents). The weeks exist; the lesson text does not.
5. **Questions copy lab wording.** Several banks repeat the worked examples verbatim, so a learner who read the lesson can answer from memory. Rewrite with new numbers.
6. **Tools never named.** Labs say "an approved AI assistant" but no free option is named, and Workflow Automation names no automation tool at all. Name one or two free tools per course with their age and terms limits (NEEDS-EXPERT for current free-tier limits).
7. **Real-world anecdotes read as true cases** (a named Coimbatore firm, a Tiruppur brand). Label them "illustrative example".
8. **Audience text is identical** for every tier in many files ("Appropriate learner placement requires academic confirmation").
9. **Tier mismatches.** School-level questions sit in college and professional courses and the reverse (Managers, Mock Interview, Agents, Kids).

## 4. Course-specific decisions
- **AI Workflow Automation (₹14,900) does no automation.** Triggers, retries and duplicates are done on paper or in a sheet. Employers expect one working form-to-sheet-to-email flow in a free tool. Either add a free-tool lab or rename it "Process design for automation" and lower the fee.
- **AI and Machine Learning (₹29,900) overlaps Data Science.** Weeks 4 to 17 repeat data-science weeks 11 to 18 (leakage, trees, imbalance, calibration, fairness). Decide the differentiator (deep learning, NLP, deployment) or merge.
- **Java Full Stack + AI (₹34,900) is mostly Java.** The AI content is one week plus week 22. Add one or two weeks of grounded RAG with evaluation, or retitle it "Java Full Stack with AI-assisted development". Spring Boot 4 and Security 7 specifics are not pinned (NEEDS-EXPERT).
- **Python Full Stack + GenAI (₹34,900) states "no programming experience assumed" and also requires an entry diagnostic.** Zero-experience learners cannot cover 24 weeks of Python, JavaScript, React, Django, Docker and RAG at 13 hours a week. State a Python prerequisite or cut React.
- **AI Agents Builder (₹20,900) is the heaviest.** It needs API spend and Docker. Add a free, local fallback and an entry diagnostic, and state the API cost per learner.
- **AI for Managers (₹11,900, 30 hours)** has the highest rate per hour and no hands-on tool practice.
- **Digital Marketing (₹18,900):** the four Google support links return 200 on a normal request but 404 on a HEAD request; the Looker Studio page is renamed; the MeitY and TRAI links are generic home pages and do not support a specific claim. Meta campaign objectives and Google Business Profile Q&A need checking (NEEDS-EXPERT).

## 5. Question-bank sizes
Generative AI (27), AI and ML (27), Java Full Stack + AI (24), Python Full Stack + GenAI (24) are thin and have 2 to 6 weeks with no question, and Python Full Stack has nothing on Docker, CI, React or embeddings. Target about 4 questions per week for the large programmes.

## 6. Suggested order
1. **Safe fixes I can apply now (no expert needed):** the date, the wrong explanations and causes, the review-gating homework, `fullmatch`, sequence orders, hedging the DPDP and employment wording, labelling anecdotes, renaming the Mock Interview course, and the outcome retags.
2. **Needs a decision:** the Workflow Automation scope and fee, the AI and ML versus Data Science split, the two full-stack prerequisites, and the Agents fallback.
3. **Needs a named expert:** GST rates, DPDP dates, Meta and Google policy wording, the Scratch statement, Tamil terms, Spring Boot 4 specifics, OWASP 2025 names.
4. Then write the missing lessons and bigger question banks, and only then ask the academic head to approve.
