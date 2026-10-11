# Responsive spacing and sign-in review

11 October 2026 — correction release following the highlighted sign-in screenshot.

## Defects corrected

| Finding | Correction |
|---|---|
| Large empty area around the sign-in introduction | Replaced the two-column marketing layout with one compact, top-positioned account card. No viewport-height content column or vertical centring. |
| First-time visitor sees “Your session has ended” | An anonymous 401 is a normal sign-in state. Only loss of a known account session produces the expiry message. Intentional logout does not produce it. |
| Sign-in information links run together | A separate navigation row has explicit gaps, wrapping and 44px interaction targets. |
| Initial service failure could strand the disabled form | An enabled retry action is outside the disabled account fields. Recovered service failures clear their stale alert. |
| Short dashboard views appear in the middle of an otherwise empty page | Main content uses zero vertical auto margins and starts at the top of its grid. |
| Public cards retain space from the removed fees | Course summaries no longer stretch. The card has one natural-height duration/hours row and no reserved price column or proposed-week-count label. |
| Private price search can produce a blank table | Prices use wrapping programme/amount rows, result counts, clear search, explicit loading, empty-result and retry states. |
| Conflicting historical sign-in/card rules | Consolidated 47 legacy rules into the shared refinement stylesheet. |
| Small screens and enlarged text can widen cards or crop navigation | Intrinsic catalogue/process columns, zero minimum child widths, wrapping price rows, natural header height and a measured dropdown height. |

## Verification completed

- Screenshot inspected from the supplied file. This is evidence of the previous visual defect, not a screenshot of the revised site.
- Strict TypeScript and both Sites/Vinext and exported Next.js production builds.
- 294 CSS cascade/sizing assertions. Layout checks cover 320, 375, 390, 430, 650, 768, 820, 1024, 1280, 1440, 1920 and 2048px. Intrinsic catalogue sizing is also checked mathematically for 16, 18 and 32px root text; this is not a browser text-zoom test.
- 21 isolated React rendering/state assertions: anonymous entry, expired session, deliberate logout, invalid credentials, connection recovery, form labels, disabled checking state, retry, separated links, private price loading, all 55 prices, search and empty results.
- Existing isolated Worker/D1 checks exercise the compiled pages and APIs, public links/anchors, all 55 banks, Admin-only prices, absence of the private map from browser bundles, assigned reports and receipt-only Student access.

The rendering tests isolate account and price components; they do not run browser events. The CSS checks resolve selected declarations and sizing invariants; they do not measure rendered text, horizontal scrolling, clipping, layout shifts or screenshots.

## Launch acceptance still required

Real Chrome/Safari and Android/iPhone review must cover narrow widths, orientation changes, keyboard focus, 200% text enlargement, touch targets, opened course topics, long profile names and mobile menus. Complete actual sign-in/retry/password-reset flows with separate Admin, Staff and Student accounts, including stale sessions and network interruption. The managed Sites workflow requires the supported browser-control skill; it was unavailable in this session, so browser QA was skipped.

Cloud Run/Cloud SQL transport, cookies and Origin rules on final domains, privileged MFA, concurrency/security review and tested backup restoration remain open. Moodle installation/synchronization and its review/grade/API/mobile permissions remain separate implementation and acceptance work. The institute must approve course lessons and assessment drafts before assigning them to live students. See `gcp/VERIFICATION.md`, `gcp/DEPLOYMENT.md` and `MOODLE-INTEGRATION.md`.

This record supports review of the implemented corrections. Production sign-off requires the remaining acceptance evidence.
