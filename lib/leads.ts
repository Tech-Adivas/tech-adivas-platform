import type {Db} from './db-types';
import {Denied, audit, can, requirePermission, type Actor} from './rbac';

export const leadStatuses = ['new', 'contacted', 'qualified', 'demo_scheduled', 'demo_attended', 'admission_offered', 'enrolled', 'lost'] as const;
export const requestTypes = ['enquiry', 'fee_request', 'demo', 'counselling', 'callback'] as const;
export type LeadStatus = (typeof leadStatuses)[number];

const t = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
/** Indian mobile numbers: keep the last 10 digits (drops +91 / 0 prefixes), must start 6-9. Returns '' when invalid. */
export function normPhone(v: unknown): string {
  const d = String(v ?? '').replace(/\D/g, '');
  const n = d.length > 10 ? d.slice(-10) : d;
  return /^[6-9]\d{9}$/.test(n) && (d.length === 10 || d.length === 11 && d[0] === '0' || d.length === 12 && d.startsWith('91')) ? n : '';
}
const emailOk = (e: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e) && e.length <= 200;

export type LeadInput = {name?: unknown; phone?: unknown; email?: unknown; place?: unknown; courseId?: unknown; requestType?: unknown; message?: unknown; consent?: unknown; contactPref?: unknown; source?: unknown};

/** Public lead capture. Needs consent; never reveals whether a duplicate existed; never returns fee data. */
export async function createLead(db: Db, input: LeadInput) {
  const name = t(input.name, 100), email = t(input.email, 200).toLowerCase(), phone = normPhone(input.phone);
  if (name.length < 2) throw new Denied(400, 'Please enter your name.');
  if (!phone) throw new Denied(400, 'Enter a valid 10-digit mobile number.');
  if (email && !emailOk(email)) throw new Denied(400, 'Enter a valid email address or leave it blank.');
  if (input.consent !== true) throw new Denied(400, 'Please agree to be contacted so we can respond to your request.');
  const requestType = requestTypes.includes(input.requestType as any) ? (input.requestType as string) : 'enquiry';
  const contactPref = ['phone', 'whatsapp', 'email'].includes(input.contactPref as string) ? (input.contactPref as string) : 'phone';
  const courseId = t(input.courseId, 100) || null;
  if (courseId && !await db.prepare('SELECT id FROM courses WHERE id=?').bind(courseId).first()) throw new Denied(400, 'Unknown course.');
  const message = t(input.message, 1000), source = t(input.source, 100), place = t(input.place, 100), now = Date.now();

  const open = () => db.prepare("SELECT id,message FROM leads WHERE phone_norm=? AND COALESCE(interest_course_id,'')=? AND status NOT IN ('enrolled','lost')").bind(phone, courseId ?? '').first<any>();
  const touch = async (existing: any) => {
    const merged = (existing.message + (message ? '\n---\n' + message : '')).slice(0, 2000);
    await db.prepare("UPDATE leads SET updated=?,message=?,request_type=CASE WHEN request_type='enquiry' THEN ? ELSE request_type END WHERE id=?").bind(now, merged, requestType, existing.id).run();
  };
  const existing = await open();
  if (existing) { await touch(existing); return {ok: true}; }
  try {
    await db.prepare('INSERT INTO leads(id,name,email,phone,phone_norm,place,interest_course_id,source,source_detail,status,request_type,contact_pref,message,consent_at,created,updated) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)')
      .bind(crypto.randomUUID(), name, email, phone, phone, place, courseId, 'website', source, 'new', requestType, contactPref, message, now, now, now).run();
  } catch (e: any) {
    if (e?.code === '23505' || /duplicate key|lead_open_unique/i.test(String(e?.message))) { const again = await open(); if (again) await touch(again); return {ok: true}; }
    throw e;
  }
  return {ok: true};
}

/** Admins see every lead; a counsellor sees only leads assigned to them. */
export async function listLeads(db: Db, actor: Actor | null) {
  if (!actor) throw new Denied(403, 'Sign in to continue.');
  const all = await can(db, actor, 'leads.read_all');
  if (all) return (await db.prepare('SELECT id,name,email,phone,place,interest_course_id,request_type,status,owner_id,next_follow_up,message,contact_pref,source_detail,created,updated FROM leads ORDER BY updated DESC LIMIT 300').all()).results;
  await requirePermission(db, actor, 'leads.read_assigned');
  return (await db.prepare('SELECT id,name,email,phone,place,interest_course_id,request_type,status,owner_id,next_follow_up,message,contact_pref,source_detail,created,updated FROM leads WHERE owner_id=? ORDER BY updated DESC LIMIT 300').bind(actor.id).all()).results;
}

export async function updateLead(db: Db, actor: Actor | null, id: string, patch: {status?: unknown; nextFollowUp?: unknown}) {
  await requirePermission(db, actor, 'leads.write');
  const lead = await db.prepare('SELECT id,owner_id,status FROM leads WHERE id=?').bind(id).first<any>();
  const mayAll = await can(db, actor, 'leads.read_all');
  if (!lead || (!mayAll && lead.owner_id !== actor!.id)) throw new Denied(404, 'Lead not found.');
  const status = patch.status === undefined ? lead.status : String(patch.status);
  if (!leadStatuses.includes(status as LeadStatus)) throw new Denied(400, 'Unknown status.');
  if (status === 'enrolled' && !await can(db, actor, 'leads.assign')) throw new Denied(403, 'Only an administrator can mark a lead as enrolled.');
  const due = patch.nextFollowUp === undefined || patch.nextFollowUp === null ? null : Number(patch.nextFollowUp);
  if (due !== null && (!Number.isFinite(due) || due < 0)) throw new Denied(400, 'Invalid follow-up time.');
  await db.prepare('UPDATE leads SET status=?,next_follow_up=?,updated=? WHERE id=?').bind(status, due, Date.now(), id).run();
  await audit(db, actor!, 'lead-update', id + ':' + status);
  return {ok: true};
}

export async function assignLead(db: Db, actor: Actor | null, id: string, counsellorId: string) {
  await requirePermission(db, actor, 'leads.assign');
  const c = await db.prepare("SELECT id FROM students WHERE id=? AND role='counsellor' AND active=1").bind(counsellorId).first();
  if (!c) throw new Denied(400, 'Choose an active counsellor.');
  const r = await db.prepare('UPDATE leads SET owner_id=?,updated=? WHERE id=?').bind(counsellorId, Date.now(), id).run();
  if (!r.meta.changes) throw new Denied(404, 'Lead not found.');
  await audit(db, actor!, 'lead-assign', id + ':' + counsellorId);
  return {ok: true};
}

/** Active counsellors, for assigning leads. */
export async function listCounsellors(db: Db, actor: Actor | null) {
  await requirePermission(db, actor, 'leads.assign');
  return (await db.prepare("SELECT id,name FROM students WHERE role='counsellor' AND active=1 ORDER BY name").all()).results;
}
