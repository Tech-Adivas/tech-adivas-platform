import {createHash} from 'node:crypto';
import type {Db} from './db-types';
import {requirePermission, type Actor} from './rbac';

/**
 * Checks the audit log's hash chain (migration 041). Every row's hash covers its own fields and the previous row's hash,
 * so editing, removing or reordering any past row makes the check fail at that row. The database also refuses UPDATE,
 * DELETE and TRUNCATE on the table; this check is the independent proof. Same formula as the SQL function audit_row_hash.
 */
const rowHash = (prev: string, r: {id: string; actor: string; role: string; action: string; resource: string; created: unknown; detail_text: string}) =>
  createHash('sha256').update([prev, r.id, r.actor, r.role, r.action, r.resource, String(r.created), r.detail_text].join('|'), 'utf8').digest('hex');

export async function verifyAuditChain(db: Db, actor: Actor | null) {
  await requirePermission(db, actor, 'audit.read');
  const rows = (await db.prepare('SELECT id,actor,role,action,resource,created,detail::text AS detail_text,seq,prev_hash,hash FROM audit ORDER BY seq').all<any>()).results;
  let prev = '';
  for (const r of rows) {
    if (r.prev_hash !== prev || r.hash !== rowHash(prev, r)) return {ok: false as const, checked: rows.length, brokenAt: {seq: Number(r.seq), id: r.id, action: r.action, created: Number(r.created)}};
    prev = r.hash;
  }
  return {ok: true as const, checked: rows.length, last: rows.length ? {seq: Number(rows[rows.length - 1].seq), hash: prev} : null};
}
