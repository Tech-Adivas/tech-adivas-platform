import {timingSafeEqual} from 'node:crypto';
import {database} from '@/lib/security';
import {purgeOldConversations} from '@/lib/tutor';
import {purgeOldInterviews} from '@/lib/interview';
import {flushOutbox} from '@/lib/outbox';
import {leadReminders} from '@/lib/leads';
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
    const reviews = await notifyReviewsDue(db), instalments = await notifyInstalmentsDue(db), digest = await notifyFinanceDigest(db), leads = await leadReminders(db), reminders = await sendReminders(db), warnings = await sendEarlyWarnings(db);
    await heartbeat(db, 'notify', true, JSON.stringify(reminders));
    const messages = await deliverMessages(db);
    return json({reviews, instalments, digest, leads, reminders, warnings, messages, email: await deliverPending(db, 100), outbox: await flushOutbox(db, 100), tutorConversationsPurged: await purgeOldConversations(db), interviewsPurged: await purgeOldInterviews(db)});
  } catch (e) { await heartbeat(database(), 'notify', false, e instanceof Error ? e.message : 'failed').catch(() => {}); return fail(e); }
}
