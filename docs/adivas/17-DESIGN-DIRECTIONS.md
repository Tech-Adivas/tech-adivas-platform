# ADIVAS design investigation and directions (for approval)

Status 2026-10-14: investigation, confirmed-defect fixes and the Python rename are done locally. **The site-wide redesign has not started: it waits for approval of a direction** (see section 6). Nothing is deployed or committed.

Preview to open: `docs/adivas/design/preview/index.html` (three directions, working interactions, comparison tab, phone-width toggle). Screenshots beside it. Current site "before" screenshots: `docs/adivas/design/before/`.

## 1. Existing UI/UX audit
Reviewed: the live homepage, learning section, catalogue (local build at 1440, 768 and 390) and the 26 phone screenshots in `School Bugs` (staff and learner workspaces on the live release-23 site at about 670 CSS px).

**Public site (the "Lines" theme from release 23)**
- Dark, multi-colour rainbow system (nine line colours, a rainbow rule under the header). It reads as a generic multi-accent "tech" site and moves away from the ADIVAS red-and-white identity; the logo is the only red element of note.
- The transit/metro-line motif is used **three times** on the homepage: the hero "network map" (`LineMap`), the "Learning lines" section (the same `LineMap` component again, `detailed`), and "The weekly rhythm" strip (numbered stops joined by a track, with Tamil text). Same metaphor, same geometry, three sections; the page also uses "Ticket 01..03" cards, so the metaphor reaches a fourth place.
- Hero headline ("Pick a line. Ride it...") needs the metaphor to be understood; the hero then pushes the real message (what you can learn) below the fold, behind a 4-row map.
- Page height 4,747 px at 1440 and 7,395 px at 390: long, with large vertical gaps between sections.
- Catalogue: functional (search, type, subject, level and duration filters, dynamic from the catalogue), but cards repeat three tags, a long description and a two-row meta block; titles are inconsistent in length ("DCA - Diploma in Computer Applications" next to "Cloud & DevOps").

**Bug screenshots checked against the local build**
| Reported on the live site | Local build now |
|---|---|
| Role pickers show giant empty squares with labels far right | **Was still broken locally** (global `input{min-height:47px;padding:13px 14px}` also hit checkboxes). Fixed: baseline for checkbox/radio in `app/premium.css`; choice groups laid out as rows in `app/ds.css` |
| Weekday checkboxes stacked vertically with detached labels | Same root cause. Fixed (now a row of choices) |
| Batches table: Status select collapsed to one letter, Manage cut off | **Was still broken locally.** Fixed: select min width, no-wrap action cells; scroll-shadow hint added to every scrollable table |
| Batch schedule form inputs run off the right edge | Already fixed in release 24 (two-column forms); verified at 670 px |
| Audit table header clipped ("OLE") | Already fixed; verified |
| Trainer assignment form shows errors before typing; marking guide odd | Already fixed (inline validation after submit); verified |
| Mock interview shows "not accepting answers" with an answer box | Already fixed (clear "not switched on" state); verified |
| Signed-out `/admin` shows the public header inside the staff frame | Fixed earlier today (short sign-in card) |
| Fee table "propose a change" column cramped | Cell width raised (`.st-wrap td form`); review again after approval pass |
| Native select popup overlapping the next label (consent card) | Browser-native behaviour; no change |

## 2. Python Foundation rename: verification
- Public title is now **Python Foundation** (`lib/catalogue.ts`; every public listing, search, filters, course page, SEO title/metadata, dashboards, batches, timetables, assessments, certificates and emails read the course title from the catalogue/database).
- `gcp/migrations/030_python_foundation_title.sql` updates that one course row and the stored copies of its title in `assessments`, `quizzes` and `assignments` (titles are created as "<course title> · Week n").
- Course id, slug (`python-foundation-programming-foundation-with-python`), enrolments, batches, progress, grades and certificates are untouched; no delete or recreate; **no redirect needed** because the slug did not change.
- Test (`tests/migrations.test.mjs`): the course and its assessment titles change; `python-full-stack-genai` and its titles do not. Searched the repository for the old titles: only the catalogue entry used them.
- Not yet done (needs the release deploy): the live site still shows the old name until migration 030 runs there.

## 3. Metro-line duplication and the alternatives
Hero `LineMap` + "Learning lines" `LineMap` + "weekly rhythm" track = one idea repeated. Required separation:
- **Hero**: an abstract skill field (constellation or lab), not a track.
- **Learning process**: four compact cards (Learn, Practise, Checkpoint, Portfolio Project), English only, no connectors, no track.
- The nine "learning lines" content (programme ladder per subject) is real data and useful; it moves to the course discovery area as a filter/tabs treatment, **not** a second map.
All three directions below implement that separation in different ways.

## 4. Three directions
Common ground in all three: ADIVAS red (#da0202 family) and white as the lead; charcoal (#14161b / #1b1e25) for contrast; neutral grey surfaces; no purple/blue AI gradients; the existing logo unchanged; system font stack for the preview (production keeps the current self-hosted font); inline SVG icons; no animation library; no 3D library; no video; no stock photography.

### Direction 1: Skill Constellation
- **Rationale:** the brief's "Interactive AI Skill Universe", kept restrained. Skill areas (AI & Data, Software, Cloud, Digital skills, Accounting, Career) are nodes in a small canvas; pointing at (or focusing) a skill chip lights its cluster and states what you will build there. Nodes come from the course taxonomy, so it stays accurate.
- **Hero:** charcoal field, three-line headline (final text below), supporting line, skill chips, primary and secondary CTA, canvas at the right.
- **Learning section:** four light cards in a 4-column grid (2 on tablet, 1 on phone): stage number, icon, title, one line. Hover lifts; no connectors.
- **Catalogue:** filter chips by area, three-up cards (title, level, duration, one-line outcome, View course).
- **Typography:** current heading weight, tighter tracking; body 16-17 px; no heading larger than about 4 rem.
- **Colour:** charcoal hero with red accent; red only for the one thing to do next.
- **Motion:** about 60 nodes (34 on phones), pointer parallax of a few pixels, slow drift; pauses when off-screen or the tab is hidden; static under reduced motion.
- **Mobile:** fewer nodes, chips wrap, canvas behind text with a darkening overlay for contrast.
- **Accessibility:** canvas is decorative (`aria-hidden`); chips are real buttons; the probe text is an `aria-live` region; contrast of text over the canvas is guaranteed by the overlay.
- **Performance:** one canvas, no library; cost is a few KB of script; frames drawn only when visible.
- **Complexity:** low to medium. **Risk:** constellations are a common idea, so originality must come from real skill nodes and the link to courses, not from the particles.

### Direction 2: Build Sheet
- **Rationale:** a light, technical-drawing character: grid paper, confident type, red and charcoal. Instead of ambient animation, the hero hosts the **ADIVAS Future Lab**: small working examples a visitor can use at once.
- **Hero:** three-line headline on a faint grid; right: the Future Lab with tabs Python (prepared example with Run), Data (a small chart with month switch), Workflow (step-through of an enquiry workflow). Every demo is labelled as a prepared or simulated example; none calls an AI service; all work on a phone without keys.
- **Learning section:** a 2 x 2 "spec sheet": ruled cells with large red stage numerals, title and one line.
- **Catalogue:** dense rows (title, area, level, duration) that compare at a glance; cards for the featured courses.
- **Typography:** large tight headline, small-caps eyebrows, numerals as a feature.
- **Colour:** off-white and white, charcoal, red for numerals, active states and CTAs.
- **Motion:** almost none ambient; motion only confirms actions (tab, run, step).
- **Mobile:** lab becomes a full-width panel under the headline; rows collapse to title and arrow; spec sheet becomes one column.
- **Accessibility:** tabs and controls are real elements with text outputs; no information is colour-only.
- **Performance:** best of the three (no canvas); the lab is a few KB.
- **Complexity:** medium (three demos to build and test). **Strength:** most original and most useful; answers the "Future Lab" and "interactive previews" requests.

### Direction 3: Course Deck
- **Rationale:** a bold red hero with six skill cards that expand in place to show what you learn, what you build and what to know first. The most direct form of course discovery.
- **Hero:** full-bleed red gradient, white headline, card deck at right.
- **Learning section:** four cards with a red base rule on a grey band; horizontal row on desktop, wrapping on tablet and phone.
- **Catalogue:** colour-blocked subject tiles that lead into filtered course lists.
- **Typography:** very large white headline; compact card text.
- **Colour:** strong red field; white and charcoal cards.
- **Motion:** card lift and expand only.
- **Mobile:** two-column deck; panel full width.
- **Accessibility:** buttons with `aria-expanded`; simple.
- **Performance:** best (no canvas).
- **Complexity:** low. **Risk:** card decks are familiar; a full red hero can tire across many pages.

### Evaluation and recommendation
See the Compare tab in the preview. **Recommended: Direction 1's hero combined with Direction 2's Future Lab, card geometry and typography, and Direction 3's expanding skill cards for course discovery on phones.** Reasons: the constellation gives an immediate, relevant first impression and is cheap; two or three Future Lab demonstrations make the site unmistakably ADIVAS and genuinely informative (the brief's "functional exploration", not decoration); spec-sheet cards avoid the "identical rounded cards" look; everything is data-driven from the taxonomy and catalogue and needs no paid service. The unified system differs by section: hero (field), Future Lab (instrument panel), learning (spec sheet), catalogue (dense rows plus featured cards).

### Headline evaluation
| Candidate | Clarity | Impact | Note |
|---|---|---|---|
| Learn future skills. Build real projects. Shape your future. | High | Medium to high | Three beats map to course, project, outcome; no claims; "Shape your future" is the generic beat |
| Build skills you can prove. | High | High | Short and honest; says less about what is taught |
| Learn it. Practise it. Prove it with a project. | High | High | Mirrors the four stages; repeats the learning section |
| Future skills, built by doing. | Medium | Medium | Elegant but vaguer |
**Choice:** the proposed three-line headline, set as three short lines so each beat scans separately. Avoided as instructed: "best institute", "no. 1", "guaranteed placement", unverified statistics.

## 5. Proposed design DNA (to document and build after approval)
- **Tokens:** colour (brand red, deep red, ink, charcoal, three greys, one focus colour, status colours), type scale (13, 14, 16, 18, 22, 28, 36, 48; line heights 1.2 headings, 1.55 body), spacing scale (4, 8, 12, 16, 24, 32, 48, 64), radii (6, 10, 14), shadows (two), motion (120 ms and 200 ms ease-out; one reveal), breakpoints (360, 390, 768, 1024, 1440).
- **Two presentation modes on one system:** public site = brand-led and interactive; authenticated LMS = compact and task-focused (no decorative motion in grading, question bank, batch allocation or finance).
- **Existing foundations reused:** `app/ds.css` and `app/shell.css` tokens (workspace), `app/lines.css` (school site) to be retired in favour of the new school tokens; dark theme generator `scripts/build-dark.mjs` kept.

## 6. What happens after approval
Phase A (public site): hero per chosen direction, learning cards (English only), Future Lab (two or three demos), catalogue refinement (title consistency, difficulty labels, outcome line, same-height cards), spacing and type pass, motion rules and reduced-motion, performance budget, Lighthouse runs.
Phase B (discovery and previews): optional "Discover Your Learning Path" (education level, interests, current knowledge, duration; explainable suggestions with what you learn, build, should know, study next and how you are assessed; no forced form), small course previews only where a real working demo is feasible, otherwise a clearly labelled preview.
Phase C (LMS and careers): action-oriented student dashboard, Skill Passport and share controls (builds on the existing passport), Career Launchpad unifying resume, passport, portfolio, soft skills, mock interviews, placement and applications; parent and counsellor views reviewed for consent and isolation; first-party conversion events with consent.
Each phase ends with the 15 journeys below run end to end, accessibility and performance results, and before/after screenshots.

### The 15 journeys: baseline today
Automated and passing in the existing suites (559 end-to-end checks): login to dashboard to assigned course, course to batch to trainer to student, assignment to submission to review to grade, quiz assignment to attempt to result, question bank validation to review to approval to quiz, portfolio/passport and resume, placement support, email notification to the approved test recipient (log mailer locally; live test recipient only with your approval), soft-skills course activities. Partly covered: homepage to explore courses to detail, course search and filters (Puppeteer public flow). **To build with the redesign:** discover-learning-path to relevant course, course detail to enquiry/enrolment (enquiry covered; enrolment is staff-driven), responsive navigation sweep at 360 / 390 / 768 / 1024 / 1440, Future Lab demos.

## 7. Originality review checklist (to complete before sign-off)
Visual assets (all hand-written SVG/CSS, no third-party images or icons beyond the existing lucide set already licensed in the project); copy (original, no claims); component composition (documented decisions: skill nodes from taxonomy, Future Lab, spec sheet); licences (no new dependencies planned); no copying of any other site's layout, artwork, interaction, copy or terminology; uniqueness is not claimed absolutely. The ten review questions in the brief are scored once the build exists.

## 8. Limits and approvals needed
- Approval of a direction before the site-wide redesign (requested now).
- No production deploy without your authorisation; migration 030 applies the Python title in production.
- Lighthouse and device performance need a production build on real devices; only emulated checks are possible here. No conversion improvement will be claimed without post-launch data.
- First-party analytics events need a short privacy-notice update and your approval of what is recorded.
- AI interview assistant: later enhancement only; not an employability measure.
