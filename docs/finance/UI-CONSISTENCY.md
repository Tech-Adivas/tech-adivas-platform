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

## Workflow review — 3 November 2026

Entry, account, date-edit and repeat-plan forms now use a native modal dialog over the current view. Focus is contained by the dialog and Close returns focus without scrolling. Forced scrollIntoView calls were removed. Hover/press transforms are disabled on finance actions. Working/saved feedback is a fixed live-region toast, so it does not insert a row above the page. The background list stays rendered while a dialog is open; list actions are disabled during requests.

At 1440, 768, 390 and 320 px, opening Money paid produced zero change in page scroll position or the underlying Overview heading position. All four had no page or dialog horizontal overflow. Phone headers omit the repeated legal company name. The daily-habit promotion, repeated sidebar explanation and duplicate category/payment-method aliases were removed from new-entry choices. Old stored values and old history remain valid.

Money due has search, Edit details (including cancellation of an unpaid remainder), and Record money in/out. Editing includes the expected date, so the main row no longer needs a separate Change date button. Past entries offer linked cancellation to MD users for eligible native payments. Imported historical records, transfers, fees with special links and already reversed records cannot be cancelled through that shortcut.

This review does not prove every CTA has zero movement in every state. Opening/closing forms, the principal bill lifecycle and synthetic email approval/cancellation were checked in the browser. Long-page navigation, all themes and arbitrary content lengths still need staging acceptance testing. Results and rollout limits are in PRODUCTION-REVIEW.md.

## Form design repair — 3 November 2026

The supplied Money paid screenshot exposed a nested card with no inner spacing, a type picker outside the field grid, large inherited disclosure margins and a save action far below the useful content. The earlier modal checks measured page position and overflow but did not catch these visual problems.

All finance entry/edit/report/email forms now use the shared `ui-entry-form`, `ui-form-fields`, `ui-form-group` and `ui-form-actions` components in `ui.css`. The native dialog uses the shared `ui-dialog` surface, a single labelled heading, a 44 px close target, padded content and a sticky action bar. Its body has no nested panel. The type picker belongs to the same grid as the other fields. Notes/fees are a compact optional section; helper text is shorter. Inline forms have the same field rhythm and a common maximum width. Mobile forms stack at 600 px. These rules are scoped to the application control surface; no extra stylesheet entry or inline presentation rules were added.

Repeat plans and the email review queue now use wrapping item lists rather than small four-column tables. This fixed a real repeat-dialog overflow found during the phone review. Settings dialogs can contain several forms, so their individual action bars remain in flow rather than overlapping. Back actions precede Save in both DOM and visual order.

Actual browser review:

- All seven navigation screens were visited at 1440 and 390 px, with no page overflow or API errors observed.
- All five money entry kinds (receipt, payment, transfer, founder funding and loan) were checked on desktop and phone, preserving required fields and transfer destination controls.
- Money paid was measured at 1440, 1024, 768, 390 and 320 px: all visible input/select fields measured 48 px; each dialog had one heading, no horizontal overflow and a fully visible Save action. The desktop grid has two columns; phone grids have one.
- Expanding Reference, notes & fees on a phone kept the Save action visible and caused no horizontal overflow.
- Create money due, edit/cancel due, linked reversal, starting balance, repeat-plan creation/edit, email approval/dismissal and GST settings were inspected. Disabled cancellation/dismissal groups stayed hidden, and their reason fields remained available. No ledger record was submitted during this design review.
- An empty Save correctly focused the required amount field and kept the dialog open. Escape closed it, returned focus to Money paid and produced 0 px page-scroll or underlying-heading movement.
- The 14 focused finance, workflow and shared stylesheet checks passed. Final production build and TypeScript compilation passed. The previous complete-suite result remains 985 passed; a new full-suite run was not needed for this presentation-only change.

One unposted, clearly synthetic email suggestion was added to the disposable database to inspect that form. No real Gmail data, financial backups, production records or access grants changed. This pass reviewed the active light theme; it is not a claim that every dark-theme or translated-content state has been visually audited.

## Overview management actions — follow-up

The screenshot showed two oversized pill buttons touching the charts card. The Overview now places those actions in a separate labelled Manage finance row, using the shared compact utility-button variant. At 1440, 1024, 768, 390 and 320 px the row starts 24 px below the charts card. Buttons measured 40 px on desktop/tablet and 44 px on phones, with 8 px corners and no clipped labels or page overflow. Both actions opened the expected dialog. Opening Add account from the bottom of the page produced 0 px scroll change and 0 px movement of the underlying management section. No form was submitted. Four shared/finance stylesheet checks and the production build passed.

## Past entries export controls — follow-up

The export controls were embedded in paragraphs with oversized default buttons. A shared `ui-export` panel now separates its heading, short scope/paise note, actions and live status row. Preparing and checking use the shared compact utility buttons; a pending file disables duplicate preparation. Ready files offer Download CSV and preparation of a fresh snapshot. Failed/expired files offer preparation again, and expired downloads are hidden. The export scope is explicitly all past entries, independent of the search below it.

An authenticated browser tab requested and checked an export of the synthetic ledger. In the waiting state, widths 1440/1024/768/390/320 had no page overflow, clipped button labels or buttons outside the panel. Buttons measured 40 px on desktop/tablet and 44 px on phones. Search starts 24 px below the panel. No action button is nested inside a status sentence. Ready, failed, expired and checking states passed component-rendering tests; these terminal states were not fabricated in the user's browser. The existing export worker's chunking/resume/private streaming tests also passed. Overall: 11 targeted checks passed, production build/TypeScript passed. No ledger entries changed; one disposable synthetic export request was created. No CSV or backup was committed.

## Header school link — follow-up

School fee payments is now the shorter School fees action with a cross-app arrow, using the same shared compact button style as Sign out. The two actions stay grouped; on phones the financial-year badge occupies its own row. At 1440/1024/768 px the two controls measured 40 px, and at 390/320 px both measured 44 px. Every pair shared the same top position, with no clipped labels or page overflow. Clicking the link in the separate authenticated synthetic test tab opened `/admin/collections` and the Collections heading. The configured school-domain destination is retained and a trailing slash is normalized. No sign-out or financial mutation was performed. Four stylesheet checks and the production build/TypeScript passed.

## Repeat-plan headings — follow-up

Removed Saved repeat plans from the dialog body, leaving one 20 px dialog title. Selecting a plan changes that title to Edit repeat plan and hides the add-plan disclosure. Back restores the list and its title; reopening the dialog clears an earlier edit selection. Initial loading is explicit, and a completed save cannot change the parent dialog's selection after this component has unmounted.

Browser checks at 1440/1024/768/390/320 px found one heading, the compact list (no table), and no horizontal overflow. The edit view, Back, expanded add form and close/reopen path were checked without saving. The active preview is using the shared ui-dialog/list design; no old table layout was observed in this check. Eleven focused stylesheet/workflow checks passed. The production build/TypeScript passed. No financial records or permissions changed.

## Header branding — follow-up

The branding area now uses the official logo and one Company finance heading. The repeated full legal name, inner vertical divider and its spacing were removed. Logo boxes are 144×48 px on desktop/tablet and 112×40 px on phones; the header has less bottom padding. The browser title matches the app heading. At 1440/1024/768/390/320 px, the logo/title vertical centres differed by at most 0.004 px, with no title clipping, overlap with account actions or page overflow. Four shared stylesheet checks and TypeScript passed. This small presentation change was verified in the running browser; the full production build was not rerun in this round. No financial records changed.
