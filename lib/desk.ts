import type {Db} from './db-types';
import {Denied, can, requirePermission, type Actor} from './rbac';
import {SLA_HOURS, leadStatuses, type Priority} from './leads';

/**
 * Home pages for the two roles that used to have a single menu item.
 *  - Counsellor "My day": what to do today, the pipeline, seats left in upcoming batches, applications from their leads, lead sources.
 *  - Finance "Collections": what is still owed, invoices raised, fee changes waiting, approved learners not yet billed.
 * Built only from data that exists today. Payment dates, modes, receipts and instalments are not recorded yet, so nothing here
 * claims "collected" or "overdue" amounts.
 */

const DAY = 86_400_000;
/** End of today in India (UTC+5:30), as a timestamp. Follow-ups are stored as the start of an India calendar day. */
export const endOfTodayIst = (now = Date.now()) => { const off = 5.5 * 3600_000; return Math.floor((now + off) / DAY) * DAY - off + DAY - 1; };
const n = (v: unknown) => Number(v ?? 0);

export async function counsellorDesk(db: Db, actor: Actor | null, now = Date.now()) {
  if (!actor) throw new Denied(403, 'Sign in to continue.');
  const all = await can(db, actor, 'leads.read_all');
  if (!all) await requirePermission(db, actor, 'leads.read_assigned');
  // Admins see the whole team; a counsellor sees only the leads assigned to them.
  const mine = all ? '' : ' AND l.owner_id=?', bind = (...v: unknown[]) => (all ? v : [...v, actor.id]);
  const open = "l.status NOT IN ('enrolled','lost')";
  const today = endOfTodayIst(now);

  const due = (await db.prepare(`SELECT l.id,l.name,l.phone,l.status,l.priority,l.next_follow_up,c.title AS course FROM leads l LEFT JOIN courses c ON c.id=l.interest_course_id
      WHERE ${open} AND l.next_follow_up IS NOT NULL AND l.next_follow_up<=?${mine} ORDER BY l.next_follow_up LIMIT 50`).bind(...bind(today)).all<any>()).results
    .map(l => ({...l, next_follow_up: n(l.next_follow_up), overdue: n(l.next_follow_up) < today - DAY + 1}));

  // New leads nobody has contacted yet, with how long is left before the reply target for their priority.
  const fresh = (await db.prepare(`SELECT l.id,l.name,l.phone,l.priority,l.request_type,l.created,c.title AS course FROM leads l LEFT JOIN courses c ON c.id=l.interest_course_id
      WHERE l.status='new'${mine} ORDER BY l.created LIMIT 50`).bind(...bind()).all<any>()).results
    .map(l => { const p = (l.priority || 'normal') as Priority, deadline = n(l.created) + SLA_HOURS[p] * 3600_000; return {...l, created: n(l.created), deadline, late: deadline < now, soon: deadline >= now && deadline - now < 4 * 3600_000}; })
    .sort((a, b) => a.deadline - b.deadline);

  const counts = Object.fromEntries((await db.prepare(`SELECT l.status,count(*)::int AS n FROM leads l WHERE 1=1${mine} GROUP BY l.status`).bind(...bind()).all<any>()).results.map(r => [r.status, n(r.n)]));
  const pipeline = leadStatuses.map(s => ({status: s, count: counts[s] || 0}));
  const total = pipeline.reduce((a, p) => a + p.count, 0), enrolled = counts.enrolled || 0, lost = counts.lost || 0;
  const decided = enrolled + lost;

  // Which sources bring leads that enrol (all time, the counsellor's own leads).
  const sources = (await db.prepare(`SELECT l.source,count(*)::int AS total,count(*) FILTER (WHERE l.status='enrolled')::int AS enrolled FROM leads l WHERE 1=1${mine} GROUP BY l.source ORDER BY total DESC LIMIT 8`).bind(...bind()).all<any>()).results
    .map(r => ({source: r.source || 'website', total: n(r.total), enrolled: n(r.enrolled)}));

  // Seats left in upcoming open batches, so a counsellor can answer "is there a place?" on a call. Counts only, no learner details.
  const seats = (await db.prepare(`SELECT b.code,c.title AS course,b.mode,b.starts_on,b.capacity,
      b.capacity - (SELECT count(*)::int FROM batch_members m WHERE m.batch_id=b.id AND m.status='active') AS seats_left
    FROM batches b JOIN courses c ON c.id=b.course_id WHERE b.status IN ('planned','open') AND b.starts_on >= ? ORDER BY b.starts_on LIMIT 12`).bind(now - 7 * DAY).all<any>()).results
    .map(b => ({...b, starts_on: n(b.starts_on), capacity: n(b.capacity), seats_left: Math.max(0, n(b.seats_left))}));

  const applications = (await db.prepare(`SELECT a.id,a.status,a.fee_confirmed,a.created,c.title AS course,l.name FROM applications a JOIN leads l ON l.id=a.lead_id JOIN courses c ON c.id=a.course_id
      WHERE 1=1${mine} ORDER BY a.created DESC LIMIT 30`).bind(...bind()).all<any>()).results
    .map(a => ({...a, created: n(a.created), fee_confirmed: n(a.fee_confirmed) > 0}));

  return {scope: all ? 'team' : 'mine', due, fresh, pipeline, total, open: total - decided, enrolled, conversion: decided ? Math.round(enrolled / decided * 100) : null, sources, seats, applications};
}

export async function financeDesk(db: Db, actor: Actor | null, now = Date.now()) {
  await requirePermission(db, actor, 'invoices.read_all');
  const monthStart = (() => { const off = 5.5 * 3600_000, d = new Date(now + off); return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1) - off; })();
  const sum = await db.prepare(`SELECT coalesce(sum(amount) FILTER (WHERE status='due'),0)::bigint AS owed, count(*) FILTER (WHERE status='due')::int AS owed_n,
      coalesce(sum(amount) FILTER (WHERE created>=?),0)::bigint AS month_amount, count(*) FILTER (WHERE created>=?)::int AS month_n,
      count(*) FILTER (WHERE status='paid')::int AS paid_n FROM invoices`).bind(monthStart, monthStart).first<any>();
  const byCourse = (await db.prepare(`SELECT c.title AS course,sum(i.amount)::bigint AS owed,count(*)::int AS n FROM invoices i JOIN courses c ON c.id=i.course_id WHERE i.status='due' GROUP BY c.title ORDER BY owed DESC LIMIT 10`).all<any>()).results
    .map(r => ({course: r.course, owed: n(r.owed), n: n(r.n)}));
  const byLearner = (await db.prepare(`SELECT s.name,s.email,sum(i.amount)::bigint AS owed,count(*)::int AS n FROM invoices i JOIN students s ON s.id=i.student_id WHERE i.status='due' GROUP BY s.id,s.name,s.email ORDER BY owed DESC LIMIT 10`).all<any>()).results
    .map(r => ({name: r.name, email: r.email, owed: n(r.owed), n: n(r.n)}));
  const proposals = (await db.prepare(`SELECT p.id,c.title AS course,p.proposed_amount,p.created,s.name AS by FROM fee_proposals p JOIN courses c ON c.id=p.course_id JOIN students s ON s.id=p.proposed_by WHERE p.status='pending' ORDER BY p.created`).all<any>()).results
    .map(p => ({...p, proposed_amount: n(p.proposed_amount), created: n(p.created)}));
  // Approved learners with no invoice yet for that course (cancelled invoices do not count).
  const toBill = (await db.prepare(`SELECT a.id,coalesce(s.name,l.name) AS name,coalesce(s.email,l.email) AS email,c.title AS course,a.decided_at,a.fee_confirmed,cf.amount AS fee
      FROM applications a JOIN courses c ON c.id=a.course_id LEFT JOIN students s ON s.id=a.student_id LEFT JOIN leads l ON l.id=a.lead_id LEFT JOIN course_fees cf ON cf.course_id=a.course_id
      WHERE a.status='approved' AND NOT EXISTS (SELECT 1 FROM invoices i WHERE i.course_id=a.course_id AND i.student_id=a.student_id AND i.status<>'cancelled')
      ORDER BY a.decided_at NULLS LAST LIMIT 50`).all<any>()).results
    .map(r => ({...r, decided_at: r.decided_at == null ? null : n(r.decided_at), fee: r.fee == null ? null : n(r.fee), fee_confirmed: n(r.fee_confirmed) > 0}));
  return {owed: n(sum?.owed), owedCount: n(sum?.owed_n), monthAmount: n(sum?.month_amount), monthCount: n(sum?.month_n), paidCount: n(sum?.paid_n), byCourse, byLearner, proposals, toBill};
}

/** Every invoice for Finance, newest first, with an optional status filter. */
export async function listInvoices(db: Db, actor: Actor | null, status?: string) {
  await requirePermission(db, actor, 'invoices.read_all');
  const st = ['due', 'paid', 'cancelled'].includes(status || '') ? status : null;
  return (await db.prepare(`SELECT i.id,i.amount,i.status,i.created,c.title AS course,s.name,s.email FROM invoices i JOIN courses c ON c.id=i.course_id JOIN students s ON s.id=i.student_id
      ${st ? 'WHERE i.status=?' : ''} ORDER BY i.created DESC LIMIT 500`).bind(...(st ? [st] : [])).all<any>()).results
    .map(r => ({...r, amount: n(r.amount), created: n(r.created)}));
}
