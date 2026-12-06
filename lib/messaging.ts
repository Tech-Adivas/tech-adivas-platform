import type {Db} from '@tech-adivas-tass/platform-kit/lib/db-types';
import {Denied, audit, type Actor} from '@tech-adivas-tass/platform-kit/lib/rbac';
import {log} from './log';

/**
 * SMS and WhatsApp reminders: OFF unless MESSAGING_ENABLED=1 and a provider is configured. Nothing here sends anything to a person who has not opted in,
 * and a message carries only a class, quiz or work name and a time (no scores, feedback, fees or other personal details).
 *
 *   MESSAGING_ENABLED=1                 master switch (anything else = off; opting out always works)
 *   SMS_PROVIDER=msg91|log              SMS (India, DLT-registered templates). MSG91_AUTHKEY, MSG91_TEMPLATE_CLASS, MSG91_TEMPLATE_QUIZ, MSG91_TEMPLATE_WORK (template ids)
 *   WHATSAPP_PROVIDER=cloud|log         WhatsApp Business Cloud API. WHATSAPP_TOKEN, WHATSAPP_PHONE_NUMBER_ID, optional WHATSAPP_TEMPLATE_CLASS|QUIZ|WORK (names) and WHATSAPP_LANG (default en)
 * "log" writes the message to the log instead of sending it (for testing the flow). Templates must be approved with the provider before use: see docs/adivas/22.
 */
export type Channel = 'sms' | 'whatsapp';
export type Template = 'class' | 'quiz' | 'work';
const TEMPLATES: Template[] = ['class', 'quiz', 'work'];
/** Variables in order: {{1}} when, {{2}} what. The approved wording is in docs/adivas/22-CI-AND-OBSERVABILITY.md. */
export const SAMPLE_TEXT: Record<Template, string> = {
  class: 'ADIVAS: Class {{1}}: {{2}}. Join from the Attendance page. Reply STOP to opt out.',
  quiz: 'ADIVAS: Quiz closes {{1}}: {{2}}. Open the Quizzes page. Reply STOP to opt out.',
  work: 'ADIVAS: Work due {{1}}: {{2}}. Open My work to submit. Reply STOP to opt out.',
};
const IST = 19_800_000, HOUR = 3600_000;
export const DAILY_CAP = 6;                 // messages per person per 24 hours
export const SEND_FROM_HOUR = 7, SEND_UNTIL_HOUR = 21;   // IST: nothing is sent at night; reminders are held until the morning unless they have gone stale
export const DEFAULT_LIFETIME_MS = 6 * HOUR;   // when a caller gives no end time
export const MAX_ATTEMPTS = 3;
const num = (v: unknown) => Number(v ?? 0);

export const enabledChannels = (env: NodeJS.ProcessEnv = process.env): Record<Channel, boolean> => {
  const on = env.MESSAGING_ENABLED === '1';
  return {sms: on && ['msg91', 'log'].includes(env.SMS_PROVIDER || ''), whatsapp: on && ['cloud', 'log'].includes(env.WHATSAPP_PROVIDER || '')};
};
export const messagingEnabled = (env: NodeJS.ProcessEnv = process.env) => { const c = enabledChannels(env); return c.sms || c.whatsapp; };

/** Indian mobile numbers only: 10 digits starting 6 to 9 (a +91 or 0 prefix is accepted). */
export function tenDigits(v: unknown): string {
  const d = String(v ?? '').replace(/\D/g, ''), n = d.length > 10 ? d.slice(-10) : d;
  return /^[6-9]\d{9}$/.test(n) && (d.length === 10 || (d.length === 11 && d[0] === '0') || (d.length === 12 && d.startsWith('91'))) ? n : '';
}

export async function getPrefs(db: Db, actor: Actor | null) {
  if (!actor) throw new Denied(403, 'Sign in to continue.');
  const p = await db.prepare('SELECT s.phone AS profile_phone,m.sms,m.whatsapp,m.phone,m.consented_at FROM students s LEFT JOIN message_prefs m ON m.student_id=s.id WHERE s.id=?').bind(actor.id).first<any>();
  const mine = tenDigits(p?.profile_phone), confirmed = String(p?.phone || '');
  return {enabled: enabledChannels(), prefs: {sms: num(p?.sms) > 0 && confirmed === mine, whatsapp: num(p?.whatsapp) > 0 && confirmed === mine, phoneOnFile: mine ? '••••••' + mine.slice(-4) : '', phoneValid: !!mine, consentedAt: p?.consented_at == null ? null : num(p.consented_at)}, sample: SAMPLE_TEXT};
}

/**
 * Saves a learner's choices. Turning a channel ON needs: the channel switched on for the site, a valid Indian mobile number on the profile, and an explicit
 * confirmation that the person owns that number and agrees to receive messages. Turning a channel OFF always works, even while the feature is off.
 */
export async function savePrefs(db: Db, actor: Actor | null, input: {sms?: unknown; whatsapp?: unknown; confirm?: unknown}, now = Date.now()) {
  if (!actor || actor.role !== 'learner') throw new Denied(403, 'Message reminders are for learners.');
  const en = enabledChannels(), want = {sms: input.sms === true, whatsapp: input.whatsapp === true};
  const profile = await db.prepare('SELECT phone FROM students WHERE id=?').bind(actor.id).first<{phone: string}>(), mine = tenDigits(profile?.phone);
  const prev = await db.prepare('SELECT sms,whatsapp,phone FROM message_prefs WHERE student_id=?').bind(actor.id).first<any>();
  for (const ch of ['sms', 'whatsapp'] as const) {
    const was = num(prev?.[ch]) > 0 && String(prev?.phone || '') === mine;
    if (want[ch] && !was && !en[ch]) throw new Denied(409, `${ch === 'sms' ? 'SMS' : 'WhatsApp'} reminders are not switched on yet.`);
  }
  if ((want.sms || want.whatsapp) && !mine) throw new Denied(400, 'Add a valid 10-digit Indian mobile number to your profile first.');
  const newlyOn = (want.sms && !(num(prev?.sms) > 0 && String(prev?.phone || '') === mine)) || (want.whatsapp && !(num(prev?.whatsapp) > 0 && String(prev?.phone || '') === mine));
  if (newlyOn && input.confirm !== true) throw new Denied(400, 'Please confirm that this is your number and that you agree to receive reminders.');
  await db.prepare(`INSERT INTO message_prefs(student_id,sms,whatsapp,phone,consented_at,updated) VALUES(?,?,?,?,?,?)
      ON CONFLICT(student_id) DO UPDATE SET sms=EXCLUDED.sms,whatsapp=EXCLUDED.whatsapp,phone=EXCLUDED.phone,consented_at=CASE WHEN ? THEN EXCLUDED.consented_at ELSE message_prefs.consented_at END,updated=EXCLUDED.updated`)
    .bind(actor.id, want.sms ? 1 : 0, want.whatsapp ? 1 : 0, (want.sms || want.whatsapp) ? mine : '', (want.sms || want.whatsapp) ? now : null, now, newlyOn).run();
  await audit(db, actor, 'messaging-prefs', actor.id, {sms: want.sms, whatsapp: want.whatsapp, consent: newlyOn});
  return {ok: true};
}

/**
 * Queues one reminder for each opted-in learner on each enabled channel. Does nothing when messaging is off. Each person gets a given reminder once per channel
 * (the dedupe key), and at most DAILY_CAP messages a day.
 */
export async function queueMessages(db: Db, studentIds: string[], template: Template, params: [string, string], dedupeKey: string, now = Date.now(), expiresAt = now + DEFAULT_LIFETIME_MS) {
  const en = enabledChannels();
  if (!en.sms && !en.whatsapp) return 0;
  let queued = 0;
  try {
    for (const id of [...new Set(studentIds)]) {
      const p = await db.prepare("SELECT m.sms,m.whatsapp,m.phone,s.phone AS profile_phone FROM message_prefs m JOIN students s ON s.id=m.student_id WHERE m.student_id=? AND s.active=1 AND s.role='learner'").bind(id).first<any>();
      if (!p || !p.phone || p.phone !== tenDigits(p.profile_phone)) continue;
      for (const ch of ['sms', 'whatsapp'] as const) {
        if (!en[ch] || !(num(p[ch]) > 0)) continue;
        const sentToday = num((await db.prepare("SELECT count(*)::int AS n FROM message_outbox WHERE student_id=? AND created>? AND status IN ('pending','sent')").bind(id, now - 24 * HOUR).first<{n: number}>())?.n);
        if (sentToday >= DAILY_CAP) continue;
        const r = await db.prepare('INSERT INTO message_outbox(id,student_id,channel,template,params,dedupe_key,created,expires_at) VALUES(?,?,?,?,?,?,?,?) ON CONFLICT DO NOTHING').bind(crypto.randomUUID(), id, ch, template, JSON.stringify(params.map(x => String(x).slice(0, 60))), dedupeKey, now, expiresAt).run();
        queued += r.meta.changes ? 1 : 0;
      }
    }
  } catch (e) { log('ERROR', 'messaging-queue-failed', {error: e instanceof Error ? e.message : 'unknown'}); }
  return queued;
}

type Fetch = typeof fetch;
const sendSms = async (to: string, template: Template, params: string[], f: Fetch) => {
  const provider = process.env.SMS_PROVIDER;
  if (provider === 'log') { log('INFO', 'sms-log-provider', {template, to: '••••••' + to.slice(-4), text: SAMPLE_TEXT[template].replace('{{1}}', params[0]).replace('{{2}}', params[1])}); return; }
  const key = process.env.MSG91_AUTHKEY, tpl = process.env['MSG91_TEMPLATE_' + template.toUpperCase()];
  if (!key || !tpl) throw new Error('MSG91 is not fully configured');
  const r = await f('https://control.msg91.com/api/v5/flow/', {method: 'POST', headers: {'Content-Type': 'application/json', authkey: key}, body: JSON.stringify({template_id: tpl, short_url: '0', recipients: [{mobiles: '91' + to, var1: params[0], var2: params[1]}]})});
  if (!r.ok) throw new Error('SMS provider answered ' + r.status);
};
const sendWhatsApp = async (to: string, template: Template, params: string[], f: Fetch) => {
  const provider = process.env.WHATSAPP_PROVIDER;
  if (provider === 'log') { log('INFO', 'whatsapp-log-provider', {template, to: '••••••' + to.slice(-4), text: SAMPLE_TEXT[template].replace('{{1}}', params[0]).replace('{{2}}', params[1])}); return; }
  const token = process.env.WHATSAPP_TOKEN, phoneId = process.env.WHATSAPP_PHONE_NUMBER_ID;
  if (!token || !phoneId) throw new Error('WhatsApp is not fully configured');
  const name = process.env['WHATSAPP_TEMPLATE_' + template.toUpperCase()] || `adivas_${template}_reminder`;
  const r = await f(`https://graph.facebook.com/v20.0/${encodeURIComponent(phoneId)}/messages`, {method: 'POST', headers: {'Content-Type': 'application/json', Authorization: 'Bearer ' + token},
    body: JSON.stringify({messaging_product: 'whatsapp', to: '91' + to, type: 'template', template: {name, language: {code: process.env.WHATSAPP_LANG || 'en'}, components: [{type: 'body', parameters: params.map(text => ({type: 'text', text}))}]}})});
  if (!r.ok) throw new Error('WhatsApp provider answered ' + r.status);
};

/** True during the hours messages may be sent (IST). */
export const withinSendHours = (now: number) => { const h = new Date(now + IST).getUTCHours(); return h >= SEND_FROM_HOUR && h < SEND_UNTIL_HOUR; };

/**
 * Sends pending messages (called by the hourly job). Off when messaging is off; held overnight (and sent in the morning if the class, quiz or deadline is still ahead); dropped once that moment has passed; a person who has since opted out, changed their number or been deactivated is skipped; failures are retried up to three times.
 */
export async function deliverMessages(db: Db, limit = 50, now = Date.now(), f: Fetch = fetch) {
  const out = {sent: 0, failed: 0, expired: 0, skipped: 0, held: 0};
  const en = enabledChannels();
  if (!en.sms && !en.whatsapp) return out;
  await db.prepare("UPDATE message_outbox SET status='expired',error='too late to be useful' WHERE status='pending' AND expires_at<?").bind(now).run().then(r => { out.expired = r.meta.changes; });
  if (!withinSendHours(now)) { out.held = num((await db.prepare("SELECT count(*)::int AS n FROM message_outbox WHERE status='pending'").first<{n: number}>())?.n); return out; }
  const rows = (await db.prepare("SELECT o.id,o.student_id,o.channel,o.template,o.params,o.attempts,m.sms,m.whatsapp,m.phone,s.phone AS profile_phone,s.active FROM message_outbox o JOIN students s ON s.id=o.student_id LEFT JOIN message_prefs m ON m.student_id=o.student_id WHERE o.status='pending' AND o.attempts<? ORDER BY o.created LIMIT ?").bind(MAX_ATTEMPTS, limit).all<any>()).results;
  for (const r of rows) {
    const ch = r.channel as Channel, to = tenDigits(r.profile_phone);
    if (!en[ch] || num(r.active) !== 1 || !(num(r[ch]) > 0) || !to || r.phone !== to) { await db.prepare("UPDATE message_outbox SET status='expired',error='no longer allowed' WHERE id=? AND status='pending'").bind(r.id).run(); out.skipped++; continue; }
    const claim = await db.prepare("UPDATE message_outbox SET attempts=attempts+1 WHERE id=? AND status='pending' AND attempts=?").bind(r.id, r.attempts).run();   // two runs cannot both send it
    if (!claim.meta.changes) continue;
    try {
      const params: string[] = JSON.parse(r.params);
      if (!TEMPLATES.includes(r.template)) throw new Error('unknown template');
      await (ch === 'sms' ? sendSms(to, r.template, params, f) : sendWhatsApp(to, r.template, params, f));
      await db.prepare("UPDATE message_outbox SET status='sent',sent_at=?,error='' WHERE id=?").bind(now, r.id).run(); out.sent++;
    } catch (e) {
      const final = num(r.attempts) + 1 >= MAX_ATTEMPTS;
      await db.prepare('UPDATE message_outbox SET status=?,error=? WHERE id=?').bind(final ? 'failed' : 'pending', (e instanceof Error ? e.message : 'failed').slice(0, 200), r.id).run(); out.failed++;
      log('WARNING', 'message-send-failed', {channel: ch, template: r.template, final, error: e instanceof Error ? e.message : 'unknown'});
    }
  }
  return out;
}
