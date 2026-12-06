// Run inside a Cloud Run job next to the app server (see docs/adivas/09-GCP-DEPLOYMENT-RECORD.md):
//   sh -c 'node server.js & node gcp/scripts/scheduled-delivery.mjs; c=$?; kill %1; exit $c'
// It calls the app's own delivery endpoint over localhost with the shared secret, so the exact tested code runs
// (email retries, content-review reminders, purge of old tutor conversations and mock interviews) and the call never crosses IAP.
const base = 'http://localhost:' + (process.env.PORT || 8080);
const secret = process.env.NOTIFY_CRON_SECRET || '';
if (secret.length < 24) { console.error('NOTIFY_CRON_SECRET is missing or too short'); process.exit(1); }
let ready = false;
for (let i = 0; i < 45 && !ready; i++) {
  try { ready = (await fetch(base + '/robots.txt')).ok; } catch { /* server still starting */ }
  if (!ready) await new Promise(r => setTimeout(r, 1000));
}
if (!ready) { console.error('The app server did not start'); process.exit(1); }
const res = await fetch(base + '/api/notifications/deliver', {method: 'POST', headers: {'x-cron-secret': secret}});
const body = await res.text();
console.log('delivery', res.status, body.slice(0, 500));
process.exit(res.status === 200 ? 0 : 1);
