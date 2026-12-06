import {followupMoved} from './cutover';
import type {Db} from '@tech-adivas-tass/platform-kit/lib/db-types';
import {Denied, audit, type Actor} from '@tech-adivas-tass/platform-kit/lib/rbac';
import {notify} from './notifications';
import {
  STAGES, SOURCES, SLA_HOURS, PRIORITIES, cleanPhone, cleanTags, cleanCustom, emailOk, scope, needWrite, load, shape, t, activeStaff, moveStage, scheduleFollowup, updateEnquiry, type Track,
} from './followup-centre';

/**
 * The CRM layer of the Follow-up centre: one system for enquiries.
 *  - syncLeadsToCentre: every website lead appears in the centre (and a repeat submission on the form shows up as a new note), so there is one record and one history per person.
 *  - Custom fields (administrator-defined), saved views, bulk actions on a selection, duplicate detection and merge.
 *  - Bulk import in the style of a CRM: add, update or both; duplicate check by phone, email or either; saved mappings; defaults; owner assignment; preview; error list; history; undo.
 * No fee or price appears anywhere.
 */
const H = 36e5, DAY = 86_400_000;
const isTrack = (v: unknown): v is Track => v === 'school' || v === 'business';
const uid = () => crypto.randomUUID();

// ---- Website leads -> the centre ----------------------------------------------------------------------------------------------
const STAGE_OF: Record<string, string> = {new: 'new', contacted: 'contacted', qualified: 'qualified', demo_scheduled: 'demo_booked', demo_attended: 'demo_done', admission_offered: 'applied', enrolled: 'admitted', lost: 'lost'};
const LOST_OF: Record<string, string> = {price: 'budget_not_available', chose_competitor: 'chose_other', timing: 'timing', no_response: 'no_response', not_eligible: 'not_eligible', other: 'other'};

/** Copies website leads that are not in the centre yet and records repeat submissions. Safe to run again and again (hourly, on each new lead, and from the admin button). */
export async function syncLeadsToCentre(db: Db, now = Date.now(), o: {leadId?: string} = {}) {
  if (followupMoved()) return {added: 0, linked: 0, repeats: 0};   // new website leads go to the CRM through the link, not into this old centre
  const where = o.leadId ? 'AND l.id=?' : '';
  const fresh = (await db.prepare(`SELECT l.id,l.name,l.email,l.phone,l.source,l.source_detail,l.message,l.status,l.owner_id,l.next_follow_up,l.created,l.priority,l.organisation,l.consent_at,l.landing,l.site,l.contact_pref,l.request_type,
      l.first_contacted_at,l.lost_reason,c.title AS course FROM leads l LEFT JOIN courses c ON c.id=l.interest_course_id
    WHERE NOT EXISTS (SELECT 1 FROM fc_enquiries e WHERE e.lead_id=l.id) ${where} ORDER BY l.created LIMIT 500`).bind(...(o.leadId ? [o.leadId] : [])).all()).results as any[];
  let added = 0, linked = 0;
  for (const l of fresh) {
    const phone = cleanPhone(l.phone), email = String(l.email || '').toLowerCase(), stage = STAGE_OF[l.status] ?? 'new', st = STAGES.school.find(x => x.id === stage)!;
    const outcome = st.kind === 'won' ? 'won' : st.kind === 'lost' ? 'lost' : '', priority = (PRIORITIES as readonly string[]).includes(l.priority) ? l.priority as 'hot' : 'normal';
    const msg = String(l.message || '').slice(0, 2000);
    // A person typed in by hand earlier: link the lead to that record instead of creating a second one.
    const same = phone || email ? await db.prepare("SELECT id FROM fc_enquiries WHERE merged_into IS NULL AND track='school' AND lead_id IS NULL AND ((?<>'' AND phone=?) OR (?<>'' AND email=?)) ORDER BY (outcome='') DESC, updated DESC LIMIT 1").bind(phone, phone, email, email).first<{id: string}>() : null;
    if (same) {
      await db.prepare('UPDATE fc_enquiries SET lead_id=?,lead_msg_len=?,consent_at=COALESCE(consent_at,?::bigint),updated=? WHERE id=?').bind(l.id, msg.length, l.consent_at ?? null, now, same.id).run();
      await db.prepare('INSERT INTO fc_notes(id,enquiry_id,staff_id,kind,note,created) VALUES(?,?,?,?,?,?)').bind(uid(), same.id, null, 'form', `Website enquiry form linked to this record${msg ? ': ' + msg.slice(0, 500) : ''}`, now).run();
      linked++; continue;
    }
    const due = outcome ? null : (l.next_follow_up !== null && l.next_follow_up !== undefined ? Number(l.next_follow_up) : Number(l.created) + SLA_HOURS[priority] * H);
    const action = outcome ? '' : l.status === 'new' ? 'Reply to website enquiry' : 'Follow up', id = uid();
    const detail = [l.site === 'tcps' ? 'TCPS website' : 'School website', l.landing, l.source_detail].filter(Boolean).join(' · ');
    await db.prepare(`INSERT INTO fc_enquiries(id,track,name,organisation,phone,email,source,source_detail,interest,requirement,stage,owner_id,next_action,next_action_due,last_contact_at,outcome,outcome_reason,outcome_at,priority,consent_at,lead_id,lead_msg_len,created,updated)
      VALUES(?,'school',?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`).bind(id, l.name, l.organisation || '', phone, email, /whats/i.test(String(l.source)) ? 'whatsapp' : 'website', detail.slice(0, 200), String(l.course || '').slice(0, 200), msg, stage, l.owner_id ?? null, action, due,
      l.first_contacted_at ?? null, outcome, outcome === 'lost' ? (LOST_OF[l.lost_reason] ?? 'other') : '', outcome ? now : null, priority, l.consent_at ?? null, l.id, msg.length, Number(l.created), now).run();
    if (!outcome) await db.prepare('INSERT INTO fc_followups(id,enquiry_id,kind,note,due,assignee_id,created) VALUES(?,?,?,?,?,?,?)').bind(uid(), id, l.contact_pref === 'whatsapp' ? 'whatsapp' : l.contact_pref === 'email' ? 'email' : 'call', action, due, l.owner_id ?? null, now).run();
    await db.prepare('INSERT INTO fc_notes(id,enquiry_id,staff_id,kind,note,created) VALUES(?,?,?,?,?,?)').bind(uid(), id, null, 'form', `Website enquiry (${l.request_type})${l.contact_pref ? ', prefers ' + l.contact_pref : ''}${msg ? ': ' + msg.slice(0, 500) : ''}`, Number(l.created)).run();
    added++;
  }
  // A repeat submission on the form for a lead that is still open lengthens the lead's message: tell the owner and mark "customer replied".
  const repeats = (await db.prepare(`SELECT e.id,e.owner_id,e.name,e.outcome,e.lead_msg_len,l.message,l.priority FROM fc_enquiries e JOIN leads l ON l.id=e.lead_id
    WHERE e.merged_into IS NULL AND length(l.message) > e.lead_msg_len ${o.leadId ? 'AND l.id=?' : ''} LIMIT 200`).bind(...(o.leadId ? [o.leadId] : [])).all()).results as any[];
  for (const r of repeats) {
    const msg = String(r.message), tail = msg.slice(Number(r.lead_msg_len)).replace(/^\s*-+\s*/, '').slice(0, 500);
    await db.prepare('INSERT INTO fc_notes(id,enquiry_id,staff_id,kind,note,created) VALUES(?,?,?,?,?,?)').bind(uid(), r.id, null, 'form', `Website enquiry form submitted again${tail ? ': ' + tail : ''}`, now).run();
    await db.prepare(`UPDATE fc_enquiries SET lead_msg_len=?,needs_reply=CASE WHEN outcome='' THEN 1 ELSE needs_reply END,last_inbound_at=?,updated=?,
      priority=CASE WHEN ?='hot' THEN 'hot' WHEN ?='warm' AND priority='normal' THEN 'warm' ELSE priority END WHERE id=?`).bind(msg.length, now, now, r.priority, r.priority, r.id).run();
    if (!r.outcome && r.owner_id) await notify(db, [r.owner_id], {kind: 'fc.form_again', title: `${r.name} submitted the enquiry form again`, link: '/admin/follow-up', dedupeKey: `fc-form:${r.id}:${msg.length}`}, now);
  }
  return {added, linked, repeats: repeats.length};
}

// ---- Custom fields ------------------------------------------------------------------------------------------------------------
export async function listFields(db: Db, actor: Actor | null, includeRetired = false) {
  const s = await scope(db, actor);
  const rows = (await db.prepare(`SELECT id,track,key,label,kind,options,required,active,position FROM fc_fields ${includeRetired && s.admin ? '' : 'WHERE active=1'} ORDER BY position,label`).all()).results as any[];
  return rows.map(f => ({id: f.id, track: f.track, key: f.key, label: f.label, kind: f.kind, options: String(f.options || '').split('|').filter(Boolean), required: Number(f.required) === 1, active: Number(f.active) === 1}));
}
export async function saveField(db: Db, actor: Actor | null, o: {id?: unknown; key?: unknown; label?: unknown; kind?: unknown; options?: unknown; track?: unknown; required?: unknown; active?: unknown}, now = Date.now()) {
  const s = await scope(db, actor); if (!s.admin) throw new Denied(403, 'Only an administrator manages custom fields.');
  const label = t(o.label, 60); if (label.length < 2) throw new Denied(400, 'Give the field a name.');
  const options = (Array.isArray(o.options) ? o.options : String(o.options ?? '').split(/[|\n,]/)).map(x => t(x, 60)).filter(Boolean).slice(0, 30);
  const track = ['school', 'business', 'both'].includes(String(o.track)) ? String(o.track) : 'both';
  if (o.id) {
    const f = await db.prepare('SELECT kind FROM fc_fields WHERE id=?').bind(String(o.id)).first<{kind: string}>(); if (!f) throw new Denied(404, 'Field not found.');
    if (f.kind === 'choice' && !options.length) throw new Denied(400, 'A choice field needs at least one option.');
    await db.prepare('UPDATE fc_fields SET label=?,options=?,track=?,required=?,active=? WHERE id=?').bind(label, options.join('|'), track, o.required ? 1 : 0, o.active === false ? 0 : 1, String(o.id)).run();
    await audit(db, s.actor, 'fc-field', String(o.id), {label}); return {id: String(o.id)};
  }
  const key = t(o.key, 31).toLowerCase() || label.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 30);
  if (!/^[a-z][a-z0-9_]{1,30}$/.test(key)) throw new Denied(400, 'The field key must start with a letter and use only lowercase letters, digits and underscores.');
  const kind = ['text', 'number', 'date', 'choice'].includes(String(o.kind)) ? String(o.kind) : 'text';
  if (kind === 'choice' && !options.length) throw new Denied(400, 'A choice field needs at least one option (separate them with commas).');
  if ((await db.prepare('SELECT count(*)::int n FROM fc_fields').first<{n: number}>())!.n >= 40) throw new Denied(400, 'You can define at most 40 custom fields.');
  if (await db.prepare('SELECT id FROM fc_fields WHERE key=?').bind(key).first()) throw new Denied(409, 'A field with that key already exists.');
  const id = uid();
  await db.prepare('INSERT INTO fc_fields(id,track,key,label,kind,options,required,position,created) VALUES(?,?,?,?,?,?,?,?,?)').bind(id, track, key, label, kind, options.join('|'), o.required ? 1 : 0, Math.floor(now / 1000) % 1_000_000, now).run();
  await audit(db, s.actor, 'fc-field', id, {key}); return {id};
}

// ---- Saved views ----------------------------------------------------------------------------------------------------------------
const VIEW_KEYS = ['track', 'view', 'q', 'owner', 'tag', 'priority'] as const;
export async function listViews(db: Db, actor: Actor | null) {
  const s = await scope(db, actor);
  const rows = (await db.prepare('SELECT v.id,v.name,v.filters,v.shared,v.owner_id,u.name AS by FROM fc_views v LEFT JOIN students u ON u.id=v.owner_id WHERE v.owner_id=? OR v.shared=1 ORDER BY v.name').bind(s.actor.id).all()).results as any[];
  return rows.map(v => ({id: v.id, name: v.name, filters: JSON.parse(v.filters || '{}'), shared: Number(v.shared) === 1, mine: v.owner_id === s.actor.id, by: v.by}));
}
export async function saveView(db: Db, actor: Actor | null, o: {name?: unknown; filters?: unknown; shared?: unknown}, now = Date.now()) {
  const s = await scope(db, actor);
  const name = t(o.name, 60); if (name.length < 2) throw new Denied(400, 'Give the view a name.');
  const f = (o.filters && typeof o.filters === 'object' ? o.filters : {}) as Record<string, unknown>, clean: Record<string, string> = {};
  for (const k of VIEW_KEYS) if (typeof f[k] === 'string' && f[k]) clean[k] = String(f[k]).slice(0, 80);
  if ((await db.prepare('SELECT count(*)::int n FROM fc_views WHERE owner_id=?').bind(s.actor.id).first<{n: number}>())!.n >= 30) throw new Denied(400, 'You can keep at most 30 saved views. Delete one first.');
  const id = uid(); await db.prepare('INSERT INTO fc_views(id,owner_id,name,filters,shared,created) VALUES(?,?,?,?,?,?)').bind(id, s.actor.id, name, JSON.stringify(clean), o.shared && s.admin ? 1 : 0, now).run();
  return {id};
}
export async function deleteView(db: Db, actor: Actor | null, id: string) {
  const s = await scope(db, actor);
  const v = await db.prepare('SELECT owner_id FROM fc_views WHERE id=?').bind(id).first<{owner_id: string}>();
  if (!v || (v.owner_id !== s.actor.id && !s.admin)) throw new Denied(404, 'View not found.');
  await db.prepare('DELETE FROM fc_views WHERE id=?').bind(id).run(); return {ok: true};
}

// ---- Bulk actions ---------------------------------------------------------------------------------------------------------------
export async function assignOwner(db: Db, actor: Actor | null, id: string, toId: unknown, now = Date.now(), quiet = false) {
  const s = await scope(db, actor); needWrite(s);
  if (!s.admin) throw new Denied(403, 'Only an administrator can reassign enquiries.');
  const r = await load(db, s, id), to = await activeStaff(db, String(toId ?? ''));
  if (!to) throw new Denied(400, 'Choose an active counsellor or administrator.');
  if (r.owner_id === to.id) return {ok: true};
  await db.batch([
    db.prepare('UPDATE fc_enquiries SET owner_id=?,updated=? WHERE id=?').bind(to.id, now, id),
    db.prepare('UPDATE fc_followups SET assignee_id=? WHERE enquiry_id=? AND done_at IS NULL').bind(to.id, id),
    db.prepare('INSERT INTO fc_notes(id,enquiry_id,staff_id,kind,note,created) VALUES(?,?,?,?,?,?)').bind(uid(), id, s.actor.id, 'handoff', `Reassigned to ${to.name}`, now),
  ]);
  if (!quiet) await notify(db, [to.id], {kind: 'fc.assigned', title: `Enquiry assigned to you: ${r.name}`, link: '/admin/follow-up', dedupeKey: `fc-assigned:${id}:${to.id}`}, now);
  await audit(db, s.actor, 'fc-assign', id, {from: r.owner_id, to: to.id});
  return {ok: true};
}
export async function addTags(db: Db, actor: Actor | null, id: string, add: string[], remove: string[] = [], now = Date.now()) {
  const s = await scope(db, actor); needWrite(s);
  const r = await load(db, s, id), cur = String(r.tags || '').split(',').filter(Boolean), next = cleanTags([...cur.filter(x => !remove.includes(x)), ...add]);
  await db.prepare('UPDATE fc_enquiries SET tags=?,updated=? WHERE id=?').bind(next.join(','), now, id).run();
  return {ok: true};
}
export async function bulkApply(db: Db, actor: Actor | null, o: {ids?: unknown; action?: unknown; [k: string]: unknown}, now = Date.now()) {
  const s = await scope(db, actor); needWrite(s);
  const ids = [...new Set((Array.isArray(o.ids) ? o.ids : []).map(x => t(x, 100)).filter(Boolean))];
  if (!ids.length) throw new Denied(400, 'Select at least one enquiry.');
  if (ids.length > 100) throw new Denied(400, 'Select at most 100 enquiries at a time.');
  const action = String(o.action), done: string[] = [], failed: {id: string; name: string; reason: string}[] = [];
  if (!['owner', 'stage', 'tag', 'untag', 'schedule', 'priority'].includes(action)) throw new Denied(400, 'Unknown bulk action.');
  if (action === 'owner' && !s.admin) throw new Denied(403, 'Only an administrator can reassign enquiries.');
  const tag = cleanTags(o.tag);
  if ((action === 'tag' || action === 'untag') && !tag.length) throw new Denied(400, 'Enter a tag.');
  for (const id of ids) {
    const name = (await db.prepare('SELECT name FROM fc_enquiries WHERE id=?').bind(id).first<{name: string}>())?.name ?? '';
    try {
      if (action === 'owner') await assignOwner(db, actor, id, o.ownerId, now, true);
      else if (action === 'stage') await moveStage(db, actor, id, o.stage, {reason: o.reason, detail: o.detail, nextAction: o.nextAction, nextActionDue: o.nextActionDue}, now);
      else if (action === 'tag') await addTags(db, actor, id, tag, [], now);
      else if (action === 'untag') await addTags(db, actor, id, [], tag, now);
      else if (action === 'schedule') await scheduleFollowup(db, actor, id, {kind: o.kind, due: o.due, note: o.note}, now);
      else await updateEnquiry(db, actor, id, {priority: o.priority}, now);
      done.push(id);
    } catch (e) { failed.push({id, name, reason: e instanceof Denied ? e.message : 'Could not be updated.'}); }
  }
  if (action === 'owner' && done.length) await notify(db, [String(o.ownerId)], {kind: 'fc.assigned', title: `${done.length} enquir${done.length === 1 ? 'y was' : 'ies were'} assigned to you`, link: '/admin/follow-up', dedupeKey: `fc-bulk:${o.ownerId}:${now}`}, now);
  await audit(db, s.actor, 'fc-bulk', action, {done: done.length, failed: failed.length});
  return {done: done.length, failed};
}

// ---- Duplicates -----------------------------------------------------------------------------------------------------------------
export async function findDuplicates(db: Db, actor: Actor | null, trackIn: unknown) {
  const s = await scope(db, actor), track: Track = isTrack(trackIn) ? trackIn : 'school';
  const rows = (await db.prepare(`SELECT e.id,e.name,e.phone,e.email,e.stage,e.outcome,e.created,e.owner_id,u.name AS owner_name FROM fc_enquiries e LEFT JOIN students u ON u.id=e.owner_id WHERE e.merged_into IS NULL AND e.track=?
    ${s.all ? '' : "AND (e.owner_id=? OR ','||e.co_owner_ids||',' LIKE ?)"} ORDER BY e.created LIMIT 5000`).bind(...[track, ...(s.all ? [] : [s.actor.id, `%,${s.actor.id},%`])]).all()).results as any[];
  const groups: {by: 'phone' | 'email'; value: string; records: any[]}[] = [], seen = new Set<string>();
  for (const by of ['phone', 'email'] as const) {
    const m = new Map<string, any[]>(); for (const r of rows) if (r[by]) { const k = String(r[by]).toLowerCase(); m.set(k, [...(m.get(k) ?? []), r]); }
    for (const [value, list] of m) if (list.length > 1) { const key = list.map(x => x.id).sort().join('|'); if (seen.has(key)) continue; seen.add(key); groups.push({by, value, records: list.map(r => ({id: r.id, name: r.name, stage: r.stage, outcome: r.outcome, owner: r.owner_name, created: Number(r.created)}))}); }
  }
  return {groups: groups.slice(0, 200), canMerge: s.admin};
}
export async function mergeEnquiries(db: Db, actor: Actor | null, keepId: string, dropId: string, now = Date.now()) {
  const s = await scope(db, actor); needWrite(s);
  if (!s.admin) throw new Denied(403, 'Only an administrator can merge records.');
  if (keepId === dropId) throw new Denied(400, 'Choose two different records.');
  const a = await load(db, s, keepId), b = await load(db, s, dropId);
  if (a.merged_into || b.merged_into) throw new Denied(409, 'One of these records was already merged.');
  if (a.track !== b.track) throw new Denied(400, 'Records from different workspaces cannot be merged.');
  const A = shape(a), B = shape(b), pick = (x: string, y: string) => x || y, rank = {hot: 0, warm: 1, normal: 2} as const;
  const co = [...new Set([...A.coOwnerIds, ...B.coOwnerIds, ...(B.ownerId && B.ownerId !== A.ownerId ? [B.ownerId] : [])])].filter(x => x !== A.ownerId).slice(0, 5);
  const requirement = A.requirement && B.requirement && A.requirement !== B.requirement ? `${A.requirement}\n--- merged record ---\n${B.requirement}`.slice(0, 2000) : pick(A.requirement, B.requirement);
  await db.batch([
    db.prepare('UPDATE fc_enquiries SET lead_id=NULL,merged_into=?,next_action_due=NULL,needs_reply=0,updated=? WHERE id=?').bind(keepId, now, dropId),
    db.prepare(`UPDATE fc_enquiries SET phone=?,email=?,organisation=?,interest=?,requirement=?,guardian_name=?,city=?,tags=?,custom=?,co_owner_ids=?,lead_id=COALESCE(lead_id,?::text),
        last_contact_at=?::bigint,last_inbound_at=?::bigint,needs_reply=CASE WHEN ?::boolean THEN 1 ELSE needs_reply END,priority=?,consent_at=COALESCE(consent_at,?::bigint),updated=? WHERE id=?`)
      .bind(pick(A.phone, B.phone), pick(A.email, B.email), pick(A.organisation, B.organisation), pick(A.interest, B.interest), requirement, pick(A.guardianName, B.guardianName), pick(A.city, B.city), cleanTags([...A.tags, ...B.tags]).join(','),
        JSON.stringify({...B.custom, ...A.custom}), co.join(','), B.leadId, Math.max(A.lastContactAt ?? 0, B.lastContactAt ?? 0) || null, Math.max(A.lastInboundAt ?? 0, B.lastInboundAt ?? 0) || null, B.needsReply, rank[A.priority] <= rank[B.priority] ? A.priority : B.priority, B.consentAt, now, keepId),
    db.prepare('UPDATE fc_notes SET enquiry_id=? WHERE enquiry_id=?').bind(keepId, dropId),
    db.prepare('UPDATE fc_followups SET enquiry_id=? WHERE enquiry_id=?').bind(keepId, dropId),
    db.prepare('UPDATE fc_wa_messages SET enquiry_id=? WHERE enquiry_id=?').bind(keepId, dropId),
    db.prepare('INSERT INTO fc_notes(id,enquiry_id,staff_id,kind,note,created) VALUES(?,?,?,?,?,?)').bind(uid(), keepId, s.actor.id, 'merge', `Merged with a duplicate record (${B.name}). Its notes and follow-ups were moved here.`, now),
  ]);
  await audit(db, s.actor, 'fc-merge', keepId, {dropped: dropId});
  return {ok: true};
}

// ---- Bulk import ----------------------------------------------------------------------------------------------------------------
export const IMPORT_FIELDS: [string, string][] = [['name', 'Name'], ['organisation', 'Organisation'], ['phone', 'Phone'], ['email', 'Email'], ['source', 'Source'], ['interest', 'Course or service'], ['requirement', 'Requirement or notes'], ['stage', 'Stage or status'],
  ['owner_email', 'Owner email'], ['next_action', 'Next action'], ['next_action_due', 'Next action date'], ['last_contact', 'Last contact date'], ['tags', 'Tags'], ['guardian_name', 'Parent or guardian'], ['city', 'City'], ['priority', 'Priority'], ['consent_given', 'Consent given (yes/no)'], ['no_contact', 'Do not contact (yes)']];
const MAX_IMPORT = 2000, UNDO_DAYS = 7;
const SOURCE_WORDS: [RegExp, string][] = [[/whats\s*app|wa\b/i, 'whatsapp'], [/call|phone|tele/i, 'call'], [/web|site|form|online/i, 'website'], [/walk|visit|centre|center/i, 'walk_in'], [/refer|friend/i, 'referral'], [/event|camp|fair|seminar/i, 'event'], [/insta|face|social|linkedin|youtube/i, 'social']];
const guessSource = (v: string, dflt: string) => (SOURCES as readonly string[]).includes(v.toLowerCase()) ? v.toLowerCase() : v ? (SOURCE_WORDS.find(([re]) => re.test(v))?.[1] ?? 'legacy') : dflt;
const yes = (v: string) => /^(y|yes|true|1|given|ok)$/i.test(v.trim());
export function parseWhen(v: string): number | null {
  if (!v) return null;
  if (/^\d{5}(\.\d+)?$/.test(v) && Number(v) > 20000 && Number(v) < 80000) return Math.round((Number(v) - 25569) * DAY) - 19_800_000 + 10 * H;   // an Excel date serial
  const m = v.match(/^(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{2,4})(?:[ T](\d{1,2}):(\d{2}))?$/);   // Indian day-first dates
  if (m) { const y = Number(m[3]) < 100 ? 2000 + Number(m[3]) : Number(m[3]); const tm = Date.UTC(y, Number(m[2]) - 1, Number(m[1]), Number(m[4] ?? 10), Number(m[5] ?? 0)) - 19_800_000; return Number.isFinite(tm) ? tm : null; }
  const d = new Date(v).getTime(); return Number.isFinite(d) ? d : null;
}
type ImportOpts = {track?: unknown; filename?: unknown; rows?: unknown; mapping?: unknown; mode?: unknown; dupKey?: unknown; defaults?: unknown; ownerMode?: unknown; ownerId?: unknown; firstFollowup?: unknown; notify?: unknown; saveTemplate?: unknown; commit?: unknown};

export async function importContacts(db: Db, actor: Actor | null, o: ImportOpts, now = Date.now()) {
  const s = await scope(db, actor);
  if (!s.admin) throw new Denied(403, 'Only an administrator can import records.');
  if (!isTrack(o.track)) throw new Denied(400, 'Choose School or Business.');
  const track = o.track, rows = Array.isArray(o.rows) ? o.rows as Record<string, unknown>[] : [];
  if (!rows.length) throw new Denied(400, 'The file has no rows.');
  if (rows.length > MAX_IMPORT) throw new Denied(400, `Import at most ${MAX_IMPORT} rows at a time. Split the file and import it in parts.`);
  const mapping = (o.mapping && typeof o.mapping === 'object' ? o.mapping : {}) as Record<string, string>;
  if (!mapping.name) throw new Denied(400, 'Choose which column holds the name.');
  const mode = ['add', 'update', 'both'].includes(String(o.mode)) ? String(o.mode) : 'add', dupKey = ['phone', 'email', 'either'].includes(String(o.dupKey)) ? String(o.dupKey) : 'either';
  const dflt = (o.defaults && typeof o.defaults === 'object' ? o.defaults : {}) as Record<string, any>;
  const ownerMode = ['none', 'fixed', 'round_robin', 'file'].includes(String(o.ownerMode)) ? String(o.ownerMode) : 'none';
  if (ownerMode === 'fixed' && !(await activeStaff(db, String(o.ownerId ?? '')))) throw new Denied(400, 'Choose an active counsellor or administrator as owner.');
  const counsellors = (await db.prepare("SELECT id FROM students WHERE active=1 AND role='counsellor' ORDER BY name,id").all()).results as {id: string}[];
  if (ownerMode === 'round_robin' && !counsellors.length) throw new Denied(400, 'There is no active counsellor to share the records between.');
  const staff = (await db.prepare("SELECT id,email FROM students WHERE active=1 AND role IN ('counsellor','admin','institute_admin','super_admin')").all()).results as {id: string; email: string}[], byEmail = new Map(staff.map(x => [String(x.email).toLowerCase(), x.id]));
  const existing = (await db.prepare("SELECT id,phone,email,tags,custom FROM fc_enquiries WHERE merged_into IS NULL AND track=?").bind(track).all()).results as any[];
  const byPhone = new Map(existing.filter(e => e.phone).map(e => [e.phone, e])), byMail = new Map(existing.filter(e => e.email).map(e => [String(e.email).toLowerCase(), e]));
  const stages = STAGES[track], get = (r: Record<string, unknown>, f: string) => (mapping[f] ? t(r[mapping[f]], 2000) : '');
  const customKeys = Object.keys(mapping).filter(k => k.startsWith('custom:')), seenPhone = new Set<string>(), seenMail = new Set<string>();
  const adds: any[] = [], updates: any[] = [], skipped: {row: number; name: string; reason: string}[] = [];
  let rr = 0;
  for (const [i, r] of rows.entries()) {
    const row = i + 2, name = get(r, 'name');                                              // row 1 is the header in the spreadsheet
    const skip = (reason: string) => skipped.push({row, name, reason});
    if (name.length < 2) { skip('No name'); continue; }
    const phoneRaw = get(r, 'phone'), phone = cleanPhone(phoneRaw), email = get(r, 'email').toLowerCase();
    if (phoneRaw && !phone) { skip('Phone number not recognised'); continue; }
    if (email && !emailOk(email)) { skip('Email not recognised'); continue; }
    if (!phone && !email) { skip('Add a phone number or an email: one is needed to avoid duplicates'); continue; }
    const hit = (dupKey !== 'email' && phone ? byPhone.get(phone) : undefined) ?? (dupKey !== 'phone' && email ? byMail.get(email) : undefined);
    if ((phone && seenPhone.has(phone) && dupKey !== 'email') || (email && seenMail.has(email) && dupKey !== 'phone')) { skip('Repeated in this file'); continue; }
    if (phone) seenPhone.add(phone); if (email) seenMail.add(email);
    const custom: Record<string, string> = {};
    for (const ck of customKeys) { const v = t(r[mapping[ck]], 300); if (v) custom[ck.slice(7)] = v; }
    let cleanedCustom: Record<string, string>;
    try { cleanedCustom = await cleanCustom(db, track, custom, hit ? JSON.parse(hit.custom || '{}') : {}); } catch (e) { skip(e instanceof Denied ? e.message : 'Custom field problem'); continue; }
    const stageText = get(r, 'stage').toLowerCase(), stage = stages.find(x => x.id === stageText || x.label.toLowerCase() === stageText)?.id ?? (typeof dflt.stage === 'string' && stages.some(x => x.id === dflt.stage) ? dflt.stage : 'new');
    const closed = stages.find(x => x.id === stage)!.kind !== 'open', pri = get(r, 'priority').toLowerCase();
    const rec = {row, name, organisation: get(r, 'organisation'), phone, email, source: guessSource(get(r, 'source'), typeof dflt.source === 'string' && (SOURCES as readonly string[]).includes(dflt.source) ? dflt.source : 'other'), interest: get(r, 'interest'), requirement: get(r, 'requirement'),
      stage, closed, ownerFile: byEmail.get(get(r, 'owner_email').toLowerCase()) ?? null, action: get(r, 'next_action'), due: closed ? null : parseWhen(get(r, 'next_action_due')), last: parseWhen(get(r, 'last_contact')),
      tags: cleanTags([...(Array.isArray(dflt.tags) ? dflt.tags : String(dflt.tags ?? '').split(',')), ...get(r, 'tags').split(/[,;]/)]), guardian: get(r, 'guardian_name'), city: get(r, 'city'), priority: (PRIORITIES as readonly string[]).includes(pri) ? pri : (PRIORITIES as readonly string[]).includes(dflt.priority) ? dflt.priority : 'normal',
      consent: mapping.consent_given ? (yes(get(r, 'consent_given')) ? now : null) : dflt.consent === 'given' ? now : null, noContact: yes(get(r, 'no_contact')), custom: cleanedCustom} as any;
    if (hit) { if (mode === 'add') { skip('Already in the centre (choose "update" or "add and update" to change it)'); continue; } updates.push({...rec, id: hit.id, prevTags: String(hit.tags || '').split(',').filter(Boolean)}); }
    else { if (mode === 'update') { skip('No existing record to update'); continue; } adds.push(rec); }
  }
  for (const a of adds) a.owner = ownerMode === 'fixed' ? String(o.ownerId) : ownerMode === 'round_robin' ? counsellors[rr++ % counsellors.length].id : ownerMode === 'file' ? a.ownerFile : null;
  const preview = {track, mode, total: rows.length, willAdd: adds.length, willUpdate: updates.length, skipped, sample: [...adds, ...updates].slice(0, 8).map(g => ({row: g.row, name: g.name, phone: g.phone, source: g.source, stage: g.stage, action: g.id ? 'update' : 'add', ownerKnown: !!(g.owner ?? g.ownerFile), needsNextStep: !g.closed && g.due === null}))};
  if (!o.commit) return {...preview, committed: false};
  const fname = t(o.filename, 200), impId = uid(), first = o.firstFollowup !== false;
  for (const g of adds) {
    const st = stages.find(x => x.id === g.stage)!, outcome = st.kind === 'won' ? 'won' : st.kind === 'lost' ? 'lost' : st.kind === 'hold' ? 'hold' : '';
    const due = g.closed ? null : g.due ?? (first ? now + DAY : null), action = g.closed ? '' : g.action || (due ? 'Follow up' : ''), id = uid();
    await db.prepare(`INSERT INTO fc_enquiries(id,track,name,organisation,phone,email,source,source_detail,interest,requirement,stage,owner_id,next_action,next_action_due,last_contact_at,outcome,outcome_at,legacy,legacy_ref,created_by,created,updated,
      priority,tags,custom,guardian_name,city,consent_at,no_contact,import_id) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,1,?,?,?,?,?,?,?,?,?,?,?,?)`).bind(id, track, g.name, g.organisation, g.phone, g.email, g.source, 'Imported from ' + (fname || 'a spreadsheet'), g.interest, g.requirement, g.stage, g.owner,
      action, due, g.last, outcome, g.closed ? now : null, `${fname || 'import'} row ${g.row}`, s.actor.id, now, now, g.priority, g.tags.join(','), JSON.stringify(g.custom), g.guardian, g.city, g.consent, g.noContact ? 1 : 0, impId).run();
    if (!g.closed && due && first) await db.prepare('INSERT INTO fc_followups(id,enquiry_id,kind,note,due,assignee_id,created_by,created) VALUES(?,?,?,?,?,?,?,?)').bind(uid(), id, 'call', action, due, g.owner, s.actor.id, now).run();
  }
  for (const g of updates) {
    const set: string[] = ['updated=?'], v: unknown[] = [now], put = (c: string, x: unknown) => { set.push(`${c}=?`); v.push(x); };
    for (const [k, c] of [['organisation', 'organisation'], ['interest', 'interest'], ['requirement', 'requirement'], ['guardian', 'guardian_name'], ['city', 'city']] as const) if (g[k]) put(c, g[k]);
    if (g.phone) put('phone', g.phone); if (g.email) put('email', g.email);
    if (g.tags.length) put('tags', cleanTags([...g.prevTags, ...g.tags]).join(','));
    if (Object.keys(g.custom).length) put('custom', JSON.stringify(g.custom));
    if (g.noContact) put('no_contact', 1);
    if (g.consent) put('consent_at', g.consent);
    if (ownerMode === 'file' && g.ownerFile) put('owner_id', g.ownerFile);
    await db.prepare(`UPDATE fc_enquiries SET ${set.join(',')} WHERE id=?`).bind(...v, g.id).run();   // stage changes never come silently from a file: they go through the stage rules on the screen
    await db.prepare('INSERT INTO fc_notes(id,enquiry_id,staff_id,kind,note,created) VALUES(?,?,?,?,?,?)').bind(uid(), g.id, s.actor.id, 'import', `Details updated from import ${fname}`.trim(), now).run();
  }
  await db.prepare(`INSERT INTO fc_imports(id,track,filename,rows_total,rows_added,rows_updated,rows_skipped,skipped_detail,imported_by,created,mode) VALUES(?,?,?,?,?,?,?,?,?,?,?)`).bind(impId, track, fname, rows.length, adds.length, updates.length, skipped.length, JSON.stringify(skipped.slice(0, 500)), s.actor.id, now, mode).run();
  if (o.notify) { const per = new Map<string, number>(); for (const a of adds) if (a.owner) per.set(a.owner, (per.get(a.owner) ?? 0) + 1); for (const [who, n] of per) await notify(db, [who], {kind: 'fc.import', title: `${n} imported enquir${n === 1 ? 'y was' : 'ies were'} assigned to you`, link: '/admin/follow-up', dedupeKey: `fc-import:${impId}:${who}`}, now); }
  if (typeof o.saveTemplate === 'string' && o.saveTemplate.trim()) await saveImportTemplate(db, actor, {name: o.saveTemplate, track, mapping, defaults: dflt}, now);
  await audit(db, s.actor, 'fc-import', impId, {track, added: adds.length, updated: updates.length, skipped: skipped.length});
  return {...preview, committed: true, importId: impId};
}

export async function listImports(db: Db, actor: Actor | null) {
  const s = await scope(db, actor); if (!s.admin) throw new Denied(403, 'Only an administrator can see import history.');
  const rows = (await db.prepare('SELECT i.id,i.track,i.filename,i.rows_total,i.rows_added,i.rows_updated,i.rows_skipped,i.skipped_detail,i.created,i.mode,i.status,i.undo_detail,u.name AS by FROM fc_imports i LEFT JOIN students u ON u.id=i.imported_by ORDER BY i.created DESC LIMIT 30').all()).results as any[];
  const now = Date.now();
  return rows.map(r => ({id: r.id, track: r.track, filename: r.filename, total: Number(r.rows_total), added: Number(r.rows_added), updated: Number(r.rows_updated), skipped: Number(r.rows_skipped), skippedDetail: JSON.parse(r.skipped_detail || '[]'), created: Number(r.created), mode: r.mode, by: r.by, status: r.status, undoDetail: r.undo_detail, canUndo: r.status === 'done' && Number(r.rows_added) > 0 && now - Number(r.created) < UNDO_DAYS * DAY}));
}
/** Removes the records an import created, but only those nobody has worked on since (no notes, no completed follow-ups, still in their first stage). Worked-on records stay. Updates to existing records are not reversed. */
export async function undoImport(db: Db, actor: Actor | null, importId: string, now = Date.now()) {
  const s = await scope(db, actor); if (!s.admin) throw new Denied(403, 'Only an administrator can undo an import.');
  const imp = await db.prepare('SELECT id,status,created,rows_added FROM fc_imports WHERE id=?').bind(importId).first<any>();
  if (!imp) throw new Denied(404, 'Import not found.');
  if (imp.status !== 'done') throw new Denied(409, 'This import was already undone.');
  if (now - Number(imp.created) > UNDO_DAYS * DAY) throw new Denied(409, `An import can be undone for ${UNDO_DAYS} days only.`);
  const recs = (await db.prepare('SELECT id,stage,created,updated FROM fc_enquiries WHERE import_id=?').bind(importId).all()).results as any[];
  let removed = 0, kept = 0;
  for (const r of recs) {
    const worked = await db.prepare('SELECT 1 AS x FROM fc_notes WHERE enquiry_id=? UNION ALL SELECT 1 FROM fc_followups WHERE enquiry_id=? AND done_at IS NOT NULL UNION ALL SELECT 1 FROM fc_wa_messages WHERE enquiry_id=? LIMIT 1').bind(r.id, r.id, r.id).first();
    if (worked || Number(r.updated) !== Number(r.created)) { kept++; continue; }
    await db.batch([db.prepare('DELETE FROM fc_followups WHERE enquiry_id=?').bind(r.id), db.prepare('DELETE FROM fc_enquiries WHERE id=?').bind(r.id)]);
    removed++;
  }
  await db.prepare("UPDATE fc_imports SET status='undone',undone_at=?,undone_by=?,undo_detail=? WHERE id=?").bind(now, s.actor.id, `${removed} removed, ${kept} kept because they had been worked on`, importId).run();
  await audit(db, s.actor, 'fc-import-undo', importId, {removed, kept});
  return {removed, kept};
}
export async function listImportTemplates(db: Db, actor: Actor | null, trackIn?: unknown) {
  const s = await scope(db, actor); if (!s.admin) return [];
  const rows = (await db.prepare(`SELECT id,name,track,mapping,defaults FROM fc_import_templates ${isTrack(trackIn) ? 'WHERE track=?' : ''} ORDER BY name`).bind(...(isTrack(trackIn) ? [trackIn] : [])).all()).results as any[];
  return rows.map(r => ({id: r.id, name: r.name, track: r.track, mapping: JSON.parse(r.mapping || '{}'), defaults: JSON.parse(r.defaults || '{}')}));
}
export async function saveImportTemplate(db: Db, actor: Actor | null, o: {name?: unknown; track?: unknown; mapping?: unknown; defaults?: unknown}, now = Date.now()) {
  const s = await scope(db, actor); if (!s.admin) throw new Denied(403, 'Only an administrator can save an import template.');
  const name = t(o.name, 60); if (name.length < 2) throw new Denied(400, 'Give the template a name.'); if (!isTrack(o.track)) throw new Denied(400, 'Choose School or Business.');
  await db.prepare('INSERT INTO fc_import_templates(id,name,track,mapping,defaults,created_by,created) VALUES(?,?,?,?,?,?,?) ON CONFLICT(track,name) DO UPDATE SET mapping=EXCLUDED.mapping,defaults=EXCLUDED.defaults')
    .bind(uid(), name, o.track, JSON.stringify(o.mapping ?? {}), JSON.stringify(o.defaults ?? {}), s.actor.id, now).run();
  return {ok: true};
}
export async function deleteImportTemplate(db: Db, actor: Actor | null, id: string) {
  const s = await scope(db, actor); if (!s.admin) throw new Denied(403, 'Only an administrator can delete an import template.');
  await db.prepare('DELETE FROM fc_import_templates WHERE id=?').bind(id).run(); return {ok: true};
}
