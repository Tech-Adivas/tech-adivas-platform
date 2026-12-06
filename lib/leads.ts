import type {Db} from '@tech-adivas-tass/platform-kit/lib/db-types';
import {queueLeadEmails} from './enquiry';
import {consumeEmailToken} from './verify';
import {moment, check, email as emailRule, mobile, name as nameRule, paragraph, placeName} from '@tech-adivas-tass/platform-kit/lib/validate';
import {assertValid} from '@tech-adivas-tass/platform-kit/lib/invalid';
import {notify, recipientsWith} from './notifications';
import {Denied, audit, can, requirePermission, type Actor} from '@tech-adivas-tass/platform-kit/lib/rbac';
import {withVersion, checkVersion, LEAD_FIELDS} from '@tech-adivas-tass/platform-kit/lib/concurrency';
import {isTcpsCourse, siteOfSurface, type SiteName} from './sites';
import {consentVersionFor} from './consent';
import {isPublicCourse} from './taxonomy';
import {syncLeadsToCentre} from './crm';
import {publishLeads} from './crm-link';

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
/** Allowed status moves. 'enrolled' and 'lost' are terminal: only an administrator (leads.assign) may re-open them, and must give a reason. */
export const leadTransitions: Record<LeadStatus, LeadStatus[]> = {
  new: ['contacted', 'qualified', 'demo_scheduled', 'lost'],
  contacted: ['qualified', 'demo_scheduled', 'lost'],
  qualified: ['contacted', 'demo_scheduled', 'admission_offered', 'lost'],
  demo_scheduled: ['qualified', 'demo_attended', 'lost'],
  demo_attended: ['qualified', 'admission_offered', 'lost'],
  admission_offered: ['demo_attended', 'enrolled', 'lost'],
  enrolled: ['contacted', 'qualified', 'demo_scheduled', 'demo_attended', 'admission_offered'],
  lost: ['contacted', 'qualified', 'demo_scheduled', 'demo_attended', 'admission_offered'],
};
export const lostReasons = ['price', 'timing', 'chose_competitor', 'no_response', 'not_eligible', 'other'] as const;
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
export async function createLead(db: Db, input: LeadInput, opts: {emails?: boolean; site?: SiteName | null} = {}) {
  const site = opts.site === undefined ? siteOfSurface() : opts.site;   // decided by the server's surface, never by the request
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
  // A site only takes enquiries about its own courses: the school site the public school courses, TCPS the TCPS courses (no course at all is fine).
  if (courseId && ((site === 'tcps' && !isTcpsCourse(courseId)) || (site === 'school' && !isPublicCourse(courseId)))) throw new Denied(400, 'Unknown course.');
  const callbackWindow = callbackWindows.includes(input.callbackWindow as any) ? (input.callbackWindow as string) : '';
  const landing = typeof input.landing === 'string' && /^\/[\w\-/]{0,120}$/.test(input.landing) ? input.landing : '';   // a path on our own site only, never a full URL or query string
  const message = v.values.message, source = t(input.source, 100), place = v.values.place, organisation = v.values.organisation, now = Date.now();
  // A token proves this exact address was confirmed with an e-mailed code. Without one the lead is stored as not verified; a token that is wrong or old is refused so the person can verify again.
  let emailVerified = 0;
  if (verified) {
    if (!email || !await consumeEmailToken(db, email, input.emailToken, now)) throw new Denied(400, 'Your email verification has expired. Please verify your email again.');
    emailVerified = now;
  }

  const consentSite = site ?? (courseId && isTcpsCourse(courseId) ? 'tcps' : 'school');   // the surface whose notice the person agreed to
  const open = () => db.prepare("SELECT id,message FROM leads WHERE phone_norm=? AND COALESCE(interest_course_id,'')=? AND status NOT IN ('enrolled','lost')").bind(phone, courseId ?? '').first<any>();
  const touch = async (existing: any) => {
    const merged = (existing.message + (message ? '\n---\n' + message : '')).slice(0, 2000);
    const bumped = priorityFor(requestType, courseId, source);   // a repeat request can only raise the priority
    await db.prepare("UPDATE leads SET updated=?,message=?,request_type=CASE WHEN request_type='enquiry' THEN ? ELSE request_type END,priority=CASE WHEN ?>(CASE priority WHEN 'hot' THEN 2 WHEN 'warm' THEN 1 ELSE 0 END) THEN ? ELSE priority END,organisation=CASE WHEN organisation='' THEN ? ELSE organisation END,place=CASE WHEN place='' THEN ? ELSE place END,email_verified=CASE WHEN ?::bigint>0 AND email=? THEN ?::bigint ELSE email_verified END WHERE id=?").bind(now, merged, requestType, rankOf[bumped], bumped, organisation, place, emailVerified, email, emailVerified, existing.id).run();
  };
  const existing = await open();
  if (existing) { await touch(existing); if (site !== 'tcps') { await syncLeadsToCentre(db, Date.now(), {leadId: existing.id}).catch(() => {}); await publishLeads(db, {leadId: existing.id}).catch(() => {}); } return {ok: true}; }
  const leadId = crypto.randomUUID();
  try {
    await db.prepare('INSERT INTO leads(id,name,email,phone,phone_norm,place,interest_course_id,source,source_detail,status,request_type,contact_pref,message,consent_at,created,updated,priority,organisation,email_verified,callback_window,landing,site,consent_site,consent_version) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)')
      .bind(leadId, name, email, phone, phone, place, courseId, 'website', source, 'new', requestType, contactPref, message, now, now, now, priorityFor(requestType, courseId, source), organisation, emailVerified, callbackWindow, landing, site, consentSite, consentVersionFor(consentSite)).run();
  } catch (e: any) {
    if (e?.code === '23505' || /duplicate key|lead_open_unique/i.test(String(e?.message))) { const again = await open(); if (again) await touch(again); return {ok: true}; }
    throw e;
  }
  const course = courseId ? await db.prepare('SELECT title FROM courses WHERE id=?').bind(courseId).first<{title: string}>() : null;
  if (opts.emails !== false) await queueLeadEmails(db, {id: leadId, name, email, phone, requestType, courseTitle: course?.title ?? '', message, contactPref, site: site ?? (courseId && isTcpsCourse(courseId) ? 'tcps' : undefined)}, now).catch(() => {});   // the lead is already saved; mail trouble must not undo it
  // The TCPS service runs as a restricted database role that cannot read staff or learner accounts (gcp/scripts/grant-tcps-role.mjs), so it never routes:
  // its leads are routed by routeTcpsLeads() in the scheduled job (leadReminders), which runs with the full application role.
  if (site !== 'tcps') {
    await routeLead(db, leadId, name, priorityFor(requestType, courseId, source), course?.title ?? '', now).catch(() => {});                                  // routing problems must never lose a lead
    await syncLeadsToCentre(db, now, {leadId}).catch(() => {});
    await publishLeads(db, {leadId, now}).catch(() => {});                                                                                                       // and to the independent CRM when the link is switched on                                                                                                  // one system: the enquiry shows in the Follow-up centre at once (the hourly job covers anything missed)
  }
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
/** Routes TCPS leads that the TCPS service left unassigned (it has no access to staff accounts). Run by the scheduled job; idempotent (owner_id IS NULL, notification dedupe keys). */
export async function routeTcpsLeads(db: Db, now = Date.now()) {
  const rows = (await db.prepare("SELECT l.id,l.name,l.priority,c.title FROM leads l LEFT JOIN courses c ON c.id=l.interest_course_id WHERE l.site='tcps' AND l.owner_id IS NULL AND l.status='new' AND l.created>? ORDER BY l.created LIMIT 50").bind(now - 7 * 86_400_000).all<any>()).results;
  for (const r of rows) await routeLead(db, r.id, r.name, r.priority as Priority, r.title ?? '', now).catch(() => {});
  return rows.length;
}
/** The response clock starts when the lead was created or last assigned, whichever is later. */
export const slaStart = (l: {created: unknown; assigned_at?: unknown}) => Math.max(Number(l.created), Number(l.assigned_at ?? 0));
/** Run on a schedule: reminds the owner when a new lead has waited past its response time (and escalates once to administrators), and nags daily about overdue follow-ups until they are done. */
export async function leadReminders(db: Db, now = Date.now()) {
  let late = 0, due = 0;
  await routeTcpsLeads(db, now).catch(() => {});
  const waiting = (await db.prepare("SELECT id,name,priority,owner_id,created,assigned_at,sla_notified,sla_escalated FROM leads WHERE status='new' AND (sla_notified=0 OR sla_escalated=0)").all<any>()).results;
  for (const l of waiting) {
    const hours = SLA_HOURS[l.priority as Priority];
    if (now - slaStart(l) < hours * 3600_000) continue;
    const title = `No response yet: ${l.name} (${l.priority} lead, ${hours}-hour target passed)`;
    if (Number(l.sla_notified) === 0) {
      const who = l.owner_id ? [l.owner_id] : await recipientsWith(db, 'leads.assign');
      await notify(db, who, {kind: 'lead.sla', title, link: '/admin/leads', dedupeKey: `lead-sla:${l.id}:${l.owner_id ?? 'none'}`}, now);
      await db.prepare('UPDATE leads SET sla_notified=? WHERE id=?').bind(now, l.id).run(); late++;
    }
    if (Number(l.sla_escalated) === 0) {
      await notify(db, await recipientsWith(db, 'leads.assign', {exclude: l.owner_id ? [l.owner_id] : []}), {kind: 'lead.sla_escalated', title: 'Escalation: ' + title, link: '/admin/leads', dedupeKey: `lead-sla-escalated:${l.id}:${l.owner_id ?? 'none'}`}, now);
      await db.prepare('UPDATE leads SET sla_escalated=? WHERE id=?').bind(now, l.id).run();
    }
  }
  // Overdue follow-ups repeat at most once a day (IST-independent 24h window) until the follow-up is cleared or moved.
  const followUps = (await db.prepare("SELECT id,name,owner_id,next_follow_up FROM leads WHERE next_follow_up IS NOT NULL AND next_follow_up<=? AND status NOT IN ('enrolled','lost') AND followup_notified<=?").bind(now, now - 86_400_000).all<any>()).results;
  for (const l of followUps) {
    const who = l.owner_id ? [l.owner_id] : await recipientsWith(db, 'leads.assign');
    due += await notify(db, who, {kind: 'lead.followup', title: `Follow-up due: ${l.name}`, link: '/admin/leads', dedupeKey: `lead-followup:${l.id}:${l.next_follow_up}:${Math.floor(now / 86_400_000)}`}, now);
    await db.prepare('UPDATE leads SET followup_notified=? WHERE id=?').bind(now, l.id).run();
  }
  return {late, due};
}

export const LEAD_PAGE = 300;
const LEAD_COLS = 'id,name,email,phone,place,organisation,email_verified,phone_verified,interest_course_id,request_type,status,owner_id,next_follow_up,message,contact_pref,source_detail,priority,callback_window,landing,site,consent_site,consent_version,created,updated,assigned_at,first_contacted_at,lost_reason,lost_detail,won_course_id';
/** Admins see every lead; a counsellor sees only leads assigned to them. One page (300) at a time; `hasMore` tells the screen to offer the next. */
export async function listLeadsPage(db: Db, actor: Actor | null, offset = 0) {
  if (!actor) throw new Denied(403, 'Sign in to continue.');
  const all = await can(db, actor, 'leads.read_all');
  if (!all) await requirePermission(db, actor, 'leads.read_assigned');
  const off = Number.isInteger(offset) && offset > 0 ? Math.min(offset, 100_000) : 0;
  const rows = (await db.prepare(`SELECT ${LEAD_COLS} FROM leads ${all ? '' : 'WHERE owner_id=?'} ORDER BY CASE priority WHEN 'hot' THEN 0 WHEN 'warm' THEN 1 ELSE 2 END, updated DESC, id LIMIT ? OFFSET ?`).bind(...(all ? [] : [actor.id]), LEAD_PAGE + 1, off).all()).results as any[];
  return {leads: withVersion(rows.slice(0, LEAD_PAGE), LEAD_FIELDS), hasMore: rows.length > LEAD_PAGE, nextOffset: off + LEAD_PAGE};
}
export async function listLeads(db: Db, actor: Actor | null, offset = 0) { return (await listLeadsPage(db, actor, offset)).leads; }

export async function updateLead(db: Db, actor: Actor | null, id: string, patch: {status?: unknown; nextFollowUp?: unknown; base?: unknown; reason?: unknown; lostReason?: unknown; lostDetail?: unknown; wonCourseId?: unknown}) {
  await requirePermission(db, actor, 'leads.write');
  const lead = await db.prepare('SELECT id,owner_id,status,next_follow_up,priority,first_contacted_at FROM leads WHERE id=?').bind(id).first<any>();
  const mayAll = await can(db, actor, 'leads.read_all');
  if (!lead || (!mayAll && lead.owner_id !== actor!.id)) throw new Denied(404, 'Lead not found.');
  checkVersion(patch.base, lead, LEAD_FIELDS, 'This lead');
  const status = patch.status === undefined ? lead.status : String(patch.status);
  if (!leadStatuses.includes(status as LeadStatus)) throw new Denied(400, 'Unknown status.');
  const isAdmin = await can(db, actor, 'leads.assign');
  if (status === 'enrolled' && !isAdmin) throw new Denied(403, 'Only an administrator can mark a lead as enrolled.');
  const moved = status !== lead.status;
  let reopenNote = '';
  if (moved) {
    if (!(leadTransitions[lead.status as LeadStatus] ?? []).includes(status as LeadStatus)) throw new Denied(409, `A lead that is "${lead.status}" cannot move to "${status}". Allowed next steps: ${(leadTransitions[lead.status as LeadStatus] ?? []).join(', ') || 'none'}.`);
    if (lead.status === 'enrolled' || lead.status === 'lost') {
      if (!isAdmin) throw new Denied(403, `Only an administrator can re-open a lead that is ${lead.status}.`);
      reopenNote = typeof patch.reason === 'string' ? patch.reason.trim().slice(0, 300) : '';
      if (reopenNote.length < 10) throw new Denied(400, 'Give a reason (at least 10 characters) for re-opening this lead.');
    }
  }
  let lostReason = '', lostDetail = '', won: string | null = null;
  if (moved && status === 'lost') {
    lostReason = String(patch.lostReason ?? '');
    if (!(lostReasons as readonly string[]).includes(lostReason)) throw new Denied(400, 'Choose why this lead was lost.');
    lostDetail = typeof patch.lostDetail === 'string' ? patch.lostDetail.trim().slice(0, 300) : '';
    if (lostReason === 'other' && lostDetail.length < 3) throw new Denied(400, 'Say briefly why this lead was lost.');
  }
  if (moved && status === 'enrolled' && typeof patch.wonCourseId === 'string' && patch.wonCourseId.trim()) {
    won = patch.wonCourseId.trim().slice(0, 100);
    if (!await db.prepare('SELECT id FROM courses WHERE id=?').bind(won).first()) throw new Denied(400, 'Unknown course.');
  }
  // Leaving the key out keeps the stored follow-up; null clears it; anything else must be a real date and time.
  let due: number | null = lead.next_follow_up === undefined ? null : lead.next_follow_up;
  if (patch.nextFollowUp !== undefined) {
    if (patch.nextFollowUp === null || patch.nextFollowUp === '') due = null;
    else { const m = moment(patch.nextFollowUp, 'The follow-up time', {required: true}); if (!m.ok) throw new Denied(400, m.error); due = m.value; }
  }
  const now = Date.now();
  const first = lead.first_contacted_at == null && moved && lead.status === 'new' ? now : null;
  const r = await db.prepare(`UPDATE leads SET status=?,next_follow_up=?,updated=?,first_contacted_at=COALESCE(first_contacted_at,?::bigint),
      lost_reason=CASE WHEN ?='lost' AND ?::boolean THEN ? WHEN ?::boolean AND ?<>'lost' THEN '' ELSE lost_reason END,
      lost_detail=CASE WHEN ?='lost' AND ?::boolean THEN ? WHEN ?::boolean AND ?<>'lost' THEN '' ELSE lost_detail END,
      won_course_id=CASE WHEN ?='enrolled' AND ?::boolean THEN ?::text WHEN ?::boolean AND ?<>'enrolled' THEN NULL ELSE won_course_id END,
      followup_notified=CASE WHEN next_follow_up IS DISTINCT FROM ?::bigint THEN 0 ELSE followup_notified END
      WHERE id=? AND status=?`)
    .bind(status, due, now, first, status, moved, lostReason, moved, status, status, moved, lostDetail, moved, status, status, moved, won, moved, status, due, id, lead.status).run();
  if (!r.meta.changes) throw new Denied(409, 'This lead was just changed by someone else. Reload and try again.');
  await audit(db, actor!, 'lead-update', id + ':' + status, {from: lead.status, to: status, ...(reopenNote ? {reopenReason: reopenNote} : {}), ...(lostReason ? {lostReason} : {})});
  return {ok: true};
}

export async function assignLead(db: Db, actor: Actor | null, id: string, counsellorId: string) {
  await requirePermission(db, actor, 'leads.assign');
  const c = await db.prepare("SELECT id FROM students WHERE id=? AND role='counsellor' AND active=1").bind(counsellorId).first();
  if (!c) throw new Denied(400, 'Choose an active counsellor.');
  const before = await db.prepare('SELECT owner_id FROM leads WHERE id=?').bind(id).first<{owner_id: string | null}>();
  const now = Date.now();
  // Reassignment restarts the response clock: the SLA runs from assignment, and both reminders may fire again for the new owner.
  const r = await db.prepare('UPDATE leads SET owner_id=?,updated=?,assigned_at=?,sla_notified=0,sla_escalated=0 WHERE id=?').bind(counsellorId, now, now, id).run();
  if (!r.meta.changes) throw new Denied(404, 'Lead not found.');
  if (before?.owner_id !== counsellorId) {
    const l = await db.prepare('SELECT name,priority,status FROM leads WHERE id=?').bind(id).first<any>();
    await notify(db, [counsellorId], {kind: 'lead.assigned', title: `Lead assigned to you: ${l?.name ?? ''}`, body: l?.status === 'new' ? `Respond within ${SLA_HOURS[(l?.priority ?? 'normal') as Priority]} hours.` : undefined, link: '/admin/leads', dedupeKey: `lead-reassigned:${id}:${counsellorId}:${now}`}, now);
  }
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
    db.prepare('UPDATE leads SET updated=?,first_contacted_at=COALESCE(first_contacted_at,?::bigint) WHERE id=?').bind(now, now, id),
  ]);
  await audit(db, actor!, 'lead-note', id);
  return {ok: true};
}

export async function leadNotes(db: Db, actor: Actor | null, id: string) {
  await leadIfAllowed(db, actor, id);
  return (await db.prepare('SELECT f.id,f.note,f.created,s.name AS by FROM lead_followups f JOIN students s ON s.id=f.staff_id WHERE f.lead_id=? ORDER BY f.created DESC LIMIT 50').bind(id).all()).results;
}
