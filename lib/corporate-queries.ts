import type {Db} from '@tech-adivas-tass/platform-kit/lib/db-types';
import {Denied, audit, type Actor} from '@tech-adivas-tass/platform-kit/lib/rbac';

/**
 * Corporate queries: enquiries sent through the Tech Adivas (corporate) website, stored in the separate corporate database.
 * Visible to exactly one named person: the account whose e-mail is CORPORATE_QUERIES_VIEWER, and only while that account holds
 * an administrator role. Unset means nobody. Every view is audited. The corporate database is reached read-only.
 */
export interface ReadDb { prepare(sql: string): {bind(...values: unknown[]): {all<T = any>(): Promise<{results: T[]}>}}; }
export type Query = {id: string; name: string; email: string; phone: string; interest: string; message: string; created: number};
const ADMIN_ROLES = ['super_admin', 'institute_admin', 'admin'];
export const PAGE = 25;

export async function mayViewCorporateQueries(db: Db, actor: Actor | null, viewer = process.env.CORPORATE_QUERIES_VIEWER): Promise<boolean> {
  const want = (viewer || '').trim().toLowerCase();
  if (!want || !actor || !ADMIN_ROLES.includes(actor.role)) return false;
  const me = await db.prepare('SELECT email FROM students WHERE id=? AND active=1').bind(actor.id).first<{email: string}>();
  return !!me && me.email.trim().toLowerCase() === want;
}

export async function listCorporateQueries(db: Db, corp: ReadDb, actor: Actor | null, before?: unknown, viewer = process.env.CORPORATE_QUERIES_VIEWER) {
  if (!await mayViewCorporateQueries(db, actor, viewer)) throw new Denied(403, 'You do not have permission to do this.');
  const cursor = typeof before === 'number' && Number.isFinite(before) && before > 0 ? before : Number.MAX_SAFE_INTEGER;
  const rows = (await corp.prepare('SELECT id,name,email,phone,interest,message,created FROM enquiries WHERE created<? ORDER BY created DESC LIMIT ?').bind(cursor, PAGE + 1).all<Query>()).results;
  const page = rows.slice(0, PAGE);
  await audit(db, actor!, 'corporate-queries-view', `rows=${page.length}`);
  return {queries: page, next: rows.length > PAGE ? page[page.length - 1].created : null};
}
