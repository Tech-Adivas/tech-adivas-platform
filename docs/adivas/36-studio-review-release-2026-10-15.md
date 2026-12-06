# Content Studio review layout release — 15 October 2026

## Released

School service: `adivas-education`, region `asia-south2`, project `tech-adivas`.

- Build: `262012ab-308a-4bd7-815b-cccbf4a6ec4d` (SUCCESS).
- Image: `asia-south2-docker.pkg.dev/tech-adivas/adivas-images/adivas-education@sha256:a8452b9d020cd56a2e43cea0137d45315ffda97afb93f3d418e4f9fa6133ed00`.
- Live revision: `adivas-education-00077-vih`, 100% traffic.
- Previous live revision: `adivas-education-00075-pag`, retained for rollback.
- Pre-release Cloud SQL backup: `1792041867666` (SUCCESSFUL).
- Smoke execution: `adivas-school-smoke-tmmt2` (all logged assertions passed).
- Corporate service was not redeployed; this release changes the school review UI and service metadata only. No new schema migration was run during this release.

## Changes

A responsive version toolbar and status badge; a dedicated review panel with consistent spacing and action alignment; source links and author/reviewer metadata; server-derived review/publish capabilities; ownership guidance; pending-action and note-length controls. Existing server permission and maker/checker rules remain enforced.

Tally version 2 (`605b3c4b-bf73-4e49-879a-1ab1ae315369`) was updated through Content Studio, saved with a passing quality check, then submitted for independent review. Eight weeks, four modules and thirteen existing questions were retained; a worked reconciliation lesson brings sample lessons to three. Only weeks 5, 7 and 8 and their associated assessment/project content were revised. It was not academically approved or published by this implementation.

## Validation

- TypeScript check: pass.
- Baseline content validation: all 55 courses pass.
- Content Studio service/runtime tests: 18 pass, including a new ownership/permission regression test.
- Exact revised eight-week pack: quality gate passes.
- Local browser: peer-review controls, note threshold, desktop (1440px), mobile (390px), light and dark appearance; mobile document does not overflow horizontally; no browser console errors observed.
- New image: successful production build and school smoke checks. Public pages return 200; anonymous Studio and attendance APIs return 403; expected certificate access policy, upload storage round trip and absence of fee leakage verified.

## Remaining academic workflow

A different authorised academic reviewer must review Tally version 2. Publication is a separate authorised step. Wider catalogue improvements remain a separate batch: Analytics topic mapping, React/framework descriptions, beginner/developer AI positioning and combined-diploma progression. The hand-built ten-week baseline file has not been replaced by the eight-week studio draft; the published version takes precedence through the normal review/publish workflow.
