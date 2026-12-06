# Homepage conversion report (release 72), 2026-10-23

Implements docs/adivas/35-HOMEPAGE-CRO-BRIEF.md with the owner decisions applied: AI, software, data and cloud only; no Tally, GST or TCPS wording on the school site; concise structure and editorial look kept.

## A. Audit (before this release)
Strengths: one clear page, honest copy, six start-here cards, a working Find my course, call/WhatsApp/directions block, first-party counters with Do Not Track respected.
Weaknesses and barriers:
- The only primary button was "Find my course"; there was no one-tap route to fees and batch details, which is what a ready visitor wants.
- WhatsApp existed only as a generic "Hello ADIVAS" link in the contact block; it did not know the course or the interest.
- Find my course asked three questions before showing anything (no immediate value) and its interest labels were generic ("Building AI applications").
- Results showed a course and one line, with no skills, project, length or next step, and no path to a counsellor.
- Home had no explanation of what is different, no example projects, no FAQ, no closing call to action.
- Measurement: WhatsApp clicks counted but not by source; no interest, finder start/completion, course-level click or campaign data.

## B. Final copy (as built)
- Brand line: ADIVAS School of Future Technologies.
- Headline: "Don't Just Learn Technology. / Build What the Industry Uses."
- Support: "Learn AI, Software Development, Data Analytics and Cloud through guided practice, real-world projects and practical skill assessments."
- Trust: "Engineering-Backed Learning in Madurai. An educational initiative backed by Tech Adivas Software Solutions Pvt Ltd."
- Buttons: primary "Get Fees & Batch Details" (WhatsApp), secondary "Explore Courses".
- Line under buttons: "Offline & Online Batches | Anna Nagar, Madurai". Basis: the batches table allows modes online, offline and hybrid (gcp/migrations 002 and 037) and the Ask facts say some batches run online and others in the classroom. Remove the first half if the owner prefers to promise only what is running today.
- Finder: "Which technology skill could open your next opportunity?" with four chips: AI & Emerging Technologies; Software & Full-Stack Development; Data Analytics & Machine Learning; Cloud & DevOps. Result: pathway, recommended course, skills covered (its first four module titles), example practical project (from the course content file), level and months, next step ("Ask a counsellor for the fee, the next batch and whether you meet the entry requirement"). Actions: "Get Your Personalised Course Plan, Fees & Next Batch Details" (WhatsApp with interest and course) and "Explore Recommended Courses".
- Then: Why ADIVAS is different (Practice first; Written by engineers; A person to ask), Six courses to begin with, "Learn. Practise. Build. Prove." (Learn, Practise, Build = Portfolio Project, Prove = Checkpoint), What you could build (four real project titles linking to their courses), Visit us in Madurai (backing, honest badge, address, phone, hours), three FAQs, "Talk to a counsellor".
- No fees, discounts, EMI, placements, testimonials, statistics or employer names. Fees: published fee or "Ask a counsellor".

## C. UX plan
- Mobile first: hero text, two full-width 48px buttons and the trust line fit the first screen at 375px by design (not measured, see E). Chips are 48px high radio labels with visible focus rings; results are in an aria-live region.
- Sticky WhatsApp bar on phones only (760px and below), home and course pages: one button, fixed at the bottom with the safe-area inset; the footer already has 84px bottom padding and the page has scroll-padding so focused fields are not hidden. No popup, no auto-open, no timer: WhatsApp opens only on a tap, in a new tab.
- Course page: "Ask about this course on WhatsApp" as a second enquiry route beside the form, plus the sticky bar with the course name.
- Find my course is the section directly under the hero and still has its own page, /school/path (same component). The refine questions (I am a, my knowledge) are optional and folded.
- Home visible words about 496 (the concise report target was about 300 for 5 sections; the conversion brief adds hero, why, projects, FAQ and final call). It is still 60 percent below the original 1,228. Decision needed if 300 is a hard limit.

## D. Implementation map
lib/whatsapp.ts (templates, encoding, course-name mapping), app/whatsapp-cta.tsx (WhatsAppCta, StickyWhatsApp), lib/cro-events.ts (event mapping, campaign codes), lib/events.ts (server validation), app/track.tsx (client), lib/path-finder.ts and lib/finder-data.ts (interest labels, optional refinement, skills and project), app/path-finder-client.tsx, app/school-home.tsx, app/school/courses/[id]/page.tsx, app/styles/sites/school-cro.css. No schema, auth, admin, LMS or SEO change; sitemap, metadata and structured data are untouched.

## E. QA (only what was run)
- `SKIP_INSTALL=1 bash scripts/ci.sh`: typecheck, content validation, unit tests (759 pass, 0 fail), end-to-end against a fresh database and real server (654 passed, 0 failed), production build, dependency audit (advisory): "All gates passed".
- New tests: tests/whatsapp-cro.test.mjs (number 917904490016, URL encoding, every template, all public course names, no personal data, event mapping, utm sanitising and limits, server acceptance and refusal including injection-style values, finder never offers young-learner courses, no auto-open or redirect code). Updated: tests/concise-site.test.mjs (hero WhatsApp primary, finder right under hero, no TCPS or accounting wording) and the home checks in tests/e2e/run.mjs (word ceiling 520, WhatsApp hero, chip finder).
- Not run, so not claimed: a visual check at 375px, a screen reader pass, an automated contrast tool, Lighthouse or load-time measurement, a real tap into the WhatsApp app, and a live check of the admin views with the new events. Contrast relies on the existing editorial tokens (red buttons with white text).

## F. Measurement plan
Storage: the existing anonymous daily counters, table `site_events(day,name,ref,hits)`. The database only accepts fixed event names and no schema change was made, so each conversion event is stored as an existing name plus a code in `ref`, with campaign codes after `~`: `code~utm_source~utm_medium~utm_campaign` (lower case, letters, digits, `_`, `-`, at most 24 characters each, kept for the browser session, first touch wins, re-validated on the server). Nothing identifies a person; Do Not Track and Global Privacy Control are honoured; no third-party script.

| Brief event | Stored as (name / ref) |
|---|---|
| home view | goal / home-view (landing already counts source and first page) |
| hero_whatsapp_click | whatsapp_click / hero |
| sticky bar click | whatsapp_click / sticky |
| course_whatsapp_click | whatsapp_click / course:<course id> (the course-page button; the sticky bar counts as sticky) |
| counselling_request_click | whatsapp_click / counselling |
| finder result WhatsApp | whatsapp_click / path |
| course_interest_selected | goal / interest:ai, fullstack, data or cloud |
| learning_path_started | path_start / empty |
| learning_path_completed | path_done / empty (first result shown) |
| recommended course selected | goal / rec:<course id> |
| enquiry form started and sent | enquiry_start (existing) and leads (source_detail already holds the utm source/medium/campaign) |

A WhatsApp click is a click, never a lead. Leads, applications and enrolments stay real records.
Admin: the existing funnel view lists intent totals per event name (it shows whatsapp_click, goal, path_start, path_done totals). The per-code split has no screen (app/admin was out of scope); use SQL:
`SELECT name, split_part(ref,'~',1) AS code, split_part(ref,'~',2) AS source, split_part(ref,'~',3) AS medium, split_part(ref,'~',4) AS campaign, SUM(hits) FROM site_events WHERE day >= '2026-10-23' AND name IN ('whatsapp_click','goal','path_start','path_done') GROUP BY 1,2,3,4,5 ORDER BY 6 DESC;`
Funnel: home landings > interest chosen (goal interest:*) > finder completed (path_done) > WhatsApp click (any) > lead record (leads) > application > enrolment.
Weekly dashboard (owner reads on Monday, last 7 days): landings by source; home to WhatsApp click rate (hero + sticky + path + counselling clicks / home views); finder start rate and completion rate; interest mix; top 5 courses by course WhatsApp clicks; clicks by utm campaign; WhatsApp clicks vs enquiry leads vs counselling leads vs applications (clicks per lead is the number to watch, not clicks).

## G. A/B hypotheses (nothing is wired; manual comparison by week or by campaign link)
1. Hero button wording: "Get Fees & Batch Details" vs "Chat with a Counsellor on WhatsApp". Hypothesis: a concrete benefit lifts hero clicks. Measure hero click rate per home view and leads per click.
2. Sticky bar on or off on course pages. Hypothesis: it raises course-page clicks with no drop in form submissions. Measure sticky plus course clicks and form starts per course view.
3. Finder with and without the pathway list above the recommended course. Hypothesis: showing the whole pathway raises finder-to-WhatsApp rate. Measure path_done to path WhatsApp click.

## Open items and decisions
- Confirm the "Offline & Online Batches" line.
- Confirm that about 500 home words is acceptable.
- The admin funnel does not show the per-code and per-campaign split; a screen needs an admin change.
- The two kids-style "workshop" and "fee" templates exist in the helper but no page uses them yet.
