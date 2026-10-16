# Benchmark: DIM, Diploma in Multimedia (dim, ADV26-010)

- Date: 2026-10-14
- Method: read the ADIVAS plan (content/curriculum-2026/dim.json, briefs/dim.json, STYLE.md) and the format example, then opened public pages with a text-only fetcher (WebFetch) and ran web searches. Two PDFs that came back as binary were saved and read with a local PDF text extractor. No browser was used.
- Limits: NIELIT pages and PDFs fail certificate checks from this fetcher, so NIELIT facts are search-snippet only. The Adobe course page 404ed and the Coursera "Video Production" page 404ed. Some fetched pages were truncated; I say so where it matters. All wording is paraphrased; no fees or prices are included. Facts marked "(search snippet)" came from a search summary, not a page I opened, and must be re-checked.

## 1. ADIVAS programme as planned

144 hours over 24 weeks, 6 hours a week (2.4 h theory, 3.6 h lab), Beginner, no prior design experience. Six modules: M1 brief, hierarchy, colour contrast, fonts and licences (20.2 h); M2 raster images, correction, retouch, bleed and print setup (25.9 h); M3 vector, logo, brand kit, layout and export formats (25.9 h); M4 video, audio, storyboard, consent, captions (25.9 h); M5 motion basics and AI media checks (23 h); M6 portfolio, accessibility check, critique, defence (23.1 h). Capstone is a branded print and digital portfolio with export specifications. Stays distinct from `hdim` (longer, authored later) and `2d-3d-design` (3D and character work are not taught here).

## 2. Reference providers (only what each page states)

| # | Provider and programme | URL opened | Duration | Hours per week | Total hours | Level | Main topics | Assessment / project |
|---|---|---|---|---|---|---|---|---|
| R1 | CalArts on Coursera: Graphic Design Specialization (5 courses) | https://www.coursera.org/specializations/graphic-design | about 2 months | 10 | about 81 (course hours 8 + 24 + 19 + 11 + 19; page states about 81) | Beginner | Colour and visual rhythm, composition and hierarchy, typography and grids, imagemaking, design history, branding, logo and style guide | Brand Development Guide; peer-reviewed branding capstone |
| R2 | Google on Coursera: UX Design Professional Certificate | https://www.coursera.org/professional-certificates/google-ux-design | 6 months | about 10 | 8 course durations sum to about 112 (page's own sum); page also says over 200 hours of instruction | Beginner | UX process, research, wireframes and prototypes, accessibility and equity, AI for design iteration | Three portfolio projects (adjacent field; shows portfolio and accessibility emphasis) |
| R3 | Media and Entertainment Skill Council (MESC): Animator model curriculum, job role MES/Q0701 | https://mescindia.org/images/pdf/curriculum/MC_Animator.pdf | not stated | not stated | 450 (175 theory, 275 practical) | NSQF level 4; entry Class XII plus 1 year experience, or ITI plus 1 year | Animation requirements, creative concepts, tools and workflow, 2D, 3D and stop-motion animation, workplace health and safety | Assessment criteria annexure (not summarised); issued 27 Jan 2022, valid to 25 Jan 2027 |
| R4 | Manonmaniam Sundaranar University, Community College (Directorate of Vocational Education): Diploma in Multimedia Animation | https://msuniv.ac.in/images\academic\community college\courses\one year\Multimedia Animation.pdf (read via saved PDF) | 2 semesters (one-year folder; syllabus dated Jan 2020) | not stated | credit hours listed per course: semester I 4 x 90 plus 120 = 480; semester II 4 x 90 plus 120 = 480; 960 by my sum | Entry after Class 10 | Computer graphics and multimedia, production basics, animation, Adobe graphic suite practical, website design, Maya, 3D Max, life skill, project | 40% pass per course; theory 25 internal plus 75 external; practical II includes a project |
| R5 | Blackmagic Design: DaVinci Resolve training (video lessons and books) | https://www.blackmagicdesign.com/products/davinciresolve/training | self-paced | not stated | about 17.25 of video (my sum of 20 lesson lengths) | not stated | Edit, colour, Fairlight audio (mixing, voice-over), Fusion motion graphics, delivery | Online exams listed with the books |
| R6 | NIELIT: Certificate Course in Graphic Designing; Certificate Course in Multimedia; Certified Multimedia Developer (search snippet only; pages would not open) | not opened (TLS error) | 14 weeks at 3 days of 2 h for the graphic design course | 6 (2 h x 3 days; snippet) | 80 (graphic design), 80 (multimedia), 200 (developer) per snippet | 10+2 eligibility per snippet | Image and photo editing, vector and print optimisation, multimedia introduction, animation | not stated |

Not usable: Adobe Graphic Design certificate page (404), Coursera Video Production page (404), FutureSkills Prime home page (no multimedia pathway named; it only mentions an Adobe access offer for accredited higher education).

## 3. Standards and market

Standards and frameworks
- MESC Junior Graphic Designer qualification pack MES/Q0602 (opened: https://mescindia.org/images/pdf/graphic-design/MES%20Q%200602_Junior%20Graphic%20Designer.pdf). It is a version 1.0 draft dated 3 Dec 2015, last reviewed 2 Jan 2016, NSQF level 3, credits "TBD", entry Class X. Compulsory units: understand and interpret a graphic visualisation brief, manage equipment and material, create or edit raster and vector graphics, maintain workplace health and safety. It defines creative brief and moodboard in its glossary. Treat as old; I could not open a current version.
- A search summary (not opened) named Graphic Designer MES/Q0601 version 3.0 at NSQF level 4 with a review date in 2027 (search snippet). The direct PDF link returned 404.
- MESC Animator model curriculum (R3 above) shows that the sector standard for animation is a 450-hour, level 4 job-role programme. DIM does not aim at it; DIM's motion unit is an introduction.
- W3C WCAG 2.2 Quick Reference (opened: https://www.w3.org/WAI/WCAG22/quickref/): 1.4.3 text contrast at least 4.5:1 (AA); 1.4.11 non-text contrast at least 3:1 for interface parts and graphics needed to understand content (AA); 1.2.2 captions for prerecorded audio (A); 1.2.5 audio description for prerecorded video (AA).
- W3C WCAG 2.2 (opened, first part: https://www.w3.org/TR/WCAG22/): 2.3.1 no more than three flashes in any one second, or below the flash thresholds (A); 2.2.2 auto-starting movement lasting over 5 seconds beside other content needs pause, stop or hide (A).
- W3C WAI media guide (opened: https://www.w3.org/WAI/media/av/): captions, transcripts, and audio description; descriptive transcripts for people who are deaf and blind; plan description before filming.
- Creative Commons (opened: https://creativecommons.org/share-your-work/cclicenses/): six licences built from BY, SA, NC and ND elements. Useful for the asset licence register.
- C2PA (opened: https://c2pa.org/about/): a non-profit coalition writing open standards for media provenance. The page did not define "Content Credentials" or mention AI, so I only use it to say provenance standards exist and should be checked in the current guidance.

Market (dated)
- FICCI-EY report launch coverage, All India Radio, 24 Mar 2026 (opened: https://www.newsonair.gov.in/indias-media-entertainment-sector-hits-%E2%82%B92-78-trillion-digital-media-crosses-%E2%82%B91-trillion-minister-ashish-shelar/): media and entertainment reached INR 2.78 trillion in 2025, up about 9%; digital media crossed INR 1 trillion; digital advertising rose 26% to INR 947 billion; live events up 44%. No animation, VFX or employment figures were on the page, and it did not mention AI.
- Read-across: demand is moving to digital advertising and short digital media, which favours social formats, short captioned video and accessible delivery. I did not open a dated source for entry-level design hiring, so I make no job-demand claim.

## 4. Comparison

| Dimension | ADIVAS plan | References |
|---|---|---|
| Total hours | 144 | About 81 (R1), about 112 (R2 by sum), 80 to 200 (R6 snippet), 450 (R3), 960 (R4 by my sum), about 17 of video alone (R5). DIM sits above the beginner design certificates and well below the animation job-role and community-college diplomas. |
| Calendar | 24 weeks | 2 months (R1), 6 months (R2), 14 weeks (R6 snippet), 2 semesters (R4). |
| Hours per week | 6 | 10 for R1 and R2, 6 for R6 (snippet). ADIVAS is lighter per week and so longer in calendar. |
| Topics | Brief, hierarchy, colour contrast, fonts and licences, photo correction, print setup, vector, logo, brand kit, layout, video, audio, captions, motion, AI checks, portfolio | Same design core in R1; image, vector and print in R6; video, audio, effects in R5; 2D and 3D animation, web in R3 and R4. |
| Assessment / project | 25% labs, 20% checks, 25% assignments, 30% capstone; five-minute walkthrough and 10-minute viva | Portfolio or brand project with peer feedback (R1, R2); 40% pass per course with a project (R4); exams (R5). ADIVAS is comparable. |

Topics ADIVAS covers that the references do not (in pages I read)
- Written consent for filming people, privacy and minors; no real person's face or voice in AI media.
- Contrast checking, alt text, captions and an accessibility report as graded work (R2 mentions accessibility only in general).
- Print setup arithmetic (bleed, safe area, 300 ppi) with a calculation check.
- AI media checks with disclosure and a licence register.

Topics references cover that ADIVAS misses or is thin on
- Typography depth and short design history (R1 gives 24 h to typography and 11 h to history). ADIVAS has about one and a half weeks of type; adding line length, tracking and widows inside week 4 is enough.
- Workplace health and safety (MESC QP, R3): add posture, eye strain, breaks and cable and tripod safety.
- Audio depth (R5 gives about 5.5 h to Fairlight lessons): ADIVAS has one week of audio. Add voice clean-up basics inside week 16.
- Colour management and delivery (R5): add sRGB for screen and a delivery check inside existing weeks.
- 3D, Maya, stop motion, character work, web authoring (R3, R4): outside DIM scope; belongs to `2d-3d-design` and `hdim`.

Outdated or at risk for 2026
- Training on one commercial suite only (R4's Adobe suite practical) is a risk; ADIVAS's open and free tool choice with "or an equivalent" is sound.
- Accessibility rules: ADIVAS says "the current guideline is checked in class", which is right; WCAG 2.2 pages opened today.
- AI media rules, tool terms and provenance labelling change fast; teach the method and verify current terms.

## 5. Recommendation

Keep 144 hours. The beginner design certificates in the evidence run 80 to about 112 hours, and the longer programmes (450 and 960 hours) include 3D and animation that DIM deliberately leaves to later programmes. Video and audio carry 25.9 hours, which is reasonable against about 17 hours of vendor video lessons plus practice. Lengthening would only be justified by adding 3D, web authoring or deeper animation, which would blur the line with `hdim` and `2d-3d-design`.

Calendar: 24 weeks at 6 hours is reasonable for college students and working adults. For school learners (Classes 9 to 12) it is acceptable if run over school terms with filming consent and school-policy checks; 6 h a week is heavy on top of school work.

Pace options by simple arithmetic: standard 6 h/week gives 24 weeks; weekend 8 h/week (two 4-hour sessions) gives 18 weeks; intensive 12 h/week gives 12 weeks; a 18 h/week fast track gives 8 weeks but leaves little time between lab and critique and is not recommended for the filming and portfolio parts.

Add or move: typography detail, workplace health and safety, voice clean-up, WCAG 3:1 non-text contrast, pause control for loops, flashing limits, transcript and audio description note, and provenance labels (all applied inside existing weeks). Drop nothing. Optional short design-history homework is left to the institute.

Confidence: medium. Hours and structure of four references were read from official or provider pages; the NIELIT figures and the current MESC graphic designer pack were not opened, and no dated source on entry-level hiring was found.

## 6. Unverified

- NIELIT hours, schedule and eligibility (search snippet only; fees deliberately excluded).
- Current MESC Graphic Designer MES/Q0601 version, NSQF level and credits (search snippet; PDF 404).
- The MESC Animator curriculum's assessment criteria (not summarised) and its date validity beyond the page text.
- The full text of WCAG 2.2 beyond the first 100,000 characters of the TR page; criteria quoted are those returned for the three clauses named.
- What Content Credentials contain and which tools write them (C2PA page did not say).
- Any job-demand or salary figure for multimedia entry roles.
- Whether the Tamil Nadu community-college syllabus (Jan 2020) is still current.
