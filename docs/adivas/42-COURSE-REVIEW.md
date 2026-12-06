# Programme review, sources and assessment mapping (2026-10-18)

Companion files:
- `42-course-matrix.csv`: one row per catalogue programme (68), derived only from the data files. Blank means unknown, never guessed.
- `42-sources.md`: primary sources checked on 2026-10-18, each marked VERIFIED or UNVERIFIED, with the recommendation it supports.
- `44-CURRICULUM-PROPOSALS.md`: proposed academic changes (none approved).

## 1. How the counts were derived

| Figure | Value | Source |
|---|---|---|
| Programmes in the catalogue | **68** | `courses` exported by `lib/taxonomy.ts` (54 existing records in `lib/catalogue.ts` plus 14 proposed AI programmes in `lib/proposed-ai-courses.ts`). Earlier reviews quoting 62 or 55 are historical. There is no active/inactive flag; every record has `classificationStatus: 'proposed'`. |
| Content files | 69 | `content/courses/*.json`; one (`complete-beginner-complete-beginner-office-programme`) is not in the catalogue and fails validation as an orphan. |
| Content status | 69 of 69 `draft` | `status` field; allowed values draft / under_review / approved. Nothing is approved. |
| Assessment items | 3,014 | 1,366 inside course files (`questions[]`) and 1,648 in `content/question-banks/` (4 banks). |
| Subjects | programming 19, ai-data 18, fundamentals 9, cad-design 6, accounting 5, employability 5, hardware-security 3, cloud-devops 2, digital-business 1 | `subject` field |

Every programme has prerequisites, at least one Portfolio Project brief, and (for AI programmes) responsible-AI content in its file. The matrix priorities (P1 23, P2 14, P3 31) come from a mechanical rule: all courses carry "not approved" as a gap, so priority mainly reflects keyword-flagged items and missing syllabus blocks.

## 2. Findings by classification

| Area | Working | Defective (fixed in this change) | Missing | Awaiting content or decision |
|---|---|---|---|---|
| Discovery | Catalogue filters in the URL; course pages server-rendered | Three overlapping "find a path" tools on the homepage; finder promised a study-time question it did not ask; finder enquiry lost the recommendations; Back/Forward did not restore catalogue filters | Audience filter; learner-goal layer; flagship routes | Mode and batch filters need delivery data per course |
| Assessment mapping | Course-level mapping: every flagged Python/SQL/Tally/Photoshop item sits in a diploma whose own syllabus covers that topic (checked) | AI & Data challenge borrowed programming questions (the "full-stack question in Generative AI" path); 28 school-level items in 7 AI courses repeat the college wording | Item-level learning objective, rubric, approval status and version in course files | Academic approval of any item; triage of 399 Tally items duplicated into the business-accounting bank and bank items BACCT-2026-0065..0070 (SQL joins) |
| Enquiries | Lead form: validation, consent, duplicate merge, honeypot, rate limit, auto-assignment, SLA reminders | Fee requests labelled "enquiry" in emails; "Book a demo/counselling" implied a confirmed booking; school contact form created no counsellor lead | Centre-visit request; preferred callback time; landing page on the lead | Opening hours; scheduling flow (appointments are requests, not bookings) |
| Proof and claims | Certificate verification wording; Skill Passport privacy; placement figures hidden until verified | Placements page claimed one-to-one resume review, human interview feedback, help for every enrolled learner and an employer-verifiable passport, none of which is built | Trainer profiles, centre photos, student work, testimonials | All of these need genuine, consented content |
| Analytics | Do Not Track / GPC respected; no personal data | Database allowed only two event names | Goal, finder start, recommendation, route, challenge, enquiry start, phone/WhatsApp/visit click events | Baseline period before any improvement claim |
| SEO | Canonicals, robots, noindex for private areas, Course and Breadcrumb data | Phone number hard-coded in four places | Routes, goals, certificates and AI pathways in the sitemap | Opening hours and map coordinates for local business data |

## 3. Assessment-mapping corrections made

1. **AI & Data challenge no longer borrows other subjects** (`lib/challenge.ts`, `related['ai-data'] = []`). The AI & Data pool has 52 to 56 distinct questions per level and 15 or more diagram questions, enough for a 15-question challenge. Test: `tests/learner-journeys.test.mjs` checks every served item is from an AI & Data programme.
2. **Quarantine list** (`lib/quarantine.ts`): 28 school-level items in `ai-productivity`, `ai-workflow-automation`, `ai-for-teachers`, `ai-content-design`, `ai-business-data-analysis`, `rag-quality-evaluation`, `ai-security-reliability` repeat the college wording and are not written for school learners. They are held back from the public challenge and the course-page skill trial. Nothing is deleted; the items and any past attempts stay. To release an item, remove its line after a rewrite.
3. **Not changed, with reasons:** the keyword audit flagged 63 items; on checking each course's own syllabus, the diploma items (PGDCA/HDCA Python, SQL and GST; DIT Python and SQL; PGDOM GST and vouchers; DOM Photoshop) are in scope. They are not mismapped.

## 4. Item fields: what exists today

| Field | Course-file items | Bank items |
|---|---|---|
| Stable id | yes | yes (`course:bankId`) |
| Course id | implied by file | yes |
| Module/topic | `week`, `skill` | `moduleRef`, `week`, `skill` |
| Learning objective | **missing** | **missing** (importer writes empty) |
| Level, difficulty, type | yes | yes |
| Answer or rubric | answer on MCQ-type items; **no rubric** | answer; **no rubric** |
| Explanation | yes (English and Tamil) | yes |
| Approval status | course-level only | `reviewStatus` (pending trainer or academic review) |
| Version | course-level only | **missing** |

Bank items reach learners only after import as drafts and two-person approval in the studio. Public samples (challenge, course-page trial, homepage "Try it") still use course-file items, all of which are drafts: that is disclosed on the pages and needs an academic decision (see handover).
