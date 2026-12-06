# Verification record

11 October 2026 — Responsive spacing, sign-in states and private-price correction release.

| Verification | Result | Scope |
|---|---|---|
| TypeScript, Sites source | Pass | Strict compilation, `tsc --noEmit` |
| Sites production build | Pass | Vinext/Worker build, 18 authored routes |
| Marketing enquiry journeys | Pass | Both enquiry messages and their qualification context preserved in an isolated database; separate brand labels; engineering, school, career and both contact pages render |
| Static CSS regression | 294 passed | CTA cascade/contrast; compact sign-in, top-aligned dashboards, natural course heights and wrapping prices; layout sizing checks at 12 widths and 16/18/32px root text. These are not browser measurements. |
| Isolated UI states | 21 passed | React rendering/state checks for normal anonymous entry, expiry, logout, connection failure/recovery, sign-in retry, price loading, 55 rows, search and empty results |
| Runtime surface boundaries | 13 passed | Engineering and education API route flags, independent business login/password actions and direct-handler restrictions. |
| Font assets | Pass | Self-hosted Sora, Source Sans 3 and Lora variable fonts, checked font tables and licensed source files |
| Functional/security checks | 288 passed | Isolated Worker + D1; page/link/anchor/control rendering, Admin-only fee endpoint and browser-bundle exclusion, three-role provisioning, all 55 course banks, roles, scoped reports, consent, release schedules, draft resume, immutable/idempotent submissions, revised-paper snapshots, profile edits, session revocation, private reviews, audit and legacy leak prevention |
| PostgreSQL semantics | 26 passed | PGlite PostgreSQL engine: dependency-ordered schema, placeholders, account-role constraints, rate-limit upsert, draft/submit SQL, uniqueness, enrolment arithmetic, GCP owner-header disablement, business owner/account realm boundaries, limited engineering SQL grants and gateway-quota handling |
| Standard Next.js production build | Pass | Exported Node/PostgreSQL app, standalone output, TypeScript and proxy compilation; standalone server entrypoint and pg dependency resolution confirmed |
| Real browser / visual / keyboard / accessibility QA | Pending | No browser-control skill was available; HTML rendering is not a substitute for browser review |
| Docker build and Cloud SQL connection | Pending | Docker and gcloud were not available; no GCP project was provisioned |
| GCP IAM, load balancer, custom domains, Origin/cookies | Pending | Must be exercised against the deployed staging hostname |
| Load / penetration / backup restore | Pending | Must be completed before launch |
| Content and counselling review | Pending | Generated weekly papers and career instruments start as drafts |

The assessment seed was exercised against an isolated test database: 55 course records, 1,174 proposed checkpoints and three career papers. No synthetic learners or submissions were added to the live database. The live institute must initialize the catalogue, prepare drafts, approve content and make assignments through its authorised staff workspace.

The business challenge selector and education course finder carry the visitor’s chosen context into the enquiry. Optional project stage, company, learner pathway and teaching mode are saved within the private enquiry message. No external notification or automatic contact is sent. The course finder shows editorial catalogue starting points; it does not use private assessment reports or make admission decisions.

No learner report is returned by the submission endpoint, the learner dashboard, the receipt view or the legacy dashboard. Post-submission reopening returns a receipt only. Direct report and definition endpoints check staff role and assignment on the server. The answer bank is absent from browser bundles.

The career instrument is an original guidance survey. No psychometric validation, norming, aptitude prediction or outcome guarantee has been performed. Other-course lesson libraries, staff MFA, automated learner-data retention and outbound email/SMS are not implemented in this release.

Reproduce checks from the Sites source:

```bash
node node_modules/typescript/bin/tsc --noEmit
node /root/.codex/plugins/cache/openai-curated-remote/sites/1.0.1/scripts/build-site.mjs
node scripts/check-site.mjs
node scripts/check-ui-styles.mjs
node scripts/check-ui-states.mjs
node scripts/check-surface-boundaries.mjs
node gcp/export.mjs outputs/gcp-source
node --experimental-transform-types scripts/check-postgres.mjs
cd outputs/gcp-source
pnpm install --frozen-lockfile
pnpm run build
```

The Sites build-helper path belongs to this managed environment. Outside it, use the standalone GCP package and the deployment guide. PGlite checks validate PostgreSQL syntax/semantics; they do not simulate Cloud SQL authentication, networking or the entire Node HTTP request flow.

The current office details were verified against the company letterhead. The uploaded logo is copied unchanged; white-on-red presentation is applied in CSS and the SVG favicon. The ten selected official-site benchmarks and design decisions are recorded in `docs/DESIGN-REVIEW.md`.

Engineering enquiries are available to the verified company owner at `/business/enquiries` on Sites. All institute roles are denied. On GCP, the company inbox uses its own administrator account in the independent `adivas_business` database; the education service uses `adivas`. Both routing and API handlers enforce their deployment surface. These isolation flags were exercised in isolated Worker tests, while the GCP identity function and SQL grants were checked separately. They do not replace end-to-end Cloud Run/Cloud SQL staging.

Version 7 removes the public experience/leadership blocks. Common/public, Student, Staff and Admin access is explained at `/school/access`. Staff duties remain assignment-scoped. The 55 source fees are in `lib/course-fees.server.ts`, protected from client imports; only Admin may request `/api/lms?op=fees`. Anonymous, both Staff profiles and Student requests were denied in isolated tests. Non-Admin course SQL projections exclude fees. The engineering privacy page and public internal links, anchors and ARIA control references pass rendering checks.

Moodle is not installed, connected or included in the Node image. `docs/MOODLE-INTEGRATION.md` provides the separate PHP/GCP architecture, role mapping, no-score policy, synchronization specification and cutover tests. Its recommendations still need implementation and staging verification.

Version 8 corrects the screenshot findings: compact sign-in, separated information links, truthful session alerts, top-aligned dashboards and natural-height public duration cards. The private price view has responsive rows and explicit loading/search/empty/error/retry states. `docs/RESPONSIVE-REVIEW.md` records the exact verification limits. No browser or device screenshot of the revised site was taken. The previous PostgreSQL semantics checks remain applicable because schema, adapters and backend SQL were unchanged in this layout release.
