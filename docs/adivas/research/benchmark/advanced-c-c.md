# Benchmark: Advanced C & C++ (advanced-c-c, ADV26-033)

- Date: 2026-10-14
- Method: read the ADIVAS brief and plan (content/curriculum-2026/briefs/advanced-c-c.json, advanced-c-c.json, STYLE.md), then opened public pages with a text-only fetcher (WebFetch) and ran web searches. No browser was used. One PDF (the NQR qualification file) came back as binary; I read its text by extracting the saved file locally.
- Limits: a text-only fetcher cannot run scripts, so the NPTEL pages (IIT Kharagpur C++ courses) loaded only a "Loading" shell and could not be used; the IIT Bombay and IIT Kharagpur week lists below come from search snippets only and are not in the table. Facts marked "(search snippet)" must be re-checked. All wording is paraphrased; no fees or prices are included.

## 1. ADIVAS programme as planned

80 hours over 8 weeks, 10 hours a week (4 theory, 6 lab), Advanced. Six modules: M1 pointers, lifetimes and memory (11.2 h); M2 data structures and trade-offs (14.4 h); M3 modern C++ STL, templates and RAII (14.4 h); M4 smart pointers and resource management (14.4 h); M5 profiling, sanitizers and automated tests (12.8 h); M6 performance-oriented project (12.8 h). Capstone: word-frequency and top-k tool, tested, sanitizer-clean, profiled, with README, Git history and a five-minute viva. Weights: labs 25%, knowledge checks 20%, assignments 25%, capstone 30%. Prerequisite: basic C or C++ already written.

## 2. Reference programmes (only what each page states)

| # | Provider and programme | URL opened | Duration | Hours per week | Total hours | Level | Main topics | Assessment / project |
|---|---|---|---|---|---|---|---|---|
| R1 | Microsoft on Coursera: Advanced C++ Programming and Modern Practices | https://www.coursera.org/learn/advanced-c-plus-plus-modern-practices | 4 weeks | 10 | 38 from module hours 9+9+9+9+2 (my sum) | Listed Beginner, though the text calls it advanced | STL, iterators, lambdas, ranges; concurrency (threads, atomics, futures); optimisation, Big O, RAII, move semantics, profiling; structured bindings, optional, variant, concepts, coroutines; documentation | 17 graded assignments, 25 ungraded labs, some AI-graded; 2-hour hands-on project |
| R2 | Packt on Coursera: Complete Modern C++ (3-course specialization) | https://www.coursera.org/specializations/packt-complete-modern-c-c-11-14-17 | 4 weeks | 10 | 30 from listed course hours 12+10+8 (my sum; does not match 4 x 10) | Intermediate | Smart pointers, dynamic memory, class design, operator overloading, inheritance and polymorphism, templates, variadic templates, perfect forwarding, exceptions, noexcept, STL, Big O, threads and mutexes, optional, variant, if constexpr | Assessments not stated; applied project: library inventory system |
| R3 | Stanford University: CS106L Standard C++ Programming (Fall 2026) | https://web.stanford.edu/class/cs106l/ | not stated (term course, 16 lecture slots) | not stated (1 unit) | not stated | Needs an intro programming course | Types, references, streams, containers, iterators, classes, templates, const correctness, lambdas, operator overloading, special member functions, move semantics, optional, RAII and smart pointers, building projects | 14 short in-class activities and 2 longer assignments; no exams; satisfactory/no-credit |
| R4 | MIT OpenCourseWare: 6.S096 Effective Programming in C and C++ (January term 2014, so old) | https://ocw.mit.edu/courses/6-s096-effective-programming-in-c-and-c-january-iap-2014/pages/syllabus/ and /pages/calendar/ | not stated in weeks; 10 sessions listed | 3 sessions of 2 hours each, plus an optional 2-hour open lab | not stated (10 sessions x 2 h = 20 h of class; my arithmetic) | Undergraduate; assumes another language, no C/C++ | C memory and data structures, floating point, secure programming in C (guest), assembly (guest), C to C++, object-oriented C++ and STL, design patterns, unit testing, third-party libraries, code review, Makefiles and larger projects | Pass/fail: at least 50% of assignment points and two code reviews; four assignments (20/20/10/50 percent, final project 50%) |
| R5 | learncpp.com: free online C++ tutorial | https://www.learncpp.com/ | not stated | not stated | not stated | Beginner to intermediate | 28 chapters: debugging, error handling, templates, references and pointers, classes, std::vector and std::array, move semantics and smart pointers, inheritance, virtual functions, exceptions, I/O; appendices cover newer language updates | Self-study; assessment not stated |
| R6 | C++ Core Guidelines (Standard C++ Foundation; page dated 14 Jun 2026 on the page) | https://isocpp.github.io/CppCoreGuidelines/CppCoreGuidelines | not applicable | not applicable | not applicable | Reference for working developers | Sections on interfaces, classes, resource management, performance, concurrency, error handling, templates, the standard library; three enforcement profiles (type, bounds, lifetime); support-library types such as span and not_null; a tools appendix | Not a course; many rules are meant to be checked by tools |

Not usable: NPTEL IIT Kharagpur "Programming in C++" and "Programming in Modern C++" (nptel.ac.in/courses/106105151 and /106105234) opened only as empty shells; the syllabus PDF 106101208 was compressed and unreadable. A search snippet says the IIT Kharagpur C++ course was an 8-week run in 2021 with C and data structures as prerequisites; this is not confirmed from a page I read. An IIT Bombay C++ course (12 weeks, introductory) appeared in search results; it is introductory, so not comparable.

## 3. Standards and market

Standards and frameworks
- India: NASSCOM (IT-ITeS Sector Skills Council) qualification file "Software Product Developer", NCrF/NSQF level 5, approved at the 42nd NSQC meeting on 18 Feb 2025, short-term training of 480 hours in classroom mode (150 theory, 240 practical, 90 mandatory on-the-job), aligned to NCO-2015/2511.0103. Source: https://nqr.gov.in/qualification/file/Qfile_Software%20Product%20Developer.pdf (opened; text extracted locally). It is a general product-developer role, not a C++ qualification, so ADIVAS's 80 hours is a specialist slice of such a pathway. The older "Junior Software Developer" (SSC/Q0508) pack appeared only in search snippets (level and hours conflict across sources) and is not used.
- Practice standard: the C++ Core Guidelines (R6) give a safety vocabulary (type, bounds, lifetime profiles; span instead of raw array decay; variant instead of unions) that maps directly to what ADIVAS teaches.

Market and demand (dated)
- Stack Overflow Developer Survey 2025, technology page (https://survey.stackoverflow.co/2025/technology): C++ used by 23.5% of all respondents and 21.8% of professional developers; C by 22% and 19.1%; 31,771 respondents answered the language question. Survey year 2025; I did not see a publication date on the fetched text.
- CISA alert page, 6 Dec 2023, on the joint guide "The Case for Memory Safe Roadmaps" (https://cisa.gov/news-events/alerts/2023/12/06/cisa-releases-joint-guide-software-manufacturers-case-memory-safe-roadmaps): asks software makers to publish roadmaps for moving to memory safe languages, and calls memory-safety flaws the most prevalent type of disclosed vulnerability. The page does not name C or C++. Search results quoted figures such as "two-thirds" or 70% of vulnerabilities; I did not confirm any such number on a page I opened, so none is used.
- Read-across: C and C++ remain widely used, and public guidance is pushing teams toward memory safety (languages, or tooling and discipline in existing C/C++). A course that teaches sanitizers, smart pointers, bounds-safe views and static analysis is aligned with that direction. No Tamil Nadu or Madurai employer-demand source was found.

## 4. Comparison

| Item | ADIVAS (advanced-c-c) | References |
|---|---|---|
| Total hours | 80 (48 lab, 32 theory) | R1 38; R2 30; R4 about 20 class hours (my arithmetic) plus lab; R3 and R5 not stated |
| Duration | 8 weeks | R1 4 weeks; R2 4 weeks; others not stated |
| Hours per week | 10 | R1 10; R2 10; R4 6 class plus optional 2 |
| Topics | C memory, lists, hash tables, trees, STL, templates, RAII, smart pointers, move, sanitizers, profiler, tests | Same core as R1 to R3; references add operator overloading, inheritance and virtual functions, optional and variant, concurrency, newer standard features, build tools, code review |
| Assessment | Labs, checks, assignments, 30% capstone with five-minute viva | R1 17 graded assignments; R3 two assignments; R4 pass/fail with code reviews and a 50% final project; R2 an applied project |

Topics ADIVAS covers that most references do not
- Pointer and address reasoning from first principles, hand traces, and C-level memory bugs (only R4 is comparable).
- Hand-built linked list, hash table and tree before the STL; AddressSanitizer, UBSan, Valgrind and GDB as graded skills.
- A measured, profiling-led capstone with README, Git history and a viva (R1 has a 2-hour project; R3 has two assignments).
- Checked use of an AI assistant for explaining reports.

Topics the references cover that the original ADIVAS plan missed
- Operator overloading (R2, R3, R5); inheritance, virtual functions and virtual destructors (R2, R5), needed for unique_ptr to a base class.
- std::optional and std::variant (R1, R2, R3); span and view types (R6).
- Structured bindings and newer standard features (R1, R2); ranges, concepts, coroutines (R1).
- Build tooling: Makefiles (R4), "building C++ projects" (R3); code review (R4); secure C programming (R4).
- Static analysis and the Core Guidelines profiles (R6).
- Concurrency (R1, R2): threads, mutexes, atomics. Not added; it needs its own hours.

Outdated or at risk for 2026 and the near future
- Teaching raw new/delete before smart pointers is acceptable here because M1 is C memory and M4 moves to ownership types; it would be at risk if raw pointers remained the default in C++ weeks.
- No static analysis or Core Guidelines checking in the original plan; memory-safety guidance now makes this part of normal practice.
- Naming a compiler or language standard version is avoided in the plan ("current release"); I could not confirm current standard numbers from an official page, so none is stated.
- Concurrency, coroutines, ranges and concepts are expected in "modern" references but belong to a later course at ADIVAS's hours.

## 5. Recommendation

- Hours: keep 80. They are above the self-paced Coursera references (30 to 38 h) and above MIT's class time because ADIVAS includes 48 supervised lab hours and a viva-assessed capstone. Lengthening is not supported: the missing items (concurrency, coroutines, concepts) are a separate course, and the small modern items fit inside existing hours. Shortening would cut lab time that carries the debugging and capstone evidence. Confidence in this point: medium to high.
- Calendar: 8 weeks at 10 h a week matches the 10 h a week used by R1 and R2, so it is reasonable for college students and professionals. It is demanding for Class 11-12 learners who already work on school timetables; for school batches, 10 weeks at 8 h a week is a safer option.
- Pace options (my arithmetic): standard 8 weeks at 10 h; intensive about 4 weeks at 20 h a week, only for professionals or college students with free days (pointer and ownership ideas need absorption time, so I would not go shorter than 4 weeks); weekend, two sessions about 5 h each a weekend gives 8 weeks, or 8 h a weekend gives 10 weeks. Keep a gap between sessions for debugging practice.
- Add (inside existing hours, a few minutes each): bounded copies and checked size arithmetic in C; operator overloading for a record; std::optional, std::variant, string_view and span with their bounds and lifetime traps; virtual functions and a virtual destructor with unique_ptr to a base; a static analyser and the Core Guidelines profiles; structured bindings; Makefile or CMake; a peer code review.
- Move: hash tables to week 3 (module 2) and binary search trees to week 4 beside the STL map and set.
- Drop or shrink: the repeated "recap of ownership" lines and some repeated container timing.
- Do not add: threads, atomics, coroutines, ranges and concepts in depth.
- Confidence: medium. Reasons: only a few comparable programmes could be read (the two Indian NPTEL pages could not), the references mix self-paced estimates with taught hours, the only official hours figure is a general developer qualification, and no local employer evidence was found. The direction (keep 80 h, add safety-oriented modern items, no concurrency) is robust; the exact pace numbers are not.

## 6. Unverified

- NPTEL IIT Kharagpur C++ course duration, weekly list and exam format (pages unreadable; search snippet only).
- IIT Bombay "Introduction to Programming through C++" 12-week outline (search snippet only).
- SSC/Q0508 Junior Software Developer level and hours (conflicting snippets); SSC/Q0511.
- Whether the Stack Overflow 2025 numbers carry a publication date; any C++ or C figure for India specifically.
- CISA percentage claims (two-thirds, 70%) and any roadmap deadline: seen only in secondary search results.
- R1's "Beginner" label versus its advanced content, and R2's mismatch between listed hours (30) and 4 weeks at 10 hours; both are stated on the pages as found.
- MIT 6.S096 is from 2014 and predates modern standards; treat as structure evidence only.
- Current C++ standard and compiler version numbers (not checked; deliberately absent from the overlay).
- Any evidence of what Madurai or Tamil Nadu employers need from C/C++ entry-level candidates.
