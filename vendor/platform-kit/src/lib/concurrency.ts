import {createHash} from 'node:crypto';
import {Denied} from './rbac';

/**
 * Conflicting-edit protection without a version column: a record's version is a short hash of the fields an editor can change.
 * Lists send it with each row; an edit sends it back as `base`. If someone saved the record in between, the hash differs and
 * the edit is refused with 409 instead of silently overwriting their change. Old callers that send no `base` still work.
 */
export function versionOf(row: Record<string, unknown>, fields: string[]): string {
  return createHash('sha256').update(JSON.stringify(fields.map(f => row[f] ?? null))).digest('base64url').slice(0, 16);
}

export function withVersion<T extends Record<string, unknown>>(rows: T[], fields: string[]): (T & {version: string})[] {
  return rows.map(r => ({...r, version: versionOf(r, fields)}));
}

export function checkVersion(base: unknown, row: Record<string, unknown>, fields: string[], what = 'This record') {
  if (base === undefined || base === null || base === '') return;
  if (typeof base !== 'string' || base !== versionOf(row, fields)) throw new Denied(409, `${what} was changed by someone else after you opened it. Reload to see their changes, then make yours again.`);
}

export const ACCOUNT_FIELDS = ['name', 'email', 'phone', 'place', 'role', 'audience', 'active'];
export const BATCH_FIELDS = ['code', 'course_id', 'mode', 'trainer_id', 'capacity', 'starts_on', 'status'];
export const LEAD_FIELDS = ['status', 'next_follow_up', 'owner_id', 'priority'];
