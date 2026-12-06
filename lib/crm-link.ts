import {createHmac, timingSafeEqual} from 'node:crypto';
import type {Db} from '@tech-adivas-tass/platform-kit/lib/db-types';
import {Denied} from '@tech-adivas-tass/platform-kit/lib/rbac';
import {createApplication} from './admissions';

/**
 * The school side of the link to the independent Adivas CRM. The protocol is identical on both sides (see the CRM repository, lib/link.ts):
 * every message is signed with HMAC-SHA256 over "timestamp.id.body" using a secret that belongs to one direction, is accepted once by its id, and must be within five minutes.
 * No course fee or price is ever sent to the CRM. Everything here does nothing until the CRM address and both secrets are configured.
 */
export const WINDOW_MS = 5 * 60_000, MAX_BODY = 1_000_000, MAX_ATTEMPTS = 25;
type Env = Record<string, string | undefined>;
export const sign = (secret: string, id: string, ts: string | number, body: string) => createHmac('sha256', secret).update(`${ts}.${id}.${body}`).digest('hex');
const same = (a: string, b: string) => { const x = Buffer.from(a), y = Buffer.from(b); return x.length === y.length && timingSafeEqual(x, y); };
const secretsFor = (...s: (string | undefined)[]) => s.filter((x): x is string => !!x && x.length >= 32);
export const linkEnabled = (env: Env = process.env) => !!env.CRM_LINK_URL && secretsFor(env.SCHOOL_TO_CRM_SECRET).length > 0 && secretsFor(env.CRM_TO_SCHOOL_SECRET).length > 0;
export const backoff = (attempts: number) => Math.min(30_000 * 2 ** Math.max(0, attempts - 1), 3_600_000);

export async function enqueue(db: Db, type: string, data: unknown, now = Date.now(), env: Env = process.env) {
  if (!linkEnabled(env)) return null;
  const id = crypto.randomUUID();
  await db.prepare('INSERT INTO crm_link_outbox(id,type,payload,next_try,created) VALUES(?,?,?,?,?)').bind(id, type, JSON.stringify({v: 1, type, data}), now, now).run();
  return id;
}
export async function flush(db: Db, o: {fetch?: typeof fetch; now?: number; limit?: number; env?: Env} = {}) {
  const env = o.env ?? process.env, now = o.now ?? Date.now(), f = o.fetch ?? fetch;
  if (!linkEnabled(env)) return {skipped: true as const};
  const rows = (await db.prepare("SELECT id,payload,attempts FROM crm_link_outbox WHERE state='pending' AND next_try<=? ORDER BY created LIMIT ?").bind(now, o.limit ?? 100).all()).results as any[];
  let sent = 0, failed = 0, dead = 0;
  for (const r of rows) {
    let err = '';
    try {
      const res = await f(env.CRM_LINK_URL!, {method: 'POST', headers: {'content-type': 'application/json', 'x-link-id': r.id, 'x-link-timestamp': String(now), 'x-link-signature': sign(env.SCHOOL_TO_CRM_SECRET!, r.id, now, r.payload)}, body: r.payload});
      if (res.ok) { await db.prepare("UPDATE crm_link_outbox SET state='sent',sent_at=?,attempts=attempts+1,last_error='' WHERE id=?").bind(now, r.id).run(); sent++; continue; }
      err = 'HTTP ' + res.status;
    } catch (e) { err = e instanceof Error ? e.message.slice(0, 200) : 'network error'; }
    const attempts = Number(r.attempts) + 1;
    if (attempts >= MAX_ATTEMPTS) { await db.prepare("UPDATE crm_link_outbox SET state='dead',attempts=?,last_error=? WHERE id=?").bind(attempts, err, r.id).run(); dead++; }
    else { await db.prepare('UPDATE crm_link_outbox SET attempts=?,next_try=?,last_error=? WHERE id=?').bind(attempts, now + backoff(attempts), err, r.id).run(); failed++; }
  }
  return {sent, failed, dead};
}

// ---- What the school sends ---------------------------------------------------------------------------------------------------------
/** Website leads that are new, or whose message or owner changed since they were last sent. Run on each new lead (best effort) and by the hourly job. */
export async function publishLeads(db: Db, o: {leadId?: string; limit?: number; now?: number; env?: Env} = {}) {
  const env = o.env ?? process.env, now = o.now ?? Date.now();
  if (!linkEnabled(env)) return {queued: 0};
  const rows = (await db.prepare(`SELECT l.id,l.name,l.email,l.phone,l.organisation,l.source,l.source_detail,l.message,l.status,l.priority,l.next_follow_up,l.created,l.updated,l.consent_at,l.landing,l.site,l.contact_pref,l.request_type,l.first_contacted_at,l.lost_reason,
      l.interest_course_id,c.title AS course_title,s.email AS owner_email FROM leads l LEFT JOIN courses c ON c.id=l.interest_course_id LEFT JOIN students s ON s.id=l.owner_id LEFT JOIN crm_link_published p ON p.lead_id=l.id
    WHERE (p.lead_id IS NULL OR l.updated>p.published OR length(l.message)>p.msg_len) ${o.leadId ? 'AND l.id=?' : ''} ORDER BY l.created LIMIT ?`).bind(...(o.leadId ? [o.leadId] : []), o.limit ?? 500).all()).results as any[];
  for (const l of rows) {
    await enqueue(db, 'lead.upsert', {leadId: l.id, name: l.name, email: l.email, phone: l.phone, organisation: l.organisation, source: l.source, sourceDetail: l.source_detail, message: l.message, status: l.status, priority: l.priority, ownerEmail: l.owner_email,
      nextFollowUp: l.next_follow_up == null ? null : Number(l.next_follow_up), createdAt: Number(l.created), consentAt: l.consent_at == null ? null : Number(l.consent_at), landing: l.landing, site: l.site, contactPref: l.contact_pref, requestType: l.request_type,
      firstContactedAt: l.first_contacted_at == null ? null : Number(l.first_contacted_at), lostReason: l.lost_reason, course: l.interest_course_id ? {id: l.interest_course_id, title: l.course_title} : null}, now, env);
    await db.prepare('INSERT INTO crm_link_published(lead_id,msg_len,published) VALUES(?,?,?) ON CONFLICT(lead_id) DO UPDATE SET msg_len=EXCLUDED.msg_len,published=EXCLUDED.published').bind(l.id, String(l.message || '').length, now).run();
  }
  return {queued: rows.length};
}
/** Courses, open batches with seats left, and staff, as full snapshots. Course fees are not part of any of them. */
export async function publishSnapshots(db: Db, now = Date.now(), env: Env = process.env) {
  if (!linkEnabled(env)) return {queued: 0};
  const courses = (await db.prepare('SELECT id,title,category,duration,weeks,active FROM courses').all()).results as any[];
  const batches = (await db.prepare(`SELECT b.id,b.code,b.course_id,b.mode,b.starts_on,b.capacity,b.status,b.capacity-(SELECT count(*) FROM batch_members m WHERE m.batch_id=b.id AND m.status='active') AS seats_left FROM batches b WHERE b.status IN ('planned','open','running')`).all()).results as any[];
  const staff = (await db.prepare("SELECT id,email,name,role,active FROM students WHERE role IN ('counsellor','admin','institute_admin','super_admin')").all()).results as any[];
  await enqueue(db, 'snapshot.courses', {full: true, items: courses.map(c => ({id: c.id, title: c.title, category: c.category, duration: c.duration, weeks: c.weeks == null ? null : Number(c.weeks), active: Number(c.active) === 1}))}, now, env);
  await enqueue(db, 'snapshot.batches', {full: true, items: batches.map(b => ({id: b.id, code: b.code, courseId: b.course_id, mode: b.mode, startsOn: Number(b.starts_on), capacity: Number(b.capacity), seatsLeft: Math.max(0, Number(b.seats_left)), status: b.status}))}, now, env);
  await enqueue(db, 'snapshot.staff', {full: true, items: staff.map(s => ({ref: s.id, email: String(s.email).toLowerCase(), name: s.name, role: s.role, active: Number(s.active) === 1}))}, now, env);
  return {queued: 3};
}
/** The status of one application (submitted, approved, rejected, withdrawn or enrolled). No fee, only the status, the reference and the reason. */
export async function publishApplication(db: Db, applicationId: string, status: string, requestId?: string, now = Date.now(), env: Env = process.env) {
  if (!linkEnabled(env)) return null;
  const a = await db.prepare('SELECT a.id,a.lead_id,a.reference,a.course_id,a.decision_reason FROM applications a WHERE a.id=?').bind(applicationId).first<any>();
  if (!a || !a.lead_id) return null;
  return enqueue(db, 'application.status', {requestId: requestId ?? null, applicationId: a.id, leadId: a.lead_id, reference: a.reference, courseId: a.course_id, status, reason: String(a.decision_reason || '').slice(0, 300)}, now, env);
}

// ---- What the school receives -------------------------------------------------------------------------------------------------------
export function verify(secrets: string[], h: {id?: string | null; ts?: string | null; sig?: string | null}, body: string, now = Date.now()) {
  if (!secrets.length) throw new Denied(503, 'The CRM link is not set up.');
  if (body.length > MAX_BODY) throw new Denied(400, 'The message is too large.');
  const ts = Number(h.ts);
  if (!h.id || !/^[\w-]{8,100}$/.test(h.id) || !h.sig || !Number.isFinite(ts) || Math.abs(now - ts) > WINDOW_MS) throw new Denied(403, 'Message refused.');
  if (!secrets.some(s => same(sign(s, h.id!, h.ts!, body), h.sig!))) throw new Denied(403, 'Message refused.');
}
/** "Start application" from the CRM: matched to a school staff member by email, created through the normal application rules, answered with a status message. A refusal is answered the same way, so the CRM user is told why. */
export async function handleApplicationRequest(db: Db, d: any, now = Date.now(), env: Env = process.env) {
  const requestId = String(d?.requestId ?? '').slice(0, 100), leadId = String(d?.leadId ?? '').slice(0, 100), courseId = String(d?.courseId ?? '').slice(0, 100);
  if (!requestId || !leadId || !courseId) throw new Denied(400, 'An application request needs a request id, a lead and a course.');
  const staff = await db.prepare("SELECT id,role FROM students WHERE lower(email)=? AND active=1 AND role IN ('counsellor','admin','institute_admin','super_admin')").bind(String(d.requestedByEmail ?? '').toLowerCase()).first<{id: string; role: string}>();
  const refuse = async (why: string) => { await enqueue(db, 'application.status', {requestId, applicationId: 'refused-' + requestId, leadId, courseId, status: 'rejected', reason: why.slice(0, 300)}, now, env); };
  if (!staff) { await refuse('The school could not match the person who asked to a staff account.'); return; }
  try {
    const r = await createApplication(db, {id: staff.id, role: staff.role as any}, {leadId, courseId, audience: d.audience, note: d.note}, now);
    await publishApplication(db, r.id, 'submitted', requestId, now, env);
  } catch (e) {
    if (!(e instanceof Denied) || e.status >= 500) throw e;
    if (e.status === 409) {                                               // already open: tell the CRM the existing one
      const open = await db.prepare("SELECT id,status FROM applications WHERE lead_id=? AND course_id=? AND status IN ('submitted','approved') ORDER BY created DESC LIMIT 1").bind(leadId, courseId).first<{id: string; status: string}>();
      if (open) { await publishApplication(db, open.id, open.status, requestId, now, env); return; }
    }
    await refuse(e.message);
  }
}
/** Receives one signed message from the CRM. Same rules as the CRM side: signature, five minute window, each id once, a failure can be retried. */
export async function receive(db: Db, h: {id?: string | null; ts?: string | null; sig?: string | null}, body: string, now = Date.now(), env: Env = process.env) {
  verify(secretsFor(env.CRM_TO_SCHOOL_SECRET, env.CRM_TO_SCHOOL_SECRET_PREVIOUS), h, body, now);
  let msg: any; try { msg = JSON.parse(body); } catch { throw new Denied(400, 'Invalid message.'); }
  if (!msg || msg.v !== 1 || typeof msg.type !== 'string') throw new Denied(400, 'Invalid message.');
  const fresh = await db.prepare('INSERT INTO crm_link_seen(msg_id,type,received) VALUES(?,?,?) ON CONFLICT(msg_id) DO NOTHING').bind(h.id, msg.type, now).run();
  if (!fresh.meta.changes) return {ok: true, duplicate: true};
  try {
    if (msg.type === 'application.request') await handleApplicationRequest(db, msg.data, now, env);
    else throw new Denied(400, 'Unknown message type.');
  } catch (e) {
    await db.prepare('DELETE FROM crm_link_seen WHERE msg_id=?').bind(h.id).run();
    if (e instanceof Denied && e.status < 500) return {ok: true, dead: true, error: e.message};
    throw e;
  }
  return {ok: true};
}
export async function linkStatus(db: Db, now = Date.now()) {
  const o = (await db.prepare("SELECT count(*) FILTER (WHERE state='pending')::int AS pending, count(*) FILTER (WHERE state='dead')::int AS dead, min(created) FILTER (WHERE state='pending') AS oldest FROM crm_link_outbox").first<any>())!;
  return {enabled: linkEnabled(), pending: Number(o.pending), dead: Number(o.dead), oldestWaitingMs: o.oldest ? now - Number(o.oldest) : 0};
}
