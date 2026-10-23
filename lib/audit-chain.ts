import {createHash} from 'node:crypto';
import type {Db} from './db-types';
import {audit, requirePermission, type Actor} from './rbac';

/**
 * Checks the audit log's hash chain (migration 041). Every row's hash covers its own fields and the previous row's hash,
 * so editing, removing or reordering any past row makes the check fail at that row. The database also refuses UPDATE,
 * DELETE and TRUNCATE on the table; this check is the independent proof. Same formula as the SQL function audit_row_hash.
 */
const rowHash = (prev: string, r: {id: string; actor: string; role: string; action: string; resource: string; created: unknown; detail_text: string}) =>
  createHash('sha256').update([prev, r.id, r.actor, r.role, r.action, r.resource, String(r.created), r.detail_text].join('|'), 'utf8').digest('hex');

const VERIFY_CHUNK = 5000;
/** Walks the chain in chunks of 5000 rows by seq, so memory stays flat however long the log grows. Same result as a single pass. */
export async function verifyAuditChain(db: Db, actor: Actor | null) {
  await requirePermission(db, actor, 'audit.read');
  let prev = '', checked = 0, after = -1, lastSeq = 0;
  for (;;) {
    const rows = (await db.prepare('SELECT id,actor,role,action,resource,created,detail::text AS detail_text,seq,prev_hash,hash FROM audit WHERE seq>? ORDER BY seq LIMIT ?').bind(after, VERIFY_CHUNK).all<any>()).results;
    for (const r of rows) {
      if (r.prev_hash !== prev || r.hash !== rowHash(prev, r)) return {ok: false as const, checked, brokenAt: {seq: Number(r.seq), id: r.id, action: r.action, created: Number(r.created)}};
      prev = r.hash; checked++; lastSeq = Number(r.seq);
    }
    if (rows.length < VERIFY_CHUNK) break;
    after = Number(rows[rows.length - 1].seq);
  }
  return {ok: true as const, checked, last: checked ? {seq: lastSeq, hash: prev} : null};
}

export const AUDIT_PAGE = 50, AUDIT_EXPORT_MAX = 5000;
export type AuditFilter = {actor?: unknown; action?: unknown; resource?: unknown; from?: unknown; to?: unknown};
const clean = (v: unknown, n: number) => (typeof v === 'string' ? v.trim().slice(0, n) : '');
const dateMs = (v: unknown, end: boolean) => { const t = clean(v, 10); if (!/^\d{4}-\d{2}-\d{2}$/.test(t)) return null; const ms = Date.parse(t + 'T00:00:00.000Z') - 19_800_000; return Number.isFinite(ms) ? (end ? ms + 86_400_000 - 1 : ms) : null; };
const like = (v: string) => '%' + v.replace(/[\\%_]/g, c => '\\' + c) + '%';
function where(f: AuditFilter) {
  const c: string[] = [], v: unknown[] = [];
  const actor = clean(f.actor, 100), action = clean(f.action, 60), resource = clean(f.resource, 100), from = dateMs(f.from, false), to = dateMs(f.to, true);
  if (actor) { c.push('(a.actor=? OR lower(s.name) LIKE lower(?))'); v.push(actor, like(actor)); }
  if (action) { c.push('a.action=?'); v.push(action); }
  if (resource) { c.push('a.resource LIKE ?'); v.push(like(resource)); }
  if (from !== null) { c.push('a.created>=?'); v.push(from); }
  if (to !== null) { c.push('a.created<=?'); v.push(to); }
  return {c, v, applied: {actor, action, resource, from: clean(f.from, 10), to: clean(f.to, 10)}};
}
const SELECT = 'SELECT a.seq,a.id,a.actor,s.name AS actor_name,a.role,a.action,a.resource,a.created,a.detail::text AS detail FROM audit a LEFT JOIN students s ON s.id=a.actor';
/** Newest first; `before` is the seq of the last row already shown (keyset paging, 50 per page). */
export async function listAudit(db: Db, actor: Actor | null, f: AuditFilter & {before?: unknown} = {}) {
  await requirePermission(db, actor, 'audit.read');
  const w = where(f), b = Number(f.before);
  if (Number.isFinite(b) && b > 0) { w.c.push('a.seq<?'); w.v.push(Math.floor(b)); }
  const rows = (await db.prepare(`${SELECT} ${w.c.length ? 'WHERE ' + w.c.join(' AND ') : ''} ORDER BY a.seq DESC LIMIT ?`).bind(...w.v, AUDIT_PAGE + 1).all<any>()).results;
  const page = rows.slice(0, AUDIT_PAGE).map(r => ({...r, seq: Number(r.seq), created: Number(r.created)}));
  return {rows: page, next: rows.length > AUDIT_PAGE ? page[page.length - 1].seq : null};
}
const csvCell = (v: unknown) => { let t = String(v ?? ''); if (/^[=+\-@\t\r]/.test(t)) t = "'" + t; return /[",\n\r]/.test(t) ? '"' + t.replace(/"/g, '""') + '"' : t; };
/** CSV of up to 5000 matching rows. The export itself is written to the audit log with its filters. */
export async function exportAudit(db: Db, actor: Actor | null, f: AuditFilter = {}) {
  await requirePermission(db, actor, 'audit.read');
  const w = where(f);
  const rows = (await db.prepare(`${SELECT} ${w.c.length ? 'WHERE ' + w.c.join(' AND ') : ''} ORDER BY a.seq DESC LIMIT ?`).bind(...w.v, AUDIT_EXPORT_MAX + 1).all<any>()).results;
  const truncated = rows.length > AUDIT_EXPORT_MAX, out = rows.slice(0, AUDIT_EXPORT_MAX);
  await audit(db, actor!, 'audit-read', 'export', {filters: w.applied, rows: out.length, truncated});
  const csv = ['seq,when_utc,actor_id,actor_name,role,action,resource,detail', ...out.map(r => [r.seq, new Date(Number(r.created)).toISOString(), r.actor, r.actor_name, r.role, r.action, r.resource, r.detail].map(csvCell).join(','))].join('\r\n');
  return {csv, truncated, rows: out.length};
}
