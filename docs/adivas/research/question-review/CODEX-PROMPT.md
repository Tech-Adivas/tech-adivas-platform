You are working in the repository at /Users/Achappan/dev/adivas-lms (the ADIVAS School of Future Technologies learning site, Next.js 16 / TypeScript, content in JSON). Do not deploy, do not run any gcloud command, do not commit to git, and do not touch anything outside the files named below.

# Goal
Finish the relevance review of the practice questions (the Skill Challenge, quizzes and the "Try the questions" practice on course pages) for these 12 courses, whose question edits were applied earlier but never reviewed or reported:

computer-basics, office-office-skills-word-excel-powerpoint, complete-beginner-complete-beginner-office-programme, dmo, doa-coa, dca, dom, dit, pgdca-hdca, pgdom-mdom, generative-ai, ai-machine-learning

Each course's questions live in `content/courses/<course-id>.json`, in the array `questions`. A question must test something that course actually teaches according to its OWN weekly plan (`weeks[].title` and `weeks[].theory`) and syllabus (`syllabus.modules[].units`, `modules`). Some courses are PROTECTED (computer-basics, tally-prime-gst, business-accounting, data-analytics-power-bi): edit only their `questions` array, never anything else.

# Read first
1. `docs/adivas/research/question-review/BRIEF.md` (the full reviewing brief: verdict types, writing rules, minimums, report format). Follow it exactly.
2. `lib/course-content.ts`: the `Question` and `QText` types and `validateCourse` (every rule a question must satisfy: unique ids, tier school/college/professional, type mcq/multi/sequence/match, `answer` conventions, difficulty 1-3, marks, `week` between 1 and the number of weeks, `skill`, diagrams, Tamil).
3. `lib/challenge.ts`: how the Skill Challenge draws questions. Per subject area and level; questions with `"scope": "course"` are left out of the general challenge; at school level questions from courses whose programType is "diploma" or "advanced-diploma" are never used.
4. For each course, generate its review sheet: `node scripts/question-sheet.mjs <course-id>` (also saved under `docs/adivas/research/question-review/sheets/`). It lists the weekly plan, every question with week, level, skill and correct answer, and automatic warnings.

# What to do for each of the 12 courses
For EVERY existing question decide one verdict:
- **relevant**: tests a topic the weekly plan teaches. Keep it. Make sure `week` is the week that teaches that topic (fix it if not) and `skill` names the skill.
- **fixed**: topic is relevant but wording, level, options or week is wrong. Fix in place.
- **rewritten**: unrelated to this course (another subject, another course's content, a generic fact not in the plan). Rewrite it IN PLACE (same `id`, same `tier`) as a question about a topic from this course's plan. Do not move questions between courses.
- **course-only**: relevant to this course but too specific or advanced for the general Skill Challenge of its subject area (for example a Tally-style screen detail, a framework API, a programme-specific rule, deep Excel/DAX/VBA). Keep it and add `"scope": "course"`.

Make sure each course ends with at least 8 questions in EACH tier (school, college, professional), spread across its modules/weeks. Write new questions where short, using new unique ids in the course's existing id style (look at the current ids). For these courses at least half of each tier's questions must NOT be `scope: "course"` because they feed the general Skill Challenge of "Computer Basics & Digital Confidence" (computer-basics, office, complete-beginner, dmo, doa-coa, dca, dom, dit, pgdca-hdca, pgdom-mdom) and of "Artificial Intelligence & Data Science" (generative-ai, ai-machine-learning). Keep these general questions strongly about digital literacy and office work: hardware and everyday use, Windows and files, internet and search, email and cloud storage, Word, Excel basics, PowerPoint, digital payments awareness, phishing and cyber safety, backups, responsible AI use, basic troubleshooting. Programming, database design and networking depth belong in `scope: "course"` for the diplomas.

# Writing rules for any new or rewritten question
- Original wording; factually correct as of 2026; exactly one defensible correct answer for mcq and no other option also defensible.
- The correct option must not be the longest in more than about one third of the mcq of a course; vary option length and the position of the correct option; distractors plausible, not silly.
- Sequence questions have exactly one defensible order. Numeric questions are computed carefully and the working is shown in `explain`.
- Every question has a useful `explain` and a `skill` (a short task phrase).
- Level rules: school = difficulty 1, Classes 6-12, plain language, everyday examples, and natural TAMIL in the `ta` block (same structure as `en`, Tamil script; technical terms may stay in English letters). College = difficulty 2, practical. Professional = difficulty 2 or 3, workplace-realistic. For college and professional questions the `ta` block is a copy of the English (see `mirrorEnglishForNonSchool` in `lib/course-content.ts`); copy an existing non-school question to see the shape.
- Mix all four types (mcq, multi, sequence, match). Do not add diagrams unless you copy an existing diagram pattern exactly (kinds: flow, table, layers, compare, cycle, hub).
- Never claim a question comes from an official exam, never state fees, never invent statistics. Do not copy questions from websites or books.

# Editing rules
- Edit only the `questions` arrays of the 12 course files. Keep the JSON formatting identical (2-space indent, trailing newline, same key order); read the file with a JSON parser and write it back with `JSON.stringify(data, null, 2) + '\n'` (non-ASCII kept as is, i.e. no \u escapes).
- Make a backup of each file in a scratch folder before editing. Do NOT run `node scripts/curriculum/apply.mjs` (it regenerates course files).
- Do not change ids of existing questions, course structure, hours, weeks, or any other field.

# Deliverables
1. The 12 course files updated.
2. One report per course at `docs/adivas/research/question-review/<course-id>.md`: a table of every ORIGINAL question id with its verdict (relevant / fixed / rewritten / course-only) and a one-line reason, then the list of new ids and the final counts per tier (and how many are course-only).
3. Update `docs/adivas/research/question-review/SUMMARY.md` by running `node scripts/question-sheet.mjs all` is NOT needed for it; instead adjust the "Per-question report" column for these courses to "yes".

# Checks to run from the repository root (all must pass)
- `pnpm run validate-content` (no FAIL line for any course)
- `pnpm run test` (all tests pass; there are about 487)
- `node scripts/challenge-audit.mjs` (ends with "no structural problems"; every subject and level shows size 15, about 5 diagrams, and a low "topped-up" percentage; for the two subjects above, topped-up should stay low)
- Count the share of mcq where the correct option is the longest, per course, with a small node script, and keep it at or below about one third.

# Final message
For each course: counts of relevant / fixed / rewritten / course-only / new questions and the final counts per tier; the audit numbers for the two subject areas; and an honest list of anything you could not verify (facts you were unsure of, and the Tamil, which needs a native-speaker review). Do not claim the questions are bug-free or officially approved.
