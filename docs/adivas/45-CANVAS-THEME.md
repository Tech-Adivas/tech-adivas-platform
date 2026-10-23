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
- **Quick links** `.cv-quick`, **Sample activity** `SampleActivity` (`app/sample-activity.tsx`, fictional data, no metrics), **closing band** `.cv-cta`. Release 78 removed the Questions (FAQ) section and the yellow-to-coral next-step band (with `<Bars/>`) from the home page, at the owner's request.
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

## Release 78: artwork layer (`app/styles/sites/school-art.css`, loads last)
- **Hero art** (`app/canvas-art.tsx`, about 9 KB, inline SVG, aria-hidden): `<Wreath/>` (layered ribbons with blurred drop shadows, inner shade, highlight, weave overlap, far chips) behind the project card and `<WreathFront/>` (near chips) over its edge. About 520px at desktop; glass edge on the card; CSS glows and a dot pattern; dark theme: neon edges, star specks, aurora glow. Slow drift 12-16s, off for reduced motion. Hero about 530px tall at 1440; under 992px the art box sizes to the card, so the CTA stays in the first screen at 375x812.
- **Footer** (`EducationFooter` in `app/education.tsx`): gradient hairline, brand block (logo, one line, address, hours, phone, WhatsApp pill), three equal columns Learn / Explore / Help, bottom bar. 44px link areas; two columns under 576px.
- **Corporate footer** (`app/corp-chrome.tsx`, `signal.css`): closing "Start a conversation" strip, four equal columns (brand, Services, Company, Contact), dotted pattern, legal row. No school links.
- **Careers** (`/school/placements`): hero graphic (`career-art.tsx`), bento of five tiles (two large, three medium) with accent colour, icon tile, mono number and hover lift; the "See programme terms" disclosure was removed from every card (and its text, aria-expanded logic and tracking); a CSS support timeline (During your course > Course complete > Up to 6 months after) with the support items from `lib/career-support.ts`.
- **Course illustrations** (`app/course-art.tsx`): 26 flat transparent SVGs, each under 3 KB, no text, `courseArt(id)` with a generic AI fallback. Colours `--ca-a/b/c` from the ribbon palette. Used as a 72px mark in every catalogue card, 200px in the course page head (hidden under 768px), 40px in the finder's recommended-course card.
