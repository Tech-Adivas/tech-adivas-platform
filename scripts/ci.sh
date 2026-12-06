#!/usr/bin/env bash
# Release gate: every check that must pass before an image is built. The same steps run on your machine and in GitHub Actions (.github/workflows/ci.yml).
#   bash scripts/ci.sh                 everything
#   SKIP_INSTALL=1 bash scripts/ci.sh  reuse node_modules
#   SKIP_E2E=1 / SKIP_BUILD=1          leave out the slow steps (not for a release)
# The end-to-end run uses its own throw-away database and a local server, so it needs no cloud access and no secrets.
set -euo pipefail
cd "$(dirname "$0")/.."
started=$(date +%s); step() { echo; echo "==== $1  ($(( $(date +%s) - started ))s)"; }

[ "${SKIP_INSTALL:-}" = "1" ] || { step "Install (locked)"; pnpm install --frozen-lockfile; }
step "Typecheck";          pnpm run typecheck
step "Content validation"; pnpm run validate-content
step "Unit tests";         pnpm run test
[ "${SKIP_E2E:-}" = "1" ] || { step "End-to-end (fresh database, real server)"; pnpm run e2e; }   # before the build: both use .next
[ "${SKIP_BUILD:-}" = "1" ] || { step "Production build"; NEXT_TELEMETRY_DISABLED=1 pnpm run build; }
step "Dependency audit (advisory: high and critical advisories in production dependencies)"
pnpm audit --prod --audit-level=high || echo "Advisory only: review the list above; it does not fail the gate."
step "All gates passed"
