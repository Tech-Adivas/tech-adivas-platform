# LMS research and the ADIVAS design (12 October 2026)

## What the leading platforms do (sources read for this change)

| Platform | Pattern worth learning from | Source |
|---|---|---|
| Open edX | Strict hierarchy: sections → subsections → units → components; release dates control visibility. Rigid, no branching. | [Open edX course outline](https://public.docs.edunext.co/en/latest/external/course_creators/authoring_courses/course-outline.html), [OLX building blocks](https://docs.openedx.org/en/ulmo/educators/olx/organizing-course/course-structure-overview.html) |
| Canvas | Modules give a linear flow; Mastery Paths branch learners by score on an earlier assignment. | [Canvas Mastery Paths](https://talk.confluence.boisestate.edu/wiki/spaces/LTS/pages/1889730561/Canvas+Mastery+Paths) |
| Moodle | Competency frameworks linked to courses and activities; personal learning plans. | [Moodle competencies](https://docs.moodle.org/404/en/Competencies) |
| Khan Academy | Four mastery levels per skill (Attempted, Familiar, Proficient, Mastered); mastery is re-tested on mixed questions. | [Khan Academy help](https://support.khanacademy.org/hc/bg/articles/5548760867853) |
| Duolingo | Spaced repetition and interleaved, varied practice (Settles & Meeder, ACL 2016). Production details are not public. | [ACL paper](https://preview.aclanthology.org/fix_video/P16-1174.pdf) |
| Coursera | Weekly modules with auto-graded quizzes and rubric-based peer review (secondary sources only; no official doc found). | [review](https://www.teachthought.com/education/coursera-the-good-the-bad-and-the-ugly/) |
| 1EdTech QTI 3.0 | Standard item types: choice, ordering, associate/match, gap-match, text entry, hotspot. Informs our question model so banks stay exportable. | [1EdTech QTI](https://www.1edtech.org/standards/qti/versions) |

Limits of this research: vendor pages were summarised by a search tool, not read end to end; the Coursera material is secondary. No IIT/NPTEL/NSDC syllabus has been read yet (still planned), so nothing here claims alignment with them.

## What ADIVAS does differently

1. **Skill Trail, not a topic list.** Every course is a trail of stations (modules) and weekly stops, each tied to numbered outcomes the validator checks are actually taught. (Moodle's competencies + Open edX structure, but visual and learner-facing.)
2. **One skill, three lenses.** The same skill is asked at School (Classes 6–12), College and Professional level, with everyday, course-style and workplace contexts. No LMS reviewed does audience-tiered question variants per skill.
3. **Confidence before checking.** Learners say "sure / not sure" before the answer is revealed; the summary flags confident-but-wrong (a misconception to fix) and unsure-but-right (needs practice). Calibration, not just score.
4. **Bilingual by construction.** Tamil is a validated field, not a translation afterthought: content fails the quality gate if a Tamil twin is missing.
5. **Diagram-first.** Every lesson has a structured diagram; three or more questions per course use one. Diagrams are semantic HTML (readable in Tamil/English, accessible, responsive), with alt text in both languages.
6. **Mastery ladder** (Explored → Practising → Proficient → Proven) borrowed from Khan Academy's levels but anchored to trainer-reviewed practical work and projects. Tracking it per learner is **not built yet**.

## Honest status

- Content is AI-assisted **draft v0.1**. Nothing is marked approved. Tamil needs native-speaker review; technical accuracy needs trainer review; weekly plans must be reconciled with the institute's approved syllabus when supplied.
- The practice lab is a public, ungraded demo (answers ship to the browser). Graded weekly papers remain a separate, server-held system. Importing reviewed questions into graded papers is a later step.
- Not built: per-learner mastery tracking, adaptive branching, spaced repetition scheduling, interactive code execution (needs sandboxing; do not run student code on app servers).
