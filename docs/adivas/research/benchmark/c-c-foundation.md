# Benchmark: C & C++ Foundation (c-c-foundation, ADV26-030)

- Date: 2026-10-14
- Method: read the ADIVAS plan (content/curriculum-2026/c-c-foundation.json, briefs/c-c-foundation.json, STYLE.md) and the Core Java benchmark as the format example, then opened public pages with a text-only fetcher (WebFetch) and ran web searches. No browser was used.
- Limits: a text-only fetcher cannot run scripts, so NPTEL/SWAYAM pages returned empty shells and Class Central returned 403; one NPTEL syllabus PDF raised a TLS error. Facts marked "(search snippet)" come from a search summary, not a page I opened, and must be re-checked. One PDF (NIELIT qualification file) was decoded locally from the fetched binary. All wording is paraphrased; no fees or prices are included.

## 1. ADIVAS programme as planned

72 hours over 10 weeks, 7.2 hours a week, Beginner, no prior programming. Six modules: M1 C syntax, control flow, functions (10.1 h); M2 arrays, strings, pointers (13 h); M3 memory, files, compilation (13 h); M4 C++ classes and OOP (13 h); M5 STL, debugging, safety (11.5 h); M6 console mini-project (11.4 h). Weights: labs 25%, knowledge checks 20%, assignments 25%, capstone 30%. Capstone: library book manager with tests, README, Git and a five-minute viva.

## 2. Reference providers (only what each page states)

| # | Provider and programme | URL opened | Duration | Hours per week | Total hours | Level | Main topics | Assessment / project |
|---|---|---|---|---|---|---|---|---|
| R1 | UC Santa Cruz on Coursera: C for Everyone, Part 1 (Programming Fundamentals) | https://www.coursera.org/learn/c-for-everyone | 1 week at 10 h per the header | 10 | not stated; six module estimates sum to 12 h (my sum, conflicts with header) | Beginner | C basics and compiling, data types and operators, control flow, functions, recursion, arrays and pointers, call by reference, bubble and merge sort | 14 assignments (some auto-graded), 90-minute final exam |
| R2 | Duke University on Coursera: Introductory C Programming specialization (4 courses) | https://www.coursera.org/specializations/c-programming | 5 months at 10 h per week per the header; FAQ says about 4 weeks per course at 6 to 8 h (conflict) | 10 (header) | course hours 19 + 20 + 21 + 24 = 84 (my sum) | Beginner | Seven-step problem solving, planning before coding, compiling, testing and debugging, pointers, arrays, recursion, strings, multidimensional arrays, files, user input, dynamic memory | Sorting algorithm and a poker-hand Monte Carlo project spread over three courses |
| R3 | Codecademy: Learn C++ | https://www.codecademy.com/learn/learn-c-plus-plus | not stated | not stated | 11 (average completion, per page) | Beginner, no prerequisites | Hello world, variables, conditionals, loops, vectors, functions | 14 projects, 8 quizzes (page counts for modules and lessons are inconsistent) |
| R4 | learncpp.com (free tutorial site) | https://www.learncpp.com/ | not stated | not stated | not stated | No prior programming needed | Chapters cover basics, functions and files, debugging, data types, strings, operators, scope, control flow, error handling, type conversion, overloading, templates, references and pointers, enums and structs, classes, vector, std::array, iterators and algorithms, dynamic allocation, operator overloading, move semantics and smart pointers, inheritance, virtual functions, exceptions, I/O | Summary and quiz per chapter; no project stated |
| R5 | MIT OpenCourseWare: 6.S096 Effective Programming in C and C++ (IAP 2014, old) | https://ocw.mit.edu/courses/6-s096-effective-programming-in-c-and-c-january-iap-2014/ | 4 weeks (January term) | not stated | not stated | Undergraduate | Object-oriented programming, memory management, why use C and C++, optimisation | Weekly coding assignments and a final project |
| R6 | Harvard CS50x (introduction to computer science; C is one part) | https://cs50.harvard.edu/x/ | 11 weeks of material (weeks 0 to 10) | not stated | not stated | No prior experience needed | Week 1 C, week 2 arrays, week 3 algorithms, week 4 memory, week 5 data structures; then Python, SQL, web | Weekly problem sets and a final project |
| R7 | NPTEL / SWAYAM, IIT Kharagpur: Problem Solving through Programming in C | search results only (page opened elsewhere was an empty shell; Class Central 403) | 12 weeks (search snippet) | not stated | not stated | not stated | Week list (search snippet): algorithms, flowcharts, pseudocode, compilation; expressions; branching and loops; arrays; 2-D arrays and strings; basic and numerical algorithms; functions; call by reference; recursion; structures and pointers; self-referential structures and lists | not stated |
| R8 | NPTEL, IIT Kharagpur: Programming in C++ (course 106105151) | https://nptel.ac.in/courses/106105151/ (loaded name and instructor only) | 8 weeks (search snippet, 2021 rerun); assumes C | not stated | not stated | assumes C | Not read; a related listing shows templates and STL in week 8 (search snippet) | not stated |

## 3. Standards and market

Skill standard
- NIELIT NSQF qualification file "Foundation course in Embedded Application Development" (opened and decoded locally from https://nqr.gov.in/sites/default/files/QF%20%20Foundation%20course%20in%20Embedded%20Application%20Development.pdf; approved at an NSQC meeting dated 24 Feb 2022): NSQF level 4, anticipated volume 90 hours, of which the Embedded C module is 18 hours (modules: intro to embedded systems 6, Embedded C 18, ARM Cortex architecture 16, peripherals 26, interfacing 13, porting 11). Assessment: theory, practical, internal assessment and assignment, 50% pass in each component. Entry is diploma or engineering students, so it is above a beginner course; it is an adjacent standard, not a C-foundation standard.
- NASSCOM Junior Software Developer (SSC/Q0508): search snippets say NSQF level 4 with about 400 notional hours (2015 file) and level 3 with 400 hours (model curriculum); the NQR 2025 revision lists Python, Java or JavaScript, not C. I did not open these files; not used for numbers.
- No official standard that defines a "C and C++ beginner" course was found.

Dated sources
- CISA and NSA, "Memory Safe Languages: Reducing Vulnerabilities in Modern Software Development", 24 June 2025 (https://www.cisa.gov/resources-tools/resources/memory-safe-languages-reducing-vulnerabilities-modern-software-development): the page says the guide covers obstacles to adopting memory safe languages and recommends language-level protections, tooling and developer training. The page itself did not mention C or C++; a search summary said it lists C and C++ as examples of non-memory-safe languages (unverified).
- Stack Overflow Developer Survey 2025, technology page (https://survey.stackoverflow.co/2025/technology): C used by 22% of all respondents, 19.1% of professionals, 48% of people learning to code; C++ 23.5%, 21.8% and 44.6%; Rust 14.8%, 14.5% and 23.1%. Language question answered by 31,771 respondents (24,759 professionals, 2,564 learners).
- Read-across: C and C++ remain heavily used by learners, but public security guidance pushes teams to treat memory errors as serious. A 2026 course should therefore teach bounds checking, sanitizers and safer containers, not only raw pointers.

## 4. Comparison

| Dimension | ADIVAS plan | References |
|---|---|---|
| Total hours | 72 (C and C++ in one programme) | C alone: 12 to 17 h (R1, my sum) up to 84 h (R2, four courses); C++ beginner course 11 h (R3). ADIVAS is above single courses and in line with the Duke sequence for C alone, while also adding C++. |
| Calendar | 10 weeks | 1 week per course (R1), 5 months (R2), 4 weeks (R5), 8 to 12 weeks for NPTEL (search snippets). |
| Hours per week | 7.2 | 10 stated for R1 and R2. ADIVAS is lighter per week. |
| Topics | C basics, arrays, strings, pointers, heap, files, build, C++ classes, inheritance, virtual, STL, GDB, sanitizers, Git, README | Same core in R1, R2, R4. Extras elsewhere: recursion and sorting (R1, R2, R6, R7), enums and exceptions (R4), templates and move semantics (R4, R8), linked lists (R7). |
| Assessment | Labs, checks, assignments, 30% capstone with viva | Assignments plus exam (R1), project (R2, R5, R6), quizzes (R3, R4). ADIVAS's inspected capstone with tests and viva is comparable or stronger on authenticity. |

Topics ADIVAS covers that the references do not (in the pages I read)
- Sanitizers and GDB as taught tools, debugging method, checked AI assistant use, README and Git, a trainer viva.

Topics the references cover that ADIVAS lacked (now handled or deliberately left out)
- Recursion (R1, R2, R7): was missing; added in week 4.
- Sorting algorithms (R1, R2, R6): was missing; bubble sort added in week 3.
- Enums (R4), exceptions (R4), std::array (R4), nullptr: were missing; added as short read-and-use items.
- Not added, because they belong to Advanced C & C++ or a data-structures course: templates, move semantics, operator overloading in depth, linked lists, merge sort.

Outdated or at risk for 2026
- Teaching gets, unchecked strcpy or raw owning pointers first would date quickly; the plan already avoids this.
- The MIT IAP 2014 page is old; its topics (optimisation, OOP) are not a model for current content.
- Naming a compiler or language-standard version should be avoided; the plan does so. I could not confirm the current C or C++ standard numbers from an official page (isocpp.org/get-started names only "Standard C++").

## 5. Recommendation

- Hours: keep 72 (confidence medium to high). A C and C++ pair in one beginner programme needs more than the 11 to 17 hour single courses, and the extra time funds supervised labs, debugging and the capstone. Shortening would cut debugging and capstone time; lengthening is not supported because the missing topics (templates, move semantics, linked lists) belong to the advanced course.
- Standard pace: 10 weeks at 7.2 h is reasonable. It is gentler than the 10 h a week used by R1 and R2, which suits school and working learners.
- Pace options (my arithmetic, assumptions stated): intensive at about 18 h a week gives 4 weeks, for college or professional learners with free days; weekend at about 9 h per weekend gives 8 weeks, but keep a gap between sessions for pointer practice, so 8 to 10 weeks.
- Add (inside existing hours, done in the overlay): bubble sort, recursion, enums, nullptr, std::array, exception in a validating setter, a memory-safety rationale.
- Move: none required; pointers arrive early (week 2 to 5) and C++ starts in week 6, which matches the C-then-C++ order of R7 and R8. If learners struggle, consider shifting structs later, but evidence is weak.
- Drop or shrink: nothing; if time is tight, shorten two-dimensional arrays and multi-file Makefile detail.
- Do not add: templates, move semantics, linked lists, merge sort.
- Confidence: medium. Only a few pages gave stated hours, the NPTEL pages could not be read, and no official C-specific standard exists. The direction (keep, add small items) is robust; exact numbers are not.

## 6. Unverified

- NPTEL durations, weekly topics and exam formats (search snippets; pages were empty shells).
- NASSCOM SSC/Q0508 level (3 versus 4) and hours; not opened.
- Whether the CISA/NSA guide names C and C++ (the page did not).
- Current C and C++ standard numbers and compiler versions.
- Coursera hours: R1 header and module sums disagree; R2 header and FAQ disagree.
- Any Madurai or Tamil Nadu employer demand specific to C or C++; none found.
- The NIELIT file is a level 4 embedded qualification for diploma or engineering students; its 18-hour Embedded C figure is not a beginner benchmark.
