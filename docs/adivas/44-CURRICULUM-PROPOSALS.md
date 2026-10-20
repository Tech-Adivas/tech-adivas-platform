# 44 — Curriculum proposals for academic review

**Status: PROPOSALS ONLY. Nothing in this document is approved or implemented.** No course file in `content/courses/` has been changed by it. Every course is still `status: "draft"` (under academic review). Each item below needs a decision from the academic team before anyone edits course content.

Prepared 2026-10-18 from the course JSON files, `docs/adivas/42-course-matrix.csv` (68 courses), `lib/quarantine.ts`, `lib/flagship-routes.ts` and the sources in `docs/adivas/42-sources.md`. Sources are cited only where 42-sources.md marks them VERIFIED; anything else is marked *unverified*.

**How to read each item**

- **Category:** Essential correction (wrong, unsafe or misleading as it stands) / Recommended modernisation (current practice the course should reflect) / Optional specialisation (worth offering, not required) / Out of scope for this level (deliberately not added).
- **Observed gap:** something we saw in a named file and field, for example `generative-ai.json prerequisites`. Where the evidence is a keyword search across the whole JSON file, it says so. A keyword search shows a word is absent; it does not prove the topic is untaught.
- **Suggested enhancement:** our proposal. It is not a finding.

**Feasibility checks before any expansion.** Before approving an item that adds content, the approver confirms:

1. **Trainer capability:** a named trainer can teach and assess it. We make no claims about current trainer qualifications.
2. **Lab constraints:** machines, operating system (Power BI Desktop is Windows-only, per `data-analytics-power-bi.json tools`), network, and lab hours.
3. **Software licences:** Power BI Service, AutoCAD, TallyPrime and Microsoft Excel versions with XLOOKUP. Each needs a licence check, and each should have a free or local alternative where possible.
4. **Cloud/API costs:** model APIs, cloud accounts and per-learner spending caps.
5. **Learner hours:** a course grows only by moving content out or by an approved change to its hours. Children's and basic courses stay proportional. They do not get the advanced syllabus.

---

## 1. Purpose, status and how to approve

**Purpose.** Give the academic team a short list of concrete, checkable changes that bring courses to a consistent standard. It is not a rewrite of the catalogue.

**Who approves.** The academic head (or nominee) approves each proposal. For subject-specific items, the lead trainer for that subject also signs. Approval is recorded per proposal as: proposal number, decision (approve / approve with changes / reject / defer), approver name, date, and the course ids affected.

**What "approved for delivery" changes.** Approving a proposal only authorises an edit to the course JSON. A course moves from `draft` to approved for delivery only when all of these are true:
- its modules, projects and assessment blueprint have been reviewed;
- the feasibility checks above are signed off;
- its question items are approved at item level (section 8).

Until then, public pages keep the draft or under-review wording. No fees, dates, accreditation or outcome claims are added as part of approval.

**Scheduled review.** Review time-sensitive items (GST rules, TallyPrime release, PL-300 skills measured, NIST AI RMF revision, OWASP lists, AutoCAD version) every six months, and whenever a source in 42-sources.md changes. Each review re-checks the source access date.

---

## 2. Standard learning architecture template

Every course follows the same stages. Not every stage needs a separate week; short courses can merge stages.

| Stage | Purpose | Minimum for basic or children's courses |
|---|---|---|
| Orientation | Goals, tools, safety and conduct rules | 1 short session |
| Diagnostic | Check prerequisites; place or support the learner | Informal, observed task |
| Foundations | Core concepts | Yes |
| Guided practice | Trainer-led labs with known answers | Yes |
| Independent practice | Learner works alone; homework | Light |
| Competency checkpoints | Pass/fail checks with a stated number or behaviour | Simple "can do" checklist |
| Integrated practical | A combined task across modules | Optional |
| Portfolio Project | Realistic problem, documented evidence | Small, guided showcase |
| Feedback and improvement | Rubric feedback and one resubmission | Yes |
| Progression guidance | Next course or route (`lib/flagship-routes.ts`) | Where relevant |

**Module fields (proposed standard).** Each module records: **objective**, **prerequisites** (module-level), **teaching/practice time** (theory and practical hours), **activity**, **assessment method**, **evidence** (what is kept) and **completion criteria**. Today, modules have `objective, weeks, hours, theory, practical`. Activities, evidence and checkpoints live in the `weeks` array (`lab`, `deliverable`, `checkpoint`). Module-level prerequisites and assessment method are not recorded as fields.

**Filled example: `data-analytics-power-bi.json`, module M1 plus weeks 1–2** (real data from the file):

| Field | Value |
|---|---|
| Objective | "Understand what analytics is for, define measurable KPIs, and judge whether data is good enough to trust." (modules[M1].objective) |
| Prerequisites | Course-level: basic computer knowledge, basic Excel (enter data, simple SUM), percentages and averages. *Proposed:* module-level prerequisite = "none beyond course entry". |
| Teaching/practice time | M1: 6 hours (3 theory, 3 practical), week 1 |
| Activity | Lab: audit a retail dataset and define six KPIs (weeks[1].lab) |
| Assessment method | *Proposed:* trainer-checked lab against the checkpoint, plus the auto-marked module quiz (learning only, per assessmentBlueprint.weeklyFormat) |
| Evidence | DA-L01 audit sheet: data-quality issue log and six defined KPIs (weeks[1].deliverable) |
| Completion criteria | The audit "finds every deliberate problem counted in the lab (14 duplicate rows is one of them)" (weeks[1].checkpoint) |

Later stages in the same course already fit the template:
- **Competency checkpoints:** numeric checkpoints, for example "Total Sales equals ₹90,39,981.35… Total Orders equals 2,967" (week 7).
- **Portfolio Project:** Multi-Branch Business Intelligence Dashboard (`projects`).
- **Final assessment:** practical examination and viva (week 12).

What is missing: an explicit diagnostic in week 1, and a "feedback and improvement" step (a resubmission rule).

---

## 3. AI programmes mapped to three goals

| Goal | Course ids |
|---|---|
| **Use AI** (literacy and productivity) | ai-explorers-kids, ai-creative-coding-teens, ai-productivity, ai-for-teachers, ai-content-design, ai-for-managers, ai-for-finance, ai-for-sales-marketing, ai-for-hr, ai-business-data-analysis, ai-mock-interview |
| **Build AI applications** | generative-ai, rag-quality-evaluation, ai-workflow-automation, ai-agents-builder, python-full-stack-genai, ai-machine-learning, data-science |
| **Operate and lead AI systems** | ai-security-reliability, ai-for-managers (governance part) |

Matrix observation: 14 of these courses show "no syllabus block" in `42-course-matrix.csv gaps`. These include ai-productivity, ai-workflow-automation, ai-agents-builder and ai-security-reliability.

### A. AI literacy
- **Observed gap:** a keyword search of `ai-explorers-kids.json` found no mention of age limits or parental consent for AI tools. Google states that under-13 access to Gemini is through parent-enabled Family Link (42-sources §12, verified via search summary only). The OpenAI age terms are *unverified*.
- **Essential correction:** children's courses use trainer-operated or offline demonstrations unless parental consent and the provider's age rules are confirmed per tool.
- **Out of scope for this level:** APIs, prompt-injection testing and model training in kids/teens courses.

### B. Applied GenAI
- **Observed:** `generative-ai.json prerequisites` already require an observed Python diagnostic, and its modules include "Evaluation, privacy and prompt-injection safety" (39 "injection" mentions; OWASP mentioned).
- **Recommended modernisation:** map labs explicitly to OWASP LLM Top 10 2025 items LLM01 Prompt Injection, LLM05 Improper Output Handling, LLM07 System Prompt Leakage and LLM10 Unbounded Consumption (42-sources §5, verified). Use the 2025 names; do not use "Insecure Output Handling".
- **Recommended:** add one NIST AI 600-1 (GenAI Profile, 26 Jul 2024) risk-mapping exercise. Note that NIST says the AI RMF is being revised (time-sensitive; 42-sources §6).

### C. AI app development
- **Observed:** `python-full-stack-genai.json` mentions OWASP (5), testing tools (30) and injection (30).
- **Suggested enhancement:** teach the tool_use / tool_result loop and client vs server tools, and use `strict: true` for schema-conformant tool calls (Anthropic tool-use docs, 42-sources §7, verified).
- **Optional specialisation:** a provider-neutral comparison. Provider RAG and evaluation docs are *unverified*.
- **Feasibility:** per-learner API spending caps and approved accounts.

### D. Agents and automation
- **Observed:** `ai-agents-builder.json modules` include "Human approval and safety" and "Evaluation, reliability and cost".
- **Recommended:** each agent lab records the tool permission list and an approval step. Assess against LLM06 Excessive Agency, and against LLM10 for spend and loop limits.
- **Observed:** `ai-workflow-automation` has no syllabus block (matrix).
- **Essential correction:** write that syllabus block before delivery.

### E. ML and MLOps
- **Observed:** `data-science.json` mentions leakage 72 times. `ai-machine-learning.json modules` include "Measured ML model portfolio project".
- **Recommended:** a required leakage check in both courses: split before preprocessing, never fit on test data, use `Pipeline` (scikit-learn 1.9.1 Common pitfalls, 42-sources §11, verified).
- **Recommended:** a "non-ML baseline first" rule (Rules of ML Rule #1) and a training/serving skew check (Rule #37).
- **Optional specialisation:** cloud MLOps. The Google Cloud MLOps source is *unverified*; do not cite it.

---

## 4. Responsible AI made assessable

| Topic | School (children/teens) | College | Professional | Assessment | Evidence |
|---|---|---|---|---|---|
| AI can be wrong | Spot-the-mistake game with printed AI answers | Fact-check 5 AI claims against a source | Verification log on a work task | Checklist / rubric | Marked worksheet or log |
| Privacy and confidential data | "What not to share" sorting cards | Redact a sample document before prompting | Data-handling rule for own role | Observed task | Redacted file, rule sheet |
| Bias and fairness | Compare pictures/answers, discuss who is missing | Test one prompt across groups and report | Fairness review of a workflow output | Short written reflection, rubric | Reflection, review note |
| Human approval | Ask a grown-up before using a new app | Mark which steps need human sign-off | Approval points in a workflow (LLM06) | Diagram check | Annotated workflow |
| Security (injection) | Out of scope | Demonstrate one indirect injection in a sandbox (LLM01) | Mitigation test and regression case | Practical, rubric | Test log |
| Attribution and honesty | Say when AI helped | Disclosure statement on submissions | Disclosure in client deliverables | Presence check | Disclosure text |

**Responsible AI learning badge (internal).** Award it only when both of these are met:
- **Coverage:** every row applicable to the learner's level is taught in the course. The course JSON must map each row to a module.
- **Assessment:** the learner has passed each applicable assessment, with evidence stored.

It is an internal progress indicator. It is not an external credential, certification or accreditation, and public pages must say so. A course flagged `responsible_ai = y` in the matrix does not qualify automatically.

---

## 5. Data analytics pathway

Courses covered: advanced-excel-power-bi, data-analytics-power-bi, ai-business-data-analysis and data-science.

| Check | advanced-excel-power-bi | data-analytics-power-bi | ai-business-data-analysis | data-science |
|---|---|---|---|---|
| PL-300 domains weighted (Prepare / Model / Visualize-Analyze 25–30% each; Manage-Secure 15–20%) | Not mapped | Covered in weeks 5–11 incl. storage modes, star schema, CALCULATE, time intelligence, RLS; weighting not stated | n/a | n/a |
| Power Query as refreshable ETL (merge/append/group/pivot/unpivot, M) | Yes (34 mentions) | Yes (weeks 5–6) | No mention (keyword search) | n/a |
| PostgreSQL window functions and CTEs | No mention | "Subqueries and common table expressions", "Introductory window functions" (week 4) | No mention | Yes (5) |
| pandas | n/a | n/a | No mention | Yes (49) |

Sources (all verified): PL-300 skills measured as of 20 Apr 2026 (42-sources §1); Power Query (§2); PostgreSQL 18 window functions and WITH queries (§3); pandas 3.0.6 (§4).

**Proposals**
- **Recommended:** label each data-analytics-power-bi week with its PL-300 domain, and check the time split against the published weights. Do not claim exam readiness or certification outcomes.
- **Recommended:** add to data-analytics-power-bi the PL-300 items not seen by keyword search: calculation groups, visual calculations, Copilot report features and sensitivity labels. Confirm with the trainer first.
- **Essential correction:** **one primary BI tool per pathway (Power BI).** Other tools may appear only as comparison.
- **Recommended:** accessible report design. Power BI commits to WCAG 2.1 and EN 301 549, not 2.2 (42-sources §13), so do not claim WCAG 2.2 for Power BI reports.
- **Feasibility:** Power BI Service licence. The course already states "every service lab has a local alternative"; keep that.
- **Observed gap:** `ai-business-data-analysis` has no syllabus block (matrix). **Essential correction:** write one, and keep it at intermediate level (no pandas requirement).

**Portfolio Project requirements (all four courses).** Each project must include:
1. Business question
2. Data provenance (source, licence or synthetic, date)
3. Cleaning and validation log with row counts
4. Analysis
5. Dashboard or notebook
6. One-page executive summary
7. Recommendation
8. Limitations

**Forecasting baseline rule.** Any forecast must first report a naive baseline (last value or seasonal naive). It must show error against that baseline on held-out periods, and claim improvement only if it beats the baseline. This follows Rules of ML Rule #1 (42-sources §11).

---

## 6. Software development pathways

Courses covered: python-foundation-programming-foundation-with-python, frontend-development-with-ai, python-full-stack-genai, mern-full-stack, java-full-stack-ai, core-java-foundation, advanced-java-backend-development, core-advanced-java-combined-programme, c-c-foundation, advanced-c-c and c-c-foundation-advanced-combined-programme.

Observations from keyword searches across each whole file:

| Course | Git | WCAG | OWASP | Test tooling | Notes |
|---|---|---|---|---|---|
| python-foundation… | 47 | 0 | 0 | 0 | Beginner; fine |
| frontend-development-with-ai | 13 | 10 | 0 | 0 | No testing or security mention |
| python-full-stack-genai | 28 | 0 | 5 | 30 | No WCAG mention |
| mern-full-stack | 15 | 7 | 1 | 4 | |
| java-full-stack-ai | 29 | 0 | 2 | 11 | No WCAG mention |
| c-c-foundation | 28 | 0 | 0 | 0 | Fine for level |

**Proposals**
- **Recommended:** introduce Git in the first two weeks of every programming course, using Pro Git chapters 1–3 and 6 (42-sources §9). Beginners use only commit, branch and push.
- **Recommended:** add WCAG 2.2 (42-sources §8) checks to the frontend work in python-full-stack-genai and java-full-stack-ai: keyboard use, contrast, labels and focus.
- **Recommended modernisation:** **one frontend and one backend stack per route.** For example: MERN = React + Express; Java = one frontend + Spring. No "choose any framework" wording was found in the course files (checked 2026-10-18); this is a rule to keep, not a correction. The trainer confirms the stack.
- **Recommended:** cite OWASP Top 10:2025, not 2021 (42-sources §5). The 2025 *category list is unverified*, so courses should not quote category names until a reviewer reads the list.
- **Recommended:** add a basic testing module to frontend-development-with-ai. Testing and deployment are required in all full-stack courses.

**Advanced Portfolio Project evidence (full-stack and Java/MERN).** The submission includes:
- repository with meaningful history;
- README with setup;
- automated tests and a test report;
- an accessibility check (WCAG 2.2 sample);
- a security checklist against OWASP 2025;
- deployed URL or recorded demo;
- architecture note, limitations, and a viva.

**Beginner projects stay proportional.** Python foundation and C/C++ foundation: a small working program with tests where taught, a README, and a demo. No deployment or security audit.

---

## 7. Other areas

**Accounting** (tally-prime-gst, business-accounting, das, doas)
- **Observed gap:** a keyword search of `tally-prime-gst.json` found "TallyPrime" with no release number. Tally help says TallyPrime 7.2 is live (42-sources §10; release verified, features *unverified*).
- **Recommended:** teach on the current release, and record the version and access date in the course.
- **Recommended (time-sensitive):** a GST e-invoice note. A 6-digit HSN is mandatory where AATO is above Rs 5 crore (Notification 78/2020). The date for blocking 4-digit HSN is "to be intimated" (NIC e-Invoice portal, verified). The e-invoice threshold and the 30-day reporting rule are *unverified* and must not be taught as fact until checked.
- **Essential correction:** every GST lesson and handout carries "For learning only; not professional tax or legal advice. Rules change; check the current CBIC/GST notice."
- **Feasibility:** TallyPrime licence (educational or rental) per lab seat.

**CAD** (autocad, 2d-3d-design, dcad)
- **Observed:** `autocad.json` names "AutoCAD 2025".
- **Recommended:** confirm the installed lab version, and state that the skills transfer across releases.
- **Feasibility:** AutoCAD licence (an educational licence is for learning only). Keep a free 2D alternative noted for home practice.
- **Out of scope:** BIM/Revit in these courses.

**Computer basics** (computer-basics)
- **Recommended:** keep it practical: files, typing, safe browsing, UPI/OTP scam awareness. No new advanced content.
- Add a simple "can do" checklist as competency evidence.

**Cloud** (cloud-devops, linux-administration)
- **Recommended:** labs run on local VMs or containers first. Cloud labs need per-learner budget caps and teardown checklists.
- **Feasibility:** cloud account costs and free-tier limits are *unverified*; finance must check them.

**Security** (cyber-security)
- **Observed:** it mentions OWASP 19 times.
- **Essential correction:** every offensive-technique lab runs only in an authorised, isolated lab (intentionally vulnerable targets on a closed network). Learners sign a written scope and conduct agreement. No scanning of real systems. Cite the OWASP 2025 edition.

**Career skills** (resume-building, soft-skills-career-development, software-job-readiness-interview-training, ai-mock-interview)
- **Recommended:** evidence = a final resume, a mock interview recording with rubric feedback, and an improvement plan.
- **Essential correction:** no placement or salary claims.

---

## 8. Question-bank and assessment alignment

**Required item fields (proposed):** stable id, course id, module/topic, learning objective, level (school/college/professional), difficulty, type, answer or rubric, explanation, approval status, version.

| Field | Course JSON `questions` today | Question banks (`content/question-banks`) today |
|---|---|---|
| Stable id, course, type, answer, explanation | Present | Present |
| Module/topic, level, difficulty | Partly present | Partly present |
| Learning objective | Missing | Missing |
| Rubric (for open items) | Missing | Missing |
| Item-level approval status | Missing | Partly present |
| Version | Missing | Missing |

**Proposals**
1. **Essential correction:** rewrite the **28 quarantined school-tier items**. These are school-1 to school-4 in each of 7 courses: ai-productivity, ai-workflow-automation, ai-for-teachers, ai-content-design, ai-business-data-analysis, rag-quality-evaluation and ai-security-reliability. They repeat the college wording (`lib/quarantine.ts`). For rag-quality-evaluation and ai-security-reliability, the reviewer should first decide whether a school tier is appropriate at all. If it is not, remove the tier instead of rewriting the items (out of scope for this level).
2. **Essential correction:** remove or tag the **399 TallyPrime GST items duplicated into the business-accounting bank**. Each item should exist once, in a shared bank referenced by both courses, so that edits and statistics do not diverge.
3. **Review:** treat business-accounting bank items **BACCT-2026-0065 to BACCT-2026-0070** (SQL) as off-objective candidates. Either map them to a stated business-accounting objective or move them to a data course.
4. **Process for public samples.** An item can appear on public pages (Skill Challenge, course-page trial) only when it meets all of these:
   - it has an objective, level and explanation;
   - it is approved by a subject reviewer other than its author;
   - it is not in `lib/quarantine.ts`;
   - its version is recorded.

   Any change creates a new version that needs re-approval.

---

## 9. Top 15 proposals (prioritised)

| # | Proposal | Course ids | Category | Effort | Dependency | Evidence / source |
|---|---|---|---|---|---|---|
| 1 | Rewrite or remove 28 quarantined school items | 7 AI courses (§8) | Essential | M | AI trainer | lib/quarantine.ts |
| 2 | Add a "not professional advice" note and time-sensitive GST caveat | tally-prime-gst, business-accounting, das, doas | Essential | S | Accounts trainer | 42-sources §10 |
| 3 | Children's AI: parental consent and provider age rules | ai-explorers-kids, ai-creative-coding-teens | Essential | S | Academic head | 42-sources §12 (Gemini via search summary only; OpenAI unverified) |
| 4 | Authorised isolated labs and scope agreement | cyber-security, ai-security-reliability | Essential | S | Lab network | ai-security-reliability prerequisites ("authorised sandbox only") |
| 5 | Write missing syllabus blocks | 14 AI courses incl. ai-workflow-automation, ai-business-data-analysis | Essential | L | Trainers | 42-course-matrix.csv gaps |
| 6 | De-duplicate 399 TPGST items | business-accounting, tally-prime-gst | Essential | S | Bank tooling | Bank audit |
| 7 | Add required item fields (objective, rubric, version, approval) | All | Essential | L | Reviewer time | §8 |
| 8 | One primary BI tool; map weeks to PL-300 domains | data-analytics-power-bi, advanced-excel-power-bi | Recommended | M | Power BI licence check | 42-sources §1, §2 |
| 9 | Map GenAI labs to OWASP LLM Top 10 2025 | generative-ai, python-full-stack-genai, ai-agents-builder | Recommended | M | AI trainer, API budget | 42-sources §5 |
| 10 | Leakage check, Pipeline use and non-ML baseline | data-science, ai-machine-learning | Recommended | S | DS trainer | 42-sources §11 |
| 11 | One frontend + one backend stack per route | mern-full-stack, java-full-stack-ai, python-full-stack-genai | Essential | S | Trainers | flagship-routes.ts |
| 12 | WCAG 2.2 checks in full-stack frontends | python-full-stack-genai, java-full-stack-ai | Recommended | S | Trainer | 42-sources §8 |
| 13 | Standard module fields and the diagnostic/resubmission stages | All (start with flagship courses) | Recommended | L | Academic head | §2 |
| 14 | TallyPrime current release recorded | tally-prime-gst | Recommended | S | Licence | 42-sources §10 |
| 15 | Responsible AI badge rule and assessable table | All AI-data courses | Optional | M | Trainers | §4; NIST AI 600-1 (42-sources §6) |

*End of proposals. Record decisions per proposal number; do not edit course content until a proposal is approved.*
