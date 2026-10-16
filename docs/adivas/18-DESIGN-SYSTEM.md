# ADIVAS design system (public site) and implementation record

Approved direction (2026-10-14): **Hybrid**: a restrained skill-field hero (Direction 1), the Future Lab, spec-style stage cards and dense catalogue (Direction 2), expanding discovery (Direction 3). Rationale and the two rejected alternatives: `17-DESIGN-DIRECTIONS.md`. Tokens live in `app/school-home.css` (`:root` block, `--ad-*`); the signed-in LMS keeps its own compact tokens in `app/ds.css` (`--ds-*`) and `app/shell.css`.

## Rules
1. **Brand:** ADIVAS red `#da0202` (deep `#a80000` for text on light, `#ff5a5a` on charcoal), white, charcoal `#14161b` / `#1b1e25`, neutral greys. **One accent.** No rainbow, no purple/blue gradients. The existing logo is used unchanged.
2. **Two modes on one system.** Public site: brand-led, restrained motion. Signed-in LMS: compact, static, task-focused (no decorative motion in grading, question bank, batch allocation, finance).
3. **Type:** Manrope (self-hosted). Scale 13, 14, 16, 18, 22, 28, 36, 48 px; headings 1.1 line height, tracking -0.025em; body 1.55; no heading above about 4 rem; tiny text only for metadata.
4. **Spacing:** 4, 8, 12, 16, 24, 32, 48, 64 (`--ad-s1..s8`); section padding `clamp(40px, 5.5vw, 72px)`. **Radii:** 6, 10, 14. **Shadows:** one subtle, one raised. **Motion:** 120 ms and 200 ms ease-out; hover lift of at most 3 px; nothing loops except the hero field.
5. **Motion must mean something** (reveal useful content, confirm an action, show real progress). It is switched off under `prefers-reduced-motion`; the hero canvas then draws once and stays still. Essential interactions never need hover or animation.
6. **Components:** stage cards (number, icon, title, one line; no track, arrows or connectors); subject cards (what you will build, count, link); route cards; Future Lab (tabs, real controls, text results); catalogue card (code and level chips, title, one-line outcome, duration and subject, one call to action; equal heights); finder (radio and checkbox chips with visible state).
7. **Honesty:** no statistics, ratings, reviews or placement claims; demonstrations are labelled prepared or simulated; guidance says it is not a promise.
8. **Accessibility target:** WCAG 2.2 AA. Real buttons, links, radios and checkboxes; `aria-live` for results; focus ring `#ffb703`; decorative canvas `aria-hidden`; colour never the only signal.
9. **Responsive:** 360, 390, 768, 1024, 1440. Learning stages: 4 / 2 / 2 columns; hero CTAs before the skill chips on phones; chips become one swipeable row.
10. **Performance budget:** nothing animates while off-screen or hidden; below-the-fold scripts load on approach (Future Lab); no animation or 3D library; fonts not used above the fold are not preloaded.

## What changed (files)
New: `app/skill-field.tsx`, `app/future-lab.tsx`, `app/future-lab-lazy.tsx`, `app/school-home.css`, `app/school/path/page.tsx`, `app/path-finder-client.tsx`, `app/track.tsx`, `app/api/e/route.ts`, `app/learn/launchpad/page.tsx`, `lib/future-lab.ts`, `lib/path-finder.ts`, `lib/home-areas.ts`, `lib/course-previews.ts`, `lib/launchpad.ts`, `lib/events.ts`, `gcp/migrations/030_python_foundation_title.sql`, `gcp/migrations/031_site_events.sql`, `scripts/ui-flow-home.mjs`, tests `future-lab`, `path-finder`, `launchpad`, `events` (and the title test in `migrations`).
Changed: `app/school-home.tsx` (rewritten), `app/lines.css` (palette to brand, map and home blocks removed), `app/dark-hand.css`, `app/catalogue.tsx` (cards), `app/layout.tsx` (font preloads, CSS import), `app/premium.css` (checkbox and radio baseline), `app/ds.css`, `app/privacy-content.tsx`, `app/admin/insights.tsx`, `app/learn/home/page.tsx`, `app/school/courses/[id]/page.tsx` (preview, anonymous view count), `app/education.tsx` and `app/auth-shell.tsx` (logo name), `app/diagram.tsx`, `app/icon.png` (99 KB to 3 KB), `lib/catalogue.ts` (Python Foundation), `lib/lines.ts`, `lib/nav.ts`, `lib/insights.ts`, `next.config.mjs` (`/school/path` cached like other public pages), `app/sitemap.ts`.
Removed: `app/line-map.tsx` (the metro map).

## Database and routes
Migration 030: Python course title (row and stored title copies for that course only). Migration 031: `site_events` (day, event, course, count). New routes: `/school/path`, `/learn/launchpad`, `POST /api/e`, `GET /api/learn?op=launchpad`. Slugs unchanged; no redirects needed.

## Measured results (production build, Lighthouse 12, local server)
| Page | Desktop perf / a11y / best / SEO | Mobile perf / a11y / best / SEO | Mobile LCP, CLS, TBT |
|---|---|---|---|
| /school | 100 / 100 / 100 / 100 | 88 / 100 / 100 / 100 | 3.5 s, 0.003, 0 ms |
| /school/courses | 100 / 100 / 100 / 100 | 88 / 100 / 100 / 100 | 3.5 s, 0.001, 10 ms |
| /school/path | 100 / 100 / 100 / 100 | 86 / 100 / 100 / 100 | 3.7 s, 0.001, 0 ms |
| Python Foundation | 100 / 100 / 100 / 100 | 85 / 100 / 100 / 100 | 3.8 s, 0.001, 10 ms |
| Data Analytics & Power BI | 100 / 100 / 100 / 100 | 86 / 100 / 100 / 100 | 3.5 s, 0.001, 10 ms |
Before the work (same method): home mobile performance 73, courses 82, course page 79. Mobile uses Lighthouse's simulated slow 4G and 4x slower CPU. **The 90 target is not met on mobile (85 to 88).** The remaining cost is render-blocking CSS: every page loads the stylesheets of every surface (about 280 KB raw, 80 to 97 percent unused on a school page). The fix is to split CSS by surface (school, corporate, workspace), which touches every screen and needs a full visual regression; recommended as the next performance task. `experimental.inlineCss` was tried and gave no gain (and made every page about 8 times larger), so it was reverted.

## Verification run
- Unit: 456 pass (new: Future Lab logic, finder, Launchpad, counters, title migration). End to end: 559 pass. Type check clean.
- Browser flow `scripts/ui-flow-home.mjs`: no horizontal scroll on home, catalogue, finder and a course page at 360, 390, 768, 1024, 1440; no console errors; hero headline, skill-area probe by pointer and keyboard; four demos by mouse and keyboard (tabs, arrows, End); bad input handled; reduced motion keeps the canvas still; Explore Courses and Discover Your Learning Path open real pages; finder gives explained suggestions and the five answers; catalogue search, equal card heights, "Python Foundation" naming and page title; course previews only where a demo fits; anonymous counting (one view per visit; Global Privacy Control and Do Not Track send or store nothing; bad events refused); Launchpad lists eight steps and every link opens; dashboard card present. Also passing: `ui-flow-public`, `ui-flow-shell`, `ui-flow-lms` (quiz authoring to result), `ui-forms`, `a11y-lite` for visitors and learners in light and dark.
- Journeys 5 to 14 of the brief (login to dashboard, course to batch to trainer to student, quiz and assignment flows, portfolio, resume, placement, soft skills, email to the approved test recipient) are covered by the existing end-to-end and flow suites, unchanged and passing. No email was sent to a real recipient.

## Limits and approvals needed
- Mobile Lighthouse performance 85 to 88 (see above). Real low-end phones and Safari were not tested.
- Not built in this pass (needs your approval of scope): a rule-based interview simulator on approved question banks (the existing mock interview needs the AI provider and is off by default); parent and counsellor screens were reviewed, not redesigned (their consent and isolation tests pass).
- First-party counters need a privacy review by the institute (the learner privacy notice now describes them). No conversion improvement is claimed; measure after launch.
- Production deploy needs your authorisation; migrations 030 and 031 apply then. The live site keeps the old Python title until then.

## Scope decisions (2026-10-14)
Out of scope: parent and counsellor redesign; real-device (low-end phone, Safari) testing. Next implementation phase: the rule-based interview simulator on approved question banks.
