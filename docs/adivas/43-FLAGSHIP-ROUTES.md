# Flagship learning routes: route-to-course mapping (2026-10-18)

Routes are **groupings of existing catalogue programmes**, not new programmes. Source of truth: `lib/flagship-routes.ts` (checked by `tests/learner-journeys.test.mjs`: every course id exists, has content, and lengths add up the published weeks and hours). Goal pages: `lib/audiences.ts`. Pages: `/school/routes`, `/school/routes/<id>`, `/school/for/<goal>`.

How each field is derived on the route page:

| Field the brief asks for | Where it comes from |
|---|---|
| Intended learner, starting knowledge, target capability, what it does NOT make you | Written per route in `lib/flagship-routes.ts`; each "why" line was checked against the course content file (keywords present in the syllabus) |
| Course sequence, required and optional modules | `steps` with role start / core / option |
| Duration and weekly effort | Sum of the published weeks and hours of the required steps (`routeCommitment`); options are extra |
| Practical work and Portfolio artifacts | First project of each course content file (`projects[0]`) |
| Assessment checkpoints | `assessmentBlueprint.practical` of each course |
| Delivery mode and language | Mode: confirmed by a counsellor per batch (not stored per course). Language: Tamil is claimed only where every course in the route has school-level questions with Tamil text (verified) |
| Certification | ADIVAS institute certificate, requirements as enforced in `lib/learning.ts` |
| Career-support scope | Per route; children's routes get no placement services (matches `lib/placement.ts`, which excludes school learners) |
| Batch availability | Live from the database (`openBatchesFor` in `lib/ops.ts`); "none scheduled" when there is none |
| Pricing | Never shown; the action is "Get fees, batch timings and a learning plan" (fees stay finance/super-admin only) |

## Mapping

| Route | For | Required steps (course id) | Optional | Length (required) | Weekly effort |
|---|---|---|---|---|---|
| [AI and Digital Explorer for Children](/school/routes/ai-digital-explorer-kids) | child | `ai-explorers-kids` | `computer-basics` | 8 weeks · 32 h | 4 h/week |
| [School AI and Coding Foundations](/school/routes/school-ai-coding) | child | `ai-creative-coding-teens` → `python-foundation-programming-foundation-with-python` | — | 20 weeks · 96 h | 4–6 h/week |
| [Software Development for College and Career Learners](/school/routes/software-development) | college, career, restart | `python-foundation-programming-foundation-with-python` → `frontend-development-with-ai` → `python-full-stack-genai` | `software-job-readiness-interview-training` | 44 weeks · 504 h | 6–13 h/week |
| [Data Analytics and Business Intelligence](/school/routes/data-analytics-bi) | college, career, upgrade, restart | `advanced-excel-power-bi` → `data-analytics-power-bi` | `ai-business-data-analysis` | 20 weeks · 186 h | 8–12 h/week |
| [Applied Generative AI and AI Development](/school/routes/applied-generative-ai) | college, career, upgrade | `generative-ai` → `rag-quality-evaluation` | `python-foundation-programming-foundation-with-python`, `ai-agents-builder`, `ai-security-reliability` | 16 weeks · 160 h | 8–12 h/week |
| [Workplace AI and Productivity](/school/routes/workplace-ai) | upgrade, restart, business | `ai-productivity` | `ai-for-managers`, `ai-for-finance`, `ai-for-hr`, `ai-for-sales-marketing`, `ai-for-teachers`, `ai-workflow-automation` | 8 weeks · 48 h | 6 h/week |
| [Tally, GST and Practical Accounting](/school/routes/tally-gst-accounting) | college, career, restart, business | `tally-prime-gst` → `business-accounting` | `advanced-excel-power-bi`, `ai-for-finance` | 26 weeks · 280 h | 10–13 h/week |
| [CAD and Digital Design](/school/routes/cad-digital-design) | college, career, restart | `autocad` → `2d-3d-design` | — | 20 weeks · 240 h | 12 h/week |

| Goal page | Audience level | Routes shown |
|---|---|---|
| [Learning for my child](/school/for/my-child) | school | AI and Digital Explorer for Children; School AI and Coding Foundations |
| [Skills alongside college](/school/for/college) | college | Software Development for College and Career Learners; Data Analytics and Business Intelligence; Applied Generative AI and AI Development; Tally, GST and Practical Accounting; CAD and Digital Design |
| [Preparing for a career](/school/for/career) | college | Software Development for College and Career Learners; Data Analytics and Business Intelligence; Applied Generative AI and AI Development; Tally, GST and Practical Accounting; CAD and Digital Design |
| [Upgrading at work](/school/for/work) | professional | Data Analytics and Business Intelligence; Applied Generative AI and AI Development; Workplace AI and Productivity |
| [Restarting my career](/school/for/restart) | professional | Software Development for College and Career Learners; Data Analytics and Business Intelligence; Workplace AI and Productivity; Tally, GST and Practical Accounting; CAD and Digital Design |
| [Digital skills for my business](/school/for/business) | professional | Workplace AI and Productivity; Tally, GST and Practical Accounting |

## Candidate routes from the brief: decisions

| Candidate | Decision |
|---|---|
| AI and Digital Explorer for Children | Built from `ai-explorers-kids` (+ optional `computer-basics`) |
| School AI and Coding Foundations | Built from `ai-creative-coding-teens` → `python-foundation…` |
| Software Development for College and Career Learners | Built on the Python stack only (`python-full-stack-genai`), to avoid mixing React/Angular/Node/Spring in one route. Java and MERN remain in the catalogue as alternatives a counsellor can suggest |
| Data Analytics and Business Intelligence | Built; Power BI is the single primary BI tool |
| Applied Generative AI and AI Development | Built; Python entry check is stated; agents and AI security are optional; `ai-machine-learning` and `data-science` deliberately left out (ML is a different goal) |
| Workplace AI and Productivity | Built; role courses are options, not a fixed sequence |
| Tally, GST and Practical Accounting | Built; "practice data, not professional advice" stated |
| CAD and Digital Design | Built from `autocad` → `2d-3d-design`; diplomas (`dcad`, `hdim`) left to counsellors |

## Needs confirmation before relying on it

- Delivery capacity per route (trainers, lab seats, licences for Power BI, AutoCAD, TallyPrime, AI API budget). The routes describe programmes; they do not confirm a batch will run.
- Every course outline is a draft under academic review; route pages say so.
