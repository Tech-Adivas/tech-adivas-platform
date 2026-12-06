import {database} from '@tech-adivas-tass/platform-kit/lib/security';
import {log} from '@/lib/log';
export const dynamic = 'force-dynamic';

/** How long without a successful notification-job run before the jobs check fails (the job runs hourly). */
const NOTIFY_STALE_MS = 3 * 3600_000;

/**
 * Health checks for uptime monitoring. No sign-in, and nothing sensitive in the answer.
 *   /api/health            the app is running (no database call)
 *   /api/health?deep=1     the database answers
 *   /api/health?jobs=1     the database answers AND the hourly notification job has run successfully in the last 3 hours (503 when it has not)
 */
export async function GET(request: Request) {
  const q = new URL(request.url).searchParams, base = {status: 'ok', revision: process.env.K_REVISION || null, time: new Date().toISOString()};
  const headers = {'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff'};
  if (!q.get('deep') && !q.get('jobs')) return Response.json(base, {headers});
  try {
    const db = database();
    await db.prepare('SELECT 1 AS ok').first();
    // The application must be able to write audit entries: without this privilege every audited action (MFA sign-in, approvals, invites...) fails. Checked as the role the app runs as.
    const priv = await db.prepare("SELECT has_table_privilege(current_user,'audit','INSERT') AS ins, has_sequence_privilege(current_user,'audit_seq_seq','USAGE') AS seq").first<{ins: boolean; seq: boolean}>();
    if (priv && (!priv.ins || !priv.seq)) { log('ERROR', 'audit-privileges-missing', {insert: !!priv.ins, sequence: !!priv.seq}); return Response.json({...base, status: 'unavailable', database: 'audit-privileges-missing'}, {status: 503, headers}); }
    if (!q.get('jobs')) return Response.json({...base, database: 'ok'}, {headers});
    const hb = await db.prepare("SELECT last_run,ok FROM job_heartbeats WHERE name='notify'").first<{last_run: number; ok: number}>();
    const ageMs = hb ? Date.now() - Number(hb.last_run) : null, fresh = !!hb && Number(hb.ok) === 1 && ageMs! <= NOTIFY_STALE_MS;
    if (!fresh) log('WARNING', 'notify-job-stale', {ageMinutes: ageMs === null ? null : Math.round(ageMs / 60000), lastRunOk: hb ? Number(hb.ok) === 1 : null});
    return Response.json({...base, status: fresh ? 'ok' : 'stale', database: 'ok', notifyJob: {lastRunMinutesAgo: ageMs === null ? null : Math.round(ageMs / 60000), lastRunOk: hb ? Number(hb.ok) === 1 : null}}, {status: fresh ? 200 : 503, headers});
  } catch (e) {
    log('ERROR', 'health-check-failed', {error: e instanceof Error ? e.message : 'unknown'});
    return Response.json({...base, status: 'unavailable', database: 'unreachable'}, {status: 503, headers});
  }
}
