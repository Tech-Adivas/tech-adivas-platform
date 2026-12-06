import type {Db} from './db-types';
import {Denied, audit, staffRoles, type Actor, type Role} from './rbac';
import {Invalid} from './invalid';

/** Roles a super administrator may add to a staff account. Super administrator itself is never an extra role. */
export const extraRoleChoices: Role[] = ['institute_admin', 'finance_admin', 'academic_head', 'md', 'director', 'manager', 'trainer', 'counsellor'];

export async function rolesOf(db: Db, userId: string): Promise<{home: Role; extra: Role[]}> {
  const u = await db.prepare('SELECT role FROM students WHERE id=?').bind(userId).first<{role: Role}>();
  if (!u) throw new Denied(404, 'Account not found.');
  const extra = (await db.prepare('SELECT role FROM user_roles WHERE user_id=? ORDER BY role').bind(userId).all<{role: Role}>()).results.map(r => r.role);
  return {home: u.role, extra};
}

/** Replace the extra roles of one staff account. Super administrators only, and only while acting as a super administrator. */
export async function setExtraRoles(db: Db, actor: Actor | null, userId: string, roles: unknown) {
  if (!actor || actor.role !== 'super_admin') throw new Denied(403, 'Only a super administrator can give an account more than one role.');
  if (!Array.isArray(roles) || roles.length > extraRoleChoices.length) throw new Invalid({roles: 'Choose from the list of roles.'});
  const want = [...new Set(roles.map(String))];
  if (want.some(r => !(extraRoleChoices as string[]).includes(r))) throw new Invalid({roles: 'Choose from the list of roles.'});
  const u = await db.prepare('SELECT id,role,active FROM students WHERE id=?').bind(userId).first<{id: string; role: Role; active: number}>();
  if (!u) throw new Denied(404, 'Account not found.');
  if (!(staffRoles as string[]).includes(u.role)) throw new Invalid({roles: 'Only staff accounts can hold more than one role.'});
  const final = want.filter(r => r !== u.role);
  const before = (await db.prepare('SELECT role FROM user_roles WHERE user_id=?').bind(userId).all<{role: string}>()).results.map(r => r.role);
  const now = Date.now();
  const statements = [db.prepare('DELETE FROM user_roles WHERE user_id=?').bind(userId), ...final.map(r => db.prepare('INSERT INTO user_roles(user_id,role,granted_by,granted_at) VALUES(?,?,?,?)').bind(userId, r, actor.id, now))];
  await db.batch(statements);
  // A sign-in acting as a role that was just taken away falls back to the main role on its next request (checked on every request).
  await audit(db, actor, 'roles-set', `${userId}:${[...before].sort().join('+') || 'none'}->${[...final].sort().join('+') || 'none'}`);
  return {home: u.role, extra: final};
}
