# 44. Studio theme ("Build Log")

Release 76. One stylesheet, `app/styles/sites/school-studio.css`, imported last in `app/styles/for-school.css`. Scope: the school website only (`data-surface=education`).

## Concept
The site reads like an engineering studio's workbench: a blueprint dot-grid behind heads, a monospaced label voice, commit-style course cards, a pull-request style project card in the hero, and the four-stage method as a milestone track.

## Tokens
- Brand: red `#da0202`, ink `#14171f`, warm white `#faf8f4` (existing `--gz-*`).
- Dark: page `#0f1218`, card `#171b24`, accent/focus `#ff4d4d`, links `#ff6b6b`.
- `--st-mono` (ui-monospace stack, no download), `--st-dot` (4% ink light, 6% white dark), `--st-edge` (print and card frame), `--st-r` 6px, `--st-t` 150ms.

## Components
- Dot-grid: `.rh`, `.gd-hero`, `.cr-hero`, `.cx-head`, and a 168px strip at the top of `main.cx-page/.policy-page/.nf/...`. Never behind text-heavy cards.
- Section head: eyebrows get `NN —` plus a hairline; sections whose first child is an h2 get a mono index line (CSS counters, no markup).
- Project card: `aside.rh-steps.pr` in `school-home.tsx` (title "Learner support app", Learn / Practise / Build done, Prove pending). Built only from the existing stage copy.
- Campus photos and the print frame were removed in release 76.
- Commit card: `.cx-card` with a mono header strip (`.cx-id` from `app/course-code.ts`, duration, subject and level tags), title, outcome, fee footer, Explore pill. Hover lifts 2px and shows a 3px red left edge.
- Milestone track: `.hl-week` (how-you-learn) is a horizontal track on tablet and up, vertical on phones.
- Fee blocks: `.fx-plans`, `.fx-plan`, `.fx-offers`, `.fx-offer`, `.fx-list`. `<CourseOffers>` sits in the course page facts card.

## Do / do not
Do use tokens, mono for labels, numbers and tags, and the pill buttons. Do not add gradients, sidebars, extra bands, motion over 150ms, or dots behind prose cards. Do not restyle buttons here (they follow `components/buttons.css`).

## Extending
Add a card: give it the `.cx-card` structure or add its class to the hover list in section 7. Add a labelled number: add the class to the mono list in section 3. Keep every new rule prefixed like the rest and run `node scripts/ui-check.mjs`.

## Difference from the inspiration site
That site uses a left app rail, a lime gradient wash, a cut-out portrait with floating tool icons, big stat numbers, pill chips and a testimonial wall. ADIVAS uses a top rail only, flat warm white and ink, no portrait or icons, no statistics, square mono tags and a commit/pull-request vocabulary.

## Offers page
`/school/offers/[id]` is a 404 unless the offer is approved and in date, and its metadata is `noindex` otherwise. It uses the same page head and fact list styles. No fixture exists, so ui-check does not visit it.


## Release 76: Cloud + electric indigo palette (replaces the warm ivory/beige)
Tokens live in `school-genz.css` (`--gz-*`), `school-editorial.css` (`--ed-*`), `tokens.css` (`--ln-*`, `--paper`, `--soft`), `auth-editorial.css` and `theme-bright.css`; `school-cloud.css` (loads last) adds the accents, home components and spacing.
| Token | Light | Dark |
|---|---|---|
| page | #F6F7FF | #0B0F25 |
| band (alt sections) | #E9ECFF | #10163A |
| card | #FFFFFF | #141A3A |
| hairline | #D9DEFF | #2A3166 |
| ink | #0E1233 | #EEF0FF |
| text / muted | #2A2F55 / #555B82 | #D3D7F5 / #A9B0D8 |
| indigo accent (tags, links, dots, index numbers, hover edge, focus ring) | #5B4BFF (text #4B3BE6) | #8F85FF |
| highlighter (one headline word, home hero) | #FFD84D solid | #FFD84D |
| brand red (primary pill, final CTA band, small marks) | #da0202 | #ff4d4d |
Contrast (WCAG AA, measured): indigo text 6.4 on cloud, 5.8 on band, 6.9 on white; muted 6.1 on cloud, 5.6 on band; red 4.9 on cloud; white on red 5.3; dark indigo 6.3 / 5.6; dark muted 8.0 on cards.
Rules: no gradients; no ivory or beige values anywhere under `app/styles/**` (grep faf8f4, f3f0e9, f0ece4, f0ece3, ebe6dc, e6e1d6, c9c3b5, f1ede4, fbf9f5 returns only the corporate `--bp-paper`, which keeps its own theme); motion 150ms and none under reduced motion; primary = red pill, secondary = outlined pill, text links = indigo.
Home: highlighter on "Build", trust strip of counted facts (course count, shortest and longest course length, Anna Nagar Madurai), commit cards with indigo tags, 2x2 project cards with a mono tag row, compact four-stage track, FAQ as keyboard-accessible `<details>` (first closed), red final CTA band.
