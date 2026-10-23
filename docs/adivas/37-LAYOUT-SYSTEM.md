# 37. School site layout system (interim)

Status: superseded soon by a Bootstrap 5 grid + new visual style (owner decision). This records what was measured and fixed first.
CSS: `app/styles/sites/school-layout.css` (imported last in `for-school.css`, scoped to `html[data-surface=education]`).

## Rules
- Container: max 1200px, centred, gutter `clamp(16px,4vw,32px)`. Used by header `.nav-shell`, `.rh-in`, `.sh-wrap`, `.cx-wrap`, `.gd-wrap`, `main.wrap`, `main.cp-wrap`, footer `.wrap`. Prose children of `.cx-wrap.pg` keep an 820px measure but start on the same left edge.
- Spacing: `--sp-1..--sp-8` = 4, 8, 12, 16, 24, 32, 48, 64 (already in tokens.css; kept, not redefined). Section padding `--lay-sec` = clamp(32px,5vw,64px) (was 96). Card/grid gap `--lay-gap` = clamp(16px,2vw,24px). Heading to content 16px, paragraphs 12px.
- Hero: padding-block clamp(40px,6vw,72px), no min-height, two columns from 900px (copy left; right card = the existing "Learn. Practise. Build. Prove." list, moved from its own lower section, which was removed). Stacked below 900px, card after the CTAs.
- Controls: buttons, inputs, filter chips 44px tall. One card style (white, hairline border, 8px radius). `.sf` search: wrapper draws the only outline, input borderless.

## Bootstrap-equivalence audit
| Bootstrap provides | Site had | Now |
|---|---|---|
| `.container` (fixed max, gutter) | 8+ widths: 1024, 1120, 1180, 1240, 820, 900... and gutters 16/20/28/40 | one 1200px / clamp gutter |
| 12-col grid, breakpoints | ad-hoc `grid-template-columns` per component, breakpoints 420/520/560/640/700/720/760/900/940/950/1024/1100/1150/1279 | still ad hoc (gap); minmax(0,1fr) used |
| spacing scale utilities | `--sp-*` tokens, but 96/48/36/28/22/18/14 literals in rules | section/gap vars; literals remain in older rules |
| buttons, cards, forms, navs | `.sh-btn/.button/.btn/.au-btn/.pl-btn/.cp-btn/.nav-cta` (7 button classes), many card classes | one height/radius/card surface via shared rules; classes not merged (gap) |

## Numbers (detector: 14 pages x widths 375/768/1280/1440/1920)
- Distinct container widths at >=768: 34 -> 23 listed (the remainder are inner columns, not page containers; page containers all 1200). Before: header 1240, content 1120/1180/1024/900/764.
- Section padding values: 0/48/54/72/90/96 -> 0/32/38/64.
- Left edge logo = hero text = section content = footer logo: before 100 vs 160 at 1440 (40 vs 80 at 1280, 340 vs 400 at 1920); after identical (40 at 1280, 120 at 1440, 360 at 1920) on every school page except contact (two-column form, text at 120) and the 404/sign-in pages (not school layout).
- Home hero height: 1280: 893 -> 578px; 1920: 903 -> 578px.
- Phones: all pages use 16px gutter; no horizontal scroll at 320-1920 (detector); the audience tab strip on /school/courses intentionally scrolls sideways.
- Screenshots (after): `docs/adivas/shots-37/after3-{home,courses,course}-{375,1440}.png`. "Before" images were not captured.

## Owner screenshot defects
Course page: content card had no padding (now clamp(20px,3vw,40px), one heading/list rhythm); text cut with "..." (audience fit, prerequisites, project scenario, module concept/finish now shown in full via `app/course-summary.tsx`); "Young learners" shown for an advanced course (now only when `suitsSchool(course)`; the catalogue audience filter already applied it).
Course list: search double box fixed in CSS (`.sf`); results clipped at the right edge (grid now `minmax(0,260px) minmax(0,1fr)`, equal `minmax(0,1fr)` columns); raw "AID" badge replaced by `shortSubject()` (`lib/short-subject.ts`, e.g. "AI & Data Science"), also on the course page; summaries use a 3-line CSS clamp on the full text; equal-height cards with fee block and link aligned at the bottom, card titles 28px; selected tab is an ink fill, focus ring only on `:focus-visible`.
Not done: the "..." in the page meta description (`lib/seo.ts`, SEO text, left alone); home start-here cards still use `oneLine()` (word boundary, ellipsis).

## "hours" in learner-facing text
- Course page fact "Weekly time: About 12/13 hours a week" (weekly, acceptable).
- Home: "Opening hours" (centre hours).
- Content: `content/courses/generative-ai.json` positioning "eight weeks, 96 guided hours" (total hours; contract: should change, content not edited); `content/courses/tally-prime-gst.json` 1 occurrence (not on school site); `content/courses/computer-basics.json` 12 occurrences ("in addition to the guided hours", not public school courses).

---

# Release 72: Bootstrap grid and the Gen-Z product look

## Bootstrap usage rules (school site only)
- Package: `bootstrap@5.3.8`. Imported ONLY in `app/styles/for-school.css` (so corporate, TCPS and the portal never load it): `bootstrap-grid.min.css` and `bootstrap-utilities.min.css`.
- Used: `container`, `row`, `col-*`, `row-cols-*`, `g-*`, `d-*`, flex utilities (`align-items-*`, `justify-content-*`, `flex-wrap`), `gap-*`, spacing utilities, `ratio`, `visually-hidden`.
- NOT used: Bootstrap reboot, its JavaScript, and every component stylesheet (`.btn`, `.card`, `.navbar`, ...). Our own components stay in `school.css`, `components.css` and `school-genz.css`.
- Avoid Bootstrap colour utilities (`.text-*`, `.bg-*`, `.border-*`): colours come from tokens. Our class names must not reuse Bootstrap names (`row`, `col`, `container`, `border`, `shadow`, `rounded`, `p-*`, `m-*`, `d-*`, `g-*`); none do today (checked against the compiled class list).
- Breakpoints (Bootstrap's): 576, 768, 992, 1200, 1400. Container max-widths 540, 720, 960, 1140, 1320, mirrored in `--lay-cmax` for wrappers that cannot take the class (404 page, shared components).
- Gutter: one system. `--bs-gutter-x` is 1rem below 768px and 2rem from 768px, set on `html` and `.container`. Card rows use `g-4` (1.5rem). `school-layout.css` forces the container box with `!important` because older per-wrapper width rules exist; delete those rules gradually.
- Section vertical padding: `--lay-sec` = clamp(40px, 6vw, 80px).

## Gen-Z tokens (`school-genz.css`, loaded last)
- Palette: red `#da0202` (dark mode `#ff5a52`), ink `#14171f`, warm off-white `#faf8f4`, tint `#f1ede4`, hairline `#e6e1d6`. Dark: page `#0d0f14`, card `#161a22`, line `#2a2f3b`.
- Type: sans stack (Manrope) 800 for h1/h2, 700 for h3, letter-spacing -0.02em; h1 clamp 2.5-3.75rem; body 17px/1.6. The serif italic is only the hero emphasis ("Build What the Industry Uses.").
- Shape: cards radius 18px with 1px hairline, buttons and chips 999px pills, 44px minimum height, hover lift 2px over 150ms (disabled under `prefers-reduced-motion`). No gradients, no glow, no photos, no emoji.
- One accent band per page: red on the home final call to action; ink block (`.pg-actions`, middle why-different tile) elsewhere. The footer stays light.

## Adding a page
1. Wrap content in `<main id="main" className="cx-page"><div className="container cx-wrap">` (or `.sh` sections with `container sh-wrap`).
2. Grids: `<ul className="row g-4">` with `<li className="col-12 col-md-6 col-lg-4">` and the card inside the `li`.
3. Two-column pages: `row g-4` with `col-12 col-lg-8` plus `col-12 col-lg-4`; put sticky content in `.gz-sticky`.
4. Use existing component classes (`sh-btn`, `sh-btn red`, `fr-grid`, `gz-tile`); add new rules to `school-genz.css` using tokens, never hard-coded colours.


---

# Release 72 compact pass and the acceptance test

## Acceptance test: `scripts/ui-check.mjs`
Run it before every release of the school or TCPS site. It fails (exit 1, readable table) on any of: (a) left edges of header logo, page h1, every block in the content container(s), filter panel, tab row and footer logo differing by more than 1px at every width; (b) h1 above 44px (desktop) / 40px (tablet) / 32px (phone), h2 above 30px, an empty band above the first content above 48px (32px phone), a section with more than 56px (32px phone) above or below its content, a gap above 32px between blocks, the home hero taller than 540px at 1200px and up; (c) sideways page scroll, an element sticking out of its container, clipped text; (d) cards in one row with different heights; (e) nav, form and button tap targets under 44px; (f) console errors, failed or 4xx/5xx requests, images without width, height or alt, or that do not load; (g) any internal link found on the pages answering other than 200 (redirects must settle on 200); (h) visitor flows: contact form (empty, bad phone, valid; desktop and phone), fee quotation request, finder with every interest (plan shown, WhatsApp link to 917904490016 with an encoded message), search palette (keyboard and phone button), Ask ADIVAS, theme toggle, Tab reaching the main call to action, the sticky WhatsApp bar (phones only, only after scrolling).

    bash scripts/demo-local.sh                 # DEMO_PROD=1 bash scripts/demo-local.sh  checks the real production build
    node scripts/ui-check.mjs                  # school site, 22 pages x 375/768/1024/1440/1920 x light/dark
    APP_SURFACE=tcps NEXT_DIST_DIR=.next-tcps next dev --webpack -p 3113   # TCPS (own dist dir so it can run beside the school server)
    APP_SURFACE=tcps node scripts/ui-check.mjs http://localhost:3113
    Options: WIDTHS=375,1440 THEMES=light ONLY=/school/courses NOFLOWS=1 NOCRAWL=1 SHOTS=docs/adivas/shots-compact

First run against the release-72 layout before the compact pass: 2,208 failures, all 220 page views failing. After: 0 failures.

## What the compact pass changed (`app/styles/sites/school-compact.css`, loaded last)
- One Bootstrap container for header, page heads, sections and footer: gutter 16px phone, 24px from 768px (`--k-gut`). The older wrappers (`.cx-wrap`, `.sh-wrap`, `.gd-wrap`, `.rh-in`, `.nav-shell`, footer `.wrap`) get that same padding and max-width and nothing else; the catalogue head no longer is a padded card, so its h1 shares the logo edge. The contact page now uses `container` + `row` instead of the old `.wrap` grid.
- Scale: h1 clamp(1.75rem, 2.6vw, 2.5rem); h2 1.5-1.75rem; body 1rem/1.55; page head 32px (20px phone); section 40px (24px phone); card gap 16px; card padding 20px; tabs are 44px hit areas with a 36px painted pill.
- Course catalogue head is two columns: title and intro left, an "At a glance" panel right (levels, months, fee shown per course, Find my course), all computed from the catalogue.
- Home hero 520px or less at 1440; the finder has no outer card; the 404 page keeps the school header and footer.
- Campus photos (`lib/campus.ts`, `app/campus-photo.tsx`): school site uses only adivas-glass-cabins (home, Visit us) and adivas-lab (contact, how it works); TCPS uses tcps-lab-front (home), tcps-entrance (contact), tcps-lab-wall (courses). `<picture>` webp + jpg, width/height, fixed 16/10 or 4/5 crop, lazy below the fold. The TCPS proxy now serves `/campus/tcps-*`.
- `/verify/<code>` is rate-limited in `proxy.ts` (`verifyPageGate`): the same counter and limits as `/api/certs?code=` (60 per hour per address, 600 for the shared gateway bucket); over the limit it answers a plain 429. Tested in `tests/proxy.test.mjs`.

## Final run (release gate)
```
site http://localhost:3112: 22 pages x 5 widths x 2 theme(s) = 220 page views, 44 internal links, all flows ran; 118s
page views with a failure: 0 of 220
failures by rule: none
TOTAL FAILURES: 0
RESULT: PASS
```
Screenshots: `docs/adivas/shots-compact/` (home, courses, a course page, path with a result, contact, careers, certificates at 375 and 1440 light; home dark).
