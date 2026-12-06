# CSS structure

All global styles live in `app/styles/`. `app/layout.tsx` imports one file, `app/styles/index.css`, which `@import`s the layers below in a fixed order. Read this before adding or changing a rule.

## Why one entry file

Until release 34, `app/layout.tsx` imported 21 stylesheets one by one, and each release added a file that overrode the earlier ones. Next.js does not keep separate global imports in the order they are written: in dev it moved some files earlier (for example, `catalogue.css` was loaded before `globals.css`, and a merged override file landed before the tokens), and in production it splits them into about seven chunks. So the real cascade order was not the one in the source. Inside a single CSS file, `@import`s are inlined in order, so the order now is exactly what `index.css` says.

## Files and what loads where

Each website downloads only its own rules. `app/layout.tsx` imports `app/styles/index.css` (every page); each website's layouts or pages import that website's entry file after it.

```
app/styles/
  index.css            every page:   tokens.css, base.css, shared.css
  tokens.css           colour, type, spacing, radius, shadow, motion (light and dark values)
  base.css             fonts, element defaults and rules shared by all websites
  shared.css           page and feature rules used by more than one website, or by no audited page
  for-school.css       /school, /verify, /passport:   sites/school.css, components.css, theme-bright.css
  for-workspace.css    /learn, /admin, /trainer, /parent, /recruiter, /notifications:   sites/workspace.css, components.css, auth-editorial.css, portal-theme.css
  for-finance.css      /finance: Bootstrap grid/utilities, shared form/error rules, ui.css, sites/finance.css
  for-corporate.css    /, /services, /readiness, /contact, /privacy, /engineering:   sites/corporate.css, components.css
  sites/               the rules only one website uses (school.css, workspace.css, corporate.css)
  components.css       imports components/*.css (footer, cards, tables, pages, header, forms, buttons, auth, contact, workspace)
  components/          shared components, one file per component
  theme-bright.css     opt-in "Bright" look (html[data-brand=bright]); loads last, after the site files
```

Order within a page's CSS is `tokens, base, shared`, then the website's own rules, then the shared components, then the Bright theme. Components come after the site rules on purpose: a component always wins a tie against a page rule, as it did when everything was one file.

Which rules are site rules was decided from which rules matched an element on each audited page (`scripts/css-usage.mjs`). Anything used by two or more websites, or by no audited page (popups, error states, rarely seen screens), stays in `shared.css` or `base.css`, so no style disappears from a page that might need it. Where a shared rule used to load after a site rule it competes with, a copy sits at the end of that site's file under the heading "Shared rules that must come after the rules above" (the same rule also stays in `shared.css`); do not remove those copies without running `css-diff`.

Where a page is imported: `app/school/layout.tsx`, `app/verify/layout.tsx`, `app/passport/layout.tsx` import `for-school.css`; the six workspace layouts import `for-workspace.css`; each corporate `page.tsx` imports `for-corporate.css`. A new page under one of those folders needs nothing; a new top-level folder needs one import.

## Layers (in cascade order, as they apply to a page)

| # | File | What goes here |
|---|------|----------------|
| 1 | `tokens.css` | Every colour, font, type size, spacing step, radius, shadow and motion value, with light values on `:root` and dark values under `html[data-theme=dark]`. No selectors except those two. |
| 2 | `base.css` | Fonts (`@font-face`), element defaults and base rules shared by all websites. |
| 3 | `shared.css`, then `sites/<website>.css` | Page and feature rules (the legacy styles, in their old order). New page rules go in the file of the one website that uses them. |
| 4 | `components/*.css` | Shared components, in this order: `footer` (school, corporate and generic footers), `cards` (`.ds-card`, `.card`, `.panel-card`), `tables` (workspace tables, `.st-wrap`, `.data-table`, row actions), `pages` (public-page corrections), `header` (public header on small phones, signed-in app bar, phone menu), `forms` (all shared field rules: inputs, selects, textareas in the workspace and on public forms, field errors, no iOS zoom, form cards), `buttons` (the two button styles, button rows), `auth` (sign-in, reset, invitation), `contact` (call/WhatsApp/directions), `workspace` (empty states, card spacing, next-step card). Each file holds its light and dark rules together; rules moved from older layers come first, the later fixes after a `---- later fixes ----` marker. |

Component stylesheets for one screen (`app/auth.css`, `app/course-overview.css`, `app/admin/questions/question-bank.css` and so on) stay next to their component and are imported by it. They load after the global sheet. Do not import a global layer from a page; the old studio and curriculum pages did that with `catalogue.css`, which re-applied it late on those pages only.

## Tokens

Use these in every new or changed rule.

- **Colour** (themed): `--color-brand`, `--color-brand-soft`, `--color-page`, `--color-surface`, `--color-line`, `--color-ink`, `--color-text`, `--color-muted`, `--color-ok|warn|info|danger` and their `-soft` variants, `--color-focus`.
- **Brand primitives** (never change with the theme): `--brand-red` #da0202, `--brand-red-deep`, `--brand-amber`, `--night`, `--night-2`, `--paper`, `--white`. Use them only where a colour must stay the same in dark mode (the corporate site, the dark school footer).
- **Type**: `--font-sans`, `--font-display`, `--font-bold`, `--font-mono-ui`; sizes `--text-xs` 12px, `--text-sm` 13px, `--text-md` 14px, `--text-body` 15px, `--text-base` 16px, `--text-lg` 18px, `--text-xl` 20px, `--text-2xl` 24px, `--text-3xl` 32px.
- **Spacing**: `--sp-1` 4 · `--sp-2` 8 · `--sp-3` 12 · `--sp-4` 16 · `--sp-5` 24 · `--sp-6` 32 · `--sp-7` 48 · `--sp-8` 64 (px). There is no other scale.
- **Radius**: `--radius-1` 4 · `-2` 6 · `-3` 8 · `-4` 10 · `-5` 12 · `-6` 14 · `-7` 16 · `--radius-pill`.
- **Shadow and motion**: `--shadow-1`, `--shadow-2` (themed), `--motion-fast`, `--motion`.
- **Layout**: `--page-max`, `--gutter`, `--sec-y`, `--sec-y-sm`, `--gap`, `--page-top`, `--page-bottom`.

The older families (`--ds-*` workspace, `--ad-*` school home, `--ln-*` school lines, `--bp-*` corporate, `--red`/`--ink`/`--brand`/`--s-*` site and portal) are still defined in section 3 of `tokens.css`. Where their light and dark values matched a semantic token exactly they are now aliases (for example `--ds-ink: var(--color-ink)`, `--ad-s4: var(--sp-4)`); the rest keep their own value. Do not use them in new rules.

## Buttons

Two styles, chosen on 2026-10-16. Both are defined only in `components/buttons.css`; no other rule may set a button's size, padding, corners, font or colours.

| Style | Classes | Size | Variants |
|---|---|---|---|
| Public (school, corporate, sign-in) | `.button`, `.btn`, `.cp-btn`, `.sh-btn`, `.pl-btn`, `.au-btn`, `.gd-btn`, `.cg-btn`, `.nav-cta` | 48px tall, 24px side padding, 10px corners, bold 15px | primary (brand red; default), outline (`.outline`, `.sec`, `.ghost`, `.alt`, `.light`), on dark bands (`.cp-btn.ghost-dark`, `.sh-btn.line`), white (`.button.white`) |
| Workspace (signed in) | `.ds-btn`, and inside `.shell`: `.button`, `button.sec`, `button.danger`, form submit buttons | 40px tall, 16px side padding, 10px corners, 600 15px | secondary (default), primary (ink: `.primary`, form submit), danger (`.danger`) |

New code should use `.button` (public) or `.ds-btn` (workspace) with a variant class; the other class names are kept so existing markup keeps working.

## Rules for changes

1. A value that exists as a token is written as the token. A spacing value that is not on the scale needs a reason in a comment.
2. Dark mode comes from tokens: use `--color-*` and the rule works in both themes. Write an `html[data-theme=dark] .x` rule only for something tokens cannot express (images, gradients, the always-white resume sheet), next to the component's light rule. There is no separate dark stylesheet.
3. A shared component (button, field, label, card, table, chip, empty state, page header, header, footer) is styled in its file under `components/`. Fix it there, not with a page-specific override.
4. No new `!important`. When a rule loses, find the rule that beats it (Chrome DevTools, Styles panel) and fix that one, or raise the specificity of the component rule by one class.
5. No new top-level stylesheet. If a new component file is needed, add it to `index.css` and to the table above.

## Checking a CSS change

The screens all checks visit are listed once, in `scripts/audit-plan.mjs` (every page in `app/`, for every role; `tests/audit-plan.test.mjs` fails when a new page is missing from it). Pages with an id in the address are reached by following the first matching link in the demo data; the certificate check, shared passport and studio preview are visited in their not-found state.

Two scripts compare the real rendered result on every ui-audit screen (every role; desktop and phone; light and dark). Run them against the local demo (`npm run demo`).

```bash
node scripts/css-diff.mjs snap .local/css-before
```

Make the change, then:

```bash
node scripts/css-diff.mjs snap .local/css-after
```

```bash
node scripts/css-diff.mjs diff .local/css-before .local/css-after
```

`diff` lists every element whose position, size, spacing, colour, font, border or shadow changed. A refactor should report nothing beyond data noise (the trainer dashboard and the admin bar chart change with the seeded data). `SHOTS=1` also saves full-page screenshots. `BRAND=classic` (or `bright`) pins the look, because the site picks one from a saved browser setting; `PAGES='^/school'` limits the pages; `THEMES=light` limits the themes. Then run `node scripts/ui-audit.mjs .local/ui-audit` as usual.

`scripts/css-usage.mjs .local/usage.json` records which rules match an element on each audited page (about 25 minutes); it is the evidence behind the site files and must be re-run before moving rules between them.

`scripts/css-important.mjs` finds `!important` flags that can go: `scan .local/imp` records, for every element and property where an `!important` in `app/styles` takes part, all competing declarations (including `:hover`/`:focus` variants and inline styles) at 1440, 900 and 390 px in both themes; `apply .local/imp` drops every flag whose removal leaves every recorded value unchanged, deciding all flags together. A flag on a rule that matched nothing on the audited screens is kept. Check the result with `css-diff`.

The demo database (PGlite) drops connections after a few hundred page loads; restart the demo before each full run, or limit roles with `ROLES=visitor,learner`.

## Consolidation of 2026-10-16 (local, not deployed)

| | Before | After |
|---|---|---|
| Global stylesheets | 21 files in `app/`, order set by the bundler | 13 files in `app/styles/` (5 layers + 8 components), one entry, fixed order |
| Size | 435 KB | 356 KB |
| `!important` | 1,229 | 731 after the first pass; 608 after the second (361 in the dark overrides) |
| Token families | 8, three identical spacing scales | one semantic set plus aliases |

What changed: 1,227 selectors that name a class used nowhere in `app/`, `lib/` or `content/` were removed; the files were merged in their effective order; 332 `!important` flags that never decided a value were dropped; the stop-gap override files (`ui-audit.css`, `header.css`, `spacing.css`) became the component files; their spacing, radius and type values now use tokens. The only visible change is `/admin/studio`, which no longer re-applies the catalogue styles late, so its heading and table now match the other staff pages.

## Second pass (2026-10-16, local, not deployed)

- Footer, card, table and shared field rules moved out of `base.css`, `screens.css` and `theme-dark.css` into `components/footer.css`, `cards.css`, `tables.css` and `forms.css` (230 rules), with no visual change (checked with `css-diff` on every audit screen).
- Buttons: the ten button families now share the two styles above. 394 size and colour declarations were removed from page rules, dark overrides, `app/auth.css` and `app/guidance.css`. This is a deliberate visual change: public buttons are all 48px with 10px corners; workspace buttons are 40px, and their primary is ink instead of red.
- Dark mode: 88 light rules whose colour equals a semantic token's light value now use the token, and their generated dark overrides (89) were deleted. Light mode is unchanged; in dark mode those colours move by a few shades onto the shared dark palette. A second `!important` scan dropped what was left redundant.
- ui-audit: no new findings (the four it reports were there before). `tsc` clean, tests pass.

## Dark-mode migration (2026-10-16, local, not deployed)

- `theme-dark.css` is deleted. About 640 light colours that had a dark override now use the semantic tokens (nearest match: surface, page, ink, text, muted, line, brand, status colours and their soft tints), and their ~650 dark overrides were removed. Light mode shifts slightly onto the shared palette (off-whites, greys and borders that were a few shades apart now match).
- The remaining dark rules (images, overlays, the always-dark school header, the resume sheet) use dark-palette tokens and live with their component; page-wide ones (body, links, selection, form options) are at the end of `base.css`.
- Checked with a light/dark flip scan against the previous state on every audit screen: the only flips left are intended (buttons that old blanket dark rules painted red now follow the button styles; a white enquiry card in dark mode is now a dark card; question-bank tabs that had dark text on a dark background are now readable).
- `!important`: 1,229 at the start, 253 now; the main remaining group is `screens.css` page rules.

## Site split (2026-10-17, local, not deployed)

`screens.css` was split by website: 1,322 rules used by one website only moved to `sites/school.css`, `sites/workspace.css` and `sites/corporate.css`; 87 ordered copies of competing shared rules sit at the end of those files; the rest stay in `shared.css` and `base.css`. On a production build a page now loads about 221 KB (corporate), 230 KB (school) or 236-242 KB (workspace) of CSS, against about 280 KB when every page loaded everything. The gain is limited because `shared.css` (about 110 KB) holds the rules no audited page matched; they stay shared on purpose, since deleting them cannot be proven safe. The scan that decided this (`scripts/css-usage.mjs`) covers the 70 audited pages, so a rule is moved only when it was seen on that website and never on another.

## Next steps

- `shared.css` and `sites/*.css` still hold about 250 KB of page-specific rules in the old order. Move each page's rules next to its page (as `app/<page>.css` imported by the page) when the page is next changed.
- The catalogue styles sit in `base.css` because the old build loaded them early; move them to a `catalogue` component file with a `css-diff` check.
- Split CSS by surface (school, corporate, workspace) for page speed, as noted in `18-DESIGN-SYSTEM.md`.

## One stylesheet for the school site: `app/styles/ui.css` (release 87, phase 1)
- `ui.css` is the single design-system stylesheet for new and migrated school pages and for the shared shell (header, footer). Layout uses the Bootstrap 5 grid and utilities already loaded; every colour, size and radius comes from the semantic tokens in `tokens.css`, so light and dark both work.
- All class names start with `ui-`. No new `!important` and no `:root:root` tricks; `tests/ui-stylesheet.test.mjs` keeps today's counts as a ceiling (they only go down).
- Phase 1 moved the header and footer (`app/education.tsx`) and the programmes, course and Learning Paths pages onto it. Phase 2 migrates the remaining school pages (home, diagnostic, admissions, proof, clinic, how it works, certificates, contact, help, privacy), then Phase 3 deletes the stacked `school-*.css` layers.
- Checks after any style change: `node scripts/responsive-audit.mjs` (overflow, clipping, tap targets at five widths, light and dark) and `SHOTS=all node scripts/responsive-audit.mjs <dir>` for before and after screenshots.

## Finance consistency follow-up (3 November 2026)

Finance uses one import in `app/finance/layout.tsx`, through `for-finance.css`. All its screens reuse the school `ui.css` button/panel/control system. Shared `ui-controls`, `ui-input-group`, `ui-nav-link` and `ui-search-form` rules own appearance and interaction states; `--control-height` is the single size token. Finance layout lives in `sites/finance.css`, extracted from the finance-only section of `sites/workspace.css`; no academic route uses those finance selectors. The new ordered entry is required by the user's request to unify finance CSS and avoids loading unrelated workspace/auth overrides.

The root `index.css` still owns the common foundation. Next's compiled chunks are an implementation detail; do not add page-level CSS imports to finance or redefine button/input painting in its layout stylesheet. See `docs/finance/UI-CONSISTENCY.md` for screenshot findings and measured responsive checks.
