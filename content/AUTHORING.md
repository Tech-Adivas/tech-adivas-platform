# Authoring ADIVAS course content

Each course is one file: `content/courses/<catalogue-id>.json`. Reference example that passes the validator: `content/courses/computer-basics.json`. Types and every rule: `lib/course-content.ts`. Check your work with `npm run validate-content -- <id> [<id>…]` until it prints `ok`.

## Non-negotiable rules
- Original ADIVAS content. Do NOT copy any institution's syllabus, and never mention IIT/NPTEL/accreditation/AICTE approval, or promise jobs or placement. `careerOutcomes` say what a course "prepares you for".
- Use the catalogue record for the course (`lib/catalogue.ts`): the `weeks` count is fixed (write exactly that many weeks), and your weekly plans must fit the stated `hours` and the listed `topics`. Keep the title, scope and level realistic: do not add topics far outside the record, and do not mention outdated material (e.g. VAT-era GST, payroll/MIS add-ons).
- Status is always `"draft"`, version `"0.1"`. A human academic reviewer approves later.
- Weekly plans: concrete, practical and progressive (theory topics, a lab someone can actually do, homework, a deliverable, a checkpoint). Group weeks into 3–10 modules. No filler like "revision" repeated every week; vary activities.
- Tools must be real, current and appropriate (free/open-source alternatives where sensible). Check version claims you are unsure of; avoid version numbers you cannot stand behind.
- Where a course has a practical flavour (programming: code reading, debugging, test cases; accounting: invoices, ledgers, GST scenarios, reconciliation; CAD: dimensioned drawings; hardware/networking: diagrams, troubleshooting; AI/data: data interpretation, responsible-AI scenarios, evaluation; office: file/document/spreadsheet tasks), the assessment blueprint and questions MUST reflect it.

## Questions (≥12 per course; ≥4 for each tier)
- Tiers are the SAME skills at three levels of context: `school` (Classes 6–12: everyday analogies, no assumed prior knowledge; tests the idea, not the tool), `college` (course-style applied problems), `professional` (workplace scenarios, decisions, troubleshooting). For advanced courses the school tier still tests an accessible foundation concept (e.g. a cloud question can use a school library or a bank queue).
- Mix types: `mcq`, `multi`, `sequence`, `match` (≥3 types). Add `scenario` text where it helps. At least 3 questions carry a `diagram`.
- Each question: honest single best answer, no trick wording, plausible distractors, explanation that teaches, optional hint that does not give the answer away. Spread `week` across the course; `skill` names the specific skill tested.
- Tamil must be natural, simple spoken-written Tamil used in Tamil Nadu (not word-for-word machine translation). Technical terms may stay in English script where Tamil speakers normally use them (e.g. Python, SUM, router); everything else in Tamil. Every English field has a Tamil twin: q, scenario, options/items/pairs, explain, hint, and diagram labels/alt.
- Indian context where natural: ₹, GST, Madurai, UPI, school and college life, local shops.
- For `sequence`, list items in the correct order (the app shuffles them). For `match`, list pairs correctly paired; right-hand items must be unique.
- For code questions put the code in `scenario` or `q` as plain text with `\n` line breaks.

## Diagrams
Kinds: `flow` (3–8 steps), `layers` (2–7 top-down), `cycle` (3–6), `hub` (center + 3–8 spokes), `compare` (left/right, 2–6 items each), `table` (2–6 columns, 2–10 rows; cells are plain strings). Labels are `{en, ta}`; give `alt` text in both languages; use a diagram only when it explains something real (architecture, workflow, network, ledger, lifecycle). Lessons need a diagram; ≥3 questions need one.

## Lessons (≥2 sample lessons per course)
Pick the two most important concepts. Each has: plain explanation (80+ chars), numbered steps, real-world scenario, a worked problem with a solution, common mistakes, practice exercises, and a diagram.

## Projects
1–2 per course with problem, tasks, sample input, expected output, rubric (weights sum to 100) and an extension.
