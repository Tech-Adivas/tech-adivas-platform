# Skill Challenge review: school tier (135 questions)

Diagram-dependent items (hasDiagram) were judged on text only. All 135 items are difficulty 1.

| subject | course | question id | severity | what is wrong | suggested fix |
|---|---|---|---|---|---|
| fundamentals | dmo / dom | dm-s1 (both) | wording | Two different questions share id dm-s1 inside this one challenge (heading styles in dmo; vector vs pixels in dom). Ids can collide in scoring/answer tracking. | Give unique ids. |
| fundamentals | dom | dm-s1 (vector/pixels) | ambiguous | Stem is contrived: a photo "redrawn from the same instructions" makes no sense, so the answer is nearly a tautology. Uses vector/pixels jargon. Graphics topic fits cad-design more than fundamentals. | Rewrite: "You zoom in a lot on a photo and on a logo drawn with shapes. Which stays sharp?" Move to design set or keep with plain wording. |
| fundamentals | computer-basics | cb-s2 | ambiguous | Sequence order is debatable: saving to the gallery can happen before or while the photo is shown on screen (preview). Only one order is accepted. | Drop the output step or tell students "in the order they first happen: capture, process, save, show"; or make it a match question (input/process/output/storage). |
| fundamentals | dca | dc-s2 | wording | Near-duplicate of cb-s2 (same input-process-output-storage sequence). Order also debatable: letters appear on screen as you type, before "processing" is finished. | Replace with a different fundamentals topic (e.g. file vs folder, hardware vs software). |
| fundamentals | office-skills | os-s2 | ambiguous | "Pick a folder" and "Type a clear file name" are interchangeable; only one order is marked correct. "Choose Save" and "Click the Save button" are also confusingly similar. | Use 3 steps (Choose Save, Name the file, Click Save) or make it MCQ. |
| fundamentals | dom | dm-s3 | level | School-office jargon ("inward register", "officer for orders") is unfamiliar to Class 6-12 students; registering before/after checking is debatable. | Use a familiar scenario (receiving a parcel at home or a form in class) or define the terms. |
| fundamentals | pgdca-hdca / pgdom / dmo / office | pg-s3, om-s2, dm-s2, os-s3 | wording | Four of 15 questions test the same spreadsheet idea (cell name, SUM of a range, rows/columns/cells); pg-s3 and om-s2 are near-duplicates (=SUM of marks). | Keep one SUM question and one cell-reference question; replace others with file handling, internet, hardware, safety. |
| fundamentals | dit | di-s4 | level | IP address / router / switch / DNS in one match is heavy for Class 6-8; "phone book" is dated for children; switch vs router analogies are subtle. | Simplify to 3 pairs (IP address, router, Wi-Fi) or label as Class 9+; use "contact list". |
| fundamentals | various | all 15 | wording | All 15 questions are difficulty 1; no easy-to-harder progression. | Set a mix (e.g. 5/7/3). |
| programming | dajp | dj-s1 | level | JVM/bytecode is beyond a Class 6-10 beginner; distractors (monitor, keyboard, mouse) are trivially wrong so the item tests only recognition of "JVM". | Plain-language stem or move to Class 11-12 only. |
| programming | c-c-foundation-adv / adse | cca-adv-s3 vs ad-ds-s3 | error | Both are the identical "bank token counter = queue" question (exact duplicate in one challenge). Also cca-adv-s2 (stack) is its pair. | Remove ad-ds-s3; replace with a different data-structure or testing question. |
| programming | dajp / ddn | dj-s2 vs ddn-s4 | wording | Near-duplicates: both test browser-request-server-response flow. dj-s2 also in restaurant analogy. | Keep one; replace with a variables/conditions/loop item. |
| programming | core-adv-java / hdse | cj-adv-s4 vs hdse-s3 | wording | Near-duplicates (version control / Git for combined work). cj-adv-s4 distractor "A web browser only" is oddly phrased; cloud docs also merge work. | Keep one; reword distractors. |
| programming | dcs | ds-s4 | subject | Primary-key question is databases, not programming; id ds-s4 also used by a different question in ai-data. | Move to ai-data/data or keep with unique id; ensure db topic is intended. |
| programming | c-c-foundation-adv / core-adv | cca-adv-s2, cj-s3 | level | Stack/queue and class/object/field/method are text-book terms; fine with analogies but "Pointer" distractor and OOP words need prior knowledge for Class 6-8. | Acceptable for Class 9+; mark tier or simplify distractor. |
| programming | adse | ad-test-s3 | wording | Analogy is loose (checking an answer key vs automated tests after every change); answer repeats part of stem. | Use: "A teacher re-checks the marks total after correcting one answer. Programmers write tests to...". |
| ai-data | ddn | ddn-s4 | subject | Browser/server request flow is web development, not AI & data; exact duplicate appears in programming. | Replace with an AI/data question. |
| ai-data | c-c-foundation-advanced | cca-s3 | subject | Loop question is programming, not AI & data. Trivially easy. | Replace with a data-handling question (e.g. missing values, labels). |
| ai-data | adse | ad-j-s2 | subject | Java class/object is programming; same idea as cj-s3 in the programming set. | Replace with AI/data content. |
| ai-data | generative-ai | gai-s3 | ambiguous | Prompt-improvement order is subjective: facts, length/format and audience can be reordered validly. | Convert to MCQ ("Which prompt is best?") or match. |
| ai-data | generative-ai | gai-s2 | ambiguous | "I have a fever" is health information some would not want typed; correct option bundles address and Aadhaar into one choice; home phone number as private but not clearly stated as such. | Split options; say "Select all"; treat the fever reason as "optional, keep minimal". |
| ai-data | ai-ml / data-science | ml-s1 vs ds-s1 | wording | Near-duplicates: both ask mean vs median with one outlier. | Keep ds-s1; replace ml-s1 with an ML question. |
| ai-data | ai-ml / data-science | ml-s3 vs ds-s3 | wording | Near-duplicates: both train-test split sequences. | Replace one. |
| ai-data | ai-ml | ml-s4 | wording | Says the tool was "tested" only on one town; the bias comes from training data. Stem and answer mismatch slightly. | Say "trained only on photos of students from one town". |
| ai-data | data-science | ds-s4 (charts) | level | Histogram and scatter plot are Class 9+ content; fine for later classes but hard for Class 6-8. | Offer 3 pairs (line, bar, pie) for school or tag Class 9+. |
| accounting | business-accounting / das | ba-s1, das-s1 | error | Exact duplicate questions (Ravi's tea stall capital) in the same challenge. | Remove das-s1; replace with accounting basics (profit = income - expense, receipt vs payment). |
| accounting | business-accounting / tally / das / doas | ba-s3, das-s3, tp-s3, do-s3 | error | Same "notebook sale steps" sequence appears 4 times. | Keep one; replace with new items. |
| accounting | tally / business-accounting | ba-s2, tp-s2 | error | Same asset/liability/income/expense match appears twice. | Keep one. |
| accounting | tally / das / doas | tp-s4, das-s4, do-s4 | error | Same GST "who owns the tax" MCQ appears 3 times. Only 8 of 15 questions are unique. | Keep one; add questions on bill/invoice, debit-credit, profit, GST rate. |
| accounting | business-accounting / tally | ba-s3 (and copies) | ambiguous | Sale recording could validly come before payment (credit sale) or at billing; ordering of "pays" vs "recorded" is debatable. | Reword as "steps for a cash sale" and clarify. |
| accounting | advanced-excel-power-bi | ax-s2, ax-s3, ax-s4, do-s6 | subject | Lookup, PivotTable, misleading axes and SUM are spreadsheet/data skills, not accounting; only about 5 of 15 questions test accounting. | Replace with accounting items (cash book, bill, profit and loss, simple ledger). |
| accounting | advanced-excel-power-bi | ax-s3 | wording | Grammar: "Put the marks of five friends into a table and want the total by subject." | "You put the marks of five friends into a table and want ..." |
| accounting | advanced-excel-power-bi | ax-s2 | level | Answer option is a restatement of "lookup"; too easy and gives no real test. | Ask which function does it (VLOOKUP/XLOOKUP) only for senior tier. |
| accounting | business-accounting / tally | tp-s4 | level | GST is hard for Class 6-8; explanation about input tax adjustment is beyond them. The key fact (shop collects tax for government) is fine. | Keep stem, shorten explanation. |
| cad-design | computer-basics | cb-s2 | subject | Input-process-output-storage sequence is not CAD/design. | Replace with design item. |
| cad-design | dca | dc-s2 | subject | Same as above and near-duplicate of cb-s2. | Replace. |
| cad-design | 2d-3d-design | d23-s4 | ambiguous | Order is arguable: layers are usually set up before drawing; title/scale and dimensions can be swapped. | Make MCQ ("Which should be done first?") or reduce to unambiguous steps. |
| cad-design | autocad | acad-s4 | ambiguous | Length and width are interchangeable, so two valid orders exist but only one accepted. | Merge into one step "Mark length and width". |
| cad-design | 2d-3d-design | d23-s3 | level | Extrude / revolve / sweep / subtract are CAD terms new to beginners; "spiral staircase rail" needs a helix, not a simple sweep. | Provide pictures or limit to extrude and revolve; use "curved pipe" for sweep. |
| cad-design | dim / hdim | dm-s4, hd-s4 | wording | Near-duplicates: both plan-record-edit-share video sequences. | Keep one; add one on image resolution or colour. |
| cad-design | ddtp | dt-s3 | level | Bleed/print-prep is expert content; steps 2 and 3 are interchangeable (ambiguous order) and the word "bleed" is introduced only in the explanation. | Ask a simpler print-readiness MCQ or define bleed. |
| cad-design | hdim | hd-s3 | level | "Easing out" is animation jargon; stem gives the cue but students need to know the term. | Say "slows down gradually". |
| hardware-security | computer-basics / dca | cb-s2, dc-s2 | wording | Two near-identical input-process-output-storage sequences; order debatable (see fundamentals). | Keep one or replace. |
| hardware-security | pgdca-hdca | pg-s1 | subject | "Largest of three numbers" is an algorithm/programming item. | Replace with hardware/security item. |
| hardware-security | linux-administration | la-s1 | wording | Librarian analogy (lending, record who took a book) is about record-keeping, not sharing resources among programs. | Use a "traffic policeman / class monitor" analogy. |
| hardware-security | linux-administration | la-s4 | ambiguous | "Unlock the door" and "switch on stove" are interchangeable; analogy for starting a service is vague. | Remove or simplify. |
| hardware-security | dchnw | hn-s3 | level | POST and firmware are advanced jargon for Class 6-8. | Explain in parentheses or reduce to power, start-up, login. |
| hardware-security | dcht-ccht | ht-s4 | ambiguous | Plugging either cable end first is valid; many students connect via Wi-Fi. | Order PC-to-router in a single step. |
| hardware-security | dchnw | hn-s2 | wording | Diagram-dependent; distractor "All computers get new addresses" is unclear. | Remove odd distractor. |
| hardware-security | cyber-security | cs-s3 | ambiguous | Stem says "which two" but a message from a known teacher could also be a hacked account; fine but add "unexpected". | Reword option "A message from an unknown number". |
| cloud-devops | many | cb-s2, dc-s2, hn-s1, ht-s1, ht-s2, la-s1, la-s3, la-s4, pg-s1, hn-s2, ht-s3, cs-s3 | subject | 12 of 15 questions are computer basics, hardware, Linux or security rather than cloud/DevOps. Most are identical to the hardware-security set (11 of the same ids). | Add real cloud/DevOps basics (cloud storage, backup, server, container, automation). |
| cloud-devops | cloud-devops | cd-s2 | level | DNS, ports and routers in one match need networking knowledge; "Traffic police at a junction" for a router is a loose analogy. | Reduce to IP address, DNS, router. |
| cloud-devops | cloud-devops | cd-s4 | level | Container concept needs prior knowledge; the correct option repeats the explanation, distractors trivial. | Add reference to apps, not hardware; mark as Class 9+. |
| cloud-devops | dcht-ccht | ht-s1 vs hn-s1 | wording | Near-duplicate parts-of-computer match items in the same set. | Remove one. |
| digital-business | various | mi-s1, mi-s3, mi-s4, rb-s2, rb-s3, ss-s1, ss-s3, sj-s2, sj-s4, ct-s2, ct-s4, sj-s1 | subject | Only ec-s1, ec-s2, ec-s3 (3 of 15) test digital business. 12 are employability / soft skills / programming / cyber safety. 8 are identical to the employability set. | Replace with e-commerce, digital payments, UPI, online safety, social media marketing. |
| digital-business | pgdecom | ec-s2 | ambiguous | Pay before delivery is not universal: cash on delivery is common in India so "Pay" and "Wait for delivery" can be swapped. | Say "prepaid order". |
| digital-business | pgdecom | ec-s1 | level | Too easy: only one plausible option. | Add a real scenario. |
| digital-business | ai-mock-interview | mi-s3 | ambiguous | Middle order (strength, achievement) is arbitrary. | Make it MCQ. |
| digital-business | resume-building | rb-s3 | ambiguous | Education is normally placed higher for students; explanation puts "background" last, conflicting with fresher conventions. | Accept either, or ask "Which goes at the very top?". |
| digital-business | software-job-readiness | sj-s1 | subject | Loop question is programming. | Replace with a digital business item. |
| employability | ai-mock-interview | mi-s1, mi-s3 | wording | Same as in digital-business; mi-s1 has silly distractors ("Say nothing until asked three times") and is too easy. | Rewrite with realistic distractors. |
| employability | resume-building | rb-s3 | ambiguous | See digital-business: order is conventional, Education usually earlier. | As above. |
| employability | software-job-readiness | sj-s4 | subject | Database table/row/column is not employability; duplicate of digital-business set. | Replace. |
| employability | software-job-readiness | sj-s2 | wording | "Maths-style problem" is vague; fine otherwise. | "a word problem". |
| employability | software-job-readiness | sj-s3 | subject | Percentage arithmetic is maths/aptitude; acceptable but trivial for Class 8+. | Move to aptitude or add harder. |
| employability | pgdctt | ct-s1, ct-s3 | level | Teacher-training scenarios (explaining a folder to juniors, hook/demonstration lesson structure) are not a fair task for a Class 6-12 student; "hook" is jargon. | Replace with presentation or teamwork questions. |
| employability | soft-skills | ss-s4 | wording | Uses "his"; gendered. | Use "their part". |
| employability | pgdctt | ct-s4 | subject | AI homework question duplicates gai-s4 idea and belongs to AI/safe use. | Move or replace. |
| employability | resume / interview | mi-s2, rb-s1 | level | Job-interview/resume topics are far from a Class 6-8 student. | Use school-friendly versions: class presentation, project report. |

Counts: wording=19, ambiguous=15, level=16, error=5, subject=14; total rows 69
