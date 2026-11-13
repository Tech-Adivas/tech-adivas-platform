# 62. Forward Deployed AI Engineering: course proposal (draft 0.1)

**Status:** draft for academic review. Not published. No fee approved. Course id `forward-deployed-ai-engineering`, content file `content/courses/forward-deployed-ai-engineering.json`, database row from migration `092`.

## What it is
A 12-week, 120-hour programme (10 hours a week: 4 theory, 6 lab) for final-year students and working engineers who can write short Python programs. It teaches the whole path a field engineer follows for a client: scope the problem, build a validated model-backed service, ground answers in the client's documents, add bounded agents with human approval, evaluate with evidence, attack and observe the system, then package, deploy and hand it over.

It was written for ADIVAS from the field-engineer role itself. A third-party page was read only to see which topics such a course usually covers; the structure, hours, labs, projects, lessons and questions are original, and the weekly plans are organised around the client workflow rather than around a list of tools.

## Shape
| Module | Weeks | Focus |
|---|---|---|
| M1 Field engineering foundations | 1-2 | Discovery, scoping brief and baseline; Git, Python project, data validation, HTTP, secrets |
| M2 Model-backed services | 3-4 | Structured output, prompts as versioned code, FastAPI, tests without a real model, controlled failure |
| M3 Grounded answers from client data | 5-6 | Embeddings, chunking, hybrid search, recall measurement, quoted answers, refusal, role filters |
| M4 Tools, agents and long-running work | 7-8 | Tool calling, step limits, approval and idempotency, batch jobs, rate limits, resumable runs |
| M5 Trust: evaluation, security, observability | 9-10 | Golden sets and metrics, prompt-injection testing, privacy, logs, traces, alerts |
| M6 Ship, hand over and present | 11-12 | Containers, pipeline with an evaluation gate, deployment, rollback, runbook, handover, viva |

Assessment: weekly labs 30%, knowledge checks 10%, evaluation and security assignment 20%, capstone 40%; pass at 60% overall with practical evidence every week, 50% on the capstone and 75% attendance. Institute certificate only.

Contents of the draft: 8 outcomes, 12 weekly plans, 2 projects (a service-desk triage assistant, and a deployed document-grounded capstone), 6 sample lessons with diagrams (English and Tamil labels), 24 questions (12 college, 12 professional; four question types; five with diagrams) and a syllabus block for the gated syllabus page.

## Decisions for you
1. **Fee.** None approved. The fee seed carries a proposed internal figure of 14,900 (about 124 an hour, against 12,900 for Applied Generative AI with Python at the same hours) that is used only when a fresh environment is initialised. On the live database the course has no fee row, so a fee must be proposed and approved through the fee workflow.
2. **Who teaches it.** The labs assume a trainer who has built and deployed a small model-backed service. A named trainer should rehearse every lab first.
3. **Level and entry check.** It needs the observed Python diagnostic. Completing Applied Generative AI with Python helps but is not required.
4. **Cloud usage.** Weeks 11 and 12 use a small cloud machine or container service on a free or low-cost tier from any one provider. Decide whether ADIVAS provides an account or learners use their own.

## Material that must be prepared before the first batch
The labs refer to supplied data that does not exist yet. All of it is fictional and must contain no real customer data:
- 300 service tickets with deliberate faults (week 2) and 40 labelled tickets (week 3).
- A 2,000-row complaints file in English and Tanglish with a warranty table (week 8 and project 1).
- Thirty pages of a fictional service manual, including a scanned-style PDF and two pages marked internal, with 30 questions whose correct page is known (weeks 5 and 6).
- A 60-item golden set (40 supplied, 20 written by learners) and a 15-case attack set including a page with hidden instructions (weeks 9, 10 and the capstone).
- A fictional interview transcript and sample records for the scoping lab (week 1).

## Review checklist
- Academic reviewer confirms hours, prerequisites and the weekly plans.
- A second reviewer confirms every lab can be completed on free or low-cost tiers and lists any that cannot.
- Tool names and versions are not pinned in the content; recheck them at each review.
- The remaining lessons and the full question bank (the draft has 6 lessons and 24 questions) are to be extended before publication.
