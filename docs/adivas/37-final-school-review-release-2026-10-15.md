# Final school review and catalogue display release — 15 October 2026

Live revision: `adivas-education-00080-vir` (100% traffic), project `tech-adivas`, region `asia-south2`.

Image: `asia-south2-docker.pkg.dev/tech-adivas/adivas-images/adivas-education@sha256:4b98c9c61bf6d0bf810c97e53ddf32fcb4761f4ce0fd6d14ad3cef45184198f3`.

Build: `4d0f1714-cd06-44a3-8397-40c66f01219b` (SUCCESS). Previous live revision: `adivas-education-00077-vih`, retained for rollback. Pre-release backup `1792041867666` succeeded.

## Live changes

The Content Studio layout and review-permission changes from release 36 are retained. Public module outlines now prefer an explicit syllabus, then all lessons assigned to that module, then a week-only fallback for older content. Practical teaching lessons are included: their `kind` does not determine whether their topic belongs in the outline. This fixes cross-module repetition caused by shared weeks without changing teaching hours or course content.

Tally Prime + GST version 2 remains waiting for independent academic review. The exact eight-week draft was backed up before its targeted content changes. It passed the quality gate and was submitted through the normal Studio UI; it was not approved or published by the implementation.

## Verification

- 60 content/module regression tests pass, including all baseline course files and explicit XLOOKUP/SUMIF preservation.
- 18 Studio permission/runtime tests pass; TypeScript validation passes.
- Build succeeds.
- Production-image smoke execution `adivas-school-smoke-smgt9`: Excel assignment PASS, SQL excluding Excel topics PASS, security assignment PASS, legacy syllabus rendering PASS, anonymous Studio refusal PASS.
- Final public browser verification: Excel displays formulas and lookups; SQL displays relational databases, database setup, SELECT/WHERE and aggregation.
- The intermediate revision `adivas-education-00079-dey` was never promoted: the production test correctly found an omitted practical topic before traffic changed.

## Wider academic review pack

15 full-course drafts and a change manifest are in `content/review-proposals/catalogue-2026-10-15/`. These are prepared review files, not live or approved versions. The archive is a separate handoff artifact. They preserve source week counts, module schedules/hours and question banks, and all pass catalogue-based validation. Academic reviewers should confirm prerequisites, bridge delivery, trainer capability, task timing and alignment of the changed practical requirements before adopting them through Studio.

Public catalogue metadata and the ten-week hand-built Tally baseline remain separate from the eight-week Studio version. Align public duration metadata with the agreed eight-week plan when approving/publishing that version; this release does not replace the baseline with an unapproved draft. No new schema migration or corporate-service deployment was performed in this release.
