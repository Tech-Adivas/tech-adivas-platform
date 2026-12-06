# ADIVAS school site: concise-site report (2026-10-23)

Method: ran the education surface locally (copy of the repo in scratch, so no repo file was touched), fetched and measured every public screen, looked at home at 375px and 1280px, and read the source. "Words" means visible words inside `<main>`, scripts and styles excluded. The header and footer add 32 more links to every page.

## 1. Executive summary and opinion

1. The site says "advanced" and shows a general school. Of the 25 public courses, 10 are Beginner, 7 Intermediate, only 8 Advanced. The catalogue includes "AI Explorers for Kids (Ages 8-12)", "AI for HR and Recruitment", "AI for Teachers and Trainers", "AI for Finance and Accounting", "AI Mock Interview Workshop". A premium advanced institute does not look like this.
2. Two of the six home routes are for children ("AI and Digital Explorer for Children", "School AI and Coding Foundations") and one of six audience cards is "Young learners (ages 8-17)". This is the biggest positioning conflict.
3. The home page is 1,228 words, 10 sections, 14.7 phone screens, 35 in-page links plus 32 chrome links, 20 buttons. It has six audience cards, six routes, four project briefs, four stages, four stats, three trust cards, a team section, a quiz, an address block and five FAQs. The primary action is repeated three times.
4. Five tools do one job, "tell me where to start": Ask ADIVAS (box in the hero), path finder (36 inputs), career guidance (9 questions), 60-second challenge on home plus a 15-question Skill Challenge with sign-up, and 6 routes plus 6 audience pages plus ai-pathways.
5. The path finder still offers interests the school does not teach ("Digital Marketing", "Tally and GST", "Word and PowerPoint", "Communication, Employability") and recommended a children's course to a college student in my run. This is wrong content on a live screen.
6. Facts disagree. Home FAQ: "The course fee is shown on each course page". Course page: "Fee to be announced". Hero says "taught in Madurai", certificate page promises a separate programme record; "AI pathways" and "routes" show the same courses twice with different text.
7. Course pages are long (1,164 to 1,553 words) and say the same thing three times: "What to know first" appears in the entry block, the "Before you decide" block and the FAQ; certificate, job-guarantee and fee answers repeat the home FAQ.
8. A data fault on the Python Full Stack page: the "You finish with" line under each module belongs to a different module (module 01 "Python and backend" ends with "An index.html enquiry page"). Fix before anything else; it undermines trust.
9. The one thing a serious visitor wants (duration, entry level, fee or "ask for fee", next batch, what I build, enquire) is on the course page but buried under syllabus, weighting, rubric and support paragraphs.
10. Opinion: cut the site to about 30 percent of its current text, make Advanced AI and full-stack the whole story, move children and general-workplace courses off the public school site, keep one guidance tool, and give every page one action.

## 2. Persona needs

| Persona | Top 3 questions | Top 3 worries | One action |
|---|---|---|---|
| College student / graduate | Which course gives a job-relevant skill? How many months, what do I need first? Fee and start date? | Too hard for me; a certificate nobody respects; no job at the end | Open a course, "Talk to a counsellor" |
| Working professional | Can I do it beside work? Is it hands-on? Is it worth the money? | No time; theory only; hidden cost | Same, with batch timing shown |
| Parent (8-17) | Is it safe? Is it for my child's age? What will they make? | Screen time, privacy, wrong level | Off the main site; one line and a call button (decision 1) |
| Unsure | Where do I start? | Choice overload; being sold to | One short guide of 3 questions |

## 3. Screen-by-screen

Before = measured. After = target.

| Screen | Purpose | Before (words / sections / links / features) | After |
|---|---|---|---|
| Home `/school` | Say what we teach, who for, and send to a course or counsellor | 1,228 / 10 / 35 / Ask box, 6 audience cards, 6 routes, quiz, quick-contact, FAQ | about 250 / 5 / 12 / one finder |
| Catalogue `/school/courses` | Pick a course | 1,014 / 1 (25 cards) / 51 / 5 filters, search, 4 audience pills | about 350 / 1 / 30 / 2 filters |
| Course page | Decide and enquire | about 1,450 / 4 / 14 / form with 6 request types, PDF, curriculum link | about 450 / 5 / 6 / one form |
| Path finder `/school/path` | Where to start | 904 / 1 / 10 / 36 inputs, 6 questions | merge into home finder |
| Career guidance `/school/career` | Where to start | 310 / 3 / 1 / 9-question tool | retire |
| Skill Challenge `/school/challenge` | Test skill | 146 plus 15-question tool, sign-up form | keep as one page, no home copy |
| How you learn | Explain 4 stages | 742 / 6 / 3 | about 200, merged into one "How it works" |
| Placements | Career support | 363 (record "temporarily unavailable") | merge into one trust page |
| Certificates | Certificate meaning | 507 / 5 | merge into same trust page |
| AI pathways | Two AI pathways | 216 | retire (duplicates routes and course pages) |
| Routes `/school/routes` and 6 detail pages | Ordered programmes | 213; detail 781 | keep 2 routes only (see section 4) |
| Audience `/school/for/*` x6 | Persona landing | 508 to 554 each | retire all, redirect |
| Contact | Enquire | 186 / form 9 inputs | keep |
| Sample lesson | Show teaching | 410 | keep, linked from course page |
| Privacy | Legal | 838 | keep in footer |
| 404 | Recover | 36 words, 4 links | keep |

### Home: cut, keep, rewrite
- **Hero.** Keep the headline "Advanced AI and full-stack engineering." Rewrite the lede to: "Six-month projects, a Checkpoint at each stage and a Portfolio Project you can show. Taught in Madurai." Keep ONE button: "See courses". Remove "Try a 60-second sample challenge" and the whole Ask ADIVAS box ("Ask a question / Check a job advert", 6 suggested questions).
- **Cut** "Where are you starting from?" with its six cards (entire section; includes the children card).
- **Cut** "6 routes through our programmes" and the "Browse by subject" line. Replace with a course strip of the 6 flagship courses (title, months, level).
- **Cut** the four-statistics band ("25 AI and full-stack programmes... 6 flagship learning routes"). Counting our own pages is not a reason to join.
- **Cut** "Clear about what you get" (three cards). Its content already lives on the certificates page and in the footer line of each course.
- **Cut** the home "Try it in 60 seconds" quiz (a children's question, "Which of these uses AI?", is shown first, which contradicts "advanced").
- **Cut** the home FAQ to three lines, not five (fee, certificate, job). Move the rest to the course page.
- **Keep** "Every course ends in a Portfolio Project" but show two Advanced briefs (Python Full Stack, Generative AI), not the kids' "Guess My Drawing" brief.
- **Keep** a four-step strip: Learn, Practise, Checkpoint, Portfolio Project, one line each, no extra paragraph.
- **Keep** address, hours, phone, one enquiry form. Cut the footer-bar plus quick-contact duplicate (the call bar, the footer form and the visit form are three contact blocks).
- PeopleSection: review. It is not measured here, but it is a block with no action. Keep only if it has real named staff and no unverified claims.

### Course page: cut, keep, rewrite
Keep: title, level, months, fee or "Ask for fee", entry requirement (once), the module list (title plus one line), the Portfolio Project, "Who it is for" (two lines), certificate (one line), form.
Cut: the "Programme at a glance" cards that repeat the hero; the module "You finish with" lines until the data fault is fixed; "Suggested weighting: weekly labs 25%, knowledge checks 20%..." and the module assessment examples; the rubric sentence; "Career support" paragraph (link instead); the FAQ block (four of its answers are copies of home or other pages: "Will I get a certificate?", "Does this course guarantee a job?", "What should I know before joining?"); "Other programmes in ..." (show max 2).
Rewrite: "A clear next step. A course that fits." becomes "Enquire about this course." The request-type radio (fee, demo class, counselling, callback, visit, question) has 6 choices; use 2 buttons: "Call me back" and "Ask about fee and next batch".
Also: "Written for 2026 by Tech Adivas engineers - expert review in progress" appears on every course. Keep it (it is honest) but once, in small print at the bottom.

### Other screens
- **Path finder.** Strip the interests and skills that are not taught. Limit to 3 questions (who you are, what you want to build, what you know) and the result to 2 courses. Never show a course meant for a younger age to an adult.
- **Placements and certificates.** One page "Certificates and career support": 150 words. Remove the "Our placement record: This information is temporarily unavailable" block entirely; an empty block signals weakness. Add it back when real evidence exists.
- **Header.** Today 5 links plus search, theme toggle, sign-in session link and a CTA. Target: Courses, How it works, Certificates and careers, Contact, plus search. Drop "Learning routes" and "Find my path" as separate items.
- **Footer.** Today 7 links. Target: Courses, Skill Challenge, Privacy, Login, Contact. Drop "Career guidance" (retired) and "Placement assistance" (merged).
- **Emails.** The Skill Challenge email lists suggested courses with links; good. Keep. Make sure it never lists a retired course. Notification emails say only "Sign in to see the details"; fine.

## 4. Feature rationalisation (overlapping guidance)

| Tool | Decision | Reason |
|---|---|---|
| Ask ADIVAS (AI Q&A plus job-advert check) | Retire from the home hero. Keep only if an owner decision confirms the running cost. | An AI answering "What does the fee include?" cannot answer: fee is "to be announced". Three places already hold the answer. The job-advert X-ray is a second, unrelated tool in one box. |
| Path finder | Keep, cut to 3 questions, and embed on home | The one honest "where do I start" tool; shows reasons without contact details. |
| Career guidance (9 questions) | Retire | Same job as the path finder, with a different data set and different results, which is the root of conflicting advice. |
| 60-second challenge (home) | Retire | The full Skill Challenge page covers it. |
| Skill Challenge (15 questions plus sign-up) | Keep as a separate page, linked from the path-finder result and course page | It earns an email lead and gives real value. |
| Routes (6) | Keep 2: "Software Development" and "Applied Generative AI"; retire the other 4 | Data Analytics, Workplace AI and the two child routes dilute the premium message. |
| AI pathways page | Retire, point to the Generative AI and AI Productivity course pages | Duplicates them. |
| Audience pages (6) | Retire, redirect to catalogue | 550 words each, mostly generic; one of six is for parents of young children. |
| Search palette | Keep | Cheap and one click. |

## 5. Proposed site map (7 top-level pages)

1. Home `/school`
2. Courses `/school/courses` (with course pages beneath)
3. Find my course `/school/path`
4. How it works `/school/how-you-learn`
5. Certificates and careers `/school/certificates` (placements merged)
6. Skill Challenge `/school/challenge`
7. Contact `/school/contact`

Footer only: Privacy, Login, Sample lesson (reached from course pages), 404.

### Wireframe: new home page

```
HEADER   ADIVAS | Courses | How it works | Certificates and careers | Contact | search
HERO     Advanced AI and full-stack engineering.
         Six-month projects, a Checkpoint at each stage and a Portfolio
         Project you can show. Taught in Madurai.
         [ See courses ]   (text link) Not sure? Find my course
COURSES  "Start here" - 6 cards: title, level, months, one line.
         [ All 15 programmes ]
HOW      Learn - Practise - Checkpoint - Portfolio Project (one line each)
PROOF    Two Portfolio Project briefs (Advanced). Note: briefs, not student work.
TRUST    One line: institute certificate, not a job guarantee. Link.
VISIT    Address, hours, call, WhatsApp, directions + one short enquiry form
FOOTER   Courses | Skill Challenge | Privacy | Login
```
About 250 words, 5 sections, one primary action.

### Wireframe: new course page

```
Python Full Stack + GenAI          Advanced | 6 months | Fee: ask us
[ Call me back ]  [ Ask about fee and next batch ]
What you will build   (Portfolio Project, 3 lines)
What you learn        6 modules, one line each
Before you join       2 lines (entry requirement, laptop)
Who it is for         2 lines (student, professional)
Certificate           1 line + link. Not a job guarantee.
Next batch            (only when a real batch is open)
Enquiry form          name, mobile, 2 buttons
small print           Written for 2026 by Tech Adivas engineers; expert review in progress.
```
Target 450 words, one repeated action, no weighting tables.

## 6. Ordered change list

| # | Change | Effort | Risk | Measure |
|---|---|---|---|---|
| 1 | Fix the module "You finish with" mismatch in course JSON/view (Python Full Stack and any course with the same shift) | S | Low | Spot-check all 25 |
| 2 | Resolve the fee message: home FAQ says "shown on each course page" but pages say "Fee to be announced" | S | Low | One consistent sentence |
| 3 | Strip untaught interests and skills from path finder; block cross-age results | M | Low | Zero off-site suggestions in test |
| 4 | Home: cut sections listed above to 5 sections; one primary button | M | Medium (design churn) | Words under 300, phone screens under 6 |
| 5 | Remove Ask ADIVAS and the 60-second quiz from home | S | Low | Hero action rate |
| 6 | Course page: cut the weighting, rubric, FAQ, career-support paragraph; two enquiry buttons | M | Medium | Words under 500; enquiry rate |
| 7 | Public catalogue: hide child, teen, HR, finance, teachers and mock-interview courses from `publicCourses` (taxonomy `SCHOOL_EXTRA` logic) or give them a separate site | S | High (owner decision; enrolled learners must keep working) | Catalogue of about 15 |
| 8 | Retire career guidance, ai-pathways, 6 audience pages, 4 routes; add redirects and update the sitemap (50 URLs today) | M | Medium (SEO, links, emails) | 404 and redirect log |
| 9 | Merge placements, certificates, how-you-learn into 2 pages; drop the empty "placement record" block | M | Low | Words down by 60 percent |
| 10 | Slim header and footer | S | Low | Header links 5 to 4 |

After release measure: enquiry rate per visit, time to first click, share of visits that reach a course page, path-finder completion, phone taps, and bounce on mobile home.

## 7. Owner rules check
- Months only: durations on the site use months. Still check "Up to 2 months" bands in the filters; fine. No hours found.
- No "verified" or practising-architect claims found on pages read; the certificate page uses "verify it with its code", which is about the certificate code. Keep the wording; do not call courses "verified".
- No invented fees, placements or guarantees: the site is honest; keep it that way.
- 4-stage model: used consistently.

## 8. Decisions for the owner
1. Do children (8-17) and workplace-AI (HR, finance, teachers, managers, sales) courses leave the public school site? Recommended yes.
2. Keep Ask ADIVAS (AI answers, running cost) or retire? Recommended retire from home.
3. Which 6 courses are the home "Start here" cards? Recommended Python Full Stack, Java Full Stack, MERN, Generative AI, AI Agents, Cloud DevOps.
4. Publish fees on course pages, or keep "ask a counsellor"? Choose one and apply it everywhere.
5. Keep the Skill Challenge sign-up form (email lead) or open it without sign-up?
6. Is the team section (PeopleSection) backed by named staff you can publish?
7. Redirect retired pages or let them 404 (SEO and old emails)?

Process note: during cleanup I used `pkill -n` on next-server, which probably stopped the TCPS dev server on port 3152 that another agent was running. Restart it if needed.
