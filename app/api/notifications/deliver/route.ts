import {timingSafeEqual} from 'node:crypto';
import {database, limited} from '@tech-adivas-tass/platform-kit/lib/security';
import {purgeOldConversations} from '@/lib/tutor';
import {purgeOldInterviews} from '@/lib/interview';
import {flushOutbox} from '@tech-adivas-tass/platform-kit/lib/outbox';
import {leadReminders} from '@/lib/leads';
import {followupReminders} from '@/lib/followup-centre';
import {syncLeadsToCentre} from '@/lib/crm';
import {publishLeads, publishSnapshots, flush as flushCrmLink} from '@/lib/crm-link';
import {deliverPending, notifyReviewsDue} from '@/lib/notifications';
import {sendReminders, heartbeat} from '@/lib/reminders';
import {sendEarlyWarnings} from '@/lib/early-warning';
import {notifyInstalmentsDue, notifyFinanceDigest} from '@/lib/fees';
import {deliverMessages} from '@/lib/messaging';
import {fail, json} from '../../_http';
export const dynamic = 'force-dynamic';

// Called by Cloud Scheduler (or any cron) to retry failed emails and raise content-review reminders.
// Authenticated by a shared secret header, not by a user session; with no secret configured the endpoint does not exist.
export async function POST(request: Request) {
  try {
    const secret = process.env.NOTIFY_CRON_SECRET || '';
    if (process.env.APP_SURFACE === 'engineering' || secret.length < 24) return json({error: 'Not found.'}, 404);
    const given = Buffer.from(request.headers.get('x-cron-secret') || ''), want = Buffer.from(secret);
    if (given.length !== want.length || !timingSafeEqual(given, want)) return json({error: 'Not found.'}, 404);
    const db = database();
    // One run at a time: a scheduler retry, or an hour that overruns, must not repeat the whole body. (The `limits` table is the lock; ten minutes is longer than a normal run.)
    if (await limited('job:notify-run', 1, 10 * 60_000)) return json({skipped: 'a run started in the last ten minutes'});
    // Each part runs on its own: a failure in one is recorded and the rest still run (before, one error skipped everything after it).
    const failed: string[] = [];
    const step = async <T,>(name: string, fn: () => Promise<T>): Promise<T | null> => { try { return await fn(); } catch (e) { failed.push(name); console.error('notify step failed', name, e instanceof Error ? e.message : 'unknown'); return null; } };
    const reviews = await step('reviews', () => notifyReviewsDue(db)), instalments = await step('instalments', () => notifyInstalmentsDue(db)), digest = await step('digest', () => notifyFinanceDigest(db)), leads = await step('leads', () => leadReminders(db)), followups = await step('followups', async () => ({sync: await syncLeadsToCentre(db), ...(await followupReminders(db))}));
    const crmLink = await step('crm-link', async () => ({leads: await publishLeads(db, {limit: 2000}), snapshots: await publishSnapshots(db), sent: await flushCrmLink(db)}));
    const reminders = await step('reminders', () => sendReminders(db)), warnings = await step('warnings', () => sendEarlyWarnings(db));
    await heartbeat(db, 'notify', failed.length === 0, failed.length ? 'failed: ' + failed.join(', ') : JSON.stringify(reminders ?? {}));
    const messages = await step('messages', () => deliverMessages(db)), email = await step('email', () => deliverPending(db, 100)), outbox = await step('outbox', () => flushOutbox(db, 100));
    return json({reviews, instalments, digest, leads, followups, crmLink, reminders, warnings, messages, email, outbox, failed, tutorConversationsPurged: await step('purge-tutor', () => purgeOldConversations(db)), interviewsPurged: await step('purge-interviews', () => purgeOldInterviews(db))});
  } catch (e) { await heartbeat(database(), 'notify', false, e instanceof Error ? e.message : 'failed').catch(() => {}); return fail(e); }
}
