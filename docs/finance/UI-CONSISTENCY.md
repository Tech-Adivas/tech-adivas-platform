# Finance UI consistency review — 3 November 2026

This change addresses the two supplied screenshots: a staggered financial-year control and sidebar items with inconsistent widths/hover styling.

## One styling system

Every finance screen gets its styles through the single import in `app/finance/layout.tsx`: `app/styles/for-finance.css`. That entry uses the same installed Bootstrap grid/utilities and `app/styles/ui.css` components as the school site. The root layout still provides the platform-wide `index.css` foundation. There are no component/page CSS imports inside finance.

- `ui.css` owns shared buttons, panels, fields, joined input groups, navigation states and search rows.
- `tokens.css` owns the common 48 px control height and finance palette values in light/dark themes.
- `sites/finance.css` owns finance layout and table/chart placement. It does not repaint input or button controls.
- Finance no longer imports academic workspace, staff sign-in or portal-theme overrides. Its scoped layout rules were removed from `sites/workspace.css`.
- Shared school sans-serif headings, panels and actions replace the mixed serif/workspace presentation. Finance keeps its company logo and red palette.

This is one ordered entry and one shared component system, not a claim that the whole platform has one physical CSS file. Next.js may split CSS into compiled cacheable assets. School/corporate/workspace route layouts retain their own scope; this change does not rewrite their layouts or force unrelated site styles into finance.

## Fixes

- The year label is outside the joined previous/input/next control. All three parts have the same height and vertical position.
- The statement toolbar puts year, figure mode and amount units on a single aligned desktop row; it rearranges without clipping at smaller widths.
- Action-row margins are reset within the shared application-control surface, avoiding the oversized gaps inherited from school marketing CTAs.
- Sidebar rows have equal width/height. Hover uses a muted background; the selected page has a red edge and tint. Borders are reserved so selection does not move text. Keyboard focus remains visible.
- Phone navigation scrolls horizontally, while the financial table scrolls within its own region.
- All finance fields use the common control size. Search fields and their action buttons have consistent spacing; small phones stack the actions.
- Table overflow and saved-record wrapping use stylesheet classes rather than inline presentation rules.

## Actual browser checks

A separate authenticated local test tab used synthetic records. The user's current form was left untouched.

| Viewport width | Previous / year / next height | Vertical difference | Mode button heights | Unit field height | Page or mode clipping |
| --- | --- | --- | --- | --- | --- |
| 1440 | 48 / 48 / 48 px | 0 px | 48 / 48 px | 48 px | None |
| 1024 | 48 / 48 / 48 px | 0 px | 48 / 48 px | 48 px | None |
| 900 | 48 / 48 / 48 px | 0 px | 48 / 48 px | 48 px | None |
| 768 | 48 / 48 / 48 px | 0 px | 48 / 48 px | 48 px | None |
| 390 | 48 / 48 / 48 px | 0 px | 48 / 48 px | 48 px | None |
| 320 | 48 / 48 / 48 px | 0 px | 48 / 48 px | 48 px | None |

All six desktop navigation rows measured 208×56 px at width 1440 and 176×56 px at tablet widths. Phone tabs all measured 48 px high. A real pointer-hover / keyboard-selection check confirmed a hovered Money due item and selected Cash flow statement item had equal dimensions, with a red selection edge only on the selected page.

Overview, Money received, Money paid, Money due, Past entries, Fees/salaries/bills and Change history were visited at 1440 and 390 px. Visible input/select controls were 48 px high. No clipped action labels or whole-page horizontal overflow was detected. Statement rows retain their own horizontal scrolling region.

The new stylesheet ownership checks and existing school stylesheet checks passed. The full suite passed **978 tests** after the row-action follow-up below. Production build/type-check status is recorded in `DELIVERY-CHECKS.json` after the final build. This round visually tested the light theme; it does not claim a complete new dark-mode audit or every possible data/translation length.

No financial calculations, data migrations, production records, permissions or DNS changed. Existing deployment and school-payment-link requirements remain.

## Money due row actions — follow-up

The latest screenshot showed Change date inside the detail text and Record money out wrapping below it. Money due now has a dedicated Actions column with compact, evenly spaced buttons. Details are stacked separately, with a clear Late label. The amount column says Still due and shows the unpaid balance; partial payments also show the original total. Past entries retain their recorded amounts and history flags.

The shared `ui.css` owns the table, metadata and compact action styles. Below 761 px, rows become labelled cards with their own action area. There are no employee/student-specific dimensions or row-count assumptions. Existing server pagination remains in use.

Browser checks at 1440, 1024 and 768 px found 40 px action buttons; at 390 and 320 px they measured 44 px. At all five widths, buttons fit their action cell, labels were not clipped, details contained no buttons, and the page had no horizontal overflow. Narrow desktop/tablet tables retain an internal horizontal scroll region.

Record money out opened the selected synthetic employee's payment form with ₹10,000.00 still due. Change date opened that employee's current date (1 November 2026) and a blank reason field. Neither form was submitted. Three rendering regressions cover partial payments, unknown amounts, review-only access and preserved history flags. Full suite: **978 passed, 0 failed**; production build and TypeScript checks passed. These checks used local synthetic data and do not claim a new production load test or complete dark-theme audit.
