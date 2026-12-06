import {createHmac, timingSafeEqual} from 'node:crypto';
import type {Db} from '@tech-adivas-tass/platform-kit/lib/db-types';
import {audit} from '@tech-adivas-tass/platform-kit/lib/rbac';
import {notify, recipientsWith} from './notifications';
import {pickCounsellor} from './leads';
import {cleanPhone, syncNext, type Track} from './followup-centre';

/**
 * Automatic WhatsApp capture (OFF by default: it needs WHATSAPP_CAPTURE=on). Meta's WhatsApp Business Cloud API calls /api/whatsapp for every message people send to the business number.
 * - Every call is checked against WHATSAPP_APP_SECRET (X-Hub-Signature-256). Without the secret the endpoint refuses everything: it never accepts unsigned data.
 * - Each message is stored once (its WhatsApp id), so a repeated delivery changes nothing.
 * - A message from a new number opens an enquiry (source WhatsApp) with the message as the requirement, a "Reply" follow-up due now and, for School, the least-loaded counsellor as owner;
 *   Business enquiries stay unassigned and the administrators are told. A message from a known number is added to that enquiry's notes, marked "Customer replied" and a reply
 *   follow-up is scheduled. A closed enquiry is never re-opened automatically: the owner or administrators are told instead.
 * - Only the shortened text, the number and the profile name are kept. Pictures, voice notes, documents and locations are recorded as a label ("[image received]"), never downloaded.
 * - Which number feeds which workspace: WHATSAPP_NUMBER_TRACKS="<phone number id>:school,<phone number id>:business". With only WHATSAPP_PHONE_NUMBER_ID set, that number feeds School.
 */
const MAX_TEXT = 1000, MAX_MESSAGES = 50, DAY = 86_400_000;
const t = (v: unknown, n: number) => (typeof v === 'string' ? v.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').trim().slice(0, n) : '');

export function numberTracks(env: Record<string, string | undefined> = process.env): Map<string, Track> {
  const m = new Map<string, Track>();
  for (const part of String(env.WHATSAPP_NUMBER_TRACKS || '').split(',')) { const [id, tr] = part.split(':').map(x => x.trim()); if (id && (tr === 'school' || tr === 'business')) m.set(id, tr); }
  if (env.WHATSAPP_PHONE_NUMBER_ID && !m.has(env.WHATSAPP_PHONE_NUMBER_ID)) m.set(env.WHATSAPP_PHONE_NUMBER_ID, 'school');
  return m;
}
/** Switched off unless WHATSAPP_CAPTURE=on, whatever else is configured. The outbound WhatsApp reminders do not depend on this. */
export const captureEnabled = (env: Record<string, string | undefined> = process.env) => env.WHATSAPP_CAPTURE === 'on';
export const captureConfigured = (env: Record<string, string | undefined> = process.env) => captureEnabled(env) && !!env.WHATSAPP_APP_SECRET && !!env.WHATSAPP_VERIFY_TOKEN && numberTracks(env).size > 0;

/** True only for a body signed with the app secret. Compared in constant time. */
export function validSignature(raw: string, header: string | null, secret: string | undefined): boolean {
  if (!secret || !header || !header.startsWith('sha256=')) return false;
  const want = createHmac('sha256', secret).update(raw).digest(), got = Buffer.from(header.slice(7), 'hex');
  return got.length === want.length && timingSafeEqual(got, want);
}
export function verifyChallenge(params: URLSearchParams, token: string | undefined): string | null {
  if (!token || params.get('hub.mode') !== 'subscribe') return null;
  const given = params.get('hub.verify_token') || '', a = Buffer.from(given), b = Buffer.from(token);
  return a.length === b.length && timingSafeEqual(a, b) ? params.get('hub.challenge') || '' : null;
}

type Inbound = {wamid: string; from: string; name: string; body: string; kind: string; numberId: string; at: number};
function inbound(payload: any): Inbound[] {
  const out: Inbound[] = [];
  for (const entry of Array.isArray(payload?.entry) ? payload.entry : []) for (const ch of Array.isArray(entry?.changes) ? entry.changes : []) {
    const v = ch?.value; if (!v || !Array.isArray(v.messages)) continue;          // delivery and read receipts (statuses) are ignored
    const numberId = t(v.metadata?.phone_number_id, 40), names = new Map<string, string>();
    for (const c of Array.isArray(v.contacts) ? v.contacts : []) names.set(t(c?.wa_id, 20), t(c?.profile?.name, 120));
    for (const m of v.messages) {
      const wamid = t(m?.id, 200), from = t(m?.from, 20); if (!wamid || !from) continue;
      const kind = t(m?.type, 20) || 'text';
      const body = kind === 'text' ? t(m?.text?.body, MAX_TEXT) : kind === 'button' ? t(m?.button?.text, 200) : kind === 'interactive' ? t(m?.interactive?.button_reply?.title || m?.interactive?.list_reply?.title, 200) : '';
      out.push({wamid, from, name: names.get(from) || '', body: body || `[${kind} received]`, kind, numberId, at: Number(m?.timestamp) > 0 ? Number(m.timestamp) * 1000 : Date.now()});
      if (out.length >= MAX_MESSAGES) return out;
    }
  }
  return out;
}

/** Stores the messages in one signed delivery. Returns what happened, never the message text. */
export async function captureWhatsApp(db: Db, payload: unknown, now = Date.now(), env: Record<string, string | undefined> = process.env) {
  const tracks = numberTracks(env), res = {received: 0, created: 0, appended: 0, duplicates: 0, ignored: 0};
  for (const m of inbound(payload)) {
    res.received++;
    const track = tracks.get(m.numberId);
    if (!track) { res.ignored++; continue; }                                      // a number we do not manage
    const fresh = await db.prepare('INSERT INTO fc_wa_messages(wamid,track,number_id,kind,created) VALUES(?,?,?,?,?) ON CONFLICT(wamid) DO NOTHING').bind(m.wamid, track, m.numberId, m.kind, now).run();
    if (!fresh.meta.changes) { res.duplicates++; continue; }
    const handle = async () => {
      const phone = cleanPhone(m.from);
      const open = phone ? await db.prepare("SELECT id,owner_id,name,outcome FROM fc_enquiries WHERE merged_into IS NULL AND track=? AND phone=? ORDER BY (outcome='') DESC, updated DESC LIMIT 1").bind(track, phone).first<any>() : null;
      const text = `WhatsApp message: ${m.body}`;
      if (open) {
        await db.prepare('INSERT INTO fc_notes(id,enquiry_id,staff_id,kind,note,created) VALUES(?,?,?,?,?,?)').bind(crypto.randomUUID(), open.id, null, 'whatsapp', text, now).run();
        await db.prepare('UPDATE fc_wa_messages SET enquiry_id=? WHERE wamid=?').bind(open.id, m.wamid).run();
        if (!open.outcome) {
          await db.prepare('UPDATE fc_enquiries SET needs_reply=1,last_inbound_at=?,updated=? WHERE id=?').bind(now, now, open.id).run();
          const waiting = await db.prepare("SELECT id FROM fc_followups WHERE enquiry_id=? AND done_at IS NULL AND kind='whatsapp' AND due<=? LIMIT 1").bind(open.id, now + 3_600_000).first();
          if (!waiting) { await db.prepare('INSERT INTO fc_followups(id,enquiry_id,kind,note,due,assignee_id,created) VALUES(?,?,?,?,?,?,?)').bind(crypto.randomUUID(), open.id, 'whatsapp', 'Reply to WhatsApp message', now, open.owner_id, now).run(); await syncNext(db, open.id, now); }
          const who = open.owner_id ? [open.owner_id] : await recipientsWith(db, 'leads.assign');
          await notify(db, who, {kind: 'fc.whatsapp', title: `WhatsApp message from ${open.name}`, link: '/admin/follow-up', dedupeKey: `fc-wa:${open.id}:${Math.floor(now / 600_000)}`}, now);   // at most one alert per enquiry per ten minutes
        } else {
          await db.prepare('UPDATE fc_enquiries SET last_inbound_at=?,updated=? WHERE id=?').bind(now, now, open.id).run();
          await notify(db, open.owner_id ? [open.owner_id] : await recipientsWith(db, 'leads.assign'), {kind: 'fc.whatsapp.closed', title: `A closed enquiry messaged again: ${open.name}`, link: '/admin/follow-up', dedupeKey: `fc-wa-closed:${open.id}:${Math.floor(now / DAY)}`}, now);
        }
        res.appended++; return;
      }
      const id = crypto.randomUUID(), owner = track === 'school' ? await pickCounsellor(db) : null;
      const name = m.name.length >= 2 ? m.name : `WhatsApp enquiry ${phone ? '…' + phone.slice(-4) : m.from.slice(-4)}`;
      await db.prepare(`INSERT INTO fc_enquiries(id,track,name,phone,source,source_detail,requirement,stage,owner_id,next_action,next_action_due,needs_reply,last_inbound_at,created,updated)
        VALUES(?,?,?,?,'whatsapp',?,?,'new',?,?,?,1,?,?,?)`).bind(id, track, name, phone, 'Automatic WhatsApp capture', m.kind === 'text' ? m.body : '', owner, 'Reply to WhatsApp enquiry', now, now, now, now).run();
      await db.prepare('INSERT INTO fc_followups(id,enquiry_id,kind,note,due,assignee_id,created) VALUES(?,?,?,?,?,?,?)').bind(crypto.randomUUID(), id, 'whatsapp', 'Reply to WhatsApp enquiry', now, owner, now).run();
      await db.prepare('INSERT INTO fc_notes(id,enquiry_id,staff_id,kind,note,created) VALUES(?,?,?,?,?,?)').bind(crypto.randomUUID(), id, null, 'whatsapp', text, now).run();
      await db.prepare('UPDATE fc_wa_messages SET enquiry_id=? WHERE wamid=?').bind(id, m.wamid).run();
      await notify(db, owner ? [owner] : await recipientsWith(db, 'leads.assign'), {kind: 'fc.whatsapp.new', title: `New WhatsApp enquiry${owner ? ' assigned to you' : ' (needs an owner)'}: ${name}`, link: '/admin/follow-up', dedupeKey: `fc-wa-new:${id}`}, now);
      res.created++;
    };
    try { await handle(); } catch (e) { await db.prepare('DELETE FROM fc_wa_messages WHERE wamid=?').bind(m.wamid).run().catch(() => {}); throw e; }   // a failure must not mark the message as stored, so Meta's retry is processed
  }
  if (res.received) await audit(db, {id: 'system:whatsapp', role: 'system'}, 'fc-whatsapp', 'inbound', {...res});
  return res;
}
