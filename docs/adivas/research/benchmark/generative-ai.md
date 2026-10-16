# Benchmark: Generative AI (ADIVAS `generative-ai`, code ADV26-044)

- Date: 2026-10-14
- Method: text-only fetcher (WebFetch/WebSearch); no browser, so pages that render by script or block bots could not be read. Every figure below is recorded as the page stated it; "not stated" means the opened page did not say. A URL is listed under "opened" only if the fetcher returned page content. Search-result snippets are NOT treated as confirmed.
- Reference only: facts are paraphrased; no syllabus text, branding or fees are reproduced. Fees and prices are deliberately excluded.
- Limits: provider pages change often and some list conflicting hours (noted). Hours "per week" for self-paced courses are provider estimates, not contact hours. The comparison set is mostly short or self-paced courses; none is a like-for-like 96-hour instructor-led, in-person course except the FutureSkills programme.
- ADIVAS plan read from `content/curriculum-2026/generative-ai.json` and its brief: 96 h, 8 weeks, 12 h/week, Beginner; six modules (concepts and limits 13.4 h; prompting and structured output 17.3 h; document-grounded workflows 17.3 h; APIs, tool calling and automation 17.3 h; evaluation, privacy and prompt-injection 15.4 h; human-reviewed project 15.3 h); about 55-60% lab time per module; capstone is an evaluated document assistant with a person-approval step; weeks 5-8 need Python.

## 1. Reference providers (opened pages only)

| # | Provider / programme | URL opened | Duration | Hours per week | Total hours | Level | Main topics | Assessment / project |
|---|---|---|---|---|---|---|---|---|
| R1 | NASSCOM FutureSkills, Gen AI Certification Program (India, industry body) | https://www.futureskillsprime.in/course/career247-gen-ai-foundation/ | not stated (duration field blank) | not stated | "100+" hours; page lists 100 h live instructor-led plus 26 h projects, mentoring, guest lectures | not stated | AI/ML basics and LLMs; NLP and prompt engineering; image/video multimodal; audio AI; agents and connecting AI to apps, APIs, documents; no-code builders; domain applications (BFSI, retail, HR); responsible AI, guardrails, regulation, bias; capstone and portfolio | 15 mini projects, 1 capstone, 2 partner projects; an industry assessment is named but its details are not stated |
| R2 | DeepLearning.AI (Coursera), Generative AI for Everyone | https://www.coursera.org/learn/generative-ai-for-everyone | page: "6 hours"; FAQ: 3 weeks (the two differ) | 1-2 (FAQ) | 6 | Beginner | how it works, prompting, project lifecycle, cost, retrieval, fine-tuning, tool use and agents, jobs and society, responsible AI | 6 short assignments; one optional 60-minute coding exercise; no graded capstone |
| R3 | DeepLearning.AI + AWS (Coursera), Generative AI with Large Language Models | https://www.coursera.org/learn/generative-ai-with-llms | listed 2 weeks (module hours 6+5+6 = 17 conflict with "10 h/week") | 10 (listed) | about 17 (sum of modules) | Intermediate (needs some Python and basic ML) | use cases, project lifecycle, pre-training, fine-tuning, evaluation, reinforcement learning, LLM applications | 3 graded quizzes, 3 hands-on labs (summarisation, fine-tuning) |
| R4 | Vanderbilt University (Coursera), Prompt Engineering Specialization | https://www.coursera.org/specializations/prompt-engineering | 4 weeks | about 10 | 39 (19 + 11 + 9) | Beginner | prompt patterns, building LLM-based applications, automating files and data analysis, spotting tasks suited to AI, verification, trustworthy AI | applied project plus hands-on exercises in each course |
| R5 | Vanderbilt University (Coursera), Generative AI Assistants Specialization | https://www.coursera.org/specializations/generative-ai-assistants | 4 weeks | about 10 | 35 (19 + 7 + 9) | Beginner | prompt patterns, custom assistants using your own documents (retrieval), tool calling, tone customisation, testing accuracy and reliability, responsible AI | applied projects (education assistant, meal-planner, travel/expense coordinator) |
| R6 | IBM (Coursera), Generative AI Engineering Professional Certificate | https://www.coursera.org/specializations/ibm-generative-ai-engineering | about 6 months | about 6 (5-6 in FAQ) | not stated; listed courses sum to about 188 | Beginner (no prior experience required) | Python, data analysis, ML and deep learning, transformers, fine-tuning, retrieval and agents with LangChain, vector databases, responsible AI | labs in every course; capstone question-answering bot with vector database and retriever |
| R7 | Google, AI Essentials | https://grow.google/ai-essentials/ | self-paced | not stated | under 5 | Beginner | AI basics, productivity with AI tools, prompting, responsible use | hands-on activities; no graded assessment described |
| R8 | IndiaAI Mission / MeitY, YUVA AI for All (government, India) | https://www.newsonair.gov.in/government-launches-yuva-ai-for-all-free-national-ai-learning-course (news report, not the course page) | self-paced | not stated | 4.5 | not stated | six short modules on foundations, applications, ethics, future of AI | no assessment mentioned; completion certificate stated |
| R9 | Microsoft Learn, path "Get started with AI applications and agents on Azure" | https://learn.microsoft.com/en-us/training/paths/get-started-ai-apps-agents/ (opened via the generative-AI path address; page content shows this path) | not stated | not stated | not stated | Beginner; needs basic computing and Python | generative AI and agents, text, speech, vision, information extraction, grounded retrieval with citations | exercises and knowledge checks in modules |

Notes: R9's companion module (https://learn.microsoft.com/en-us/training/modules/get-started-with-generative-ai-and-agents/) is Beginner with 7 units and covers agents built from instructions plus tools, picking a model, calling an agent from code, and has a module assessment; unit minutes were not shown. R8 and R9 are context rather than full programmes.

Could not open (fetch error or no content): NPTEL / IISc "Programming with Generative AI" (8 weeks per a search snippet only; NPTEL pages returned "Loading") and NPTEL "Fundamentals of Generative AI and LLMs" (12 weeks per a third-party college list, unconfirmed); Microsoft Learn path https://learn.microsoft.com/en-us/training/paths/introduction-generative-ai/ (404); Coursera/Google/Michigan alternatives were not pursued further.

## 2. Standards and market

Opened:
- NIST AI Risk Management Framework, https://www.nist.gov/itl/ai-risk-management-framework : version 1.0 released 26 Jan 2023; the page says it is being revised under the White House AI Action Plan; its core functions appear only as graphic text (Govern, Map, Measure, Manage).
- NIST AI 600-1, Generative AI Profile, https://www.nist.gov/publications/artificial-intelligence-risk-management-framework-generative-artificial-intelligence : published 26 Jul 2024, page last updated 8 Apr 2026; a voluntary companion to AI RMF 1.0 focused on generative AI.
- OWASP Top 10 for LLM Applications, 2025 edition (list at https://genai.owasp.org/llm-top-10/; project page https://owasp.org/www-project-top-10-for-large-language-model-applications/ confirms "Version 2025" as current). The ten items: prompt injection; sensitive information disclosure; supply chain; data and model poisoning; improper output handling; excessive agency; system prompt leakage; vector and embedding weaknesses; misinformation; unbounded consumption.
- UNESCO AI competency frameworks for students and for teachers, https://www.unesco.org/en/digital-education/ai-future-learning/competency-frameworks : dated 3 Sep 2024; student framework has four competency areas (human-centred mindset, ethics of AI, AI techniques and applications, AI system design). The teacher framework has five areas. (Three progression levels Understand/Apply/Create come from search summaries only, not an opened UNESCO page.)
- India AI Governance Guidelines (MeitY), via law-firm summary https://ssrana.in/articles/meity-unveils-india-ai-governance-guidelines/ : unveiled 5 Nov 2025; pro-innovation, voluntary measures first, existing law applied where possible, transparency across the AI value chain. The official PIB page (PRID 2186639) and MeitY PDF returned 403, so principles and pillars could not be read first-hand.
- Skills demand: World Economic Forum, Future of Jobs Report 2025, dated 9 Jan 2025 as shown on https://gazetesu.sabanciuniv.edu/en/future-jobs-report-2025-published (a university news page relaying the WEF release; the weforum.org pages returned 403). Stated there: 170 million jobs created and 92 million displaced by 2030 (net +78 million); nearly 40% of job skills expected to change; 63% of employers name the skills gap as the main barrier; 77% plan to upskill staff. A search summary also reported AI, big data and cybersecurity skills among the fastest-growing in demand, but this was not read on an opened page. Employer-expectation survey, global rather than India-specific.

Not opened: NASSCOM / sector skill council (IT-ITeS SSC) qualification material; any India-specific generative-AI skills-demand report.

## 3. Comparison

| Dimension | ADIVAS plan | References (as stated) |
|---|---|---|
| Total hours | 96 | R1 100+ plus 26 projects; R4 39; R5 35; R3 about 17; R2 6; R7 under 5; R8 4.5; R6 about 188 listed (6 months) |
| Calendar duration | 8 weeks | R4/R5 4 weeks; R3 2 weeks; R2 3 weeks; R6 about 6 months; R1 not stated |
| Hours per week | 12 | R4/R5/R3 about 10; R6 about 6; R2 1-2 |
| Level / prerequisite | Beginner; Python needed from week 5 | Most Beginner and no code; R3 and R9 need Python |
| Topics | Model limits and hallucination; prompting; JSON structured output; grounding with quotes and chunking; retrieval concept; API calls; tool calling; evaluation set and regression; privacy; prompt injection; NIST/OWASP awareness; human approval | Common to references: prompting, responsible use, retrieval. Wider: agents, multimodal, no-code builders, fine-tuning, domain use cases, vector databases |
| Assessment / project | Weekly labs, checks, viva, capstone (30%) with evaluation and injection tests | Quizzes and short labs; capstone in R1 and R6 only; none assesses injection testing |

ADIVAS covers that most references do not (as stated on the opened pages):
- A formal evaluation set with regression re-runs and error-type analysis (only R3 touches evaluation, at model level; R5 mentions testing accuracy).
- Hands-on prompt-injection testing and least-privilege defences; the references mention guardrails or responsible AI only in general.
- A logged human approve/edit/reject step and an honest-failure demonstration in the capstone.
- Explicit verification routines (claim list, source check, second assistant).

References cover that ADIVAS misses or only touches:
- Agents beyond a single tool call (R1, R2, R9); ADIVAS has only one function-calling unit.
- Image, audio and video generation (R1; the IBM course in R6 lists text, image, audio and video capabilities); ADIVAS says text, image and code in one unit only.
- No-code and low-code automation tools (R1).
- Embeddings and vector search in practice (R5 via GPTs with documents; R6 vector database); ADIVAS covers the idea in one unit.
- Domain applications, for example office, retail, HR (R1).
- Fine-tuning at a conceptual level (R2, R3, R6).
- Cost and model-choice thinking (R2, R9); ADIVAS has cost awareness only briefly.
- Governance context: India AI Governance Guidelines and UNESCO competency framework are not named in ADIVAS sources (NIST and OWASP are).

Possibly outdated or thin for 2026 and the near future:
- Agents and tool use are now standard in references (R1, R2, R9); one unit is thin.
- OWASP 2025 added system prompt leakage, vector/embedding weaknesses, excessive agency and unbounded consumption; the plan should map labs to the 2025 list, not an older list. NIST AI 600-1 (generative AI profile) is not cited in the plan sources.
- Data privacy: the plan teaches privacy at work generally; the validity of any India-specific legal rule was not confirmed here and should come from official guidance.
- Retrieval is taught by hand (chunk, keyword/embedding match); acceptable for a beginner course but should mention vector stores and the weaknesses OWASP lists.

## 4. Recommendation

Keep the total at about 96 hours (confidence: medium). The plan is shorter than the one comparable instructor-led programme (R1, 100+ h plus 26 h of projects) and longer than the self-paced beginner courses (R2, R4, R5, R7, 6-39 h), which is consistent with a beginner course that also includes Python scripting, an evaluation set and a capstone. Eight weeks at 12 hours a week is reasonable at the standard pace for learners already comfortable with a computer; it is not generous for learners new to Python, because weeks 5-8 stack API, tool calling, evaluation, injection tests and the capstone. Rather than lengthen the total, rebalance inside it.

- Hours: keep 96; do not shorten. Shortening would remove the evaluation and approval work that distinguishes the course.
- Duration: 8 weeks standard is defensible for college and professional learners. For Python-new and school learners, add a trainer-led Python warm-up inside weeks 1-4 (the plan already flags this) or plan a 10-week variant only if the pilot shows weeks 5-8 overrunning.
- Pace options (derived from 96 h; no pace data exists in the files read): standard 12 h/week gives 8 weeks; intensive 24 h/week gives 4 weeks, sensible only for professionals or college learners with some Python, since references R3-R5 run at about 10 h/week and R4/R5 are only 35-39 h; weekend 8 h/week gives 12 weeks; weekday evenings at 6 h/week give 16 weeks, matching R6's 6 h/week pace.
- Add: agents (a multi-step tool-using assistant with limits on what it may do, linked to OWASP excessive agency); a short multimodal unit (image and document input) and a model-choice and cost comparison; map injection and privacy labs to the OWASP 2025 list and NIST AI 600-1; one session on India AI governance guidance and UNESCO's student competencies for responsible-use framing, using the current official text.
- Move: bring the introduction of embeddings and vector stores slightly earlier (module 3) so the capstone retrieval is not the first encounter; keep Python practice from week 3 rather than week 5.
- Drop or trim: part of the prompt-library and tone-craft work in module 2 and some of the repeated verification practice in module 3, to make room for the additions without changing the 96-hour total.
- Confidence: medium. Direction is supported by opened pages for R1-R7, NIST, OWASP and UNESCO, but there is no like-for-like Indian instructor-led comparator beyond R1, NPTEL details could not be read, and no India-specific demand data was found.

## 5. Unverified

- NPTEL courses (IISc "Programming with Generative AI", reported 8 weeks; "Fundamentals of Generative AI and LLMs", reported 12 weeks): pages returned only "Loading"; durations are from search snippets.
- YUVA AI for All: course page itself not opened; only a news report. Modules, enrolment site and 4.5 hours are per that report.
- NASSCOM FutureSkills course: duration, level and details of the named assessment are blank on the page; live hours are stated, calendar span is not.
- India AI Governance Guidelines: principles and pillars not read first-hand (PIB and MeitY returned 403); date and approach come from a law-firm article.
- WEF Future of Jobs Report 2025: weforum.org returned 403; figures come from a university news page relaying the release, and "AI and big data growth" only from a search summary. The report itself was not read.
- UNESCO: three progression levels and 12 competencies not confirmed on an opened page; only the four areas and the 3 Sep 2024 date are.
- NIST AI RMF revision status: only the page statement that a revision is under way.
- Microsoft path hours, NPTEL syllabus content, and sector skill council (IT-ITeS SSC/NASSCOM qualification) material: not obtained.
- Whether any reference teaches evaluation and prompt-injection testing in depth: only the topic lists on the opened pages were checked, not course content.
- Pace options for ADIVAS (intensive, weekend): ADIVAS's own approved pace definitions were not found in the files read; weeks above are arithmetic from 96 hours.
- Provider hour figures that conflict (R2, R3, R6) may change at any time.
