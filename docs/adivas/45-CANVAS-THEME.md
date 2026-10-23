# 45. Canvas theme (release 77)

One stylesheet, `app/styles/sites/school-canvas.css`, imported last in `app/styles/for-school.css`. Scope: the school website (`data-surface=education`). It replaces the flat "Cloud + electric indigo" look of release 76 (the older files stay; this one overrides them). It uses CSS nesting under `html:root:root:root[data-surface=education]`.

## Concept
Colourful ed-tech, drawn originally with CSS and two small inline SVGs (no image files, no new dependencies).
- **Light, "Discovery Lounge" (default):** lilac hero (#EEE9FF to #DDD3FF) with a wreath of thick rounded ribbons (blue #2F6BFF, coral #FF6B57, mint #2EDC9B, violet #8B5CF6) around the white project card; white cards with 16-20px corners and a coloured top accent; pill chips; yellow-to-coral "next step" band with 3D-looking bars; coral closing band.
- **Dark, "Future Canvas":** navy #070B24, neon aurora (violet #7C5CFF, magenta #FF4FD8, cyan #26D6FF, blue #2F6BFF) built from layered radial gradients, one gradient-clipped headline phrase, translucent navy panels with a 1px gradient border (mask ring), pastel-on-navy chips. Dark follows `html[data-theme=dark]` (theme toggle and prefers-color-scheme, set by the theme script).

## Tokens (on the education root)
| Token | Light | Dark |
|---|---|---|
| page / band | #F7F5FF / #ECE8FF | #070B24 / #0B1131 |
| card | #FFFFFF | rgba(15,22,64,.94) |
| hairline | #DAD3FF | #2B3680 |
| ink / text / muted | #0E1233 / #2A2F55 / #474C75 | #F2F4FF / #D6DBFF / #B0B8EC |
| link | #4B34E0 | #C2D0FF |
| brand red (solid pill, AA with white text) | #da0202 | #C41414 |
| ribbons r1..r4 (+ `-hi` highlight) | blue, coral, mint, violet | blue, magenta, cyan, violet |
| `--cv-hero`, `--cv-bubble`, `--cv-navy`, `--cv-card-shadow` | solid hero fallback, chat bubble, dark button, shadow | same names, dark values |
| `--ac`, `--ac-soft`, `--ac-ink`, `--ac-rgb` | per accent (below) | per accent, dark variants |
| `--sp-in` | 24px card padding (20px under 768px) | same |

## Components
- **Hero** `.rh`: solid `--cv-hero` colour; the gradient is a `::before` layer only. `.cv-wreath` holds `<Wreath/>` (`app/canvas-art.tsx`, aria-hidden, about 3 KB) and the project card `aside.rh-steps.pr` (`data-ev="home-project-card"`). One 12s `cv-drift` rotation, off under prefers-reduced-motion.
- **Course guide** `PathFinder variant="chat"` (`app/path-finder-client.tsx`): bot bubble, four interest chips (same `.ptc-choice` radio inputs and tracking as before), result bubble with the unchanged plan, line "Explore first. No phone number needed.", and a plain GET form to `/school/help?q=`. `AskAdivas` only fills its box from `q` (control characters removed, 300 characters, nothing sent until Ask). Nothing is saved or sent by the guide. No microphone, no Tamil toggle (`ASK_TAMIL` is off).
- **Quick links** `.cv-quick`, **Sample activity** `SampleActivity` (`app/sample-activity.tsx`, fictional data, no metrics), **Next step band** `.cv-band` with `<Bars/>`, **closing band** `.cv-cta`.
- **Inner pages:** `main[data-accent]` draws a soft mesh strip (`::before`, alpha only) behind the title; the eyebrow becomes a tinted chip; cards get a 4px accent top; course cards a 6px strip per subject (`data-k` from `SUBJECT_K` in `app/catalogue.tsx`).

## Per-page accents (`data-accent` on `<main>`)
courses and path indigo; careers and challenge coral; certificates and routes mint; how-it-works yellow; help blue; contact and sample violet; privacy neutral; course pages by subject (AI and data violet, programming blue, cloud mint, business coral, employability yellow). Card cycles use `data-k` 0 to 5 (blue, coral, mint, violet, yellow, indigo). Every accent has a light and a dark triple in the file.

## Spacing system (inside components)
4/8/12/16/20/24/32/40/48. Cards and panels 24px (20px phone), children at least 16px from the border; fields at least 48px tall with 16px side padding; chips 8px 14px with 8 to 12px gaps; tab bars 4px padding, 44px segments; accordions 16px 20px; sections stay compact (40px, 24px on phones).

## Accessibility notes
- Text sits on a solid colour or a panel of at least 85% opacity. Gradients are decoration (pseudo-elements, SVG) and every stop of every gradient behind text passes AA in `scripts/ui-check.mjs` rule `contrast` (worst case over the stops; a gradient or image on the element or an ancestor itself fails unless a >=85% panel lies in between; gradient-clipped text is judged on its stops at 3:1 for large text).
- Chips and selected states use a dark ink with white text in light (AA) and bright accent with navy text in dark.
- Decorative SVG is `aria-hidden`; no layout shift (the activity result area has a reserved height); the wreath and the aurora are the only moving parts.
- Rule `inset` in the same script checks card padding, field height, chip padding and the gap between neighbouring chips and buttons.

## GST
GST does not apply at present: `GST_APPLIES = false` in `lib/fee-format.ts` makes the fee note "Course fee only." everywhere. See `43-COMMERCIAL-TERMS-GUIDE.md`.

## How to extend
Add a page accent: set `data-accent="..."` on its `<main>`. Add a colour: add a block (light and dark) next to the others in the accents section. Add a card: give it a class in the card list (`:is(.gz-tile,...)`) and it inherits radius, border, accent top and padding. Keep new text on solid panels and run `node scripts/ui-check.mjs` in both themes.
