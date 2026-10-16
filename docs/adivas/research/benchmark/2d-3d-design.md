# Benchmark: 2D & 3D Design (2d-3d-design, ADV26-047)

- Date: 2026-10-14
- Method: read the ADIVAS plan (content/curriculum-2026/2d-3d-design.json, briefs/2d-3d-design.json, STYLE.md), then opened public pages with a text-only fetcher (WebFetch) and ran web searches. No browser was used.
- Limits: a text-only fetcher cannot read PDFs or script-driven pages. The NSQF qualification files, the DGT and CGSC PDFs, IS 11669 and the NPTEL syllabus PDF came back as unreadable binary; Autodesk learning pages returned 403; the FreeCAD wiki and WEF pages were blocked. Facts marked "(search snippet)" came from a search-result summary, not a page I opened, and must be re-checked. All wording is paraphrased; no fees or prices are included.

## 1. ADIVAS programme as planned

144 hours over 12 weeks, 12 hours a week (4.8 theory plus 7.2 lab), Intermediate. Six modules: M1 2D drawing and standards (20.2 h); M2 blocks, layers and annotation (25.9 h); M3 3D solids, surfaces and UCS (25.9 h); M4 viewports, rendering and layouts (25.9 h); M5 discipline constraints for civil/interior, mechanical or electrical (23 h); M6 portfolio (23.1 h). AutoCAD is the main tool, with FreeCAD or Blender as free options. Assessment: 25% labs, 20% checks, 25% assignments, 30% capstone. Siblings: `autocad` (beginner 2D) and `dcad` (the diploma) are broader or lower; this course sits between them as a short 2D-to-3D bridge.

## 2. Reference programmes (only what each page states)

| # | Provider and programme | URL opened | Duration | Hours per week | Total hours | Level | Main topics | Assessment / project |
|---|---|---|---|---|---|---|---|---|
| R1 | Oakton Community College (Illinois): Computer-Aided Design Certificate | https://catalog.oakton.edu/career-programs-pathways/mechanical-design-cad/computer-aided-design-certificate/ | can be done in one semester | not stated | 11 semester credit hours (contact hours not stated) | Basic, Intermediate, Advanced AutoCAD courses (3 + 4 + 4 credits) | AutoCAD at three levels | not stated |
| R2 | St. Louis Community College: Computer-Aided Design certificate of specialization | https://catalog.stlcc.edu/programs/computer-aided-design-certificate-specialization/ | not stated | not stated | minimum 16 credit hours (contact hours not stated) | certificate | Technical computer applications, engineering drawing, AutoCAD I and II, blueprint reading, then 3-D solid modelling or Revit | Outcomes listed: 2D drawings, 3D models, drawings that meet industry standards, design properties in files, file management, reading mechanical and electrical drawings |
| R3 | EDUCBA on Coursera: AutoCAD Foundation and Core Drafting Mastery | https://www.coursera.org/specializations/autocad-foundation-core-drafting-mastery | page gives two estimates: 4 weeks at 10 h a week, and 6 to 7 weeks at 3 to 4 h a week | 10 (header) | about 15 (courses of 6 + 5 + 4 hours; my sum) | Beginner | 2D drafting (layers, dimensions, text, blocks), 3D solids (extrude, revolve, press-pull, shell, Booleans), architectural modelling | One applied project: annotated 2D drawings and a 3D architectural model |
| R4 | IIT Kharagpur on NPTEL: Engineering Drawing and Computer Graphics | https://nptel.ac.in/courses/112105294 (opened: only title and instructor loaded); week list from search snippet of the NPTEL syllabus | 12 weeks (search snippet) | not stated | not stated; 3 credits (search snippet) | undergraduate, no prerequisite (search snippet) | Week list (snippet): drawing basics, conics, orthographic projection (2 weeks), sections, isometric, computer graphics overview (4 weeks), design project (2 weeks) | not stated |
| R5 | FreeCAD (open-source project): feature overview | https://www.freecad.org/features.php | not a course | not stated | not stated | not stated | Parametric modelling with history, constraint-based 2D sketcher, 2D drawings from models, many exchange formats (STEP, IGES, STL, DXF, SVG and others), architecture, FEM and CAM workbenches | none |
| R6 | Blender Foundation: Blender Manual | https://docs.blender.org/manual/en/latest/ | not a course | not stated | not stated | not stated | Scenes and objects, modelling (meshes, curves, surfaces, modifiers), editors, sculpting and painting; the part I read stopped before materials and rendering | none |
| R7 | Autodesk: AutoCAD Help landing page | https://help.autodesk.com/view/ACD/2025/ENU/ | not a course | not stated | not stated | not stated | Quick references, learning section ("AutoCAD Foundations"), user's guide, customisation | none |

Not usable: Autodesk learning pathways page (403); Coursera "CAD design and drawing fundamentals" (404); FreeCAD wiki pages (bot protection); Autodesk Certified User objectives (only a search snippet of a 2020 third-party copy: draw objects, annotate, layouts and printing). Search snippet only, not opened: the Oakton SolidWorks certificate is 11 credits (3 + 4 + 4).

## 3. Standards and market

- NSQF: the National Qualifications Register file "Mechanical Engineering CAD" (nqr.gov.in) exists; a search snippet says NSQF level 4.5, short-term course from the Capital Goods Skill Council, approved 6 Feb 2024, code QG-4.5-CG-01808-2024-V1-CGSC. I could not read the file, so duration, outcomes and hours are unverified. Related snippet items: Jr. Designer (Mechanical) at level 5 (approved 30 Apr 2025) and a Draughtsman (Mechanical) pack CSC/Q0402 whose level differs between sources (4 versus 5). DGT's Craftsmen Training Scheme lists Draughtsman (Civil) as a two-year course at NSQF level 4 (version 3.0, August 2025, per snippet). None opened.
- BIS drawing standards: BIS Know Your Standards page opened for IS 10711:2001, "Technical product documentation: sizes and layout of drawing sheets", identical to ISO 5457 (https://www.services.bis.gov.in/php/BIS_2.0/bisconnect/knowyourstandards/Indian_standards/isdetails/MTU3MA==). A search snippet says IS 11669:1986 (general principles of dimensioning) is identical to ISO 129:1985, which ISO has since replaced with a newer part; IS 696 (general engineering drawings) was confirmed only as the 1972 revision. Editions in force must be checked on the BIS portal.
- Vendor: Autodesk Certified User AutoCAD objective groups from a 2020 third-party copy (snippet): draw objects, layers, annotate, layouts and printing. Current Autodesk objectives not opened.
- Market: no usable dated demand figure. A World Economic Forum Future of Jobs 2025 search returned only secondary summaries and no CAD-specific data; the WEF page returned 403. I do not quote a demand number.

## 4. Comparison

| Dimension | ADIVAS plan | References |
|---|---|---|
| Total hours | 144 | Credit-based certificates of 11 to 16 credits (R1, R2; contact hours not stated, so not comparable by arithmetic); self-paced AutoCAD course about 15 h (R3). ADIVAS is well above the short online courses and in the range of a one- or two-semester college certificate. |
| Calendar | 12 weeks | One semester (R1), 4 to 7 weeks (R3), 12 weeks (R4, snippet). 12 weeks matches. |
| Hours per week | 12 | 10 (R3 header), 3 to 4 (R3 FAQ). ADIVAS is heavy for school learners alongside classes. |
| Topics | 2D, blocks and layers, solids, UCS, viewports, render, discipline constraints, portfolio | Same core in R1 to R3. R2 adds blueprint reading and file management; R4 adds conics, sections, isometric and computer graphics; R5 adds parametric sketching and exchange formats. |
| Assessment / project | 25% labs, 20% checks, 25% assignments, 30% capstone portfolio with viva | One applied project (R3), design project (R4 snippet). ADIVAS is comparable or stronger on authenticity. |

Topics ADIVAS covers that the references do not (in what I could read): scaled layouts from a 3D model, pre-issue check and revision record, reading a client render, discipline constraints for three trades, viva defence.

Topics references cover that ADIVAS missed or under-weighted
- Parametric, constraint-based sketching and feature history (R5); the plan was direct-modelling only.
- Exchange formats and hand-over of models (STEP, DXF, STL, PDF) (R5).
- Projection conventions (first and third angle, projection symbol) and sections as drawing topics (R4, R2).
- Blueprint reading and interpreting existing drawings (R2): partly present (weeks 4 and 5), kept.
- Revit or BIM (R2) and SolidWorks-style parametric courses (Oakton snippet): a separate, later programme, not added.

Outdated or at risk for 2026
- Naming a CAD release or exam would date quickly; the plan avoids it. The AutoCAD help page I opened is a 2025 release page and does not decide which release the lab runs.
- Older BIS texts (IS 11669 mirrors a superseded ISO text) mean the trainer should teach the principles and use the current edition.

## 5. Recommendation

- Hours: keep 144. The content fits what college certificates and the 12-week NPTEL layout cover, and the 30% capstone needs the lab time. Adding hours is not supported; extra topics found (Revit, SolidWorks, FEM) are separate programmes. Confidence in this point: medium.
- Standard pace: 12 weeks at 12 h suits college students in a semester break and working learners who can give two long sessions a week. For school learners, 12 h a week is heavy during term; offer an extended pace (my arithmetic: 6 h a week gives 24 weeks).
- Intensive (my arithmetic): 24 h a week gives 6 weeks; 36 h a week gives 4 weeks, which leaves too little time to practise 3D.
- Weekend: two sessions of 6 h gives 12 h a week, so still 12 weeks; 6 h a week gives 24 weeks.
- Add inside existing hours (applied): projection conventions in week 2, a parametric sketch demo in week 6, a file-export step in week 8 with a new Unit 4.8.
- Move or drop: nothing. If time is tight, shorten the surfaces and meshes outline.
- Do not add: BIM, SolidWorks, FEM or CAM; they belong to a later programme (and to `dcad`).
- Confidence: medium to low overall. Reasons: no reference states contact hours, the NSQF and BIS documents were not readable, and no dated demand source was opened.

## 6. Unverified

- Contents, hours and level of the NSQF Mechanical Engineering CAD qualification, Draughtsman packs and DGT syllabi.
- Current edition and exact title of IS 696 and IS 11669; whether IS 10711 is current beyond its listing.
- NPTEL week list and credits (search snippet only).
- Autodesk certification objectives and current learning path.
- Any skills-demand figure for CAD or design roles in India.
