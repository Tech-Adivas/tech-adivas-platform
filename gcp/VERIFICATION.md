# Verification record

11 October 2026 — current review release.

| Verification | Result | Scope |
|---|---|---|
| TypeScript, Sites source | Pass | Strict compilation, `tsc --noEmit` |
| Sites production build | Pass | Vinext/Worker build, 14 authored routes |
| Functional/security checks | 190 passed | Isolated Worker + D1; page rendering, all 55 course banks, roles, scoped reports, consent, release schedules, draft resume, immutable/idempotent submissions, revised-paper snapshots, profile edits, session revocation, private reviews, audit and legacy leak prevention |
| PostgreSQL semantics | 12 passed | PGlite PostgreSQL engine: dependency-ordered schema, placeholders, account-role constraints, rate-limit upsert, draft/submit SQL, uniqueness, enrolment arithmetic, GCP owner-header disablement and gateway-quota handling |
| Standard Next.js production build | Pass | Exported Node/PostgreSQL app, standalone output, TypeScript and proxy compilation; standalone server entrypoint and pg dependency resolution confirmed |
| Real browser / visual / keyboard / accessibility QA | Pending | No browser-control skill was available; HTML rendering is not a substitute for browser review |
| Docker build and Cloud SQL connection | Pending | Docker and gcloud were not available; no GCP project was provisioned |
| GCP IAM, load balancer, custom domains, Origin/cookies | Pending | Must be exercised against the deployed staging hostname |
| Load / penetration / backup restore | Pending | Must be completed before launch |
| Content and counselling review | Pending | Generated weekly papers and career instruments start as drafts |

The assessment seed was exercised against an isolated test database: 55 course records, 1,174 proposed checkpoints and three career papers. No synthetic learners or submissions were added to the live database. The live institute must initialize the catalogue, prepare drafts, approve content and make assignments through its authorised staff workspace.

No learner report is returned by the submission endpoint, the learner dashboard, the receipt view or the legacy dashboard. Post-submission reopening returns a receipt only. Direct report and definition endpoints check staff role and assignment on the server. The answer bank is absent from browser bundles.

The career instrument is an original guidance survey. No psychometric validation, norming, aptitude prediction or outcome guarantee has been performed. Other-course lesson libraries, staff MFA, automated learner-data retention and outbound email/SMS are not implemented in this release.

Reproduce checks from the Sites source:

```bash
node node_modules/typescript/bin/tsc --noEmit
node /root/.codex/plugins/cache/openai-curated-remote/sites/1.0.1/scripts/build-site.mjs
node scripts/check-site.mjs
node gcp/export.mjs outputs/gcp-source
node --experimental-transform-types scripts/check-postgres.mjs
cd outputs/gcp-source
pnpm install --frozen-lockfile
pnpm run build
```

The Sites build-helper path belongs to this managed environment. Outside it, use the standalone GCP package and the deployment guide. PGlite checks validate PostgreSQL syntax/semantics; they do not simulate Cloud SQL authentication, networking or the entire Node HTTP request flow.
