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
