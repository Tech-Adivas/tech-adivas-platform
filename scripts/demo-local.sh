#!/usr/bin/env bash
# One command for a populated LOCAL copy of the site with a demo account for every role:  npm run demo
# Starts a throw-away in-memory database and the dev server, seeds demo data, writes .local/test-credentials.md, then keeps running until Ctrl-C.
set -euo pipefail
cd "$(dirname "$0")/.."
TMP="$(mktemp -d)"; PORT="${DEMO_PORT:-3112}"; export PGPORT="${DEMO_PGPORT:-5544}"
cleanup() { kill "${APP_PID:-0}" "${PG_PID:-0}" 2>/dev/null || true; rm -rf "$TMP"; }
trap cleanup EXIT INT TERM
rnd() { node -e "console.log(require('crypto').randomBytes($1).toString('hex'))"; }
export PGHOST=127.0.0.1 PGUSER=postgres PGDATABASE=postgres PGPASSWORD=local PG_POOL_SIZE=3 PG_IDLE_TIMEOUT_MS=10000
export ADMIN_EMAIL=owner@adivas.test ADMIN_PASSWORD="$(rnd 12)"
export GATEWAY_MODE="${GATEWAY_MODE:-mock}"   # the local demo can try online enrolment with the mock payment gateways (never enabled on the live site by this script)
export BOT_FILTER=off   # the demo is driven by browser tools (headless Chrome, scripts); production keeps the automated-access filter on
export MFA_REQUIRED="${MFA_REQUIRED:-}"   # two-step sign-in is off by default; run  MFA_REQUIRED=1 npm run demo  to try it
export STAFF_EMAIL_DOMAINS="${STAFF_EMAIL_DOMAINS:-techadivas.com,adivas.test}"   # staff need a company address; the demo accounts use adivas.test
export MFA_ENCRYPTION_KEY="$(rnd 32)" PUBLIC_BASE_URL="http://localhost:$PORT" MAIL_PROVIDER=log STORAGE_PROVIDER=local STORAGE_LOCAL_DIR="$TMP/files" BASE="http://localhost:$PORT"
node tests/e2e/pg-server.mjs > "$TMP/pg.log" 2>&1 & PG_PID=$!
for _ in $(seq 1 30); do grep -q ready "$TMP/pg.log" 2>/dev/null && break; sleep 1; done
node gcp/scripts/db-job.mjs migrate >/dev/null
node gcp/scripts/db-job.mjs bootstrap-admin >/dev/null
if [ -n "${DEMO_PROD:-}" ]; then   # DEMO_PROD=1 npm run demo: a real production build, to check what the live site will do (caching headers, build errors)
  node node_modules/next/dist/bin/next build --webpack > "$TMP/build.log" 2>&1 || { tail -60 "$TMP/build.log"; exit 1; }
  node node_modules/next/dist/bin/next start -p "$PORT" > "$TMP/app.log" 2>&1 & APP_PID=$!
else
  node node_modules/next/dist/bin/next dev --webpack -p "$PORT" > "$TMP/app.log" 2>&1 & APP_PID=$!
fi
for _ in $(seq 1 120); do curl -s -o /dev/null "http://localhost:$PORT/school" && break; sleep 1; done
node scripts/seed-demo.mjs
echo
echo "Site:         http://localhost:$PORT   (corporate site: /   school: /school   sign in: /learn)"
echo "Credentials:  $(pwd)/.local/test-credentials.md"
echo "Press Ctrl-C to stop."
wait "$APP_PID"
