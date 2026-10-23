import type {Db} from './db-types';

/**
 * What visitors may be told about payment, instalments, modes, extra charges and offers. Every public read goes through approvedRows below, which keeps only
 * rows with status 'approved' inside their dates (migration 061, lib/commercial.ts). A draft, a proposed item, a retired item or an item out of date is never returned.
 * A failure to reach the database means nothing is shown, never an error page.
 */
export type PublicMethod = {id: string; label: string; instructions: string};
export type PublicPlan = {id: string; name: string; courseId: string | null; instalments: number; schedule: string; downPayment: string; charges: string; chargesAmount: number | null; validFrom: number | null; validTo: number | null};
export type PublicTerms = {online: boolean | null; classroom: boolean | null; examFee: number | null; examFeeNote: string; materialFee: number | null; projectEvaluationFee: number | null};
export type PublicOffer = {id: string; kind: string; title: string; price: number | null; discountAmount: number | null; creditPercent: number | null; weeks: number | null; eligibility: string; courseIds: string[]; quantity: number | null;
  validFrom: number | null; validTo: number | null; stackable: boolean; refundPolicy: string; terms: string};
export type PublicCommercial = {methods: PublicMethod[]; plans: PublicPlan[]; terms: Record<string, PublicTerms>; offers: PublicOffer[]};
export const NO_COMMERCIAL: PublicCommercial = {methods: [], plans: [], terms: {}, offers: []};

/** The one filter. `dated` tables (plans, offers) also need now to fall between valid_from and valid_to; either end may be open. */
export async function approvedRows<T = any>(db: Db, table: 'payment_methods' | 'instalment_plans' | 'course_terms' | 'offers', now: number, opts: {dated?: boolean; id?: string; order?: string} = {}): Promise<T[]> {
  const dated = opts.dated ?? (table === 'instalment_plans' || table === 'offers');
  const idCol = table === 'course_terms' ? 'course_id' : 'id';
  const where = ["status='approved'", ...(dated ? ['(valid_from IS NULL OR valid_from<=?)', '(valid_to IS NULL OR valid_to>=?)'] : []), ...(opts.id ? [idCol + '=?'] : [])].join(' AND ');
  const binds = [...(dated ? [now, now] : []), ...(opts.id ? [opts.id] : [])];
  return (await db.prepare(`SELECT * FROM ${table} WHERE ${where} ORDER BY ${opts.order ?? (table === 'course_terms' ? 'course_id' : 'created')} LIMIT 200`).bind(...binds).all<T>()).results;
}
const n = (v: unknown) => (v === null || v === undefined ? null : Number(v));
const mapOffer = (r: any): PublicOffer => ({id: r.id, kind: r.kind, title: r.title, price: n(r.price), discountAmount: n(r.discount_amount), creditPercent: n(r.credit_percent), weeks: n(r.weeks), eligibility: r.eligibility, courseIds: String(r.course_ids || '').split(',').map(x => x.trim()).filter(Boolean),
  quantity: n(r.quantity), validFrom: n(r.valid_from), validTo: n(r.valid_to), stackable: !!r.stackable, refundPolicy: r.refund_policy, terms: r.terms});

export async function publicCommercial(now = Date.now(), db?: Db): Promise<PublicCommercial> {
  try {
    const d = db ?? (await import('./platform')).database() as unknown as Db;
    const [m, p, t, o] = await Promise.all([approvedRows(d, 'payment_methods', now), approvedRows(d, 'instalment_plans', now), approvedRows(d, 'course_terms', now), approvedRows(d, 'offers', now)]);
    return {
      methods: m.map(r => ({id: r.id, label: r.label, instructions: r.instructions})),
      plans: p.map(r => ({id: r.id, name: r.name, courseId: r.course_id, instalments: Number(r.instalments), schedule: r.schedule, downPayment: r.down_payment_text, charges: r.charges_text, chargesAmount: n(r.charges_amount), validFrom: n(r.valid_from), validTo: n(r.valid_to)})),
      terms: Object.fromEntries(t.map(r => [r.course_id, {online: r.online_available, classroom: r.classroom_available, examFee: n(r.exam_fee), examFeeNote: r.exam_fee_note, materialFee: n(r.material_fee), projectEvaluationFee: n(r.project_evaluation_fee)}])),
      offers: o.map(mapOffer),
    };
  } catch { return NO_COMMERCIAL; }
}

/** One approved offer that is in date, for its own page. Null (so the page is a 404) when it is a draft, proposed, retired, out of date or unknown. */
export async function publicOffer(id: string, now = Date.now(), db?: Db): Promise<PublicOffer | null> {
  try {
    if (!/^[A-Za-z0-9-]{1,100}$/.test(id)) return null;
    const d = db ?? (await import('./platform')).database() as unknown as Db;
    const rows = await approvedRows(d, 'offers', now, {id});
    return rows[0] ? mapOffer(rows[0]) : null;
  } catch { return null; }
}
