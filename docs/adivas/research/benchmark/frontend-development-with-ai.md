# Benchmark: Frontend Development with AI (frontend-development-with-ai, ADV26-039)

- Date: 2026-10-14
- Method: read the ADIVAS plan (content/curriculum-2026/frontend-development-with-ai.json, briefs/frontend-development-with-ai.json, STYLE.md, the Core Java benchmark as a format example), then opened public pages with a text-only fetcher (WebFetch) and ran web searches. No browser was used.
- Limits: a text-only fetcher cannot run scripts, so some pages returned empty shells (freeCodeCamp), 404s (FutureSkills Prime front-end pathway) or 403/TLS errors (naukri/Coding Ninjas, NIELIT PDF); the NQR qualification PDF came back as unreadable compressed text. Facts marked "(search snippet)" came from a search summary, not a page I opened, and must be re-checked. Course-hour totals marked "my sum" are my own addition of per-course estimates, not a figure the provider states. All wording is paraphrased. No fees or prices are included.

## 1. ADIVAS programme as planned

144 hours over 12 weeks, 12 hours a week (4.8 theory, 7.2 lab), Intermediate level in the published listing, though the plan starts from no programming. Six modules: M1 semantic HTML and accessibility (20.2 h); M2 CSS layout and responsive UI (25.9 h); M3 JavaScript and browser fundamentals with fetch (25.9 h); M4 React (Angular orientation only) and API integration (25.9 h); M5 automated UI tests and AI code checking (23 h); M6 accessibility and performance audit, deployment, safe release, capstone (23.1 h). Framework weights: labs 25%, knowledge checks 20%, assignments 25%, capstone 30%.

## 2. Reference programmes (only what each page states)

| # | Provider and programme | URL opened | Duration | Hours per week | Total hours | Level | Main topics | Assessment / project |
|---|---|---|---|---|---|---|---|---|
| R1 | Meta on Coursera: Front-End Developer Professional Certificate (9 courses) | https://www.coursera.org/professional-certificates/meta-front-end-developer | 7 months (FAQ also says about 4 months at 10 h/week) | 6 (page); 10 (FAQ) | Not stated; course estimates 19+48+16+29+30+26+21+27+11 = 227 (my sum) | Beginner | Intro to front end, JavaScript, version control, HTML and CSS in depth, React basics, advanced React, UX/UI design principles, capstone, interview preparation | A project at the end of each course; capstone front-end application |
| R2 | University of Michigan on Coursera: Web Design for Everybody (5 courses) | https://www.coursera.org/specializations/web-design | 2 months (page); FAQ says most learners take about 7 | 10 | Not stated; 12+17+10+11+28 = 78 (my sum) | Beginner | HTML5, CSS3, JavaScript interactivity, responsive design, capstone | Capstone: wireframes for a site or portfolio, then implementation; other assessment not described |
| R3 | IBM on Coursera: Full-Stack JavaScript Developer Professional Certificate (12 courses; front end is part of it) | https://www.coursera.org/professional-certificates/ibm-full-stack-javascript-developer | 4 months (FAQ: 4 to 6) | 10 | Not stated; 191 (my sum of 12 courses); front-end-relevant courses (intro, HTML/CSS/JS, Git, JS essentials, React, capstone) about 97 (my sum) | Beginner | Software engineering intro, HTML/CSS/JS, Git, React, Node, DevOps, containers, microservices, databases | Labs and applied projects (portfolio site, React front end, deployed multi-tier app); capstone full-stack app |
| R4 | MDN Web Docs: Learn web development curriculum (Core and Extension modules) | https://developer.mozilla.org/en-US/docs/Learn_web_development | Not stated | Not stated | Not stated | Beginner to "comfortable", not expert | Core: HTML, CSS (including flexbox, grid, responsive), JavaScript (DOM, network requests, JSON, debugging), React-focused frameworks, accessibility (HTML, CSS/JS, ARIA, mobile), design for developers, version control. Extensions: async JavaScript, web forms, client-side tools and deployment, web performance, testing | "Test your skills" exercises per topic and larger "challenges" |
| R5 | Google web.dev: Learn (12 self-study courses) | https://web.dev/learn | Not stated | Not stated | Not stated | Not stated | HTML, CSS, JavaScript, accessibility, forms, images, responsive design, performance, privacy, testing, PWA, a separate AI course for web developers (build AI features; modules include responsible AI and evaluation-driven development) | A quiz at the end of the AI course for a badge (page opened: https://web.dev/learn/ai); none stated elsewhere |
| R6 | The Odin Project: Full Stack JavaScript path (front-end part) | https://www.theodinproject.com/paths/full-stack-javascript | Not stated | Not stated | Not stated | Not stated | Course list: Intermediate HTML/CSS (20 lessons, 2 projects), JavaScript (29 lessons, 12 projects), Advanced HTML/CSS (15, 1), React (22, 3), then databases, Node, getting hired | Project per course; page lists no accessibility, testing or Git detail |
| R7 | NIELIT centres (India): short web courses | Not opened (TLS error on the PDF) | Search snippet only: 6-week front-end internship, HTML5, CSS, JavaScript and a mini project; a Patna full-stack internship of 60 hours (18 h HTML/CSS/JS basics, 5 h React intro); a 30-hour self-paced front-end certificate | Not stated | See duration | Class 10 level for the 30-hour course (snippet) | HTML, CSS, JavaScript; React only as a short introduction | Mini project (snippet) |

Opened but not usable as a programme: freeCodeCamp learn page (empty shell); Johns Hopkins "HTML, CSS and JavaScript for Web Developers" single course (https://www.coursera.org/learn/html-css-javascript-for-web-developers, 4 hours, HTML5 only); react.dev/learn (https://react.dev/learn: components, JSX, styles, data, conditions, lists, events, state, hooks, sharing state; no time estimates, and the page says nothing about effects, testing or accessibility). I used react.dev as a topic check only. An Indian institute with a stated syllabus and hours could not be opened; only NIELIT (snippet) and a NIIT-on-Coursera specialization (search snippet: about 3 months at 10 h/week, HTML5, CSS3, Bootstrap, JavaScript) turned up.

## 3. Standards and market

Standards
- W3C WCAG 2.2: W3C Recommendation dated 12 December 2024 (page opened: https://www.w3.org/TR/WCAG22/). Four principles (perceivable, operable, understandable, robust), levels A, AA, AAA. New in 2.2 and relevant to a front-end course: Focus Not Obscured (Minimum, AA), Dragging Movements (AA), Target Size (Minimum, AA), Consistent Help (A), Redundant Entry (A), Accessible Authentication (Minimum, AA). It removes 4.1.1 Parsing. The WAI overview page (https://www.w3.org/WAI/standards-guidelines/wcag/, last updated 17 September 2026 per the page) says WCAG 2.2 is the latest version and WCAG 3 is an early draft, so 2.2 is the right target to teach today.
- Core Web Vitals (https://web.dev/articles/vitals, article last updated 31 October 2024): three metrics, Largest Contentful Paint (loading), Interaction to Next Paint (interactivity) and Cumulative Layout Shift (stability), assessed at the 75th percentile of page loads. The thresholds on that page are 2.5 s, 200 ms and 0.1 for "good". ADIVAS currently says only "Core Web Vitals idea"; the plan can name the three metrics (the numbers themselves are not put in the plan, they can be read live from the page).
- India sector skill packs: a search surfaced NASSCOM Web Developer qualification files at NSQF level 4 (v4.0, 2025), a Web Technologies short-term file at level 4.5 (approved February 2024, code SSC Q8407) and a Foundation of Web Development module at level 4.5 with an estimated 45 hours (all search snippet only; an older pack listed level 5, so sources disagree). The v4.0 PDF was fetched but was unreadable compressed text, so its hours, outcomes and assessment are unverified. They indicate that Indian skill bodies treat web development as short-term level 4 to 4.5 training, below the 144-hour ADIVAS scope; I do not rely on those numbers.

Skills demand (dated)
- Stack Overflow Developer Survey 2025, technology page (https://survey.stackoverflow.co/2025/technology): among all respondents, JavaScript 66%, HTML/CSS 61.9%, TypeScript 43.6%, React 44.7%, Next.js 20.8%, Angular 18.2%, Vue.js 17.6%. Among people learning to code: JavaScript 62.8%, HTML/CSS 66.6%, TypeScript 31.9%, React 43.5%, Angular 9.5%. The language question had 31,771 respondents. Read-across: React is the most used web framework in this survey and Angular is far lower among learners, which supports React-first and Angular as orientation. TypeScript is used by more than four in ten respondents, which supports a short introduction.
- Not found: a dated India-specific hiring figure for front-end roles from a reputable body in this session. No such number is given here.

## 4. Comparison

| Dimension | ADIVAS plan | References |
|---|---|---|
| Total hours | 144 | 78 (R2, my sum), about 97 front-end hours inside a 191 h full-stack (R3, my sum), 227 (R1, my sum); R4 to R6 not stated; NIELIT short courses 30 to 60 h (snippet). ADIVAS sits above Michigan, below Meta, and carries more testing and release practice than either. |
| Duration | 12 weeks | 2 to 7 months (R2), 4 to 6 months (R3), 4 to 7 months (R1). ADIVAS is faster in calendar time. |
| Hours per week | 12 | 10 (R2, R3, R1 FAQ) or 6 (R1 page). ADIVAS is the heaviest weekly load. |
| Topics | Semantic HTML and accessibility, CSS layout and responsive, JavaScript with fetch, React, tests, AI checking, audit and deploy | Same core in R1, R2, R4, R6. Extras elsewhere: UX/UI design (R1), advanced React such as context and routing (R1, R6), forms in depth, images, privacy, PWA (R4, R5), TypeScript (survey figure in section 3), backend and cloud (R3, not front-end). |
| Assessment | 25% labs, 20% checks, 25% assignments, 30% capstone; viva; Git and README; live URL | Per-course projects and one capstone (R1, R2, R3, R4 challenges). ADIVAS's trainer viva, pull request history and audit report are not described by the references. |

Topics ADIVAS covers that the references do not state: checked use of AI assistants with a review checklist and privacy limits (only web.dev's separate AI course touches evaluation, and it is about building AI features); mocked-fetch component testing as a graded unit; a safe-release sequence with preview deploy, tag and rollback; a keyboard and screen-reader pass with a written audit.

Topics the references cover that ADIVAS misses or under-covers
- Design basics for developers (R1 UX/UI course, R2 wireframes, R4 "design for developers"): wireframing and visual hierarchy are thin in the current plan.
- Shared state beyond lifting state up: context, and routing (R1 advanced React, R6 React course; routing is only an extension in the plan).
- TypeScript reading skills (survey: 43.6% of respondents).
- Named Core Web Vitals (LCP, INP, CLS) and WCAG 2.2's new criteria (target size, focus not obscured, accessible authentication); the plan says only "Core Web Vitals idea" and "WCAG 2.2 principles".
- A browser-level end-to-end check (R4 testing extension covers automated testing broadly) and automated accessibility checks in tests.
- Web forms in depth, image formats and privacy (R4, R5); ADIVAS covers forms and image sizes at a basic level and has no privacy-of-users unit beyond AI privacy.

Outdated or at risk for 2026 and near future
- Teaching only an accessibility audit at the end (week 11) is late; the references (R4) treat accessibility as a core thread. The plan already starts it in week 1, so keep that and add the 2.2 criteria earlier.
- Leaving AI-written tests unaddressed: AI assistants now write tests as well as code, and the verification skill is to check that a test fails when behaviour breaks.
- Angular orientation takes time for little evidence of use among learners (9.5% in the survey).
- FID-era performance advice would be dated; the plan avoids it. Naming a Vite, Vitest or React version should still be avoided (I did not confirm current versions).

## 5. Recommendation

- Hours: keep 144 (confidence medium to high). It sits between the references' beginner front-end sequences (78 h to about 97 h) and the long Meta programme (227 h); the extra time over Michigan pays for testing, accessibility auditing, release and AI checking, which the 78-hour reference does not teach. Shortening would drop the lab and audit practice that carries the 30% capstone. Lengthening is not supported: the topics found missing are small and fit inside existing hours by tightening repeated practice.
- Calendar: 12 weeks at 12 hours a week is reasonable for college students and professionals and shorter than every Coursera reference, which use 6 to 10 hours a week over 2 to 7 months. For school learners (Class 9 to 12) 12 hours a week is heavy; this is the main risk. Keep 12 weeks as the standard pace but warn that it is demanding, and run the weekend or school pace on a longer calendar.
- Pace options (my arithmetic on the 144 hours): standard 12 weeks at 12 h; intensive about 6 weeks at 24 h (only for full-time college or professional batches; I would not run it for beginners because JavaScript and React need absorption time); weekend at about 12 h per weekend (two sessions of about 6 h) gives 12 weeks, or about 8 h per weekend gives 18 weeks, which is gentler for school learners and working adults.
- Add inside existing hours: wireframing and a spacing and type scale (weeks 3 and 7); context for shared state (week 8); reading TypeScript annotations (week 9, replacing part of the Angular orientation time); role-based queries as an accessibility check and AI-written tests checked by breaking the code (week 10); LCP, INP and CLS by name and WCAG 2.2 target size, focus not obscured and accessible authentication (weeks 2 and 11); a trainer-led browser-level end-to-end demonstration and a smoke test on the deployed URL (week 12).
- Move: WCAG 2.2 additions earlier (week 2 and week 6 forms) instead of only in the week 11 audit.
- Drop or shrink: Angular orientation to a short mapping; shorten repeated array and layout exercises.
- Do not add: backend, databases, DevOps or containers (R3 teaches them; they belong to the full-stack courses); full Angular; advanced routing as graded work.
- Confidence: medium. Only about six programme pages opened, hours are mostly my sums of provider estimates, no Indian institute with a readable syllabus and hours was opened, and the skill-pack documents were unreadable.

## 6. Unverified

- NASSCOM Web Developer qualification file contents, notional hours and assessment (PDF unreadable); NSQF levels and codes (search snippet; sources disagree).
- NIELIT course details (search snippet; the PDF raised a TLS error); NIIT specialization hours (snippet).
- Coding Ninjas / Naukri Code360 front-end course (403), Clarusway and Geegstack (search snippet only).
- freeCodeCamp and The Odin Project hours, duration and topics beyond the lesson counts (not on the pages the fetcher returned).
- Any India-specific front-end hiring statistic.
- Current versions of React, Vite and Vitest, and current Node LTS; not checked.
- Provider durations differ between page header and FAQ (Meta, Michigan, IBM); totals are my sums.
- Whether Core Web Vitals thresholds are unchanged after the article's last update of 31 October 2024.
