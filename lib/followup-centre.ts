import type {Db} from './db-types';
import {Denied, audit, can, requirePermission, type Actor} from './rbac';
import {notify} from './notifications';
import {moment} from './validate';

/**
 * Enquiry Follow-up Control Centre: one working record per enquiry, for two tracks (Adivas School admissions, Tech Adivas business opportunities).
 * Staff only. There is deliberately no fee or price anywhere in this module.
 * Access reuses the lead permissions: leads.read_all sees everything; leads.read_assigned sees only enquiries the person owns or co-owns;
 * leads.write edits; leads.assign hands over, manages co-owners, imports and records decisions. Oversight roles (md, director, manager) are read-only.
 */
export const TRACKS = ['school', 'business'] as const;
export type Track = (typeof TRACKS)[number];
export type StageKind = 'open' | 'won' | 'lost' | 'hold';
export type Stage = {id: string; label: string; kind: StageKind};
export const STAGES: Record<Track, Stage[]> = {
  school: [
    {id: 'new', label: 'New', kind: 'open'}, {id: 'contacted', label: 'Contacted', kind: 'open'}, {id: 'requirement', label: 'Requirement noted', kind: 'open'},
    {id: 'handoff', label: 'Counsellor handoff', kind: 'open'}, {id: 'demo_booked', label: 'Demo or visit booked', kind: 'open'}, {id: 'demo_done', label: 'Demo or visit done', kind: 'open'},
    {id: 'qualified', label: 'Qualified', kind: 'open'}, {id: 'applied', label: 'Applied', kind: 'open'}, {id: 'admitted', label: 'Admitted', kind: 'won'},
    {id: 'lost', label: 'Lost', kind: 'lost'}, {id: 'hold', label: 'On hold', kind: 'hold'},
  ],
  business: [
    {id: 'new', label: 'New', kind: 'open'}, {id: 'contacted', label: 'Contacted', kind: 'open'}, {id: 'requirement', label: 'Requirement noted', kind: 'open'},
    {id: 'discovery_booked', label: 'Discovery call booked', kind: 'open'}, {id: 'proposal', label: 'Proposal sent', kind: 'open'}, {id: 'negotiation', label: 'Negotiation', kind: 'open'},
    {id: 'won', label: 'Won', kind: 'won'}, {id: 'lost', label: 'Lost', kind: 'lost'}, {id: 'hold', label: 'On hold', kind: 'hold'},
  ],
};
export const SOURCES = ['whatsapp', 'call', 'website', 'walk_in', 'referral', 'event', 'social', 'legacy', 'other'] as const;
export const KINDS = ['call', 'whatsapp', 'email', 'visit', 'demo', 'meeting', 'other'] as const;
export const DEMO_STATUSES = ['booked', 'attended', 'no_show', 'cancelled'] as const;
export const LOST_REASONS = ['timing', 'chose_other', 'no_response', 'not_eligible', 'out_of_scope', 'budget_not_available', 'other'] as const;
export const QUALIFIED_REASONS = ['clear_need', 'right_timing', 'decision_maker_reached', 'eligible', 'budget_discussed', 'demo_attended'] as const;
/** Days without any contact before an open enquiry counts as stale. */
export const STALE_DAYS: Record<Track, number> = {school: 5, business: 10};
const DAY = 86_400_000, IST = 19_800_000, FIRST_CONTACT_MS = 4 * 3_600_000;
export const istDayStart = (t: number) => Math.floor((t + IST) / DAY) * DAY - IST;

const t = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
const isTrack = (v: unknown): v is Track => v === 'school' || v === 'business';
const num = (v: unknown) => (v === null || v === undefined ? null : Number(v));
const stageOf = (track: Track, id: string) => STAGES[track].find(s => s.id === id);

/** Phone numbers are kept as digits (7 to 15) so a landline or an international client still fits; blank means "not known yet". */
export function cleanPhone(v: unknown): string {
  const d = String(v ?? '').replace(/\D/g, '');
  const n = d.length === 12 && d.startsWith('91') ? d.slice(2) : d.length === 11 && d.startsWith('0') ? d.slice(1) : d;
  return n.length >= 7 && n.length <= 15 ? n : '';
}
const emailOk = (e: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e) && e.length <= 200;

type Scope = {all: boolean; write: boolean; admin: boolean; actor: Actor};
async function scope(db: Db, actor: Actor | null): Promise<Scope> {
  if (!actor) throw new Denied(403, 'Sign in to continue.');
  const all = await can(db, actor, 'leads.read_all');
  if (!all) await requirePermission(db, actor, 'leads.read_assigned');
  return {all, write: await can(db, actor, 'leads.write'), admin: await can(db, actor, 'leads.assign'), actor};
}
const needWrite = (s: Scope) => { if (!s.write) throw new Denied(403, 'You can view the follow-up centre but not change it.'); };
const mine = (r: any, id: string) => r.owner_id === id || String(r.co_owner_ids || '').split(',').includes(id);
async function load(db: Db, s: Scope, id: string) {
  const r = await db.prepare('SELECT * FROM fc_enquiries WHERE id=?').bind(id).first<any>();
  if (!r || (!s.all && !mine(r, s.actor.id))) throw new Denied(404, 'Enquiry not found.');
  return r;
}
const shape = (r: any) => ({
  id: r.id, track: r.track as Track, name: r.name, organisation: r.organisation, phone: r.phone, email: r.email, source: r.source, sourceDetail: r.source_detail,
  interest: r.interest, requirement: r.requirement, stage: r.stage, ownerId: r.owner_id, ownerName: r.owner_name ?? null, coOwnerIds: String(r.co_owner_ids || '').split(',').filter(Boolean),
  handoffNote: r.handoff_note, handedOffAt: num(r.handed_off_at), nextAction: r.next_action, nextActionDue: num(r.next_action_due), lastContactAt: num(r.last_contact_at),
  demoAt: num(r.demo_at), demoMode: r.demo_mode, demoStatus: r.demo_status, qualified: Number(r.qualified) === 1, qualifiedReasons: String(r.qualified_reasons || '').split(',').filter(Boolean),
  outcome: r.outcome, outcomeReason: r.outcome_reason, outcomeAt: num(r.outcome_at), legacy: Number(r.legacy) === 1, legacyRef: r.legacy_ref, needsReply: Number(r.needs_reply) === 1, lastInboundAt: num(r.last_inbound_at), created: num(r.created)!, updated: num(r.updated)!,
});
export type Enquiry = ReturnType<typeof shape>;

/** Why an enquiry needs attention. Closed enquiries (won, lost, on hold) never raise a flag. */
export function flagsOf(e: Pick<Enquiry, 'track' | 'outcome' | 'nextActionDue' | 'lastContactAt' | 'created' | 'ownerId'> & {needsReply?: boolean; lastInboundAt?: number | null}, now: number) {
  if (e.outcome) return {overdue: false, today: false, week: false, noNext: false, stale: false, unassigned: false, neverContacted: false, reply: false};
  const due = e.nextActionDue, today0 = istDayStart(now);
  return {
    overdue: due !== null && due < now,
    today: due !== null && due >= today0 && due < today0 + DAY,
    week: due !== null && due >= today0 && due < today0 + 7 * DAY,
    noNext: due === null,
    stale: now - Math.max(e.lastContactAt ?? e.created, e.lastInboundAt ?? 0) > STALE_DAYS[e.track] * DAY,
    reply: !!e.needsReply,
    unassigned: !e.ownerId,
    neverContacted: e.lastContactAt === null && now - e.created > FIRST_CONTACT_MS,
  };
}

export const VIEWS = ['all', 'reply', 'today', 'overdue', 'week', 'no_next', 'stale', 'unassigned', 'handoff', 'demos', 'qualified', 'closed'] as const;
export type View = (typeof VIEWS)[number];

export async function listEnquiries(db: Db, actor: Actor | null, o: {track?: unknown; view?: unknown; q?: unknown; owner?: unknown; now?: number} = {}) {
  const s = await scope(db, actor), now = o.now ?? Date.now();
  const track: Track = isTrack(o.track) ? o.track : 'school', view = (VIEWS as readonly string[]).includes(String(o.view)) ? String(o.view) as View : 'all';
  const rows = (await db.prepare(`SELECT e.*,s.name AS owner_name FROM fc_enquiries e LEFT JOIN students s ON s.id=e.owner_id WHERE e.track=? ${s.all ? '' : "AND (e.owner_id=? OR ','||e.co_owner_ids||',' LIKE ?)"} ORDER BY e.updated DESC LIMIT 3000`)
    .bind(...[track, ...(s.all ? [] : [s.actor.id, `%,${s.actor.id},%`])]).all()).results as any[];
  let list = rows.map(shape).map(e => ({...e, flags: flagsOf(e, now)}));
  const counts: Record<string, number> = {all: 0, reply: 0, today: 0, overdue: 0, week: 0, no_next: 0, stale: 0, unassigned: 0, handoff: 0, demos: 0, qualified: 0, closed: 0};
  for (const e of list) {
    if (e.outcome) { counts.closed++; continue; }
    counts.all++;
    if (e.flags.reply) counts.reply++;
    if (e.flags.today) counts.today++;
    if (e.flags.overdue) counts.overdue++;
    if (e.flags.week) counts.week++;
    if (e.flags.noNext) counts.no_next++;
    if (e.flags.stale) counts.stale++;
    if (e.flags.unassigned) counts.unassigned++;
    if (e.stage === 'handoff') counts.handoff++;
    if (e.demoStatus === 'booked') counts.demos++;
    if (e.qualified) counts.qualified++;
  }
  const q = t(o.q, 80).toLowerCase(), owner = t(o.owner, 100);
  const keep: Record<View, (e: (typeof list)[number]) => boolean> = {
    all: e => !e.outcome, reply: e => e.flags.reply, today: e => e.flags.today || e.flags.overdue, overdue: e => e.flags.overdue, week: e => e.flags.week, no_next: e => e.flags.noNext && !e.outcome, stale: e => e.flags.stale,
    unassigned: e => e.flags.unassigned, handoff: e => !e.outcome && e.stage === 'handoff', demos: e => !e.outcome && e.demoStatus === 'booked', qualified: e => !e.outcome && e.qualified, closed: e => !!e.outcome,
  };
  list = list.filter(keep[view]);
  if (owner) list = list.filter(e => (owner === 'none' ? !e.ownerId : e.ownerId === owner || e.coOwnerIds.includes(owner)));
  if (q) list = list.filter(e => `${e.name} ${e.organisation} ${e.phone} ${e.email} ${e.interest} ${e.requirement}`.toLowerCase().includes(q));
  list.sort((a, b) => (a.nextActionDue ?? Infinity) - (b.nextActionDue ?? Infinity) || b.updated - a.updated);
  return {track, view, counts, enquiries: list.slice(0, 500), truncated: list.length > 500, canWrite: s.write, canAdmin: s.admin, me: s.actor.id, staleDays: STALE_DAYS, stages: STAGES[track]};
}

export async function getEnquiry(db: Db, actor: Actor | null, id: string) {
  const s = await scope(db, actor), r = await load(db, s, id);
  const owner = r.owner_id ? await db.prepare('SELECT name FROM students WHERE id=?').bind(r.owner_id).first<{name: string}>() : null;
  const followups = (await db.prepare('SELECT f.id,f.kind,f.note,f.due,f.done_at,f.result,f.assignee_id,a.name AS assignee FROM fc_followups f LEFT JOIN students a ON a.id=f.assignee_id WHERE f.enquiry_id=? ORDER BY (f.done_at IS NOT NULL), f.due LIMIT 100').bind(id).all()).results as any[];
  const notes = (await db.prepare('SELECT n.id,n.kind,n.note,n.created,s.name AS by FROM fc_notes n LEFT JOIN students s ON s.id=n.staff_id WHERE n.enquiry_id=? ORDER BY n.created DESC LIMIT 100').bind(id).all()).results as any[];
  await audit(db, s.actor, 'fc-view', id);
  return {enquiry: {...shape({...r, owner_name: owner?.name ?? null}), flags: flagsOf(shape(r), Date.now())}, followups: followups.map(f => ({id: f.id, kind: f.kind, note: f.note, due: Number(f.due), doneAt: num(f.done_at), result: f.result, assigneeId: f.assignee_id, assignee: f.assignee})),
    notes: notes.map(n => ({id: n.id, kind: n.kind, note: n.note, created: Number(n.created), by: n.by})), stages: STAGES[r.track as Track]};
}

export type EnquiryInput = {track?: unknown; name?: unknown; organisation?: unknown; phone?: unknown; email?: unknown; source?: unknown; sourceDetail?: unknown; interest?: unknown; requirement?: unknown; ownerId?: unknown; nextAction?: unknown; nextActionDue?: unknown; allowDuplicate?: unknown};

async function activeStaff(db: Db, id: string) {
  return db.prepare("SELECT id,name,role FROM students WHERE id=? AND active=1 AND role IN ('counsellor','admin','institute_admin','super_admin')").bind(id).first<{id: string; name: string; role: string}>();
}

export async function createEnquiry(db: Db, actor: Actor | null, input: EnquiryInput, now = Date.now()) {
  const s = await scope(db, actor); needWrite(s);
  if (!isTrack(input.track)) throw new Denied(400, 'Choose School or Business.');
  const track = input.track, name = t(input.name, 120);
  if (name.length < 2) throw new Denied(400, 'Enter a name of at least 2 characters.');
  const phoneRaw = t(input.phone, 40), phone = cleanPhone(phoneRaw), email = t(input.email, 200).toLowerCase();
  if (phoneRaw && !phone) throw new Denied(400, 'That phone number does not look right. Leave it blank if you do not have it yet.');
  if (email && !emailOk(email)) throw new Denied(400, 'That email address does not look right. Leave it blank if you do not have it yet.');
  const source = (SOURCES as readonly string[]).includes(String(input.source)) ? String(input.source) : 'other';
  if (!input.allowDuplicate && (phone || email)) {
    const dup = await db.prepare("SELECT id,name FROM fc_enquiries WHERE track=? AND outcome='' AND ((?<>'' AND phone=?) OR (?<>'' AND email=?)) LIMIT 1").bind(track, phone, phone, email, email).first<{id: string; name: string}>();
    if (dup) throw new Denied(409, `An open enquiry already uses this phone or email (${dup.name}). Open it instead, or save again to add a second record.`);
  }
  let ownerId = s.all || s.admin ? t(input.ownerId, 100) || s.actor.id : s.actor.id;
  if (ownerId !== s.actor.id && !(await activeStaff(db, ownerId))) throw new Denied(400, 'Choose an active counsellor or administrator as owner.');
  let due: number;
  if (input.nextActionDue === undefined || input.nextActionDue === null || input.nextActionDue === '') due = now + FIRST_CONTACT_MS;
  else { const m = moment(input.nextActionDue, 'The next action time', {required: true}); if (!m.ok) throw new Denied(400, m.error); due = m.value; }
  const action = t(input.nextAction, 200) || 'Make first contact';
  const id = crypto.randomUUID();
  await db.prepare(`INSERT INTO fc_enquiries(id,track,name,organisation,phone,email,source,source_detail,interest,requirement,stage,owner_id,next_action,next_action_due,created_by,created,updated)
    VALUES(?,?,?,?,?,?,?,?,?,?,'new',?,?,?,?,?,?)`).bind(id, track, name, t(input.organisation, 160), phone, email, source, t(input.sourceDetail, 200), t(input.interest, 200), t(input.requirement, 2000), ownerId, action, due, s.actor.id, now, now).run();
  await db.prepare('INSERT INTO fc_followups(id,enquiry_id,kind,note,due,assignee_id,created_by,created) VALUES(?,?,?,?,?,?,?,?)').bind(crypto.randomUUID(), id, 'call', action, due, ownerId, s.actor.id, now).run();
  if (ownerId !== s.actor.id) await notify(db, [ownerId], {kind: 'fc.assigned', title: `New enquiry assigned to you: ${name}`, link: '/admin/follow-up', dedupeKey: `fc-assigned:${id}:${ownerId}`}, now);
  await audit(db, s.actor, 'fc-create', id, {track, source});
  return {id};
}

/** Edits the details, not the stage. Fields left out stay as they are; a blank string means "not known yet". */
export async function updateEnquiry(db: Db, actor: Actor | null, id: string, p: Record<string, unknown>, now = Date.now()) {
  const s = await scope(db, actor); needWrite(s);
  const r = await load(db, s, id);
  if (r.outcome && !s.admin) throw new Denied(409, 'This enquiry is closed. An administrator can re-open it.');
  const set: string[] = [], vals: unknown[] = [];
  const put = (col: string, v: unknown) => { set.push(`${col}=?`); vals.push(v); };
  if ('name' in p) { const n = t(p.name, 120); if (n.length < 2) throw new Denied(400, 'Enter a name of at least 2 characters.'); put('name', n); }
  for (const [k, col, max] of [['organisation', 'organisation', 160], ['sourceDetail', 'source_detail', 200], ['interest', 'interest', 200], ['requirement', 'requirement', 2000], ['demoMode', 'demo_mode', 40], ['nextAction', 'next_action', 200]] as const) if (k in p) put(col, t(p[k], max));
  if ('phone' in p) { const raw = t(p.phone, 40), ph = cleanPhone(raw); if (raw && !ph) throw new Denied(400, 'That phone number does not look right.'); put('phone', ph); }
  if ('email' in p) { const em = t(p.email, 200).toLowerCase(); if (em && !emailOk(em)) throw new Denied(400, 'That email address does not look right.'); put('email', em); }
  if ('source' in p) { if (!(SOURCES as readonly string[]).includes(String(p.source))) throw new Denied(400, 'Unknown source.'); put('source', String(p.source)); }
  if ('nextActionDue' in p) {
    if (p.nextActionDue === null || p.nextActionDue === '') { if (!r.outcome) throw new Denied(400, 'An open enquiry needs a next action date. Close it instead if there is nothing left to do.'); put('next_action_due', null); }
    else { const m = moment(p.nextActionDue, 'The next action time', {required: true}); if (!m.ok) throw new Denied(400, m.error); put('next_action_due', m.value); }
  }
  if ('demoAt' in p) { if (p.demoAt === null || p.demoAt === '') put('demo_at', null); else { const m = moment(p.demoAt, 'The booking time', {required: true}); if (!m.ok) throw new Denied(400, m.error); put('demo_at', m.value); } }
  if ('demoStatus' in p) { const d = String(p.demoStatus ?? ''); if (d && !(DEMO_STATUSES as readonly string[]).includes(d)) throw new Denied(400, 'Unknown booking status.'); put('demo_status', d); }
  if ('qualified' in p) put('qualified', p.qualified ? 1 : 0);
  if ('qualifiedReasons' in p) { const rs = (Array.isArray(p.qualifiedReasons) ? p.qualifiedReasons : []).map(String).filter(x => (QUALIFIED_REASONS as readonly string[]).includes(x)); put('qualified_reasons', [...new Set(rs)].join(',')); }
  if ('qualified' in p && p.qualified && !('qualifiedReasons' in p) && !String(r.qualified_reasons)) throw new Denied(400, 'Tick at least one reason the enquiry is qualified.');
  if (!set.length) return {ok: true};
  set.push('updated=?'); vals.push(now);
  await db.prepare(`UPDATE fc_enquiries SET ${set.join(',')} WHERE id=?`).bind(...vals, id).run();
  await audit(db, s.actor, 'fc-update', id, {fields: Object.keys(p).filter(k => k !== 'base')});
  return {ok: true};
}

/** Moves an enquiry to another stage of its own track. Open stages need a next action; closing needs a reason (lost, on hold); re-opening a closed enquiry is for administrators and needs a reason. */
export async function moveStage(db: Db, actor: Actor | null, id: string, stage: unknown, o: {reason?: unknown; detail?: unknown; nextAction?: unknown; nextActionDue?: unknown} = {}, now = Date.now()) {
  const s = await scope(db, actor); needWrite(s);
  const r = await load(db, s, id), track = r.track as Track, to = stageOf(track, String(stage));
  if (!to) throw new Denied(400, 'Unknown stage.');
  if (to.id === r.stage) return {ok: true};
  const from = stageOf(track, r.stage);
  if (from && from.kind !== 'open' && !s.admin) throw new Denied(403, 'Only an administrator can re-open a closed enquiry.');
  if (from && from.kind !== 'open' && to.kind === 'open' && t(o.reason, 300).length < 10) throw new Denied(400, 'Give a reason (at least 10 characters) for re-opening this enquiry.');
  if (to.kind === 'won' && !s.admin) throw new Denied(403, track === 'school' ? 'Only an administrator can mark an admission as confirmed.' : 'Only an administrator can mark an opportunity as won.');
  let outcome = '', reason = '';
  if (to.kind === 'lost') {
    reason = String(o.reason ?? '');
    if (!(LOST_REASONS as readonly string[]).includes(reason)) throw new Denied(400, 'Choose why this was lost.');
    if (reason === 'other' && t(o.detail, 300).length < 3) throw new Denied(400, 'Say briefly why this was lost.');
    outcome = 'lost';
  } else if (to.kind === 'hold') {
    reason = t(o.detail, 300); if (reason.length < 5) throw new Denied(400, 'Say briefly why this is on hold and when to look again.');
    outcome = 'hold';
  } else if (to.kind === 'won') outcome = 'won';
  let due: number | null = num(r.next_action_due), action = String(r.next_action || '');
  if (outcome) { due = null; action = ''; }
  else {
    if (o.nextActionDue !== undefined && o.nextActionDue !== null && o.nextActionDue !== '') { const m = moment(o.nextActionDue, 'The next action time', {required: true}); if (!m.ok) throw new Denied(400, m.error); due = m.value; }
    if (t(o.nextAction, 200)) action = t(o.nextAction, 200);
    if (due === null) throw new Denied(400, 'Set the next action and its date before moving this enquiry.');
    if (!action) action = 'Follow up';
  }
  const demoStatus = to.id === 'demo_booked' || to.id === 'discovery_booked' ? (r.demo_status || 'booked') : to.id === 'demo_done' ? 'attended' : r.demo_status;
  const upd = await db.prepare(`UPDATE fc_enquiries SET stage=?,outcome=?,outcome_reason=?,outcome_at=?,next_action=?,next_action_due=?,demo_status=?,updated=?,
      last_contact_at=COALESCE(last_contact_at,?::bigint) WHERE id=? AND stage=?`).bind(to.id, outcome, reason, outcome ? now : null, action, due, demoStatus, now, to.id === 'new' ? null : now, id, r.stage).run();
  if (!upd.meta.changes) throw new Denied(409, 'This enquiry was just changed by someone else. Reload and try again.');
  if (outcome) {
    await db.prepare('UPDATE fc_followups SET done_at=?,done_by=?,result=? WHERE enquiry_id=? AND done_at IS NULL').bind(now, s.actor.id, 'Closed with the enquiry', id).run();
    await db.prepare('UPDATE fc_enquiries SET needs_reply=0 WHERE id=?').bind(id).run();
  }
  await db.prepare('INSERT INTO fc_notes(id,enquiry_id,staff_id,kind,note,created) VALUES(?,?,?,?,?,?)').bind(crypto.randomUUID(), id, s.actor.id, 'stage', `Moved from ${from?.label ?? r.stage} to ${to.label}${reason ? `: ${reason}${t(o.detail, 300) && to.kind === 'lost' ? ' (' + t(o.detail, 300) + ')' : ''}` : ''}${from && from.kind !== 'open' && to.kind === 'open' ? `. Re-opened: ${t(o.reason, 300)}` : ''}`, now).run();
  await audit(db, s.actor, 'fc-stage', id, {from: r.stage, to: to.id, ...(reason ? {reason} : {})});
  return {ok: true};
}

/** Counsellor handoff: the owner (or an administrator) passes the enquiry on with a note the next person reads first. */
export async function handoff(db: Db, actor: Actor | null, id: string, toId: unknown, note: unknown, now = Date.now()) {
  const s = await scope(db, actor); needWrite(s);
  const r = await load(db, s, id);
  if (!s.admin && r.owner_id !== s.actor.id) throw new Denied(403, 'Only the owner or an administrator can hand this enquiry over.');
  const n = t(note, 1000); if (n.length < 10) throw new Denied(400, 'Write a handoff note of at least 10 characters: what was discussed and what the next person should do.');
  const to = await activeStaff(db, String(toId ?? ''));
  if (!to) throw new Denied(400, 'Choose an active counsellor or administrator.');
  if (to.id === r.owner_id) throw new Denied(400, 'This person already owns the enquiry.');
  const move = r.track === 'school' && ['new', 'contacted', 'requirement'].includes(r.stage);
  await db.batch([
    db.prepare('UPDATE fc_enquiries SET owner_id=?,handoff_note=?,handed_off_at=?,stage=CASE WHEN ?::boolean THEN ? ELSE stage END,updated=? WHERE id=?').bind(to.id, n, now, move, 'handoff', now, id),
    db.prepare("UPDATE fc_followups SET assignee_id=? WHERE enquiry_id=? AND done_at IS NULL").bind(to.id, id),
    db.prepare('INSERT INTO fc_notes(id,enquiry_id,staff_id,kind,note,created) VALUES(?,?,?,?,?,?)').bind(crypto.randomUUID(), id, s.actor.id, 'handoff', `Handed over to ${to.name}: ${n}`, now),
  ]);
  await notify(db, [to.id], {kind: 'fc.handoff', title: `Enquiry handed to you: ${r.name}`, body: n.slice(0, 140), link: '/admin/follow-up', dedupeKey: `fc-handoff:${id}:${now}`}, now);
  await audit(db, s.actor, 'fc-handoff', id, {from: r.owner_id, to: to.id});
  return {ok: true};
}

export async function setCoOwners(db: Db, actor: Actor | null, id: string, ids: unknown, now = Date.now()) {
  const s = await scope(db, actor); needWrite(s);
  const r = await load(db, s, id);
  if (!s.admin && r.owner_id !== s.actor.id) throw new Denied(403, 'Only the owner or an administrator can share this enquiry.');
  const want = [...new Set((Array.isArray(ids) ? ids : []).map(x => t(x, 100)).filter(Boolean))].filter(x => x !== r.owner_id).slice(0, 5);
  for (const x of want) if (!(await activeStaff(db, x))) throw new Denied(400, 'Co-owners must be active counsellors or administrators.');
  await db.prepare('UPDATE fc_enquiries SET co_owner_ids=?,updated=? WHERE id=?').bind(want.join(','), now, id).run();
  const added = want.filter(x => !String(r.co_owner_ids || '').split(',').includes(x));
  if (added.length) await notify(db, added, {kind: 'fc.shared', title: `You were added to an enquiry: ${r.name}`, link: '/admin/follow-up', dedupeKey: `fc-shared:${id}:${added.join('')}`}, now);
  await audit(db, s.actor, 'fc-share', id, {coOwners: want});
  return {ok: true};
}

export async function addNote(db: Db, actor: Actor | null, id: string, note: unknown, contacted = false, now = Date.now()) {
  const s = await scope(db, actor); needWrite(s);
  await load(db, s, id);
  const n = t(note, 2000); if (n.length < 3) throw new Denied(400, 'Write at least 3 characters.');
  await db.batch([
    db.prepare('INSERT INTO fc_notes(id,enquiry_id,staff_id,kind,note,created) VALUES(?,?,?,?,?,?)').bind(crypto.randomUUID(), id, s.actor.id, contacted ? 'contact' : 'note', n, now),
    db.prepare('UPDATE fc_enquiries SET updated=?,last_contact_at=CASE WHEN ?::boolean THEN ?::bigint ELSE last_contact_at END,needs_reply=CASE WHEN ?::boolean THEN 0 ELSE needs_reply END WHERE id=?').bind(now, contacted, now, contacted, id),
  ]);
  await audit(db, s.actor, 'fc-note', id);
  return {ok: true};
}

/** Earliest open follow-up becomes the enquiry's next action; with none left, an open enquiry shows "No next step" until someone sets one. */
export async function syncNext(db: Db, id: string, now: number) {
  const e = await db.prepare('SELECT outcome FROM fc_enquiries WHERE id=?').bind(id).first<{outcome: string}>();
  if (!e || e.outcome) return;
  const f = await db.prepare('SELECT kind,note,due FROM fc_followups WHERE enquiry_id=? AND done_at IS NULL ORDER BY due LIMIT 1').bind(id).first<any>();
  await db.prepare('UPDATE fc_enquiries SET next_action=?,next_action_due=?,updated=? WHERE id=?').bind(f ? (f.note || `Follow up by ${f.kind}`) : '', f ? Number(f.due) : null, now, id).run();
}

export async function scheduleFollowup(db: Db, actor: Actor | null, id: string, o: {kind?: unknown; due?: unknown; note?: unknown; assigneeId?: unknown}, now = Date.now()) {
  const s = await scope(db, actor); needWrite(s);
  const r = await load(db, s, id);
  if (r.outcome) throw new Denied(409, 'This enquiry is closed. Re-open it to schedule more work.');
  const m = moment(o.due, 'The follow-up time', {required: true}); if (!m.ok) throw new Denied(400, m.error);
  const kind = (KINDS as readonly string[]).includes(String(o.kind)) ? String(o.kind) : 'call', note = t(o.note, 300);
  let assignee = t(o.assigneeId, 100) || r.owner_id || s.actor.id;
  if (assignee !== s.actor.id && !(await activeStaff(db, assignee))) throw new Denied(400, 'Choose an active counsellor or administrator.');
  const fid = crypto.randomUUID();
  await db.prepare('INSERT INTO fc_followups(id,enquiry_id,kind,note,due,assignee_id,created_by,created) VALUES(?,?,?,?,?,?,?,?)').bind(fid, id, kind, note, m.value, assignee, s.actor.id, now).run();
  await syncNext(db, id, now);
  await audit(db, s.actor, 'fc-followup', id, {kind});
  return {id: fid};
}

/** Marks a follow-up done with what happened. `next` schedules the next one in the same step so an open enquiry is never left without one. */
export async function completeFollowup(db: Db, actor: Actor | null, followupId: string, o: {result?: unknown; next?: {kind?: unknown; due?: unknown; note?: unknown}} = {}, now = Date.now()) {
  const s = await scope(db, actor); needWrite(s);
  const f = await db.prepare('SELECT id,enquiry_id,done_at FROM fc_followups WHERE id=?').bind(followupId).first<any>();
  if (!f) throw new Denied(404, 'Follow-up not found.');
  const r = await load(db, s, f.enquiry_id);
  if (f.done_at) throw new Denied(409, 'This follow-up is already done.');
  const result = t(o.result, 500);
  if (result.length < 3) throw new Denied(400, 'Say what happened (at least 3 characters), for example "No answer, will try again tomorrow".');
  await db.prepare('UPDATE fc_followups SET done_at=?,done_by=?,result=? WHERE id=? AND done_at IS NULL').bind(now, s.actor.id, result, followupId).run();
  await db.prepare('INSERT INTO fc_notes(id,enquiry_id,staff_id,kind,note,created) VALUES(?,?,?,?,?,?)').bind(crypto.randomUUID(), f.enquiry_id, s.actor.id, 'contact', result, now).run();
  await db.prepare('UPDATE fc_enquiries SET last_contact_at=?,updated=?,needs_reply=0 WHERE id=?').bind(now, now, f.enquiry_id).run();
  if (o.next && o.next.due) await scheduleFollowup(db, actor, f.enquiry_id, o.next, now);
  else await syncNext(db, f.enquiry_id, now);
  await audit(db, s.actor, 'fc-followup-done', f.enquiry_id);
  return {ok: true, enquiry: r.id};
}

export async function snoozeFollowup(db: Db, actor: Actor | null, followupId: string, due: unknown, now = Date.now()) {
  const s = await scope(db, actor); needWrite(s);
  const f = await db.prepare('SELECT id,enquiry_id,done_at FROM fc_followups WHERE id=?').bind(followupId).first<any>();
  if (!f) throw new Denied(404, 'Follow-up not found.');
  await load(db, s, f.enquiry_id);
  if (f.done_at) throw new Denied(409, 'This follow-up is already done.');
  const m = moment(due, 'The new time', {required: true, future: true, now}); if (!m.ok) throw new Denied(400, m.error);
  await db.prepare('UPDATE fc_followups SET due=? WHERE id=?').bind(m.value, followupId).run();
  await syncNext(db, f.enquiry_id, now);
  await audit(db, s.actor, 'fc-followup-snooze', f.enquiry_id);
  return {ok: true};
}

// ---- Dashboards ---------------------------------------------------------------------------------------------------------------
export async function dashboard(db: Db, actor: Actor | null, trackIn: unknown, now = Date.now()) {
  const s = await scope(db, actor), track: Track = isTrack(trackIn) ? trackIn : 'school';
  const rows = (await db.prepare(`SELECT e.*,s.name AS owner_name FROM fc_enquiries e LEFT JOIN students s ON s.id=e.owner_id WHERE e.track=? ${s.all ? '' : "AND (e.owner_id=? OR ','||e.co_owner_ids||',' LIKE ?)"} LIMIT 5000`)
    .bind(...[track, ...(s.all ? [] : [s.actor.id, `%,${s.actor.id},%`])]).all()).results as any[];
  const all = rows.map(shape).map(e => ({...e, flags: flagsOf(e, now)})), open = all.filter(e => !e.outcome);
  const weekAgo = now - 7 * DAY, twoWeeks = now - 14 * DAY, monthAgo = now - 30 * DAY;
  const by = <K extends string>(list: typeof all, key: (e: (typeof all)[number]) => K) => { const m = new Map<K, number>(); for (const e of list) m.set(key(e), (m.get(key(e)) ?? 0) + 1); return m; };
  const stageCounts = STAGES[track].map(st => ({id: st.id, label: st.label, kind: st.kind, count: all.filter(e => e.stage === st.id).length}));
  const sources = [...by(all.filter(e => e.created >= monthAgo), e => e.source)].map(([k, v]) => ({source: k, count: v})).sort((a, b) => b.count - a.count);
  const owners = [...new Set(open.map(e => e.ownerId ?? ''))].map(oid => {
    const mine_ = open.filter(e => (e.ownerId ?? '') === oid);
    return {ownerId: oid || null, name: mine_[0]?.ownerName ?? 'Unassigned', open: mine_.length, overdue: mine_.filter(e => e.flags.overdue).length, noNext: mine_.filter(e => e.flags.noNext).length};
  }).sort((a, b) => b.overdue - a.overdue || b.open - a.open);
  const won = all.filter(e => e.outcome === 'won'), lost = all.filter(e => e.outcome === 'lost'), decided = won.length + lost.length;
  const lostReasons = [...by(lost, e => e.outcomeReason || 'unknown')].map(([k, v]) => ({reason: k, count: v})).sort((a, b) => b.count - a.count);
  const fu = (await db.prepare(`SELECT f.due,f.done_at FROM fc_followups f JOIN fc_enquiries e ON e.id=f.enquiry_id WHERE e.track=? AND f.due>=? AND f.due<=? ${s.all ? '' : "AND (e.owner_id=? OR ','||e.co_owner_ids||',' LIKE ?)"}`)
    .bind(...[track, monthAgo, now, ...(s.all ? [] : [s.actor.id, `%,${s.actor.id},%`])]).all()).results as any[];
  const onTime = fu.filter(f => f.done_at !== null && Number(f.done_at) <= Number(f.due) + DAY).length;
  const demoBooked = all.filter(e => e.demoStatus !== '').length, demoAttended = all.filter(e => e.demoStatus === 'attended').length, noShow = all.filter(e => e.demoStatus === 'no_show').length;
  return {
    track, generatedAt: now,
    headline: {open: open.length, overdue: open.filter(e => e.flags.overdue).length, dueToday: open.filter(e => e.flags.today).length, noNext: open.filter(e => e.flags.noNext).length, stale: open.filter(e => e.flags.stale).length,
      neverContacted: open.filter(e => e.flags.neverContacted).length, unassigned: open.filter(e => e.flags.unassigned).length, qualified: open.filter(e => e.qualified).length},
    inflow: {thisWeek: all.filter(e => e.created >= weekAgo).length, lastWeek: all.filter(e => e.created >= twoWeeks && e.created < weekAgo).length},
    outcomes: {won: won.length, lost: lost.length, hold: all.filter(e => e.outcome === 'hold').length, winRate: decided ? Math.round(100 * won.length / decided) : null},
    bookings: {booked: demoBooked, attended: demoAttended, noShow, attendRate: demoAttended + noShow ? Math.round(100 * demoAttended / (demoAttended + noShow)) : null},
    followups: {dueLast30: fu.length, doneOnTime: onTime, onTimeRate: fu.length ? Math.round(100 * onTime / fu.length) : null},
    stages: stageCounts, sources, owners, lostReasons, unknowns: {phone: open.filter(e => !e.phone).length, email: open.filter(e => !e.email).length, requirement: open.filter(e => !e.requirement).length, interest: open.filter(e => !e.interest).length},
  };
}

export async function weeklyReview(db: Db, actor: Actor | null, trackIn: unknown, now = Date.now()) {
  const s = await scope(db, actor), track: Track = isTrack(trackIn) ? trackIn : 'school', weekAgo = now - 7 * DAY;
  const d = await dashboard(db, actor, track, now);
  const list = (await listEnquiries(db, actor, {track, view: 'all', now})).enquiries;
  const closedWeek = (await db.prepare(`SELECT id,name,stage,outcome,outcome_reason,outcome_at FROM fc_enquiries WHERE track=? AND outcome<>'' AND outcome_at>=? ${s.all ? '' : "AND (owner_id=? OR ','||co_owner_ids||',' LIKE ?)"} ORDER BY outcome_at DESC LIMIT 100`)
    .bind(...[track, weekAgo, ...(s.all ? [] : [s.actor.id, `%,${s.actor.id},%`])]).all()).results as any[];
  const decisions = await db.prepare("SELECT d.id,d.title,d.decision,d.decided_on,s.name AS by FROM fc_decisions d LEFT JOIN students s ON s.id=d.decided_by WHERE (d.track=? OR d.track='both') AND d.decided_on>=? ORDER BY d.decided_on DESC LIMIT 50").bind(track, weekAgo).all();
  const slim = (e: (typeof list)[number]) => ({id: e.id, name: e.name, organisation: e.organisation, stage: e.stage, ownerName: e.ownerName, nextAction: e.nextAction, nextActionDue: e.nextActionDue, lastContactAt: e.lastContactAt});
  return {track, from: weekAgo, to: now, summary: d, overdue: list.filter(e => e.flags.overdue).slice(0, 50).map(slim), stale: list.filter(e => e.flags.stale && !e.flags.overdue).slice(0, 50).map(slim), noNext: list.filter(e => e.flags.noNext).slice(0, 50).map(slim),
    closed: closedWeek.map(c => ({id: c.id, name: c.name, outcome: c.outcome, reason: c.outcome_reason, at: Number(c.outcome_at)})), decisions: decisions.results.map((x: any) => ({id: x.id, title: x.title, decision: x.decision, decidedOn: Number(x.decided_on), by: x.by}))};
}

// ---- Decision log (append-only) -----------------------------------------------------------------------------------------------
export async function listDecisions(db: Db, actor: Actor | null, trackIn?: unknown) {
  const s = await scope(db, actor);
  const tr = isTrack(trackIn) ? trackIn : null;
  const rows = (await db.prepare(`SELECT d.id,d.track,d.title,d.decision,d.reason,d.enquiry_id,d.decided_on,s.name AS by FROM fc_decisions d LEFT JOIN students s ON s.id=d.decided_by ${tr ? "WHERE d.track IN (?, 'both')" : ''} ORDER BY d.decided_on DESC LIMIT 200`).bind(...(tr ? [tr] : [])).all()).results as any[];
  return {canAdd: s.admin, decisions: rows.map(d => ({id: d.id, track: d.track, title: d.title, decision: d.decision, reason: d.reason, enquiryId: d.enquiry_id, decidedOn: Number(d.decided_on), by: d.by}))};
}
export async function addDecision(db: Db, actor: Actor | null, o: {track?: unknown; title?: unknown; decision?: unknown; reason?: unknown; decidedOn?: unknown; enquiryId?: unknown}, now = Date.now()) {
  const s = await scope(db, actor);
  if (!s.admin) throw new Denied(403, 'Only an administrator can record a decision.');
  const title = t(o.title, 160), decision = t(o.decision, 1500), reason = t(o.reason, 1500);
  if (title.length < 4) throw new Denied(400, 'Give the decision a short title.');
  if (decision.length < 10) throw new Denied(400, 'Write the decision itself (at least 10 characters).');
  const track = isTrack(o.track) ? o.track : 'both';
  let on = now;
  if (o.decidedOn !== undefined && o.decidedOn !== null && o.decidedOn !== '') { const m = moment(o.decidedOn, 'The decision date', {required: true}); if (!m.ok) throw new Denied(400, m.error); if (m.value > now + DAY) throw new Denied(400, 'The decision date cannot be in the future.'); on = m.value; }
  const enq = t(o.enquiryId, 100) || null;
  if (enq && !await db.prepare('SELECT id FROM fc_enquiries WHERE id=?').bind(enq).first()) throw new Denied(400, 'That enquiry was not found.');
  const id = crypto.randomUUID();
  await db.prepare('INSERT INTO fc_decisions(id,track,title,decision,reason,enquiry_id,decided_by,decided_on,created) VALUES(?,?,?,?,?,?,?,?,?)').bind(id, track, title, decision, reason, enq, s.actor.id, on, now).run();
  await audit(db, s.actor, 'fc-decision', id, {track});
  return {id};
}

// ---- Import --------------------------------------------------------------------------------------------------------------------
export const IMPORT_FIELDS = ['name', 'organisation', 'phone', 'email', 'source', 'interest', 'requirement', 'stage', 'owner_email', 'next_action', 'next_action_due', 'last_contact'] as const;
export type ImportField = (typeof IMPORT_FIELDS)[number];
const MAX_IMPORT = 1000;
const SOURCE_WORDS: [RegExp, string][] = [[/whats\s*app|wa\b/i, 'whatsapp'], [/call|phone|tele/i, 'call'], [/web|site|form|online/i, 'website'], [/walk|visit|centre|center/i, 'walk_in'], [/refer|friend/i, 'referral'], [/event|camp|fair|seminar/i, 'event'], [/insta|face|social|linkedin|youtube/i, 'social']];
const guessSource = (v: string) => (SOURCES as readonly string[]).includes(v.toLowerCase()) ? v.toLowerCase() : SOURCE_WORDS.find(([re]) => re.test(v))?.[1] ?? (v ? 'legacy' : 'other');
function parseWhen(v: string): number | null {
  if (!v) return null;
  const m = v.match(/^(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{2,4})$/);   // Indian day-first dates
  if (m) { const y = Number(m[3]) < 100 ? 2000 + Number(m[3]) : Number(m[3]); const tm = Date.UTC(y, Number(m[2]) - 1, Number(m[1]), 10, 0) - IST; return Number.isFinite(tm) ? tm : null; }
  const d = new Date(v).getTime(); return Number.isFinite(d) ? d : null;
}

/** Checks every row and, with commit=true, saves the good ones as legacy records. Rows with problems are listed with the reason, never dropped silently. */
export async function importRows(db: Db, actor: Actor | null, o: {track?: unknown; filename?: unknown; rows?: unknown; mapping?: unknown; commit?: unknown}, now = Date.now()) {
  const s = await scope(db, actor);
  if (!s.admin) throw new Denied(403, 'Only an administrator can import records.');
  if (!isTrack(o.track)) throw new Denied(400, 'Choose School or Business.');
  const track = o.track, rows = Array.isArray(o.rows) ? o.rows as Record<string, unknown>[] : [];
  if (!rows.length) throw new Denied(400, 'The file has no rows.');
  if (rows.length > MAX_IMPORT) throw new Denied(400, `Import at most ${MAX_IMPORT} rows at a time. Split the file and import it in parts.`);
  const mapping = (o.mapping && typeof o.mapping === 'object' ? o.mapping : {}) as Record<string, string>;
  if (!mapping.name) throw new Denied(400, 'Choose which column holds the name.');
  const staff = (await db.prepare("SELECT id,email FROM students WHERE active=1 AND role IN ('counsellor','admin','institute_admin','super_admin')").all()).results as {id: string; email: string}[];
  const staffByEmail = new Map(staff.map(x => [String(x.email).toLowerCase(), x.id]));
  const existing = (await db.prepare("SELECT phone,email FROM fc_enquiries WHERE track=?").bind(track).all()).results as {phone: string; email: string}[];
  const seenPhone = new Set(existing.map(e => e.phone).filter(Boolean)), seenEmail = new Set(existing.map(e => String(e.email).toLowerCase()).filter(Boolean));
  const stages = STAGES[track], good: any[] = [], skipped: {row: number; name: string; reason: string}[] = [];
  const get = (r: Record<string, unknown>, f: ImportField) => (mapping[f] ? t(r[mapping[f]], 2000) : '');
  rows.forEach((r, i) => {
    const row = i + 2, name = get(r, 'name');                                   // row 1 is the header in the spreadsheet
    if (name.length < 2) { skipped.push({row, name, reason: 'No name'}); return; }
    const phoneRaw = get(r, 'phone'), phone = cleanPhone(phoneRaw), email = get(r, 'email').toLowerCase();
    if (phoneRaw && !phone) { skipped.push({row, name, reason: 'Phone number not recognised'}); return; }
    if (email && !emailOk(email)) { skipped.push({row, name, reason: 'Email not recognised'}); return; }
    if ((phone && seenPhone.has(phone)) || (email && seenEmail.has(email))) { skipped.push({row, name, reason: 'Already in the centre or repeated in this file'}); return; }
    if (phone) seenPhone.add(phone); if (email) seenEmail.add(email);
    const stageText = get(r, 'stage').toLowerCase(), stage = stages.find(x => x.id === stageText || x.label.toLowerCase() === stageText)?.id ?? 'new';
    const closed = stageOf(track, stage)!.kind !== 'open';
    const due = closed ? null : parseWhen(get(r, 'next_action_due'));
    good.push({row, name, organisation: get(r, 'organisation'), phone, email, source: guessSource(get(r, 'source')), interest: get(r, 'interest'), requirement: get(r, 'requirement'), stage, closed,
      owner: staffByEmail.get(get(r, 'owner_email').toLowerCase()) ?? null, action: get(r, 'next_action'), due, last: parseWhen(get(r, 'last_contact'))});
  });
  const preview = {track, total: rows.length, ready: good.length, skipped, sample: good.slice(0, 8).map(g => ({row: g.row, name: g.name, phone: g.phone, source: g.source, stage: g.stage, ownerKnown: !!g.owner, needsNextStep: !g.closed && g.due === null}))};
  if (!o.commit) return {...preview, committed: false};
  const fname = t(o.filename, 200), impId = crypto.randomUUID();
  for (const g of good) {
    const closed = g.closed, st = stageOf(track, g.stage)!;
    await db.prepare(`INSERT INTO fc_enquiries(id,track,name,organisation,phone,email,source,source_detail,interest,requirement,stage,owner_id,next_action,next_action_due,last_contact_at,outcome,outcome_at,legacy,legacy_ref,created_by,created,updated)
      VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,1,?,?,?,?)`).bind(crypto.randomUUID(), track, g.name, g.organisation, g.phone, g.email, g.source, 'Imported from ' + (fname || 'a spreadsheet'), g.interest, g.requirement, g.stage, g.owner,
      closed ? '' : g.action, closed ? null : g.due, g.last, st.kind === 'open' ? '' : st.kind === 'won' ? 'won' : st.kind === 'lost' ? 'lost' : 'hold', closed ? now : null, `${fname || 'import'} row ${g.row}`, s.actor.id, now, now).run();
  }
  await db.prepare('INSERT INTO fc_imports(id,track,filename,rows_total,rows_added,rows_skipped,skipped_detail,imported_by,created) VALUES(?,?,?,?,?,?,?,?,?)').bind(impId, track, fname, rows.length, good.length, skipped.length, JSON.stringify(skipped.slice(0, 200)), s.actor.id, now).run();
  await audit(db, s.actor, 'fc-import', impId, {track, added: good.length, skipped: skipped.length});
  return {...preview, committed: true, importId: impId};
}

/** Copies school leads that are not yet in the centre (one record per lead). Statuses map onto the school stages. */
export async function importFromLeads(db: Db, actor: Actor | null, now = Date.now()) {
  const s = await scope(db, actor);
  if (!s.admin) throw new Denied(403, 'Only an administrator can copy website leads.');
  const map: Record<string, string> = {new: 'new', contacted: 'contacted', qualified: 'qualified', demo_scheduled: 'demo_booked', demo_attended: 'demo_done', admission_offered: 'applied', enrolled: 'admitted', lost: 'lost'};
  const rows = (await db.prepare(`SELECT l.id,l.name,l.email,l.phone,l.source,l.message,l.status,l.owner_id,l.next_follow_up,l.created,c.title AS course FROM leads l LEFT JOIN courses c ON c.id=l.interest_course_id
    WHERE NOT EXISTS (SELECT 1 FROM fc_enquiries e WHERE e.lead_id=l.id) ORDER BY l.created LIMIT 1000`).all()).results as any[];
  let added = 0;
  for (const l of rows) {
    const stage = map[l.status] ?? 'new', st = stageOf('school', stage)!, outcome = st.kind === 'won' ? 'won' : st.kind === 'lost' ? 'lost' : '';
    const due = outcome ? null : (l.next_follow_up !== null && l.next_follow_up !== undefined ? Number(l.next_follow_up) : now + FIRST_CONTACT_MS);
    const src = /whats/i.test(l.source) ? 'whatsapp' : 'website';
    await db.prepare(`INSERT INTO fc_enquiries(id,track,name,phone,email,source,source_detail,interest,requirement,stage,owner_id,next_action,next_action_due,outcome,outcome_at,legacy,legacy_ref,lead_id,created_by,created,updated)
      VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,1,?,?,?,?,?)`).bind(crypto.randomUUID(), 'school', l.name, cleanPhone(l.phone), t(l.email, 200).toLowerCase(), src, t(l.source, 200), t(l.course, 200), t(l.message, 2000), stage, l.owner_id,
      outcome ? '' : 'Follow up', due, outcome, outcome ? now : null, 'website lead', l.id, s.actor.id, Number(l.created), now).run();
    added++;
  }
  await audit(db, s.actor, 'fc-import-leads', 'leads', {added});
  return {added};
}

export async function staffList(db: Db, actor: Actor | null) {
  await scope(db, actor);
  return (await db.prepare("SELECT id,name,role FROM students WHERE active=1 AND role IN ('counsellor','admin','institute_admin','super_admin') ORDER BY name").all()).results as {id: string; name: string; role: string}[];
}

/** Scheduled job: tells each owner about follow-ups that came due in the last hour and about overdue ones once a day. Never throws into the caller's other work. */
export async function followupReminders(db: Db, now = Date.now()) {
  const due = (await db.prepare(`SELECT f.id,f.due,e.id AS eid,e.name,COALESCE(f.assignee_id,e.owner_id) AS who FROM fc_followups f JOIN fc_enquiries e ON e.id=f.enquiry_id
    WHERE f.done_at IS NULL AND e.outcome='' AND f.due<=? AND f.due>? LIMIT 500`).bind(now, now - 3_600_000).all()).results as any[];
  let sent = 0;
  for (const d of due) if (d.who) sent += await notify(db, [d.who], {kind: 'fc.due', title: `Follow-up due: ${d.name}`, link: '/admin/follow-up', dedupeKey: `fc-due:${d.id}`}, now);
  const day = istDayStart(now);
  const late = (await db.prepare(`SELECT COALESCE(f.assignee_id,e.owner_id) AS who,count(*)::int AS n FROM fc_followups f JOIN fc_enquiries e ON e.id=f.enquiry_id
    WHERE f.done_at IS NULL AND e.outcome='' AND f.due<? GROUP BY 1`).bind(day).all()).results as any[];
  for (const l of late) if (l.who && Number(l.n) > 0) sent += await notify(db, [l.who], {kind: 'fc.overdue', title: `${l.n} overdue follow-up${Number(l.n) === 1 ? '' : 's'} need attention`, link: '/admin/follow-up', dedupeKey: `fc-overdue:${l.who}:${day}`}, now);
  return {due: due.length, overdueOwners: late.length, sent};
}
