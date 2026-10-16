#!/usr/bin/env bash
# One-command end-to-end run against a FRESH throw-away database and the dev server:
#   npm run e2e
# Needs Node 22+/24. Uses random throw-away credentials and keys; nothing is written outside the temp directory.
set -euo pipefail
cd "$(dirname "$0")/.."
TMP="$(mktemp -d)"; PORT="${E2E_PORT:-3112}"; PGPORT="${E2E_PGPORT:-5544}"
cleanup() { kill "${APP_PID:-0}" "${PG_PID:-0}" 2>/dev/null || true; rm -rf "$TMP"; }
trap cleanup EXIT
rnd() { node -e "console.log(require('crypto').randomBytes($1).toString('hex'))"; }
export PGHOST=127.0.0.1 PGPORT PGUSER=postgres PGDATABASE=postgres PGPASSWORD=local PG_POOL_SIZE=2 PG_IDLE_TIMEOUT_MS=3600000
export ADMIN_EMAIL=owner@adivas.test ADMIN_PASSWORD="$(rnd 12)" ADMIN_NEW_PASSWORD="$(rnd 10)Zz9"
export MFA_REQUIRED="${MFA_REQUIRED-1}"   # E2E_MFA: MFA_REQUIRED= pnpm run e2e  runs the password-only (production) setting
export STAFF_EMAIL_DOMAINS=techadivas.com,adivas.test   # staff must use a company address; the test accounts use adivas.test
export QUIZ_QUESTIONS=5   # small fixtures in the end-to-end run; the real rule (exactly 20) is covered by tests/quiz-size.test.mjs and scripts/ui-flow-lms.mjs
export MFA_ENCRYPTION_KEY="$(rnd 32)" PUBLIC_BASE_URL="http://localhost:$PORT" MAIL_PROVIDER=log STORAGE_PROVIDER=local STORAGE_LOCAL_DIR="$TMP/files" BASE="http://localhost:$PORT"
node tests/e2e/pg-server.mjs > "$TMP/pg.log" 2>&1 & PG_PID=$!
for _ in $(seq 1 30); do grep -q ready "$TMP/pg.log" 2>/dev/null && break; sleep 1; done
node gcp/scripts/db-job.mjs migrate >/dev/null
node gcp/scripts/db-job.mjs bootstrap-admin >/dev/null
node node_modules/next/dist/bin/next dev --webpack -p "$PORT" > "$TMP/app.log" 2>&1 & APP_PID=$!
for _ in $(seq 1 60); do curl -s -o /dev/null "http://localhost:$PORT/school" && break; sleep 1; done
set +e
MAIL_LOG_CMD="cat $TMP/app.log" node tests/e2e/run.mjs
CODE=$?
if [ $CODE -ne 0 ]; then echo "--- server errors (first 12) ---"; grep -E "API error|rror:" "$TMP/app.log" | head -12; fi
exit $CODE
