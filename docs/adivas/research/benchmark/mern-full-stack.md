# Benchmark: MERN Full Stack (ADV26-038), for the 2026 hours, duration and syllabus decision

- **Date:** 2026-10-14
- **Method:** The ADIVAS plan was read from `content/curriculum-2026/mern-full-stack.json` and its brief. Reference pages were opened with a text-only fetcher (no browser, no scripts run, no logins). Figures below are only what the opened page stated; anything else is "not stated" or listed under section 5. Wording is paraphrased. No fees are recorded.
- **Limits:** Provider pages are marketing pages and sometimes contradict themselves (noted where seen). Some pages were truncated by the fetcher. Statistics are quoted only where a page was actually opened. Totals marked "(computed)" are my own arithmetic from stated figures, not provider claims.

## 1. ADIVAS plan (as read)

- 264 hours, 20 weeks, 13.2 hours a week, Intermediate; school, college and professional audiences.
- Modules (hours): M1 JavaScript and async 37; M2 React 47.5; M3 Node/Express 47.5; M4 MongoDB/Mongoose 47.5; M5 auth, testing, Docker/CI 42.2; M6 capstone 42.3. Roughly 40% theory, 60% lab per module.
- Weighting: weekly labs 25%, knowledge 20%, assignments 25%, capstone 30%; pass 70% suggested.
- Capstone: a deployed book-swap MERN app with login, at least sixteen automated tests, a GitHub Actions run, a security checklist, a Lighthouse pass, a README and a viva.
- Plan notes itself flag weeks 14 to 17 (indexes, login, testing, Docker/CI) as possibly too heavy at 13.2 h a week.

## 2. Reference providers (pages actually opened)

| # | Provider and programme | URL opened | Stated duration | Hours per week | Total hours | Level | Main topics | Assessment / project |
|---|---|---|---|---|---|---|---|---|
| R1 | University of Helsinki, **Full Stack Open** (free course) | https://fullstackopen.com/en/part0/general_info ; https://fullstackopen.com/en/ ; https://fullstackopen.com/en/about | Parts are paced loosely at about one part a week | 15 to 20 hours per part-week | Not stated; 14 parts at that rate is about 210 to 280 h (computed) | Not stated as a level; expects prior programming, basic web and databases, Git | Web basics, React, server communication, Node/Express, testing, user administration, React Router, state management, custom hooks, GraphQL, TypeScript, React Native, CI/CD, containers, relational databases (part 13) | Exercises submitted via GitHub; grade for core parts 0 to 5 from exercise counts; certificate without exam; university credits need a 120-minute exam on parts 1 to 5; optional pass/fail full-stack project |
| R2 | Coursera (Meta), **Front-End Developer Professional Certificate** | https://www.coursera.org/professional-certificates/meta-front-end-developer | Page says 7 months at 6 h a week; its FAQ says about 4 months at 10 h a week (inconsistent) | 6 or 10 (conflicting) | Course hours listed sum to about 227 h (computed) | Beginner | HTML, CSS, responsive design, JavaScript, React, Bootstrap, Git/GitHub, command line, UI/UX and Figma, interview prep | 9 courses each ending in a project, plus a capstone; certificate. Front end only (no server or database) |
| R3 | Coursera (IBM), **Full Stack Software Developer Professional Certificate** | https://www.coursera.org/professional-certificates/ibm-full-stack-cloud-developer | 6 months at 10 h a week (page also says "less than 4 months" elsewhere) | 10 | Listed course hours sum to about 225 h (computed) | Beginner | HTML/CSS/JS, React, Node/Express, Python, Flask, Django, SQL and NoSQL, Git, containers, Kubernetes, microservices and serverless, CI/CD, generative AI for developers, career prep | Hands-on projects, a capstone and a final assessment course. Course count stated inconsistently (15 vs 10). Not a MERN-only path |
| R4 | Coursera (Meta), **Back-End Developer Professional Certificate** | https://www.coursera.org/professional-certificates/meta-back-end-developer | About 8 months at about 6 h a week | about 6 | Listed course hours sum to about 225 h (computed); the page does not explain why that exceeds the weekly pace | Beginner | Python, Linux, Git, SQL/MySQL, Django, REST APIs, full-stack concepts, interview prep | Micro-projects and a Django capstone; no formal exams described. Python/Django, not JavaScript |
| R5 | IIT Kanpur EICTA, **Professional Certificate in Full Stack Development: MERN Stack** | https://www.eicta.iitk.ac.in/courses/professional-certificate-course-in-full-stack-development-mern-stack/ | Not stated on the page opened (a search snippet mentioned 3 months weekday or 5 months weekend; I did not confirm it on the page) | Not stated | 180 h of live online instructor-led learning | "Professional Level" | MERN, React with Redux, Node/Express REST APIs, MongoDB CRUD, authentication with JWT, deployment (Netlify, Heroku or AWS named), Git, responsive design, debugging and testing | Hands-on projects and a portfolio; assessment not described. Certificate comes from the EICTA consortium |
| R6 | NIELIT (India, Ministry of Electronics and IT body), **Full Stack Development Associate** qualification file (NSQF level 4) | https://nqr.gov.in/qualification/file/QF_Full%20Stake%20Development%20Associate.pdf | Not stated | Not stated | 390 h in total: 120 theory, 180 practical, 60 on-the-job/project, 30 employability | NSQF level 4, Short Term Training | Front end (HTML/CSS/JS/Bootstrap), backend Python (functional and OOP), MySQL, Django, employability skills | 350 marks: two online MCQ theory papers, a 180-minute practical, internal assessment, project; 50% pass in each component. Python/Django stack, not MERN |
| R7 | NASSCOM IT-ITeS Sector Skill Council, **Web Developer** qualification file v4.0 (NSQF level 4) | https://www.nqr.gov.in/qualification/file/Qfile_Web%20Developer_v4.0.pdf | Not stated | Not stated | 360 h in total: 120 theory, 180 practical, 60 on-the-job; includes 30 h employability skills | NSQF level 4, Short Term Training, upskilling | Two software-design and media/graphics modules plus employability (the module titles are design-oriented, not a JavaScript stack) | Online proctored scenario MCQs plus viva and hands-on practical; 70% aggregate pass; approved 18 Feb 2025, next review 18 Feb 2028 |

**Docs-based paths opened but with no stated hours:**

| Source | URL opened | Stated | Notes |
|---|---|---|---|
| MDN, Learn web development | https://developer.mozilla.org/en-US/docs/Learn_web_development | Time estimates not stated; page last modified 29 Oct 2025 | Tiers: getting started, core (HTML, CSS, JavaScript, a React track, accessibility, version control), extension (async JavaScript, client-side tooling, server-side Express and Django, web performance, testing). Assessment by "test your skills" items and larger "challenges" |
| The Odin Project, Full Stack JavaScript path | https://www.theodinproject.com/paths/full-stack-javascript | Duration, hours, level not stated | 7 courses, 121 lessons and 30 projects stated; HTML/CSS, JavaScript, React, databases (SQL), Node with Express and PostgreSQL, job search. Note: its database is relational, not MongoDB |

**Pages that could not be used:** freeCodeCamp (`/learn/full-stack-developer/`, `/learn/`, `/learn/full-stack-developer-v9/`) returned empty or near-empty text; `freecodecamp.org/news/freecodecamp-full-stack-curriculum/` returned 404. MongoDB University learning path page returned only a title. Great Learning (IIT Roorkee) page redirected, and the opened page did not show this programme's details. NIELIT Gorakhpur MERN PDF failed with a certificate error. A search snippet (not an opened page) said the IIT Roorkee programme lists 200+ hours of content and 20+ projects; this is unconfirmed.

## 3. Standards and market

- **Indian skill standards (opened, see R6, R7).** Both files are NCVET/NSQC-approved short-term qualifications at NSQF level 4 and both state 360 to 390 total hours. Neither is a MERN qualification: NIELIT's is Python/Django; NASSCOM's Web Developer v4.0 has design and media modules. They are useful for total-hours and assessment-mix benchmarks (roughly one third theory, half practical, remainder on-the-job/project) and show that Indian short-term qualifications at level 4 sit above 264 h. ADIVAS awards an institute certificate only, so these are a reference, not a requirement. I did not locate a published qualification pack that matches a MERN-specific role.
- **Web accessibility.** WCAG 2.2 is a W3C Recommendation published 12 December 2024 (https://www.w3.org/TR/WCAG22/, opened); four principles (perceivable, operable, understandable, robust); levels A, AA, AAA. ADIVAS already has accessible forms and a Lighthouse pass, but no WCAG 2.2 reference is named.
- **Security.** https://top10.owasp.org/ (opened) redirects to the OWASP Top 10 for 2025; the page I could read did not list the categories, so category names are unverified here.
- **Technology usage.** Stack Overflow Developer Survey 2025, technology page (https://survey.stackoverflow.co/2025/technology, opened, published 2025): among all respondents Node.js 48.7%, React 44.7%, Express 19.9% for web frameworks and technologies. Same page: 42.5% of respondents are "professionals that use AI". These show the MERN tools are mainstream; they do not measure demand for juniors.
- **Skills demand.** WEF Future of Jobs Report 2025: the WEF press-release URL (https://www.weforum.org/press/2025/01/future-of-jobs-report-2025-78-million-new-job-opportunities-by-2030-but-urgent-upskilling-needed-to-prepare-workforces/) returned HTTP 403, so I could not read it. A search result summary (not primary) says AI and big data, networks and cybersecurity, and technological literacy are the fastest-growing skills to 2030. I do not quote numbers from it. No India-specific, dated job-demand figure for junior full-stack roles was confirmed.

## 4. Comparison

| Dimension | ADIVAS MERN | Full Stack Open | Meta Front-End | IBM Full Stack | Meta Back-End | IIT Kanpur EICTA MERN | NIELIT FSD Associate | NASSCOM Web Dev |
|---|---|---|---|---|---|---|---|---|
| Total hours | 264 | not stated (about 210 to 280 for 14 parts, computed) | about 227 (computed) | about 225 (computed) | about 225 (computed) | 180 live | 390 | 360 |
| Calendar duration | 20 weeks | about 1 part a week, 14 parts | 7 months at 6 h or 4 months at 10 h | 6 months at 10 h | about 8 months at 6 h | not confirmed | not stated | not stated |
| Hours per week | 13.2 | 15 to 20 | 6 to 10 | 10 | about 6 | not stated | not stated | not stated |
| Topics | JS, React, Node/Express, MongoDB, auth, testing, Docker, CI, security basics, AI checking | React, Node, Mongo, testing, TypeScript, GraphQL, CI/CD, containers, SQL, React Native | HTML/CSS/JS, React, Git, UX | Front and back end, Python, cloud-native, microservices, GenAI | Python, Django, SQL, APIs | MERN, Redux, JWT, deployment | Front end, Python, Django, MySQL | Design and media modules |
| Assessment/projects | Weekly labs, 30% capstone, tests, CI, viva | Exercises on GitHub, optional project, exam for credit | Project per course plus capstone | Projects, capstone, final assessment | Micro-projects, capstone | Projects; assessment not described | MCQ papers, practical, project | MCQ, viva, practical |

**Reading the table.** 264 hours sits above the typical open-provider total (about 225 to 227 h), above the IIT Kanpur MERN figure (180 h), and below the two Indian NSQF level 4 qualifications (360 to 390 h). The 13.2 h a week is within the Full Stack Open range (15 to 20) and higher than the Coursera pacing (6 to 10). Meta and IBM hours are self-paced video-and-lab time and not directly comparable to instructor-led time.

**Topics ADIVAS covers that most references do not:**
- Explicit review and checking of AI-written code and privacy of data with AI tools (only IBM lists a generative-AI course).
- A deliberate security block: CORS, headers, rate limits, NoSQL injection, password hashing, CSRF/XSS basics.
- Accessibility inside the React and capstone work, plus a Lighthouse pass (MDN has accessibility but a separate module).
- A scored security checklist and viva in the capstone.

**Topics references cover that ADIVAS misses or only touches:**
- TypeScript (Full Stack Open part 9; named in the stack but not in ADIVAS).
- Relational databases/SQL (Full Stack Open part 13, Odin, IBM, NIELIT, Meta Back-End); ADIVAS is Mongo-only.
- Global state libraries (Redux named by IIT Kanpur and Full Stack Open part 6); ADIVAS covers context and reducer only.
- Real-time and file upload work, GraphQL, React Native, microservices/Kubernetes: broader than a 264 h MERN course should carry; treat as optional extension.
- Employability and interview preparation (Meta, IBM, Odin, NIELIT 30 h employability).
- Server-rendered React (a framework such as Next.js) is not named in any opened page; not benchmarked.

**Possibly outdated or thin for 2026 and the near future (judgement, not provider fact):**
- Testing is concentrated in one week (16); consider spreading earlier.
- No TypeScript, so learners cannot follow most current docs and job descriptions that use it (my judgement; usage share not verified).
- AI-assisted development is present but as "checking"; add a brief prompt-and-verify exercise inside labs, plus guardrails (no secrets in prompts).
- Deployment is "a free hosting service chosen by the trainer"; add observability basics (logs, health checks) and secrets handling.
- Accessibility: name WCAG 2.2 level AA as the target.
- Security: map the checklist to the current OWASP Top 10 edition once its categories are verified.

## 5. Recommendation

**Keep total hours at 264, but relieve the heavy middle and do not lengthen overall.** The total is in line with the opened references (about 180 to 390 h, with open-provider programmes clustering near 225 h) and the MERN scope is already full. The calendar length of 20 weeks at 13.2 h is reasonable at the standard pace, comparable to Full Stack Open's one-part-a-week rhythm, and longer than the Coursera pacing. The risk is not the total but weeks 14 to 17, which the plan itself flags; fix this by rebalancing rather than adding hours. For school learners (Class 11 to 12) a reduced-scope capstone with the same hours is sensible. Confidence is **medium**: the hours and week benchmarks are well-sourced from opened pages, but I found no dated India-specific demand figure, and most providers' hours are self-paced rather than instructor-led.

- **Total hours:** keep 264. A lengthening to about 300 would only be justified if TypeScript and SQL become mandatory (they should not).
- **Standard pace (13.2 h a week, 20 weeks):** keep. Move one block of testing earlier (e.g. API tests in the Express weeks) so weeks 14 to 17 carry less.
- **Intensive pace:** arithmetic only: at about 26 h a week, 264 h takes about 10 weeks. Suitable only for college or professional learners with prior programming; JavaScript async and Mongo modelling need practice days between sessions, so I would not go below about 12 weeks (judgement).
- **Weekend pace:** at about 8 h a week (two 4-hour days) 264 h takes about 33 weeks; at 10 h about 26 weeks. Needs a clear checkpoint every four weeks to prevent drop-off.
- **Add (inside the existing hours):** a short TypeScript introduction (types for API data and props) as optional enrichment, WCAG 2.2 AA as the named accessibility target, secrets and logging basics, a prompt-and-verify AI exercise.
- **Move:** automated API testing earlier; a first Docker run before week 17.
- **Drop or shrink (to pay for the above):** time spent on duplicate React forms/CSS in weeks 4 to 6, and optimistic-update detail in week 13.
- **Do not add:** GraphQL, React Native, Kubernetes, microservices; they appear in broader programmes and fit a follow-on course.
- **Decision for the academic team:** whether to teach SQL as an optional bridge to a relational-database course, since several references pair Node with SQL.

## 6. Unverified (could not confirm)

- freeCodeCamp's current full-stack structure and hours (all fetches empty or 404).
- MongoDB University path durations and badge structure (page returned a title only).
- IIT Kanpur MERN calendar duration (page gave only 180 h) and its assessment method; the 3-month/5-month figure is from a search snippet only.
- Great Learning / IIT Roorkee hours and topics (page did not render details); the "200+ hours, 20+ projects" claim is a search snippet.
- NIELIT Gorakhpur MERN syllabus (certificate error), and other Indian MERN programme details (NIELIT, ASAP Kerala, AccioJob/NSDC, GeeksforGeeks): search snippets conflicted and were not opened.
- Full Stack Open: hours per week and total hours are given per part-week only; total is my computation.
- WEF Future of Jobs 2025 primary page (403); fastest-growing skills ranking is from secondary summaries.
- OWASP Top 10 2025 category list (pages opened gave only the redirect and edition year).
- A MERN-specific Indian sector qualification pack; I only found the NIELIT Python/Django one and the NASSCOM Web Developer file, whose module titles are design-oriented (module contents not fully read).
- Any India-specific dated figure for junior full-stack job demand.
- Meta and IBM "total hours" are sums of listed course hours (my arithmetic); each page also gave a conflicting weekly pace.
- Whether TypeScript, Redux or Next.js are expected by Madurai-area employers: no source opened.
- Actual instructor-led versus self-paced equivalence of hours across providers.
