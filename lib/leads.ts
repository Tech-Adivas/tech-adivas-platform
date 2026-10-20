import type {Db} from './db-types';
import {queueLeadEmails} from './enquiry';
import {consumeEmailToken} from './verify';
import {moment, check, email as emailRule, mobile, name as nameRule, paragraph, placeName} from './validate';
import {assertValid} from './invalid';
import {notify, recipientsWith} from './notifications';
import {Denied, audit, can, requirePermission, type Actor} from './rbac';
import {withVersion, checkVersion, LEAD_FIELDS} from './concurrency';

export const leadStatuses = ['new', 'contacted', 'qualified', 'demo_scheduled', 'demo_attended', 'admission_offered', 'enrolled', 'lost'] as const;
export const requestTypes = ['enquiry', 'fee_request', 'demo', 'counselling', 'callback', 'visit'] as const;
/** Preferred time for a call back; a preference only, never a booked slot. */
export const callbackWindows = ['morning', 'afternoon', 'evening', 'any'] as const;
export type LeadStatus = (typeof leadStatuses)[number];
export type Priority = 'hot' | 'warm' | 'normal';
const rankOf: Record<Priority, number> = {normal: 0, warm: 1, hot: 2};
/** Intent decides priority: an explicit ask for fees, a demo, counselling or a call is hot; a question about a programme, or a lead from a guidance tool, is warm. */
export function priorityFor(requestType: string, courseId: string | null, source: string): Priority {
  if (['fee_request', 'demo', 'counselling', 'callback', 'visit'].includes(requestType)) return 'hot';
  if (courseId || /career-guidance|skill-challenge/i.test(source)) return 'warm';
  return 'normal';
}
/** Hours within which a first response is expected, by priority. */
export const SLA_HOURS: Record<Priority, number> = {hot: 4, warm: 24, normal: 48};

const t = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
/** Indian mobile numbers: keep the last 10 digits (drops +91 / 0 prefixes), must start 6-9. Returns '' when invalid. */
export function normPhone(v: unknown): string {
  const d = String(v ?? '').replace(/\D/g, '');
  const n = d.length > 10 ? d.slice(-10) : d;
  return /^[6-9]\d{9}$/.test(n) && (d.length === 10 || d.length === 11 && d[0] === '0' || d.length === 12 && d.startsWith('91')) ? n : '';
}
const emailOk = (e: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e) && e.length <= 200;

export type LeadInput = {name?: unknown; phone?: unknown; email?: unknown; place?: unknown; organisation?: unknown; emailToken?: unknown; courseId?: unknown; requestType?: unknown; message?: unknown; consent?: unknown; contactPref?: unknown; source?: unknown; callbackWindow?: unknown; landing?: unknown};

/** Public lead capture. Needs consent; never reveals whether a duplicate existed; never returns fee data. */
export async function createLead(db: Db, input: LeadInput, opts: {emails?: boolean} = {}) {
  const verified = input.emailToken !== undefined && input.emailToken !== '';   // the verified form (after the Skill Challenge or Career Guidance) also needs school/college/organisation and place
  const optional = <T,>(v: unknown, rule: (x: unknown) => {ok: true; value: T} | {ok: false; error: string}, empty: T) => (v === undefined || v === null || (typeof v === 'string' && !v.trim()) ? ({ok: true as const, value: empty}) : rule(v));
  const v = assertValid(check({
    name: nameRule(input.name, 'Your name'), phone: mobile(input.phone), email: emailRule(input.email, {required: verified}),
    place: verified ? placeName(input.place, 'Place') : optional(input.place, x => placeName(x, 'Place'), ''),
    organisation: verified ? placeName(input.organisation, 'School, college or organisation', 150) : optional(input.organisation, x => placeName(x, 'School, college or organisation', 150), ''),
    message: optional(input.message, x => paragraph(x, 1, 1000, 'Message'), ''),
    ...(input.consent === true ? {} : {consent: {ok: false as const, error: 'Please agree to be contacted so we can respond to your request.'}}),
  }));
  const {name, email, phone} = v.values;
  const requestType = requestTypes.includes(input.requestType as any) ? (input.requestType as string) : 'enquiry';
  const contactPref = ['phone', 'whatsapp', 'email'].includes(input.contactPref as string) ? (input.contactPref as string) : 'phone';
  const courseId = t(input.courseId, 100) || null;
  if (courseId && !await db.prepare('SELECT id FROM courses WHERE id=?').bind(courseId).first()) throw new Denied(400, 'Unknown course.');
  const callbackWindow = callbackWindows.includes(input.callbackWindow as any) ? (input.callbackWindow as string) : '';
  const landing = typeof input.landing === 'string' && /^\/[\w\-/]{0,120}$/.test(input.landing) ? input.landing : '';   // a path on our own site only, never a full URL or query string
  const message = v.values.message, source = t(input.source, 100), place = v.values.place, organisation = v.values.organisation, now = Date.now();
  // A token proves this exact address was confirmed with an e-mailed code. Without one the lead is stored as not verified; a token that is wrong or old is refused so the person can verify again.
  let emailVerified = 0;
  if (verified) {
    if (!email || !await consumeEmailToken(db, email, input.emailToken, now)) throw new Denied(400, 'Your email verification has expired. Please verify your email again.');
    emailVerified = now;
  }

  const open = () => db.prepare("SELECT id,message FROM leads WHERE phone_norm=? AND COALESCE(interest_course_id,'')=? AND status NOT IN ('enrolled','lost')").bind(phone, courseId ?? '').first<any>();
  const touch = async (existing: any) => {
    const merged = (existing.message + (message ? '\n---\n' + message : '')).slice(0, 2000);
    const bumped = priorityFor(requestType, courseId, source);   // a repeat request can only raise the priority
    await db.prepare("UPDATE leads SET updated=?,message=?,request_type=CASE WHEN request_type='enquiry' THEN ? ELSE request_type END,priority=CASE WHEN ?>(CASE priority WHEN 'hot' THEN 2 WHEN 'warm' THEN 1 ELSE 0 END) THEN ? ELSE priority END,organisation=CASE WHEN organisation='' THEN ? ELSE organisation END,place=CASE WHEN place='' THEN ? ELSE place END,email_verified=CASE WHEN ?::bigint>0 AND email=? THEN ?::bigint ELSE email_verified END WHERE id=?").bind(now, merged, requestType, rankOf[bumped], bumped, organisation, place, emailVerified, email, emailVerified, existing.id).run();
  };
  const existing = await open();
  if (existing) { await touch(existing); return {ok: true}; }
  const leadId = crypto.randomUUID();
  try {
    await db.prepare('INSERT INTO leads(id,name,email,phone,phone_norm,place,interest_course_id,source,source_detail,status,request_type,contact_pref,message,consent_at,created,updated,priority,organisation,email_verified,callback_window,landing) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)')
      .bind(leadId, name, email, phone, phone, place, courseId, 'website', source, 'new', requestType, contactPref, message, now, now, now, priorityFor(requestType, courseId, source), organisation, emailVerified, callbackWindow, landing).run();
  } catch (e: any) {
    if (e?.code === '23505' || /duplicate key|lead_open_unique/i.test(String(e?.message))) { const again = await open(); if (again) await touch(again); return {ok: true}; }
    throw e;
  }
  const course = courseId ? await db.prepare('SELECT title FROM courses WHERE id=?').bind(courseId).first<{title: string}>() : null;
  if (opts.emails !== false) await queueLeadEmails(db, {id: leadId, name, email, phone, requestType, courseTitle: course?.title ?? '', message, contactPref}, now).catch(() => {});   // the lead is already saved; mail trouble must not undo it
  await routeLead(db, leadId, name, priorityFor(requestType, courseId, source), course?.title ?? '', now).catch(() => {});                                  // routing problems must never lose a lead
  return {ok: true};
}

/** The active counsellor with the fewest open leads (ties by name), or null when there is none. */
export async function pickCounsellor(db: Db): Promise<string | null> {
  const row = await db.prepare(`SELECT s.id FROM students s WHERE s.role='counsellor' AND s.active=1
    ORDER BY (SELECT count(*) FROM leads l WHERE l.owner_id=s.id AND l.status NOT IN ('enrolled','lost')), s.name, s.id LIMIT 1`).first<{id: string}>();
  return row?.id ?? null;
}
/** Assigns a new lead to the least-loaded counsellor and tells them; with no counsellor available, tells the administrators instead. */
export async function routeLead(db: Db, leadId: string, name: string, priority: Priority, courseTitle: string, now = Date.now()) {
  const owner = await pickCounsellor(db), what = `${priority === 'hot' ? 'Hot lead' : 'New lead'}: ${name}${courseTitle ? ' · ' + courseTitle : ''}`;
  if (owner) {
    await db.prepare('UPDATE leads SET owner_id=?,assigned_at=? WHERE id=? AND owner_id IS NULL').bind(owner, now, leadId).run();
    await notify(db, [owner], {kind: 'lead.assigned', title: what, body: `Respond within ${SLA_HOURS[priority]} hours.`, link: '/admin/leads', dedupeKey: `lead-assigned:${leadId}`}, now);
  } else {
    await notify(db, await recipientsWith(db, 'leads.assign'), {kind: 'lead.unassigned', title: what + ' (no counsellor available to assign)', link: '/admin/leads', dedupeKey: `lead-unassigned:${leadId}`}, now);
  }
}
/** Run on a schedule: reminds the owner (or the administrators) once when a new lead has waited past its response time, and when a follow-up falls due. */
export async function leadReminders(db: Db, now = Date.now()) {
  let late = 0, due = 0;
  const waiting = (await db.prepare("SELECT id,name,priority,owner_id,created FROM leads WHERE status='new' AND sla_notified=0").all<any>()).results;
  for (const l of waiting) {
    if (now - l.created < SLA_HOURS[l.priority as Priority] * 3600_000) continue;
    const who = l.owner_id ? [l.owner_id] : await recipientsWith(db, 'leads.assign');
    await notify(db, who, {kind: 'lead.sla', title: `No response yet: ${l.name} (${l.priority} lead, ${SLA_HOURS[l.priority as Priority]}-hour target passed)`, link: '/admin/leads', dedupeKey: `lead-sla:${l.id}`}, now);
    await db.prepare('UPDATE leads SET sla_notified=? WHERE id=?').bind(now, l.id).run(); late++;
  }
  const followUps = (await db.prepare("SELECT id,name,owner_id,next_follow_up FROM leads WHERE next_follow_up IS NOT NULL AND next_follow_up<=? AND status NOT IN ('enrolled','lost')").bind(now).all<any>()).results;
  for (const l of followUps) {
    const who = l.owner_id ? [l.owner_id] : await recipientsWith(db, 'leads.assign');
    due += await notify(db, who, {kind: 'lead.followup', title: `Follow-up due: ${l.name}`, link: '/admin/leads', dedupeKey: `lead-followup:${l.id}:${l.next_follow_up}`}, now);
  }
  return {late, due};
}

/** Admins see every lead; a counsellor sees only leads assigned to them. */
export async function listLeads(db: Db, actor: Actor | null) {
  if (!actor) throw new Denied(403, 'Sign in to continue.');
  const all = await can(db, actor, 'leads.read_all');
  if (all) return withVersion((await db.prepare(`SELECT id,name,email,phone,place,organisation,email_verified,phone_verified,interest_course_id,request_type,status,owner_id,next_follow_up,message,contact_pref,source_detail,priority,callback_window,landing,created,updated FROM leads ORDER BY CASE priority WHEN 'hot' THEN 0 WHEN 'warm' THEN 1 ELSE 2 END, updated DESC LIMIT 300`).all()).results as any[], LEAD_FIELDS);
  await requirePermission(db, actor, 'leads.read_assigned');
  return withVersion((await db.prepare(`SELECT id,name,email,phone,place,organisation,email_verified,phone_verified,interest_course_id,request_type,status,owner_id,next_follow_up,message,contact_pref,source_detail,priority,callback_window,landing,created,updated FROM leads WHERE owner_id=? ORDER BY CASE priority WHEN 'hot' THEN 0 WHEN 'warm' THEN 1 ELSE 2 END, updated DESC LIMIT 300`).bind(actor.id).all()).results as any[], LEAD_FIELDS);
}

export async function updateLead(db: Db, actor: Actor | null, id: string, patch: {status?: unknown; nextFollowUp?: unknown; base?: unknown}) {
  await requirePermission(db, actor, 'leads.write');
  const lead = await db.prepare('SELECT id,owner_id,status,next_follow_up,priority FROM leads WHERE id=?').bind(id).first<any>();
  const mayAll = await can(db, actor, 'leads.read_all');
  if (!lead || (!mayAll && lead.owner_id !== actor!.id)) throw new Denied(404, 'Lead not found.');
  checkVersion(patch.base, lead, LEAD_FIELDS, 'This lead');
  const status = patch.status === undefined ? lead.status : String(patch.status);
  if (!leadStatuses.includes(status as LeadStatus)) throw new Denied(400, 'Unknown status.');
  if (status === 'enrolled' && !await can(db, actor, 'leads.assign')) throw new Denied(403, 'Only an administrator can mark a lead as enrolled.');
  // Leaving the key out keeps the stored follow-up; null clears it; anything else must be a real date and time.
  let due: number | null = lead.next_follow_up === undefined ? null : lead.next_follow_up;
  if (patch.nextFollowUp !== undefined) {
    if (patch.nextFollowUp === null || patch.nextFollowUp === '') due = null;
    else { const m = moment(patch.nextFollowUp, 'The follow-up time', {required: true}); if (!m.ok) throw new Denied(400, m.error); due = m.value; }
  }
  await db.prepare('UPDATE leads SET status=?,next_follow_up=?,updated=? WHERE id=?').bind(status, due, Date.now(), id).run();
  await audit(db, actor!, 'lead-update', id + ':' + status);
  return {ok: true};
}

export async function assignLead(db: Db, actor: Actor | null, id: string, counsellorId: string) {
  await requirePermission(db, actor, 'leads.assign');
  const c = await db.prepare("SELECT id FROM students WHERE id=? AND role='counsellor' AND active=1").bind(counsellorId).first();
  if (!c) throw new Denied(400, 'Choose an active counsellor.');
  const before = await db.prepare('SELECT owner_id FROM leads WHERE id=?').bind(id).first<{owner_id: string | null}>();
  const r = await db.prepare('UPDATE leads SET owner_id=?,updated=? WHERE id=?').bind(counsellorId, Date.now(), id).run();
  if (!r.meta.changes) throw new Denied(404, 'Lead not found.');
  await audit(db, actor!, 'lead-assign', id + ':' + counsellorId, {owner: {from: before?.owner_id ?? null, to: counsellorId}});
  return {ok: true};
}

/** Active counsellors, for assigning leads. */
export async function listCounsellors(db: Db, actor: Actor | null) {
  await requirePermission(db, actor, 'leads.assign');
  return (await db.prepare("SELECT id,name FROM students WHERE role='counsellor' AND active=1 ORDER BY name").all()).results;
}

// ---- Counselling notes: the running record of what was said and agreed with a prospect. ----------------------------------------
async function leadIfAllowed(db: Db, actor: Actor | null, id: string) {
  await requirePermission(db, actor, 'leads.write');
  const lead = await db.prepare('SELECT id,owner_id FROM leads WHERE id=?').bind(id).first<{id: string; owner_id: string | null}>();
  if (!lead || (!await can(db, actor, 'leads.read_all') && lead.owner_id !== actor!.id)) throw new Denied(404, 'Lead not found.');
  return lead;
}

export async function addLeadNote(db: Db, actor: Actor | null, id: string, note: unknown) {
  await leadIfAllowed(db, actor, id);
  const n = paragraph(note, 3, 1000, 'The note');
  if (!n.ok) throw new Denied(400, n.error);
  const now = Date.now();
  await db.batch([
    db.prepare('INSERT INTO lead_followups(id,lead_id,staff_id,note,created) VALUES(?,?,?,?,?)').bind(crypto.randomUUID(), id, actor!.id, n.value, now),
    db.prepare('UPDATE leads SET updated=? WHERE id=?').bind(now, id),
  ]);
  await audit(db, actor!, 'lead-note', id);
  return {ok: true};
}

export async function leadNotes(db: Db, actor: Actor | null, id: string) {
  await leadIfAllowed(db, actor, id);
  return (await db.prepare('SELECT f.id,f.note,f.created,s.name AS by FROM lead_followups f JOIN students s ON s.id=f.staff_id WHERE f.lead_id=? ORDER BY f.created DESC LIMIT 50').bind(id).all()).results;
}
