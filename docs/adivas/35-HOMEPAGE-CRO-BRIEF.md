# Homepage conversion brief (owner, 2026-10-23) with decisions applied

Role: senior EdTech growth strategist, UX architect, CRO specialist and full-stack engineer for ADIVAS School of Future Technologies (school.techadivas.com), Anna Nagar, Madurai, backed by Tech Adivas Software Solutions Pvt Ltd. WhatsApp +91 79044 90016 (wa.me/917904490016). Brand: red and white.

## Goal
More genuine enquiries and admissions: Visitor > Engagement > Course interest > Qualified WhatsApp enquiry > Counselling > Admission. Secondary: trust, differentiation from traditional computer institutes, practical-skill identity, mobile UX, lead-source tracking. Business results come before visual attractiveness.

## Owner decisions that override the original brief
- Scope: the school site teaches AI, software/full-stack, data and cloud ONLY. No Tally/GST/accounting on the school site, no 'Accounting & GST' interest, and NO TCPS wording or 'Authorised Training Centre of TCPS' line anywhere on the school site.
- Keep the concise structure already built (8-page site map, home 5 sections, retired pages redirected) and the premium editorial visual system being applied; this work adds the hero, WhatsApp component, 3-stage finder and tracking on top. Preserve LMS, auth, role navigation, assessments, admin, course management, SEO metadata and structured data. No database schema, production configuration or auth changes unless absolutely necessary.
- Existing copy rules still apply: months only (never hours); never claim 'verified' or that trainers are practising architects/industry experts; the honest trust badge is 'Written for 2026 by Tech Adivas engineers · expert review in progress'; no invented fees, discounts, EMI, placements, salaries, employers, testimonials, student stories or certifications; use an offer/EMI/discount only if it exists in the repo data.
- Fees: show the published fee else 'Ask a counsellor for the fee'; never 'Fee to be announced'.

## Hero (use this copy)
- Brand identifier: ADIVAS SCHOOL OF FUTURE TECHNOLOGIES
- Headline: Don't Just Learn Technology. / Build What the Industry Uses.
- Supporting: Learn AI, Software Development, Data Analytics and Cloud through guided practice, real-world projects and practical skill assessments.
- Trust: Engineering-Backed Learning in Madurai. An educational initiative backed by Tech Adivas Software Solutions Pvt Ltd.
- Primary CTA: Get Fees & Batch Details -> opens https://wa.me/917904490016 with a context-aware pre-filled message ('Hi ADIVAS, I would like to know the course fees, syllabus and next batch details.'); include the course name when the visitor has selected a course. No automatic redirect; user clicks.
- Secondary CTA: Explore Courses -> existing catalogue.
- Supporting line: 'Offline & Online Batches | Anna Nagar, Madurai' ONLY if the repo's batch/delivery data shows both modes are offered; otherwise show only what is true (e.g. 'Anna Nagar, Madurai').
- Brand promise 'Where Learning Becomes Demonstrable Skill.' and 'Learn. Practise. Build. Prove.' may be used as the methodology line (map to the 4 stages Learn, Practise, Checkpoint, Portfolio Project without contradicting them).
- Keep logo; red/white; no stock photos; first-screen optimised for 375px; WCAG AA; keyboard; fast.

## 3-stage journey (improve the existing Find my course at /school/path and the Skill Challenge; do not duplicate)
1. 'Which technology skill could open your next opportunity?' Interests from real catalogue categories: AI & Emerging Technologies, Software Development, Data Analytics, Cloud & DevOps (and any other category we teach).
2. Immediate value: recommended pathway, relevant course, skills covered, an example practical project (from content files), duration in months, level, next step. No fabricated predictions, no career promises.
3. 'Get Your Personalised Course Plan, Fees & Next Batch Details': WhatsApp CTA containing the selected interest and course name. Feels interactive, not like a form.

## Reusable WhatsApp enquiry component
One component/helper (e.g. app/whatsapp-cta.tsx + lib/whatsapp.ts) used by hero, course pages, finder results, workshop enquiries, fee enquiries, counselling requests; message template 'Hi ADIVAS, I am interested in [Course Name]. Please share the syllabus, total fees, batch timings and admission details.'; correct URL-encoding; no personal data requested before opening WhatsApp; sticky mobile WhatsApp bar where appropriate (no popups, no auto-redirect, must not cover content or the cookie/consent UI).

## Tracking (privacy-conscious, first party)
Investigate the existing mechanism first (app/track.tsx, /api/e, lib events, admin insights, leads.source/source_detail, UTM handling) and extend it; no third-party analytics scripts. Events: hero_whatsapp_click, course_interest_selected, learning_path_started, learning_path_completed, course_whatsapp_click, counselling_request_click (plus home view, catalogue interaction, recommended course selected). Capture UTM source/medium/campaign (sanitised, length-limited) and attach to the WhatsApp click event and to the enquiry form. Distinguish clearly a WhatsApp CLICK from a received/qualified lead (a lead exists only when staff log it or the form is submitted). No personal data in events.

## Homepage content order
Hero > interactive pathway discovery > why ADIVAS is different > featured learning pathways > how practical learning works (Learn > Practise > Build > Prove) > example projects (only real ones from content files) > trust and authorisation information (only documented facts) > FAQ (must match pages) > final counselling/WhatsApp CTA. Keep it concise (about 300 words of main text; do not undo the concise-site work).

## Deliverables
A. Homepage audit (strengths, weaknesses, barriers); B. final copy; C. UX plan; D. implementation; E. QA report (only tests actually run; limitations); F. conversion measurement plan (events, funnel, weekly dashboard); G. three prioritised A/B hypotheses. Write A, B, C, E, F, G to docs/adivas/36-HOMEPAGE-CRO-REPORT.md.
