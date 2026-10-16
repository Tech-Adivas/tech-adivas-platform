# Benchmark: Core Java Foundation (core-java-foundation, ADV26-029)

- Date: 2026-10-14
- Method: read the ADIVAS plan (content/curriculum-2026/core-java-foundation.json, briefs/core-java-foundation.json, STYLE.md), then opened public pages with a text-only fetcher (WebFetch) and ran web searches. No browser was used.
- Limits: a text-only fetcher cannot run scripts, so several JavaScript pages (NPTEL, Oracle MyLearn) returned empty shells; some sites blocked the fetcher (403/406/TLS errors). Facts marked "(search snippet)" came from a search-result summary, not a page I opened, and must be re-checked. All wording is paraphrased; no fees or prices are included.

## 1. ADIVAS programme as planned

72 hours over 10 weeks, 7.2 hours a week, Beginner, no prior programming. Six modules: M1 syntax, control flow, methods, Scanner/printf (10.1 h); M2 classes, encapsulation, static, toString/equals, Strings, packages (13 h); M3 inheritance, abstract classes, interfaces, composition, enums (13 h); M4 arrays, ArrayList, HashMap, HashSet, generics, Comparable/Comparator (13 h); M5 exceptions, text/CSV files, JUnit 5, debugger, checked use of an AI assistant (11.5 h); M6 file-based console application capstone with README, Git basics, review and a five-minute viva (11.4 h). Framework weights: labs 25%, knowledge checks 20%, assignments 25%, capstone 30%.

## 2. Reference providers (only what each page states)

| # | Provider and programme | URL opened | Duration | Hours per week | Total hours | Level | Main topics | Assessment / project |
|---|---|---|---|---|---|---|---|---|
| R1 | Duke University on Coursera: Java Programming and Software Engineering Fundamentals (5-course specialization; first course is JavaScript/HTML/CSS) | https://www.coursera.org/specializations/java-programming | 6 months | 10 | Course hours listed 33 + 18 + 15 + 13 + 5 = 84 (my sum); the four Java courses alone = 51 | Beginner | Program development, algorithms, debugging, OO design, file I/O, CSV data analysis, encryption, event-driven programming | Capstone recommender system; CSV analysis; encryption and code-breaking program; predictive text; earthquake data sort |
| R2 | Duke University on Coursera: Java Programming: Solving Problems with Software | https://www.coursera.org/learn/java-programming | 2 weeks | 10 | about 17 from module times (6 + 6 + 3 + 2 + 0.45; my sum) | Beginner | Java syntax and semantics, Strings, CSV files, basic statistics, debugging, testing | 16 assignments, 1 discussion; mini-project on baby-name data |
| R3 | University of Helsinki / MOOC.fi: Java Programming (legacy, no longer updated per the page) | https://java-programming.mooc.fi/ | not stated overall; 14 parts in two courses | not stated | not stated; page says 5 to 20 hours per part, at least 10 recommended (so roughly 70 to 280; my arithmetic) | not stated (starts from basics) | Programming basics, algorithms, object-oriented programming in Java | Exercise set per part, auto-tested; no exams; certificate per course |
| R4 | UC San Diego on Coursera: Object Oriented Programming in Java | https://www.coursera.org/learn/object-oriented-java | 4 weeks at 10 h/week per the header; welcome text says about 6 weeks; module estimates sum to about 39 h | 10 | about 39 | Intermediate (some experience required) | Memory models, scope, GUI output, inheritance, event-driven GUIs, searching and sorting | 13 assignments, 2 peer reviews, project on data visualisation |
| R5 | JetBrains Academy / Hyperskill: Introduction to Java track | https://hyperskill.org/tracks/8 | not stated | not stated | 4.742 (theory track); projects listed separately, e.g. 14 h and 9 h | "Suitable for all levels" | IDE use, data types, operators, control flow, strings, arrays, error handling, using AI tools | 11 projects to choose from, 350+ choice and 260+ coding problems |
| R6 | Codecademy: Learn Java | https://www.codecademy.com/learn/learn-java | not stated | not stated | 17 (average completion) | Beginner | Variables, conditionals, loops, arrays/ArrayList, String methods, object-oriented Java | 14 projects, 15 quizzes |
| R7 | MIT OpenCourseWare: 6.092 Introduction to Programming in Java (IAP 2010, so old) | https://ocw.mit.edu/courses/6-092-introduction-to-programming-in-java-january-iap-2010/ | 4 weeks (January term) | one hour lecture plus one hour lab per class; class count not stated | not stated | Undergraduate | Topic tags only: programming languages, software design | Programming assignments |
| R8 | NPTEL / SWAYAM (IIT Kharagpur, Prof. Debasis Samanta): Programming in Java | https://nptel.ac.in/courses/106105191 (page loaded only name and instructor) and search results for onlinecourses.nptel.ac.in preview pages | 12 weeks (search snippet) | not stated | not stated | UG, assumes C/C++ and data structures (search snippet) | Week list (search snippet): OO overview, Java elements, I/O, encapsulation, inheritance, exceptions, multithreading, applets and servlets, Swing/AWT, networking, JDBC, interfaces and packages | Not stated on pages I opened; the page tabs mention an exam and certificate type only |
| R9 | Oracle dev.java: Learn Java (self-study path) | https://dev.java/learn/ | not stated | not stated | not stated | not stated | First code, IDEs, language basics, OOP, generics/lambdas/pattern matching, exceptions, collections and streams, dates/regex, virtual threads, modules, JVM tools, security, JavaFX, debugging | None stated |
| R10 | FutureSkills Prime (MeitY and NASSCOM): Software Programmer - Java | https://www.futureskillsprime.in/pathways/software-programmer-java-by-nasscom/ | 365 days of access (not a teaching duration) | not stated | not stated | not stated | Syntax, data types, control structures, classes and objects, inheritance, interfaces, exceptions | SSC NASSCOM assessment, to be started within 90 days of purchase |

Not usable: Oracle MyLearn Java Foundations path (page loaded empty); Oracle Academy datasheet (403); Oracle exam page (timeout). A search summary mentioned roughly 7 hours of Oracle MyLearn training and an Oracle Academy figure of 90 hours for Java Foundations, and an exam of 60 or 75 questions with sources disagreeing; none of this was confirmed on an Oracle page, so I do not rely on it.

## 3. Standards and market

Standards and frameworks
- ACM/IEEE-CS/AAAI Computer Science Curricula 2023 (CS2023): page opened at https://csed.acm.org/ ; it confirms endorsement dates (ACM 18 Jan 2024, IEEE-CS 22 Jan 2024, AAAI 22 Feb 2024) but the fetched page did not state knowledge areas or hours. It is a degree-level framework, so useful only as a general anchor.
- India: the IT-ITeS Sector Skill Council (NASSCOM) publishes qualification packs for developer roles. A search surfaced "Junior Software Developer" (code SSC/Q0508, NSQF level reported as 3 in a model curriculum and 4, about 400 notional hours, in an older NIELIT document) and "Software Developer Associate" (SSC/Q0511). I could not open any of these documents (TLS error and an unreadable PDF), so codes, levels and hours are search-snippet only. FutureSkills Prime links its Java pathway to an SSC NASSCOM assessment (page opened, R10), which shows the sector body uses Java syntax, OOP, interfaces and exceptions as the entry skill set.
- Vendor outline: Oracle's Java Foundations exam objectives could not be opened; not used.

Market and demand (dated)
- NASSCOM Strategic Review, reported by PTI on 24 Feb 2026 (https://www.etvbharat.com/en/business/india-fy26-tech-revenues-hit-usd-315-billion-enn26022404879): FY26 revenue projected at USD 315 billion (+6.1%); direct employees about 59.5 lakh; about 1.35 lakh net new jobs, which NASSCOM called among its slowest net additions in many years; over 20 lakh employees upskilled in AI. This is a secondary report of NASSCOM's statement; the NASSCOM press-release PDF returned HTTP 406.
- India Skills Report 2026 (13th edition by ETS with CII, AICTE, AIU and Taggd), reported by Careers360 on 11 Nov 2025 (https://news.careers360.com/india-skills-report-2026-employability-56-35-pc-ai-tools-digital-gig-economy-workforce-global-talent-hub/amp): overall employability 56.35%, up from 54.81%; AI, data analytics, cloud and cybersecurity named as most in-demand skills. The page did not give a computer-science-specific figure.
- Stack Overflow Developer Survey 2025, technology page (https://survey.stackoverflow.co/2025/technology): Java used by 29.4% of all respondents, 29.6% of professional developers and 40.8% of people learning to code; 31,771 respondents answered the language question.
- Read-across: Java remains widely used, especially by learners, but entry-level hiring is slow and employers ask for skills evidence and AI literacy; this favours a tested project with Git history over more theory hours.

## 4. Comparison

| Dimension | ADIVAS plan | References |
|---|---|---|
| Total hours | 72 (labs and theory planned inside) | Beginner Java content ranges widely: 17 h (R2, R6) to 51 h (four Duke Java courses) to about 70+ h (R3, derived); intermediate OOP course about 39 h (R4). ADIVAS is above the self-paced courses and near the upper end of the structured sequences. |
| Calendar | 10 weeks | 2 to 6 weeks for single courses (R2, R4, R7); 6 months for the Duke specialization (R1); 12 weeks for NPTEL (search snippet). |
| Hours per week | 7.2 | 10 stated for Duke and UCSD; Helsinki implies at least 10 per part. ADIVAS is lighter per week and therefore longer in calendar. |
| Topics | Syntax, OOP, collections, exceptions, files, JUnit, debugger, Git, README, AI use | Same core in R1, R3, R5, R6. Extras elsewhere: strings and CSV data analysis (R1, R2), searching and sorting (R4), GUI (R4, R9), lambdas/streams/generics (R9), threads, networking, JDBC (R8). |
| Assessment / projects | 25% labs, 20% checks, 25% assignments, 30% capstone; five-minute viva; Git and README | Projects are prominent in R1, R2, R5, R6; auto-graded exercises (R3); proctored or sector assessment (R10). ADIVAS's trainer-inspected capstone with viva is comparable or stronger on authenticity. |

Topics ADIVAS covers that the references do not (in the pages I read)
- Pseudocode and the javac/JVM process, reading compiler errors, command-line build.
- Composition versus inheritance, enums, custom exceptions, try-with-resources.
- Technical README, Git habits and a secure-habits code review; a viva demonstration.
- Checked use of an AI assistant (only Hyperskill names AI tool use).

Topics the references cover that ADIVAS misses
- Modern language features: lambdas, pattern matching, streams (R9); switch expressions, records, var, text blocks and Optional are also absent from the ADIVAS units.
- Searching/sorting algorithms beyond Arrays.sort and binary search (R4); basic statistics on CSV data (R1, R2).
- Dates and regular expressions (R9); simple GUI (R4, R9); threads, networking, JDBC (R8). These are properly Advanced Java, not foundation.
- Build tool basics (Maven or Gradle), commonly expected in jobs; not stated in the references I could open, but absent from the plan and from the toolchain.

Outdated or at risk for 2026
- Reference NPTEL syllabus (applets, servlets, Swing/AWT) is dated; ADIVAS correctly omits it.
- Raw-type and pre-lambda style teaching would date quickly; ADIVAS avoids raw types but also teaches no modern syntax.
- Naming a JDK version should be avoided; the plan says "a current long-term-support release", which is safe. I could not confirm the current LTS number from an official page.

## 5. Recommendation

Keep 72 hours. They sit above self-paced beginner courses (17 to 51 h) because ADIVAS includes the capstone, supervised labs and a viva, and the content breadth (OOP through collections, exceptions, files and testing) matches what the structured references teach. Shortening would force dropping the lab time that carries the 30% capstone; lengthening is not supported by the evidence, because the extra topics found elsewhere (streams, threads, JDBC, GUI) belong to Advanced Java. The 10-week calendar at 7.2 hours a week is reasonable and gentler than the 10 hours a week used by Duke and UCSD, which suits school and working learners; the cost is a slower pace than the benchmarks, so keep the weekly checkpoints to protect momentum.

- Hours: keep 72 (confidence in this point: medium to high).
- Standard pace: 10 weeks at 7.2 h. Intensive (my arithmetic): about 18 h a week gives 4 weeks, but it suits only college or professional learners with free days, since there is little time to absorb OOP. Weekend (assumed two sessions, about 9 h per weekend) gives 8 weeks; I would keep 8 to 10 weeks so that learners get a gap between sessions.
- Add (inside existing hours, a few minutes each): local variable type inference (var), switch expressions, text blocks and records as read-and-use items; a one-lab introduction to lambdas with Comparator and a simple forEach; basic Maven or Gradle project layout as a demo, not a graded unit; optional sort/search practice on CSV records (R1, R2 style).
- Move: enums and composition could shift earlier to M2/M3 pacing only if the weekly plan is crowded; no strong evidence, so leave as is.
- Drop or shrink: nothing needs dropping; if time is tight, shorten M2 Strings-in-depth or the two-dimensional array content.
- Do not add: streams in depth, threads, JDBC, GUI or networking (they belong in Advanced Java; duplicating them would break the course-sibling rule in STYLE.md).
- Confidence: medium. Reasons: only about eight comparable pages opened, hours are stated inconsistently (self-paced estimates versus taught hours), the NPTEL and Oracle pages could not be read, and no official skill-standard hours were verified. The direction (keep, add small modern items) is robust; the exact numbers are not.

## 6. Unverified

- NPTEL course dates, weekly hours, exam format and the 12-week syllabus (search snippet only; the course page loaded as an empty shell).
- Oracle Java Foundations path hours, Oracle Academy 90-hour figure, and the exam size and duration (search snippets only; conflicting).
- SSC/Q0508 and SSC/Q0511 codes, NSQF levels and notional hours (search snippets; the NIELIT file raised a TLS error and the NQR PDF was unreadable).
- CS2023 knowledge areas and hours (page did not state them).
- NASSCOM original press release (HTTP 406; figures are from the PTI report) and the India Skills Report primary PDF (Careers360 coverage only); no computer-science-specific employability number confirmed.
- Current Java LTS number and release schedule (Oracle roadmap returned 403; dev.java pages gave no usable text).
- Helsinki total hours (derived from "per part" range) and the Duke totals (my sums of listed course hours).
- Any evidence of what Madurai or Tamil Nadu employers specifically want from Java entry-level candidates; none was found.
- Hyperskill's 4.742 hours is for the theory track only; project hours are extra.
