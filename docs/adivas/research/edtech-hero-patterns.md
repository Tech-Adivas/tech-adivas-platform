# Edtech hero patterns: reference research for the ADIVAS homepage

Reference only. Everything below is paraphrased interaction and information design. Nothing here is to be copied (text, imagery, layout, brand). No other company's claims may appear as ours.

Method: automated fetch of public homepages on 2026-10-14 using a summarising fetcher (not a browser). It reads page text, so it misses animation, scroll behaviour, and anything rendered client-side. Treat observations as first-screen text-level only.

## Verification status

| Platform | Status |
|---|---|
| Coursera | Fetched OK |
| Codecademy | Fetched OK |
| DataCamp | Fetched OK |
| Scaler | Fetched OK |
| upGrad | Fetched OK |
| Udacity | Fetched OK |
| edX | Fetched OK |
| Brilliant | Fetched, but the result described a "personal tutor for math and coding", a learner vs parent/teacher split and an accreditation badge. That reads more like Khan Academy than Brilliant. UNVERIFIED attribution; use only as a generic "split entry by audience" pattern. |
| Khan Academy | Fetch returned empty. NOT VERIFIED. |
| Duolingo | Fetch returned empty. NOT VERIFIED. |
| freeCodeCamp | Fetch returned empty. NOT VERIFIED. |
| Course / learning-path sub-pages | Not opened. |

Remarks on Khan, Duolingo and freeCodeCamp below are from general prior knowledge only (short daily goals and streaks, a try-a-lesson-before-signup flow, free-and-open curriculum with progress). They must be re-checked in a real browser before anyone cites them.

## 1. What each first screen does (verified platforms)

- **Coursera**: Promise is AI learning from named industry partners. Acts: one primary explore button, free join, shortcut links to popular and trending courses and categories. Also asks the visitor's intent (start, switch, grow, explore) and routes by it. Proof: a partner logo wall, a self-reported outcome percentage, short learner quotes. Audiences: individuals, businesses, universities, governments in the header; role paths.
- **Codecademy**: Promise is in-demand tech skills for career growth, with rotating hero imagery. Acts: sign up with a social account straight away; a "not sure what to learn" quiz is placed lower. Proof: employer logos, learner stories with portraits, a vague "millions of users" claim. Audiences: individuals, career changers, teams, live-instruction seekers.
- **DataCamp**: Leads with business upskilling, then individual courses. Acts: demo request, browse top courses, free signup, AI tutor, open a course to see level and hours. Proof: usage counts, a review-site link, named instructors, company testimonials, a survey-based statistic. Audiences: businesses, industries, switchers, students and teachers.
- **Scaler**: Promise is a long-horizon AI-era engineering career. Acts: callback, brochure download, a "find the path for your role" filter by program format. Proof: ratings with review counts, curriculum-author claims, partner logos, a placement report link. Audiences: role-specific program cards listing what you build and the role it leads to.
- **upGrad**: Promise is India-wide upskilling for any next step. Acts: a search bar in the hero, category chips, view program, download syllabus, offline-centre links, support-line promise. Proof: university partner names, headline learner and satisfaction numbers, faculty profiles, testimonials. Audiences: professionals, leaders, students, offline learners, researchers.
- **Udacity**: Promise is learn, lead, transform. Acts: an individuals / businesses toggle at the very top, a "most popular" program card, a credit-for-experience calculator below the fold. Proof: learner counts, a survey-based goal figure, partner logos, named testimonials, a feature comparison versus alternatives. Audiences: the toggle.
- **edX**: Promise is job-relevant credentials from universities, with a discount banner leading. Acts: browse top courses by subject, open cards, free signup. Proof: institution logos on every card, scale statistics, testimonials (including an accessibility one). Audiences: upskillers, degree seekers, executives, organisations.

## 2. Comparison table of patterns

| Pattern | Seen at (verified) | Time to first action | Proof style | Honesty/legal exposure for a small school |
|---|---|---|---|---|
| Intent question that routes content | Coursera | 1 click | Logos and numbers | Low if answers map to real courses |
| Goal/role quiz (below fold) | Codecademy | 3-5 clicks | Learner stories | Low |
| Role-path filter | Scaler, Coursera | 1-2 clicks | Ratings | Fine, but ratings must not be copied |
| Search in hero | upGrad | Typing | Partner names | Low |
| Category chips | upGrad, Coursera, edX | 1 click | Partners | Low |
| Audience toggle | Udacity, DataCamp | 1 click | Mixed | Low |
| Course card with level and hours | DataCamp, Scaler | Scan | Named instructors | Low, if hours are real |
| Instant signup | Codecademy, Coursera, DataCamp | 1 click | Logos | Collects data early |
| AI tutor entry | DataCamp | 1 click | None | Needs real AI behaviour |
| Callback or brochure | Scaler, upGrad | Form | Placement report | Form is a lead capture |
| Credit/exemption calculator | Udacity | Few inputs | None | Not applicable to ADIVAS |
| Comparison table versus others | Udacity | Scroll | Self-assessed | Risky for ADIVAS |
| Stats, ratings, logos, quotes | All | Passive | Self-reported | ADIVAS must not use any without own, verifiable data |

Observation: the common weakness is passive numbers. Interactions that let the visitor do something real are rarer than proof walls, which is where ADIVAS can differ without needing numbers.

## 3. Interaction ideas for a non-transit-map hero

Common honesty rules for all: use only data in the course catalogue, syllabus files and Future Lab demos; no counts of learners, ratings, reviews, placement, salary or accreditation claims; no fees anywhere in the hero (route to enquiry); label every demo "sample" if output is canned.

1. **Try a Python line.** Visitor edits a one-line Python snippet and sees output. Data: existing Future Lab Python demo. Honest: it is a real runner or pre-checked answers, labelled. Risks: needs a sandbox or in-browser runtime (heavy, Pyodide ~MBs, lazy-load); keyboard and screen-reader support for the editor; a static fallback is needed.
2. **Pathway finder as the hero.** Three tap questions (background, goal, weekly time) yield a short list of real courses. Data: existing path finder and course list. Honest: show "matches" with reasons, never "best for you". Risk: radio-group semantics, focus management; keep client-side and tiny.
3. **Course search with live suggestions.** Type a skill or tool, get matching ADIVAS courses with duration and hours. Data: syllabus import (51 courses). Honest: only listed courses. Risk: combobox ARIA, debounce; small index inlined.
4. **Data table poke.** Visitor sorts or filters a small sample dataset and sees a chart change. Data: Future Lab data demo. Honest: dataset marked as sample. Risk: chart needs a text/table alternative; avoid heavy charting libraries.
5. **Automation builder.** Drag or click three blocks (trigger, step, action) and watch a simulated run. Data: workflow automation demo. Honest: marked simulated. Risk: drag-and-drop is hard to make accessible, so offer click-to-add; animation must respect reduced motion.
6. **Prompt check.** Paste or pick a prompt and see a rubric-based critique (clarity, context, format). Data: AI prompt check demo. Honest: say how it scores; no claim of model accuracy. Risk: if it calls a live model, cost, abuse limits and latency; prefer rule-based client scoring in the hero.
7. **Build your week.** Pick a course and slide a hours-per-week control; the page shows how many weeks the stated total hours would take. Data: course hours and duration. Honest: plain arithmetic, shows the formula, not a promise. Risk: slider labelling; text output must be announced politely.
8. **Project peek.** Visitor picks a course and sees its real capstone or project brief outline from the syllabus. Data: syllabus project entries. Honest: only listed projects; no "student work" unless it exists. Risk: low; images need alt text.
9. **Syllabus unfolder.** An "open a week" accordion for a featured course (topics, labs, outputs). Data: syllabus. Honest: matches the file. Risk: accordion semantics; trivial performance.
10. **Skill self-check mini quiz.** Three real beginner questions in a chosen topic, with an immediate explanation and a suggested starting course. Data: existing quiz or question bank (admin questions). Honest: label as a short self-check, not an assessment or placement test. Risk: timers and colour-only feedback should be avoided; content must be reviewed.
11. **Day-in-the-class timeline.** Visitor steps through a typical session structure (concept, lab, review) for a chosen course, using real session format. Data: schedule and format fields. Honest: only if the format is documented. Risk: medium; stepper semantics.
12. **Role-to-skills map.** Pick a job role title and see which ADIVAS courses cover which listed skills (a checklist, not a diagram). Data: taxonomy and syllabus tags. Honest: say "skills covered", never "job-ready" or "placement". Risk: low; keep as a list for accessibility.
13. **Compare two courses.** Pick two, see duration, hours, level, projects side by side. Data: catalogue. Honest: facts only; no fee row. Risk: table semantics on mobile; use stacked layout.
14. **Ask-a-counsellor card.** Short form (name, goal, preferred time) that routes to the existing lead capture. Data: lead form. Honest: states response is a human conversation, no fee quoted, no invented response time. Risk: privacy notice, consent, spam protection.
15. **Learner-goal card builder.** Visitor writes a goal in a sentence and picks a course; the page generates a shareable plan card (course, hours, weekly time). Data: catalogue. Honest: generated from inputs only. Risk: canvas export needs alt text; keep share optional.
16. **Live-class presence (only if real).** A "next scheduled session" line from the real batch calendar. Data: batches table. Honest: show only real upcoming dates; hide if none. Risk: stale data; server rendering with revalidation.

Not recommended: streak counters or "X people learning now" (would be invented without real data), rating or review widgets, comparison with competitors, accreditation badges, salary or placement figures.

## 4. Top 3 recommendations

1. **Pathway finder as the hero (idea 2), with a "try it" Future Lab card beside it (idea 1 or 6).** Reason: it matches the strongest verified patterns (intent routing at Coursera, role filter at Scaler) but outputs real ADIVAS courses; it uses assets that already exist; it needs no statistics. Lightest build and the most accessible.
2. **Search with suggestions and course facts (idea 3, plus idea 13 as the next step).** Reason: search in the hero is proven for catalogue-heavy providers (upGrad), serves visitors who already know what they want, and shows duration and hours honestly. Fits the 51-course import.
3. **Prompt check or Python line demo as the "show, do not tell" element (ideas 6 and 1).** Reason: the only thing a first-time visitor can do in seconds that none of the verified competitors' first screens offer; it demonstrates teaching quality with no claims. Gate the heavy runtime behind a click and ship a static fallback.

Suggested composition: one headline promise from real catalogue facts, the pathway finder as the main control, one live demo card, a plain "talk to a counsellor" link. No fees, ratings, counts or placement language.

## 5. Cross-cutting accessibility and performance

- Every control must work by keyboard, with visible focus, labelled inputs, and live-region announcements for results.
- Respect prefers-reduced-motion; no auto-rotating hero content (a rotating hero is a known pattern in the research but harms attention and accessibility).
- Never colour-only feedback; text equivalents for charts and diagrams.
- Keep the first screen server-rendered with the headline and finder visible; lazy-load runtimes (Python, charts) on interaction; budget the hero JS small.
- Everything must degrade to a plain list of courses with links if scripts fail.

## 6. Not verified

- Khan Academy, Duolingo, freeCodeCamp: fetch empty.
- Brilliant: attribution of the fetched content in doubt.
- No platform's interactive behaviour (animations, quiz flow, placement tests, streak mechanics) was observed, only static text.
- Statistics quoted by platforms were not checked and are not endorsed.
- No course or learning-path sub-pages were opened.
