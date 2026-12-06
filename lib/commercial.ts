import type {Db} from '@tech-adivas-tass/platform-kit/lib/db-types';
import {notify, recipientsWith} from './notifications';
import {Denied, audit, can, requirePermission, type Actor} from '@tech-adivas-tass/platform-kit/lib/rbac';
import {assertValid} from '@tech-adivas-tass/platform-kit/lib/invalid';
import {check, integer, line, oneOf, paragraph, type Result} from '@tech-adivas-tass/platform-kit/lib/validate';

/**
 * Commercial terms: payment methods, instalment plans, course terms and offers (migration 061).
 * Every item is written as a draft, proposed by one authorised person and approved by a different one. Only approved items inside their dates are public
 * (lib/commercial-public.ts). The database repeats the rule: an approved row needs an approver who is not the last person to write or propose it.
 */
export type Kind = 'method' | 'plan' | 'offer' | 'terms';
export const KINDS: readonly Kind[] = ['method', 'plan', 'offer', 'terms'];
const T: Record<Kind, {table: string; key: string; noun: string; order: string}> = {
  method: {table: 'payment_methods', key: 'id', noun: 'payment method', order: 'created'},
  plan: {table: 'instalment_plans', key: 'id', noun: 'instalment plan', order: 'created'},
  offer: {table: 'offers', key: 'id', noun: 'offer', order: 'created'},
  terms: {table: 'course_terms', key: 'course_id', noun: 'set of course terms', order: 'updated'},
};
export const MAX_AMOUNT = 10_000_000;
export const PLACEHOLDER = /to be confirmed/i;
const IST = 19_800_000, DAY = 86_400_000;

const ok = <V,>(value: V): Result<V> => ({ok: true, value});
const bad = (error: string): Result<never> => ({ok: false, error});
const blank = (v: unknown) => v === undefined || v === null || (typeof v === 'string' && v.trim() === '');
const optText = (v: unknown, max: number, label: string): Result<string> => blank(v) ? ok('') : paragraph(v, 1, max, label);
const optInt = (v: unknown, min: number, max: number, label: string): Result<number | null> => { if (blank(v)) return ok(null); return integer(v, min, max, label); };
const triState = (v: unknown, label: string): Result<boolean | null> => v === true || v === 'yes' ? ok(true) : v === false || v === 'no' ? ok(false) : blank(v) || v === 'unknown' ? ok(null) : bad(`${label}: choose yes, no or not stated.`);
/** A day typed as YYYY-MM-DD (or a time in milliseconds). The start is the first moment of that day and the end the last, in India time. */
const day = (v: unknown, end: boolean, label: string): Result<number | null> => {
  if (blank(v)) return ok(null);
  if (typeof v === 'number' && Number.isFinite(v) && v > 0 && v < 8_000_000_000_000) return ok(Math.floor(v));
  const m = typeof v === 'string' ? /^(\d{4})-(\d{2})-(\d{2})$/.exec(v.trim()) : null;
  const t = m ? Date.UTC(+m[1], +m[2] - 1, +m[3]) : NaN;
  if (!m || !Number.isFinite(t) || new Date(t).getUTCDate() !== +m[3] || +m[1] < 2020) return bad(`${label} must be a date.`);
  return ok(t - IST + (end ? DAY - 1 : 0));
};
const num = (v: unknown) => (v === null || v === undefined ? null : Number(v));

function parse(kind: Kind, i: Record<string, unknown>): Record<string, unknown> {
  const money = (k: string, label: string) => optInt(i[k], 0, MAX_AMOUNT, label);
  const r = kind === 'method' ? check({label: line(i.label, 2, 60, 'Name'), instructions: optText(i.instructions, 600, 'Instructions')})
    : kind === 'plan' ? check({
      name: line(i.name, 2, 80, 'Plan name'), course_id: blank(i.courseId) ? ok(null) : line(i.courseId, 1, 100, 'Course'), instalments: integer(i.instalments, 2, 60, 'Number of instalments'),
      schedule: optText(i.schedule, 600, 'Schedule'), down_payment_text: optText(i.downPaymentText, 400, 'Down payment'), charges_text: optText(i.chargesText, 600, 'Charges'),
      charges_amount: money('chargesAmount', 'Total charges'), down_payment_percent: blank(i.downPaymentPercent) ? ok(0) : integer(i.downPaymentPercent, 0, 90, 'Down payment percent'), interval_days: blank(i.intervalDays) ? ok(30) : integer(i.intervalDays, 1, 180, 'Days between instalments'), valid_from: day(i.validFrom, false, 'Valid from'), valid_to: day(i.validTo, true, 'Valid to')})
    : kind === 'offer' ? check({
      kind: oneOf(i.kind, ['starter_sprint', 'scholarship_voucher', 'other'] as const, 'offer type'), title: line(i.title, 2, 80, 'Title'), price: money('price', 'Price'), discount_amount: money('discountAmount', 'Discount'),
      credit_percent: optInt(i.creditPercent, 0, 100, 'Credit percent'), weeks: optInt(i.weeks, 1, 52, 'Weeks'), eligibility: optText(i.eligibility, 600, 'Eligibility'),
      course_ids: optText(i.courseIds, 1000, 'Courses'), quantity: optInt(i.quantity, 0, 100_000, 'Quantity'), valid_from: day(i.validFrom, false, 'Valid from'), valid_to: day(i.validTo, true, 'Valid to'),
      stackable: ok(i.stackable === true || i.stackable === 'yes'), refund_policy: optText(i.refundPolicy, 800, 'Refund policy'), terms: optText(i.terms, 2000, 'Terms')})
    : check({online_available: triState(i.onlineAvailable, 'Online'), classroom_available: triState(i.classroomAvailable, 'Classroom'), exam_fee: money('examFee', 'Exam fee'),
      exam_fee_note: optText(i.examFeeNote, 300, 'Exam fee note'), material_fee: money('materialFee', 'Material fee'), project_evaluation_fee: money('projectEvaluationFee', 'Project evaluation fee')});
  const v = assertValid(r).values as Record<string, any>;
  if ((kind === 'plan' || kind === 'offer') && v.valid_from != null && v.valid_to != null && v.valid_to < v.valid_from) throw new Denied(400, 'The end date must not be before the start date.');
  return v;
}

/** What must be written before a person may propose the item. Placeholders such as "To be confirmed by management" never go to a second person for approval. */
export function readyProblem(kind: Kind, row: Record<string, any>): string | null {
  const empty = (s: unknown) => typeof s !== 'string' || !s.trim() || PLACEHOLDER.test(s);
  if (kind === 'plan') { if (empty(row.schedule) || empty(row.down_payment_text) || empty(row.charges_text)) return 'State the schedule, the down payment and any charges (write "No extra charges" if there are none) before proposing.'; }
  if (kind === 'offer') {
    if (row.price == null && row.discount_amount == null) return 'Enter a price or a discount amount before proposing.';
    if (empty(row.eligibility) || empty(row.refund_policy) || empty(row.terms)) return 'Write the eligibility, the refund policy and the terms (not "To be confirmed") before proposing.';
  }
  if (kind === 'terms' && ['online_available', 'classroom_available', 'exam_fee', 'material_fee', 'project_evaluation_fee'].every(k => row[k] === null || row[k] === undefined)) return 'Enter at least one term before proposing.';
  return null;
}

async function load(db: Db, kind: Kind, id: string) {
  if (!KINDS.includes(kind)) throw new Denied(400, 'Unknown item type.');
  const row = await db.prepare(`SELECT * FROM ${T[kind].table} WHERE ${T[kind].key}=?`).bind(id).first<any>();
  if (!row) throw new Denied(404, 'Not found.');
  return row;
}

const lists = async (db: Db) => {
  const all = async (kind: Kind) => (await db.prepare(`SELECT * FROM ${T[kind].table} ORDER BY ${T[kind].order}`).all<any>()).results;
  const names = new Map((await db.prepare('SELECT id,name FROM students').all<{id: string; name: string}>()).results.map(s => [s.id, s.name] as const));
  const clean = (r: any) => ({...r, created: num(r.created), updated: num(r.updated), approved_at: num(r.approved_at), valid_from: num(r.valid_from), valid_to: num(r.valid_to), price: num(r.price), discount_amount: num(r.discount_amount),
    charges_amount: num(r.charges_amount), exam_fee: num(r.exam_fee), material_fee: num(r.material_fee), project_evaluation_fee: num(r.project_evaluation_fee), proposed_by_name: names.get(r.proposed_by) ?? null, approved_by_name: names.get(r.approved_by) ?? null});
  return {methods: (await all('method')).map(clean), plans: (await all('plan')).map(clean), terms: (await all('terms')).map(clean), offers: (await all('offer')).map(clean)};
};

/** Everything on the Commercial terms screen. The screen shows Approve only to people who may use it, and only on items someone else proposed. */
export async function listCommercial(db: Db, actor: Actor | null) {
  await requirePermission(db, actor, 'commercial.read');
  const data = await lists(db);
  await audit(db, actor!, 'commercial-read', 'all');
  return {...data, me: actor!.id, canPropose: await can(db, actor!, 'commercial.propose'), canApprove: await can(db, actor!, 'commercial.approve')};
}

export async function createItem(db: Db, actor: Actor | null, kind: Kind, input: Record<string, unknown>) {
  await requirePermission(db, actor, 'commercial.propose');
  if (kind === 'terms') throw new Denied(400, 'Use the course terms form.');
  if (!KINDS.includes(kind)) throw new Denied(400, 'Unknown item type.');
  const v = parse(kind, input), id = crypto.randomUUID(), now = Date.now();
  if (kind === 'plan' && v.course_id && !await db.prepare('SELECT id FROM courses WHERE id=?').bind(v.course_id).first()) throw new Denied(404, 'Course not found.');
  const cols = ['id', ...Object.keys(v), 'status', 'created', 'updated', 'proposed_by'], vals = [id, ...Object.values(v), 'draft', now, now, actor!.id];
  await db.prepare(`INSERT INTO ${T[kind].table}(${cols.join(',')}) VALUES(${cols.map(() => '?').join(',')})`).bind(...vals).run();
  await audit(db, actor!, 'commercial-create', id, {kind});
  return {id};
}

/** Edits a draft. Whoever edits becomes the last writer, so they cannot approve it afterwards. */
export async function updateItem(db: Db, actor: Actor | null, kind: Kind, id: string, input: Record<string, unknown>) {
  await requirePermission(db, actor, 'commercial.propose');
  if (kind === 'terms') return setCourseTerms(db, actor, id, input);
  const row = await load(db, kind, id);
  if (row.status !== 'draft') throw new Denied(409, 'Only a draft can be edited. Retire this item and write a new one.');
  const v = parse(kind, input);
  if (kind === 'plan' && v.course_id && !await db.prepare('SELECT id FROM courses WHERE id=?').bind(v.course_id).first()) throw new Denied(404, 'Course not found.');
  const sets = [...Object.keys(v).map(k => k + '=?'), 'updated=?', 'proposed_by=?'];
  const r = await db.prepare(`UPDATE ${T[kind].table} SET ${sets.join(',')} WHERE id=? AND status='draft'`).bind(...Object.values(v), Date.now(), actor!.id, id).run();
  if (!r.meta.changes) throw new Denied(409, 'This item changed while you were editing. Open it again.');
  await audit(db, actor!, 'commercial-update', id, {kind});
  return {ok: true};
}

/** Course terms: one row per course. Saving always returns it to draft (and hides it from visitors) until a second person approves the new values. */
export async function setCourseTerms(db: Db, actor: Actor | null, courseId: string, input: Record<string, unknown>) {
  await requirePermission(db, actor, 'commercial.propose');
  if (!courseId || !await db.prepare('SELECT id FROM courses WHERE id=?').bind(courseId).first()) throw new Denied(404, 'Course not found.');
  const v = parse('terms', input), now = Date.now(), cols = Object.keys(v);
  await db.prepare(`INSERT INTO course_terms(course_id,${cols.join(',')},status,updated,updated_by,proposed_by,approved_by,approved_at) VALUES(?,${cols.map(() => '?').join(',')},'draft',?,?,?,NULL,NULL)
    ON CONFLICT(course_id) DO UPDATE SET ${cols.map(c => `${c}=EXCLUDED.${c}`).join(',')},status='draft',updated=EXCLUDED.updated,updated_by=EXCLUDED.updated_by,proposed_by=EXCLUDED.proposed_by,approved_by=NULL,approved_at=NULL`)
    .bind(courseId, ...Object.values(v), now, actor!.id, actor!.id).run();
  await audit(db, actor!, 'commercial-terms-set', courseId, v);
  return {ok: true};
}

/** Draft to proposed. The proposer is recorded; a different authorised person must approve. */
export async function proposeItem(db: Db, actor: Actor | null, kind: Kind, id: string) {
  await requirePermission(db, actor, 'commercial.propose');
  const row = await load(db, kind, id);
  if (row.status !== 'draft') throw new Denied(409, 'Only a draft can be proposed.');
  const problem = readyProblem(kind, row);
  if (problem) throw new Denied(400, problem);
  const r = await db.prepare(`UPDATE ${T[kind].table} SET status='proposed',proposed_by=?,updated=? WHERE ${T[kind].key}=? AND status='draft'`).bind(actor!.id, Date.now(), id).run();
  if (!r.meta.changes) throw new Denied(409, 'This item changed just now. Open it again.');
  await audit(db, actor!, 'commercial-propose', id, {kind});
  await notify(db, await recipientsWith(db, 'commercial.approve', {exclude: [actor!.id]}), {kind: 'commercial.proposal', title: 'A commercial term needs your decision', link: '/admin/commercial', dedupeKey: `commercial:${kind}:${id}:${Date.now()}`});
  return {ok: true};
}

/** Maker-checker. The approver must hold commercial.approve and must not be the person who last wrote or proposed the item. The database refuses it too. */
export async function approveItem(db: Db, actor: Actor | null, kind: Kind, id: string) {
  await requirePermission(db, actor, 'commercial.approve');
  const row = await load(db, kind, id);
  if (row.status !== 'proposed') throw new Denied(409, 'Only a proposed item can be approved.');
  if (row.proposed_by === actor!.id) throw new Denied(403, 'Another authorised person must approve this. You wrote or proposed it.');
  const now = Date.now();
  const r = await db.prepare(`UPDATE ${T[kind].table} SET status='approved',approved_by=?,approved_at=?,updated=? WHERE ${T[kind].key}=? AND status='proposed' AND proposed_by<>?`).bind(actor!.id, now, now, id, actor!.id).run();
  if (!r.meta.changes) throw new Denied(409, 'This item was changed or decided just now. Nothing was approved.');
  await audit(db, actor!, 'commercial-approve', id, {kind});
  if (row.proposed_by) await notify(db, [row.proposed_by], {kind: 'commercial.decided', title: 'Your commercial term was approved', link: '/admin/commercial', dedupeKey: `commercial-decided:${kind}:${id}:${now}`});
  return {ok: true};
}

/** Takes an item off the public site for good (or discards a draft). Retired items stay on record. Anyone who can propose may retire. */
export async function retireItem(db: Db, actor: Actor | null, kind: Kind, id: string) {
  await requirePermission(db, actor, 'commercial.propose');
  const row = await load(db, kind, id);
  if (row.status === 'retired') throw new Denied(409, 'Already retired.');
  await db.prepare(`UPDATE ${T[kind].table} SET status='retired',updated=? WHERE ${T[kind].key}=? AND status<>'retired'`).bind(Date.now(), id).run();
  await audit(db, actor!, 'commercial-retire', id, {kind, was: row.status});
  return {ok: true};
}
