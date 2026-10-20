# Learner-first experience: handover (2026-10-18)

Goal: **Learner goal → suitable route → credible evidence → clear learning commitment → informed enquiry → supported learning.**
Status: **live since 2026-10-20 as release 47** (migration 040 applied to both databases). Companion documents: `42-COURSE-REVIEW.md` (+ `42-course-matrix.csv`, `42-sources.md`), `43-FLAGSHIP-ROUTES.md`, `44-CURRICULUM-PROPOSALS.md`.

## 1. Verified current-state findings
See `42-COURSE-REVIEW.md` §2 (Working / Defective / Missing / Awaiting). Headline facts: 68 programmes in the catalogue; every course outline is a draft under academic review; no trainer, centre-photo, student-work or testimonial content exists; fees are correctly hidden from the public.

## 2. Implemented (P0 and P1)

| Area | Change | Files |
|---|---|---|
| Hero and CTAs | "Build skills you can show." with the brief's subheading; primary **Find my learning path**, secondary **Try a 60-second sample challenge** (real 60-second timer, now pausable); WhatsApp/call/directions and "Request counselling" beside the hero | `app/school-home.tsx`, `app/genz-home.tsx` |
| Homepage order | Hero → Choose your goal → Flagship routes (+ browse by subject, batches) → What learners build (labelled project briefs, not student work) → Learning model → Facts → Certificates and career support → Sample challenge → Madurai centre and FAQs → final CTA. Removed duplicated tools: skill map, Future Lab, "Three ways", repeated subject list | `app/school-home.tsx`, `school.css` |
| Learner-intent layer | Six goal pages `/school/for/{my-child, college, career, work, restart, business}` with language, starting point, routes, outcomes, evidence, counselling questions, FAQs (FAQ markup matches visible text) | `lib/audiences.ts`, `app/school/for/[slug]/page.tsx` |
| Flagship routes | Eight routes from real programmes; length and weekly effort derived from published hours; projects, checks, certificate, career scope, live batches, fee-enquiry action; every "why" checked against course content | `lib/flagship-routes.ts`, `app/school/routes/**`, `lib/ops.ts openBatchesFor` |
| Certificates & recognition | Issuer, credential type, requirements as enforced in code, what verification confirms, Skill Passport levels and privacy, curriculum review status | `app/school/certificates/page.tsx` |
| Course pages | New server-rendered "Before you decide": who it is for, prerequisites (no longer hidden), how learning is checked, language, certificate, career support, routes that include it, FAQs | `app/course-facts.tsx`, course page |
| Path finder | Added the missing study-time question; up to 3 suggestions; answers kept in the URL (reload/Back/share); `?stage=` from goal pages; "Ask a counsellor about these suggestions" sends the answers and suggestions with the enquiry; parent/guardian heading for school stage; stated it is not an aptitude test | `app/path-finder-client.tsx`, `lib/path-finder.ts` |
| Skill Challenge | Can start **without signing up** (sign-up only emails the result); removed unverified "about 10 minutes"; fixed Tamil "twenty" → fifteen; AI challenges use only AI & Data questions; 28 quarantined items held back | `app/challenge-client.tsx`, `lib/challenge.ts`, `lib/quarantine.ts` |
| Enquiries | Centre-visit request type; optional preferred call time; landing page and utm_medium/referrer host stored; school contact form now also creates an assigned counsellor lead (no second email); fee-request email label bug fixed; "Book…" options renamed "Request…"; counsellors see page and preferred time | `lib/leads.ts`, `app/lead-form.tsx`, `app/api/portal/route.ts`, `lib/enquiry.ts`, leads page, migration 040 |
| Honest claims | Placements page and homepage now match what is built (self-service resume builder, AI interview practice, Skill Passport wording, school learners excluded, "We prepare you for employment; we do not guarantee employment") | `app/school/placements/page.tsx`, homepage |
| Terminology | "Capstone" → "Portfolio Project" in all visible course text (internal keys and file ids unchanged) | `content/courses/*.json`, `lib/proposed-ai-courses.ts`, `lib/weekly-paper-content.ts`, `content/weekly-papers/*` |
| Catalogue | "Who it is for" filter (school uses the finder's rule because course audience data is too broad); Back/Forward restores filters | `app/catalogue.tsx`, catalogue page |
| Analytics | 13 new anonymous events (goal, finder start, recommendation, route, sample/challenge, enquiry start, phone/WhatsApp/directions); references limited to course ids or short codes; database constraint widened; funnel adds intent counts and enquiries by entry point | `lib/events.ts`, `app/track.tsx`, migration 040 |
| SEO and NAP | Routes, goals, certificates and AI pathways in the sitemap; phone defined once (`lib/site.ts`) and used by structured data and pages | `app/sitemap.ts`, `lib/seo.ts` |
| Navigation | Header: Learning routes, Courses, Find my path, Certificates, Placements, Speak to ADIVAS | `app/education.tsx` |
| Accessibility | Pausable timer (WCAG 2.2.1); 44px phone and project links; no horizontal scroll at 360 px on new pages | CSS |

## 3–6. Course review, routes, proposals, assessment mapping
`42-COURSE-REVIEW.md`, `43-FLAGSHIP-ROUTES.md`, `44-CURRICULUM-PROPOSALS.md` (all proposals **awaiting academic approval**; nothing in course outlines was changed except the Portfolio Project wording).

## 7. Website and enquiry flow
Enquiry statuses are kept distinct in wording: "We have your request" (stored), a counsellor confirms any visit or demo; nothing claims a confirmed booking or admission. WhatsApp/phone clicks are counted as intent only, never as leads.

## 8. Test results (local demo, 2026-10-18)

| Check | Result |
|---|---|
| Type check | Passed |
| Unit tests | **585 passed, 0 failed** (incl. new `tests/learner-journeys.test.mjs`) |
| End-to-end (API) | **508 passed, 0 failed** |
| Acceptance journeys J1–J7 (`scripts/ui-flow-journeys.mjs`) | **26 passed, 0 failed**: parent, college, professional callback, accounting, sample challenge, counsellor context, signed-out visitor |
| Browser suites: staff 9, LMS 55, studio 15, shell 21, public 48, general 25, home 64 | **All passed** (clean ordered run on a fresh demo) |
| UI audit, 182 screens × roles × desktop/phone | 11 findings: small phone links on My day and leads (**fixed**), expected 403s for admins on fee pages, two demo-data gaps (pre-existing) |
| Performance | Lab, slow-4G + 4× CPU, cold cache, 390 px, median of 3. **Before** (release 46): home LCP ≈1.0 s, CLS 0, 479 KB (161 KB JS); catalogue ≈1.0 s, 439 KB; course page ≈1.0 s, 450 KB. **After** (release 47): home ≈0.97 s on repeat runs (one run 1.4 s: variance), CLS 0, 453 KB (155 KB JS); catalogue 1.2 s, 400 KB; course page 1.07 s, 413 KB; route page 0.88 s, 401 KB. LCP element on home: the hero sentence. Lab figures, not real-user data |
| Not executed | Screen-reader pass with a real assistive technology; WCAG 2.2 AA audit with an automated checker such as axe (not installed); real-device testing on slow connections |

Known test caveat: browser suites must run on a fresh, warmed demo with no file edits during the run (the development server reloads pages), and the staff suite before the journey suite (it expects an empty lead board).

## 9. Missing content and business decisions (exact inputs needed)

1. **TCPS wording**: the site says "Authorized Study Centre of TCPS IT Education Pvt Ltd". Your brief prefers "Authorised Training Centre of TCPS IT Education". Not changed: please confirm the authorised wording and which programmes it covers.
2. **Academic approval**: every course and every question is a draft. Public samples therefore use draft items (disclosed). Decide who approves, and whether drafts may appear in public samples.
3. **Opening hours** (for the centre section and local-business structured data).
4. **Trainer profiles, centre photos, consented student work and testimonials**: none exist; the proof sections show labelled project briefs only.
5. **Delivery capacity per route**: trainers, lab seats, licences (Power BI, AutoCAD, TallyPrime), AI API budget; delivery mode per batch.
6. **Certification**: any additional certificate cost; whether attendance may be treated as met when no classes are recorded (current code does so); project requirement for courses without a policy.
7. **Career support quantities and eligibility** (number of resume reviews or mock interviews, support period) — not published until approved.
8. **Course audience data**: nearly every course lists school learners; needs academic correction (the catalogue filter compensates with the finder's rule).
9. **Tamil review**: new Tamil strings in the Skill Challenge intro and buttons, and the pause button.
10. **Scheduling**: whether demo/visit requests should get a real booking flow (today they are requests a counsellor confirms).

## 10. Configuration, migration and deployment status
- New migration `gcp/migrations/040_lead_visit_and_context.sql` (additive: request type `visit`, `callback_window`, `landing`, wider event-name constraint). Old code keeps working after it runs.
- No new environment variables. `TRUSTED_PROXY_HOPS=2` from release 44 stays.
- Deployed 2026-10-20 (release 47). Live checks: all new pages 200, unknown route 404, 14 route/goal URLs in the sitemap, no fee amounts or price markup on public pages, leads API refused when signed out. Live form journeys were **not** run (they would create real leads and emails); they passed locally.

## 11. Recommended next action
Send the academic team `44-CURRICULUM-PROPOSALS.md` and the 10 decisions above (start with TCPS wording, academic approval process and opening hours, which unblock the most).
