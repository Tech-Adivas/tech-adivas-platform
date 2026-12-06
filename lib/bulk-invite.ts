import type {Db} from '@tech-adivas-tass/platform-kit/lib/db-types';
import {Denied, allRoles, type Actor} from '@tech-adivas-tass/platform-kit/lib/rbac';
import {inviteUser, mayCreateRole} from '@tech-adivas-tass/platform-kit/lib/invite';
import {parseCsv} from './question-import';
import * as V from '@tech-adivas-tass/platform-kit/lib/validate';
import {staffDomains, workEmail} from '@tech-adivas-tass/platform-kit/lib/validate';

/**
 * Invite many people at once from a spreadsheet (CSV, UTF-8): name, email, phone, place, role, audience. The file is checked first and every
 * problem is listed by row; only valid rows are invited, each with their own single-use link sent by email, exactly as one at a time.
 */
export const BULK_INVITE_MAX = 100;
export const BULK_COLUMNS = ['name', 'email', 'phone', 'place', 'role', 'audience'];
export const bulkInviteTemplate = () => '﻿' + [BULK_COLUMNS.join(','), 'Meena Kumar,meena.kumar@example.com,9876543210,Madurai,learner,college', 'Arun Prakash,arun.prakash@example.com,9876500000,Trichy,learner,school'].join('\r\n') + '\r\n';

type Row = {line: number; name: string; email: string; role: string; status: 'ok' | 'error' | 'exists' | 'invited' | 'failed'; errors: string[]};
export async function bulkInvite(db: Db, actor: Actor | null, text: unknown, baseUrl: string, commit: boolean) {
  if (!actor || !['super_admin', 'institute_admin', 'admin'].includes(actor.role)) throw new Denied(403, 'Administrator access is required.');
  if (typeof text !== 'string' || !text.trim()) throw new Denied(400, 'The file is empty.');
  if (text.length > 200_000) throw new Denied(400, 'The file is too large. Split it into smaller files.');
  let table: string[][]; try { table = parseCsv(text); } catch (e) { throw new Denied(400, (e as Error).message); }
  const header = (table[0] || []).map(h => h.trim().toLowerCase()), missing = BULK_COLUMNS.filter(c => !header.includes(c));
  if (missing.length) throw new Denied(400, `The header row is missing: ${missing.join(', ')}. Download the template to see the columns.`);
  if (table.length - 1 > BULK_INVITE_MAX) throw new Denied(400, `A file can invite at most ${BULK_INVITE_MAX} people at a time.`);
  const seen = new Set<string>(), rows: (Row & {cells: Record<string, string>})[] = [];
  for (const [i, r] of table.slice(1).entries()) {
    const cells = Object.fromEntries(header.map((h, k) => [h, (r[k] ?? '').trim()]));
    const role = cells.role.toLowerCase() || 'learner', audience = (cells.audience || 'college').toLowerCase();
    const c = V.check({name: V.name(cells.name), email: V.email(cells.email), phone: V.phone(cells.phone), place: V.placeName(cells.place, 'Place'), role: V.oneOf(role, allRoles as readonly string[], 'Account role'), audience: V.oneOf(audience, ['school', 'college', 'professional'] as const, 'Audience')});
    const row: Row & {cells: Record<string, string>} = {line: i + 2, name: cells.name, email: cells.email.toLowerCase(), role, status: 'ok', errors: c.ok ? [] : Object.values(c.errors), cells: {...cells, role, audience}};
    if (c.ok && !mayCreateRole(actor.role, c.values.role)) row.errors.push('Only a super administrator can create administrator accounts.');
    if (c.ok) { const w = workEmail(c.values.email, c.values.role, staffDomains(process.env.STAFF_EMAIL_DOMAINS)); if (!w.ok) row.errors.push(w.error); }
    if (c.ok && seen.has(c.values.email)) row.errors.push('This email appears more than once in the file.');
    if (c.ok) seen.add(c.values.email);
    if (c.ok && !row.errors.length && await db.prepare('SELECT 1 AS ok FROM students WHERE email=?').bind(c.values.email).first()) { row.status = 'exists'; row.errors.push('An account with this email already exists.'); }
    else if (row.errors.length) row.status = 'error';
    rows.push(row);
  }
  const summary = {total: rows.length, valid: rows.filter(r => r.status === 'ok').length, exists: rows.filter(r => r.status === 'exists').length, errors: rows.filter(r => r.status === 'error').length};
  if (!commit) return {committed: false, summary, rows: rows.map(({cells: _c, ...r}) => r)};
  if (!summary.valid) throw new Denied(400, 'There is nothing valid to invite. Fix the rows listed and upload the file again.');
  let invited = 0, failed = 0;
  for (const r of rows.filter(x => x.status === 'ok')) {
    try { await inviteUser(db, actor, {name: r.cells.name, email: r.cells.email, phone: r.cells.phone, place: r.cells.place, role: r.cells.role, audience: r.cells.audience}, baseUrl); r.status = 'invited'; invited++; }
    catch (e) { r.status = 'failed'; r.errors = [e instanceof Denied ? e.message : 'The invitation could not be created.']; failed++; }
  }
  return {committed: true, invited, failed, summary, rows: rows.map(({cells: _c, ...r}) => r)};
}
