# Benchmark: AutoCAD (ADV26-043)

- **Date:** 2026-10-14
- **Programme benchmarked:** ADIVAS AutoCAD, 96 hours, 8 weeks, 12 hours a week, Beginner. Plan read from `content/curriculum-2026/autocad.json` and `briefs/autocad.json`.
- **Method:** WebSearch for candidates, then WebFetch to open pages. PDFs that the fetcher returned as binary were saved and their text extracted locally (pypdf), then read. Only facts stated on a page that opened are recorded as facts. Everything is paraphrased. No fees or prices are included, and no branding or syllabus text is copied.
- **Limits:** text-only fetcher, no browser. Several pages did not open (listed in section 5). Credit-hour programmes state credits, not clock hours, so they are not directly comparable to ADIVAS hours. Search-result summaries are not treated as "opened" pages.

## 1. Reference providers (pages actually opened)

| # | Provider and programme | URL opened | Stated duration | Hours per week | Total hours | Level | Main topics (as stated) | Assessment / project |
|---|---|---|---|---|---|---|---|---|
| R1 | Directorate General of Training (DGT, Govt of India), Draughtsman (Civil), Craftsmen Training Scheme v2.0 (revised July 2022), taught in ITIs | https://www.dgt.gov.in/sites/default/files/2023-12/Draughtsman%20Civil_CTS2.0_NSQF-4.pdf | 2 years (2,400 hours plus 300 hours on-the-job or group project) | not stated | 2,400 for the whole trade. CAD slices stated in the syllabus: basic CAD workspace 28 skill + 10 knowledge hours; residential building drawing (plan, section, elevation) with 32 + 16 hours listed; 3D modelling 28 skill + 8 knowledge hours | NSQF Level 4; entry: Class 10 pass | CAD workspace, layers, blocks library, plotting, 2D drafting of doors/windows/fittings, sanction plan, 3D model-space viewports, wireframe, solid and surface models, rendering, then structures, roads, bridges, drainage drawn in CAD | Project work and mandatory on-the-job training or group project stated; exam pattern not extracted |
| R2 | PSSCIVE (NCERT) vocational curriculum, Draughtsman-Mechanical, Grades 11-12, Qualification Pack CSC/Q0402 | https://psscive.ac.in/storage/uploads/curriculums/pdf/english/draughtsman-mechanical-english.pdf | 2 school years | not stated | 600 (300 per grade). Vocational skills 165 hours per grade; Grade 12 CAD units: intro to CAD 25, CAD commands 45, SolidWorks commands 42, 2D and assembly drawing in CAD 20, reading production drawings 18 | Entry: Class 10 pass; NSQF-aligned | Grade 11: engineering drawing, projections, machine parts, Tinkercad intro. Grade 12: CAD, CAD commands, SolidWorks, 2D and assembly drawings, production drawings | Practical exam, written test, viva, student portfolio and project work, with marks stated |
| R3 | Capital Goods and Strategic Skill Council (CGSC), qualification file "Mechanical Engineering CAD" (code QG-4.5-CG-01808-2024-V1-CGSC, approved 2024-02-06) | https://nqr.gov.in/qualification/file/QFile_Mechanical%20Engineering%20CAD.pdf | short-term training, calendar length not stated | not stated | 510 (theory 150, practical 270, on-the-job 90) | NSQF/NCrF Level 4.5; entry: first-year undergraduate completed or pursuing; minimum age 21 stated in the file | Six modules: work organisation, materials/software/hardware, 3D modelling, photo-rendered images and animation, reverse engineering of physical models, technical drawing and measuring | Marks per module (theory, practical, viva); pass mark 70% per module and overall; 600 marks in total |
| R4 | Red Rocks Community College (Colorado, USA), Intro to AutoCAD certificate, 2025-26 catalog | https://rrcc.smartcatalogiq.com/en/2025-2026/catalog/academic-programs-and-areas-of-study/engineering-graphics-technology-program/engineering-graphics-technology-certificates/intro-to-autocad-certificate | not stated | not stated | 6 credit hours (two 3-credit courses, 2D CAD I and II); clock hours not stated | not stated | course titles only | not stated |
| R5 | College of Lake County (Illinois, USA), CAD Drafting Technology - AutoCAD certificate, 2023-24 catalog | https://clcillinois-ay23-24.catalog.prod.coursedog.com/programs/24DQ | one semester (recommended sequence) | not stated | 10 credit hours (CAD/CAM concepts 3, Introduction to AutoCAD 3, CAD drafting applications 4); clock hours not stated | short occupational certificate | stated purpose: AutoCAD and basic drafting for CAD design work under an engineer or architect | not stated |
| R6 | Centennial College (Toronto, Canada), Introduction to AutoCAD (MT-151) | https://www.centennialcollege.ca/programs-courses/full-time/course/introduction-to-autocad | not stated | 3 lecture hours (the page describes a weekly 3-hour session, about 25% lecture and 75% lab) | not stated | for students with no prior AutoCAD knowledge | 2D CAD drafting fundamentals, as many commands as possible, exercises that build on each other, drafting standards reinforced from a companion blueprint-reading course | graded exercises; weighting not stated |
| R7 | Rockland Community College (New York, USA), Computer-Assisted Design certificate, 2015-16 catalog (old; shown for structure only) | https://iq2.smartcatalogiq.com/catalogs/rockland-community-college/2015-2016/catalog/academic-disciplines/computer-assisted-design/computer-assisted-design-cad-certificate | two semesters | not stated | 30-32 credits | not stated | Intro to AutoCAD (4 credits), a 3D course (4), architectural and landscape drafting (4 each), design with computers (4), plus computing and algebra | not stated |

Vendor-side reference (page opened, third-party host of Autodesk's document):

| # | Source | URL opened | What it states |
|---|---|---|---|
| V1 | Autodesk Certified User exam objectives for AutoCAD, hosted by aud.edu (file name suggests January 2020; version not confirmed) | https://aud.edu/media/igyfx4jo/acu_autocad_exam_objectives_0120.pdf | Entry-level exam. States that a holder has about 150 hours of instruction and hands-on experience. Objective areas: selection sets and coordinate systems, dynamic input/direct distance/inquiry, draw objects, accuracy (grid, snap, object-snap tracking), modify (move, copy, rotate, scale, arrays, trim, extend, offset, mirror, grips, fillet, chamfer), polylines, hatches and gradients, object properties and layers, blocks, text, dimensions, plot options |
| V2 | Noble Desktop, "how long do AutoCAD courses take" (a training vendor's guide, not an institution) | https://blog.nobledesktop.com/learn/autocad/how-long-do-autocad-courses-take | Intro courses 18-30 hours; intermediate (3D, advanced 2D) 18-24 hours; industry-specific 18-30 hours; full certificate programme 100-200 hours over 3-6 months. Does not mention cloud, BIM or AI |

Seen only as search-result summaries, page not opened (treat as unconfirmed): NIELIT AutoCAD certificate courses at several centres (80, 90 and 120 hours reported; some 4-6 weeks online), a Central Institute of Tool Design 96-hour AutoCAD (Mechanical) course for diploma holders, and a Northwestern Polytechnic (Canada) continuing-education pair of AutoCAD courses of 24 hours each over 4 weeks. These are useful leads for the academic team to open and confirm.

## 2. Standards and market

**Standards and frameworks (confirmed on opened pages)**
- **ISO 128-1:2020**, Technical product documentation, general principles of representation, Part 1. Edition 2, approved 2020-05-26, replaces ISO 128-1:2003, status valid. Covers 2D and 3D technical drawings, manual and computer-based, across mechanical, construction, architecture and shipbuilding. Source: https://www.sis.se/en/produkter/standardization/technical-drawings/general/iso-128-12020/ (a national standards body's catalogue page). ISO 128-2 (line types and leaders) was seen only in a search summary.
- **NSQF levels and NOS:** R1 (Level 4), R2 (NSQF-aligned, Qualification Pack CSC/Q0402) and R3 (Level 4.5, NCrF) show where CAD training sits in the Indian framework. R1 maps its CAD units to NOS codes (for example IES/N9424 for 3D modelling and CON/N1302 for CAD workspace and sanction plans), as printed in the syllabus.
- **BIS drawing practice (SP 46):** the search summary says SP 46 is the Bureau of Indian Standards student compendium of drawing practice (1988, revised 2003). The PDF fetched at law.resource.org (https://law.resource.org/pub/in/bis/S01/is.sp.46.2003.pdf) returned binary text that I did not read in full, so I cannot confirm its contents or current status. ADIVAS Unit 5.6 refers to "BIS or ISO standards the institute adopts"; the team should name the exact standards.
- **Autodesk certification:** V1 above. The current Autodesk certification page returned HTTP 403, so current exam format and the version of the objectives after the 2023 update are unconfirmed.

**Skills-demand source:** none confirmed. The World Economic Forum Future of Jobs Report 2025 pages returned HTTP 403, so no figure from it is quoted. A search summary said technological literacy is among the fastest-rising skills; that is unverified and says nothing specific about CAD. No dated CAD-draughtsperson demand statistic was found, and none is stated here.

## 3. Comparison

| Dimension | ADIVAS AutoCAD | References (as stated) |
|---|---|---|
| Total hours | 96 | R2: 300 per grade (Grade 12 CAD units add up to 132 of its 165 vocational hours: 90 for 2D CAD units, plus 42 SolidWorks). R3: 510 including 90 on-the-job. R1: about 38 hours for a CAD workspace unit plus 28+8 for 3D inside a 2,400-hour trade. Credit courses: 6 and 10 credits (hours not stated). V1: about 150 hours to reach the entry-level Autodesk exam. V2: 18-30 hours per intro course, 100-200 for a full certificate |
| Calendar duration | 8 weeks | R1 and R2: 2 years. R5: one semester. R7: two semesters. R3, R4, R6: not stated |
| Hours per week | 12 | R6: 3 hours a week. Others not stated |
| Topics | 2D only: coordinates, draw/modify, layers, text, hatch, tables, dimensions, blocks, attributes, xrefs, layouts, scale, plotting, drawing review, portfolio | V1: same 2D core minus xrefs, attributes and tables. R1, R2, R3: also 3D modelling. R3 adds rendering, reverse engineering, work organisation. R1 adds discipline drawings (structures, roads, drainage). R2 adds projections and production-drawing reading |
| Assessment / projects | Weekly checkpoints, labs, 30% capstone portfolio, viva, 70% suggested pass mark | R3: module-wise marks with viva, 70% pass. R2: practical exam, written test, viva, portfolio. R1: project work and on-the-job training. Credit courses: not stated |

**Where ADIVAS is stronger than the references opened**
- Scale and plot verification with a physical scale rule (Weeks 5 and 7) and a deliberate faulty-plot exercise.
- Layer-mistake finding on a faulty drawing, a drawing review checklist and peer review.
- Text-height-from-plot-scale calculation, attribute blocks and xrefs at beginner level (V1 objectives list blocks but not attributes or xrefs).
- Explicit habits: versioned backups, Purge and Audit, a stated rule for checked use of AI help.
- A defined end-of-course portfolio with a rubric. The credit-hour pages did not state one.

**Where references cover more than ADIVAS**
- 3D modelling and display (R1, R2 via SolidWorks, R3, V2 intermediate level).
- Projection theory and reading production drawings (R2). ADIVAS assumes prior measurement skill and only a short diagnostic.
- Rendering and presentation images, reverse engineering from physical parts (R3).
- Discipline depth: structures, roads, drainage (R1). ADIVAS offers civil, mechanical or electrical briefs but only three sheets.
- Hatch gradients, drawing inquiry commands beyond Distance/Area/List, and Dynamic Input are named in V1; ADIVAS names Distance, Area, List but not Dynamic Input or gradients.
- Geometric dimensioning and tolerancing, and fits: not found in any opened beginner reference except R3's technical drawing module (contents not extracted). Treat as a gap to check, not a confirmed one.

**Possibly outdated or missing for 2026 and the near future**
- **2D to 3D bridge:** all national and vendor references include some 3D. ADIVAS has none and points to a separate 2D and 3D Design course. A short bridge (one 3D solid from a 2D plan, 4-8 hours) would match the references.
- **Cloud collaboration:** ADIVAS uses a cloud folder for backups only. Shared drawing review and markup in the current release (for example web or mobile viewing and markups) is not taught. Autodesk product feature names and availability were not confirmed, so say "the current release" and have the team validate.
- **BIM awareness:** not in ADIVAS and not found in the opened references. A one-hour awareness unit (what BIM adds to 2D drawings, drawing sets versus models) would be low cost. Confirm with the team whether civil learners need it.
- **Responsible use of AI:** ADIVAS covers this, with a "never share client drawings" rule. No opened reference covers it, so ADIVAS is ahead here. The claim that AI help must be tried and checked in the drawing is sound.
- **PDF and digital deliverables:** ADIVAS plots to PDF; the references do not state this. Fine.
- **Toolbars and menus:** R1 is an older syllabus written around toolbars; ADIVAS correctly uses the ribbon and command line.

## 4. Recommendation

**Keep total hours at 96, keep 8 weeks, and use the 12 hours a week only for the standard pace.** For a Beginner 2D course, 96 hours sits above the intro vendor figures (V2: 18-30 hours per course) and the credit-course certificates, and about two-thirds of the 150 hours that Autodesk's entry-level exam document says a candidate has had. That is reasonable for a 2D-only programme with a graded portfolio, and the plan already covers the Autodesk entry objectives in V1 plus xrefs, attributes and scale-checked plotting. It does not reach 3D, which R1, R2 and R3 all include, so the gap is scope, not length. I would not lengthen the course; I would swap a small amount of time inside it and keep 3D for the existing 2D and 3D Design course, adding a short bridge so learners know the next step. Eight weeks at 12 hours a week is a heavy but workable load for college students and professionals; for school learners it is high, so offer them the slower pace below.

- **Hours:** keep 96. Do not shorten: Weeks 5 to 8 (dimensions, blocks, layouts, plotting, portfolio) already compress several units, and the references that include scale and plotting spend longer on them.
- **Calendar duration at standard pace:** 8 weeks at 12 hours a week is reasonable for full-time adult learners. Only R6 states a weekly figure (3 hours); other references spread similar work over a semester or a year, so ADIVAS is faster than they are. Check that Week 7 (layouts, viewports, plot styles, title blocks, troubleshooting) is not overloaded; it carries six distinct topics (viewports, plot styles, title blocks, scale, troubleshooting, portfolio brief).
- **Pace options (hours stay 96):** standard 12 hours a week gives 8 weeks. Intensive (for example 24 hours a week, a full-time block) gives 4 weeks; only for college and professional learners with prior drawing practice, and keep a rest day for lab practice. Weekend (for example 6 hours a week, two 3-hour sessions) gives 16 weeks; best for working professionals and school learners. A middle option of 8 hours a week gives 12 weeks. Hours per session should keep at least 60% lab time, as in the current framework.
- **Add:** (1) a 4-hour 3D bridge in Week 8 or as an optional extension, building one simple solid from a 2D plan, with pointers to the 2D and 3D Design course; (2) a 1-hour BIM and drawing-set awareness note (in Week 8 theory); (3) Dynamic Input and hatch gradients (Week 2 and Week 4); (4) a short unit on reading a dimensioned production drawing before drawing it (Week 2), since R2 teaches this explicitly.
- **Move:** the week 1 diagnostic on scale-ruler reading could carry a quick reading-a-drawing task. Consider moving the text-height-for-scale worked table earlier (Week 4, with text styles) so the dimension-style work in Week 5 is not carrying two ideas at once.
- **Drop or slim:** if time is needed, shorten the polygon and ellipse practice in Week 2 and the "keeping a folder tidy" unit; do not drop xrefs or scale-checked plotting.
- **Naming the standards:** replace "BIS or ISO standards the institute adopts" with named, current standards after the team has the documents (ISO 128 parts for lines and general rules; the relevant BIS codes after checking them).
- **Confidence: medium.** The 2D scope and the 96-hour length are supported by several sources that opened (V1, V2, R2, R3), and the missing 3D scope is confirmed in three Indian references. Confidence is not high because most credit-based references state credits not clock hours, hours per week were rarely stated, no demand statistic or current Autodesk objective list was confirmed, and the NIELIT and CITD short courses (the closest Indian peers) did not open.

## 5. Unverified

- NIELIT AutoCAD certificate course pages (centre-specific hours, duration, topics): server certificate error from the fetcher; figures seen only in search summaries.
- Central Institute of Tool Design (CITD) AutoCAD (Mechanical) 96-hour course: site did not resolve (DNS error); figure from a search summary only.
- Northwestern Polytechnic AutoCAD continuing-education courses (24 hours over 4 weeks): page returned 404; figure from a search summary only.
- Autodesk's own certification page for AutoCAD: HTTP 403. Current exam name, question count, duration and objective version after August 2023: unconfirmed. The hosted objectives file (V1) is an older third-party copy.
- World Economic Forum Future of Jobs 2025 (skills outlook and digest): HTTP 403. No demand figure quoted. No dated CAD-specific job-demand statistic was found.
- Sector Skill Council "CAD Draughtsperson" qualification pack: no such pack was confirmed. Found instead: the CGSC "Mechanical Engineering CAD" file (R3), the school-level pack CSC/Q0402 (R2) cited in a PSSCIVE document, and an ASDC "Basics of CAD" micro-credential (NSQF Level 3) whose PDF returned HTTP 404 so its contents were not read.
- BIS SP 46:2003 contents and current status: the file opened as binary; not read. Whether BIS has superseded it was not checked. ISO 128-2:2022 was seen only in search summaries.
- R1 assessment and exam pattern, R3 module content detail (technical drawing and measuring module), and R3 calendar length: not extracted or not stated.
- Whether R2's two-year school course is delivered in the 2026-27 academic year: not checked. R7's catalog is from 2015-16 and may have changed.
- Autodesk release names and the exact current cloud collaboration features: not checked; do not state them in the syllabus without confirming in current official documentation.
- Hours-per-week and calendar duration for R3, R4, R5 (not stated) and total clock hours for R4, R5, R6 (credits only).
- Whether free alternatives (LibreCAD, FreeCAD) match the AutoCAD tasks command by command: not tested.
