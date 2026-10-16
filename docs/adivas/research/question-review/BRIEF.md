# Question relevance review: brief for reviewers

Goal: every practice question in a course file (`content/courses/<id>.json`, array `questions`) must test something that course actually teaches, according to its OWN weekly plan and syllabus, and each course must have enough questions at every level to feed its quizzes and the Skill Challenge of its subject area.

## What to read first
- `lib/course-content.ts` (the Question and QText types and `validateCourse`; follow every rule it enforces for questions: ids unique in the course, tier school/college/professional, type mcq/multi/sequence/match, `answer` conventions, difficulty 1-3, marks, `week` 1..number of weeks, `skill`, diagrams, Tamil).
- For each course in your list: its `oneLineOutcome`, `modules`, `weeks` (title, theory topics, lab, deliverable), `syllabus.modules[].units`, `tools`, and the existing `questions`.
- `lib/challenge.ts` (how the Skill Challenge draws questions: per subject and tier, questions with `scope: 'course'` are left out).

## Judge every existing question
For each question decide:
- **Relevant**: it tests a topic the course's weekly plan or syllabus teaches. Keep it. Make sure `week` is the week where that topic is taught (fix it if not) and `skill` names the skill.
- **Fixable**: relevant topic but wording, level or week is off. Fix it in place.
- **Unrelated**: tests something this course does not teach (another subject, another course's content, a generic computing fact with no link to the plan). Do not leave it. If another course in the repository teaches that topic and the question is good, MOVE it: add it to that course's `questions` with a new unique id in that course's id style (keep its tier, type and content) and remove it here. Otherwise REWRITE it in place (same id, same tier) as a question about a topic from this course's plan.
- **Course-only**: relevant to this course but too specific or advanced for the general Skill Challenge of the course's subject (for example a C pointer question in a diploma that sits in "Computer Fundamentals & Digital Literacy", or a statutory detail of one programme). Keep it and add `"scope": "course"` to the question. The Skill Challenge of a subject should only draw general questions that a learner of that subject area at that level could reasonably answer.

## Make sure the bank is sufficient
Every course must end with at least 8 questions per tier (school, college, professional) spread across its modules/weeks (write new ones where short; courses that already have many, such as tally-prime-gst, pgdecom, cloud-devops, adse and the combined programmes, only need the review). At least half of each tier's questions must NOT be `scope: 'course'` when the course is one of the first courses of its subject (the Skill Challenge needs general questions). Mix the four types.

Writing rules for new or rewritten questions: original wording; factually correct as of 2026; exactly one defensible correct answer (mcq); no other option also defensible; the correct option must not be the longest in more than about a third of the mcq (vary option length and position; plausible distractors); sequence questions have one unambiguous order; numeric questions are computed carefully with the working in `explain`; every question has a useful `explain` and a `skill`; school-tier questions (Classes 6-12, difficulty 1, plain language, everyday examples) need natural Tamil in `ta` (Tamil script, same structure; technical terms may stay in English letters); college (difficulty 2) and professional (difficulty 2-3, workplace-realistic) mirror English in `ta` as the validator and `mirrorEnglishForNonSchool` describe. No diagrams unless you copy an existing diagram pattern exactly. Never claim a question is from an official exam.

## Files and checks
- Edit only the `questions` arrays of the course files you were given (and, when you move a question, the receiving course's `questions` array; tell the other reviewers' courses apart: only move into a course that is NOT in another reviewer's list unless the user lists it, otherwise rewrite instead). Keep JSON formatting identical (2-space indent, trailing newline, same key order).
- Work in your own scratch folder `/private/tmp/work-qreview-<group>/` (back up originals first).
- Write one short report per course to `docs/adivas/research/question-review/<course-id>.md`: a table of every original question id with verdict (relevant / fixed / moved / rewritten / course-only) and a one-line reason, then the list of new ids and the final counts per tier.
- Run from the repository root: `pnpm run validate-content` (no failure for your courses) and `node --test tests/challenge.test.mjs`. Do NOT run `node scripts/curriculum/apply.mjs`.
- Final message: per course, counts of relevant / fixed / moved / rewritten / course-only / new questions, final counts per tier, and anything you could not verify (for example facts you were unsure of, Tamil needing a native review).
