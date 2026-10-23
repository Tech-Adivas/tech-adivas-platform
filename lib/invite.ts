import type {Db} from './db-types';
import {PASSWORD_ITERATIONS, digest, passwordHash, randomToken} from './passwords';
import {Denied, allRoles, audit} from './rbac';
import {queueEmail, flushOutbox} from './outbox';
import {check, email as emailRule, name as nameRule, oneOf, phone as phoneRule, placeName, staffDomains, workEmail} from './validate';
import {assertValid, Invalid} from './invalid';

/**
 * Account invitations. An administrator creates the account; the person receives a unique, expiring, single-use link and chooses their
 * own password. No password is ever created for them, shown, or shared. Until they accept, the account cannot sign in (its stored
 * password is a random value nobody knows). Only a hash of the link token is stored.
 */
export const INVITE_TTL_MS = 72 * 3600_000;
const adminLevel: string[] = ['super_admin', 'institute_admin', 'admin'];
/** Accounts an institute administrator may not manage: administrators, and Finance (the only role besides super administrator that sees fees and invoices). */
const protectedRoles: string[] = [...adminLevel, 'finance_admin'];
/** Roles that sign in with real authority over records; a one-time link for one of these must never be shown to a non-super administrator, or they could simply become that person. */
const staffRoles: string[] = ['academic_head', 'finance_admin', 'counsellor', 'trainer', ...adminLevel];
/** The one-time link is shown on screen only to a super administrator, or when the person it is for holds no staff authority (the e-mail is the normal route). */
export const showLink = (actorRole: string, targetRole: string, url: string) => (actorRole === 'super_admin' || actorRole === 'admin' || !staffRoles.includes(targetRole)) ? url : '';
export type InviteInput = {name: unknown; email: unknown; phone: unknown; place: unknown; role: unknown; audience?: unknown; employerId?: unknown};

const text = (v: unknown, n: number) => (typeof v === 'string' ? v.trim().slice(0, n) : '');
const emailOk = (e: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e);

/** Least privilege: administrator-level accounts can be created and managed only by a super administrator (or the original owner account, role "admin"); institute administrators manage everyone else. */
export function mayCreateRole(actorRole: string, target: string) {
  if (actorRole === 'super_admin' || actorRole === 'admin') return true;
  if (actorRole === 'institute_admin') return !protectedRoles.includes(target);
  return false;
}

async function issue(db: Db, userId: string, now: number) {
  const token = randomToken(32);
  await db.batch([
    db.prepare("UPDATE password_resets SET used=1 WHERE user_id=? AND used=0").bind(userId),
    db.prepare("INSERT INTO password_resets(token_hash,user_id,expires,created,purpose) VALUES(?,?,?,?,'invite')").bind(await digest(token), userId, now + INVITE_TTL_MS, now),
  ]);
  return token;
}
const link = (base: string, token: string) => `${base.replace(/\/$/, '')}/learn/reset?token=${token}&invite=1`;
const body = (name: string, url: string) => `Hello ${name},\n\nYou have been invited to ADIVAS School of Future Technologies. Use this link to choose your own password and activate your account. It works for ${INVITE_TTL_MS / 3600_000} hours and can be used once:\n${url}\n\nIf you were not expecting this, ignore this message; nothing happens until the link is used.\n\nADIVAS`;

export async function inviteUser(db: Db, actor: {id: string; role: string} | null, i: InviteInput, baseUrl: string, now = Date.now()) {
  if (!actor || !['super_admin', 'institute_admin', 'admin'].includes(actor.role)) throw new Denied(403, 'Administrator access is required.');
  const {values: {name, email, phone, place, role, audience}} = assertValid(check({
    name: nameRule(i.name), email: emailRule(i.email), phone: phoneRule(i.phone), place: placeName(i.place, 'Place'),
    role: oneOf(text(i.role, 30) || 'learner', allRoles as readonly string[], 'Account role'), audience: oneOf(text(i.audience, 20) || 'college', ['school', 'college', 'professional'] as const, 'Audience'),
  }));
  if (!mayCreateRole(actor.role, role)) throw new Denied(403, 'Only a super administrator can create administrator accounts.');
  const work = workEmail(email, role, staffDomains(process.env.STAFF_EMAIL_DOMAINS)); if (!work.ok) throw new Invalid({email: work.error});
  // A recruiter works for exactly one employer, and sees only the applicants to that employer's openings.
  let employerId = '';
  if (role === 'recruiter') {
    employerId = text(i.employerId, 80);
    if (!employerId || !await db.prepare('SELECT 1 AS ok FROM employers WHERE id=?').bind(employerId).first()) throw new Invalid({employerId: 'Choose the employer this recruiter works for.'});
  }
  if (await db.prepare('SELECT 1 AS ok FROM students WHERE email=?').bind(email).first()) throw new Denied(409, 'An account with this email already exists.');
  const id = crypto.randomUUID(), salt = randomToken(16);
  const unusable = await passwordHash(randomToken(32), salt);                       // nobody knows this value
  await db.prepare('INSERT INTO students(id,name,email,phone,place,password_hash,salt,role,audience,hash_iterations,must_change,invited_at,created) VALUES(?,?,?,?,?,?,?,?,?,?,1,?,?)')
    .bind(id, name, email, phone, place, unusable, salt, role, audience, PASSWORD_ITERATIONS, now, now).run();
  if (role === 'recruiter') await db.prepare('INSERT INTO employer_users(user_id,employer_id,created_by,created) VALUES(?,?,?,?)').bind(id, employerId, actor.id, now).run();
  const token = await issue(db, id, now), url = link(baseUrl, token);
  await audit(db, actor, 'account-invite', `${id}:${role}`);
  const queued = await queueEmail(db, {kind: 'invite', to: email, subject: 'Your ADIVAS account invitation', body: body(name, url), dedupeKey: `invite:${id}:${now}`}, now);
  await flushOutbox(db, 3, now).catch(() => {});
  return {id, inviteUrl: showLink(actor.role, role, url), expires: now + INVITE_TTL_MS, emailQueued: !!queued};
}

export async function resendInvite(db: Db, actor: {id: string; role: string} | null, userId: string, baseUrl: string, now = Date.now()) {
  if (!actor || !['super_admin', 'institute_admin', 'admin'].includes(actor.role)) throw new Denied(403, 'Administrator access is required.');
  const u = await db.prepare('SELECT id,name,email,role,active,invited_at,activated_at FROM students WHERE id=?').bind(userId).first<any>();
  if (!u) throw new Denied(404, 'Account not found.');
  if (!mayCreateRole(actor.role, u.role)) throw new Denied(403, 'Only a super administrator can manage administrator accounts.');
  if (!u.invited_at || u.activated_at) throw new Denied(409, 'This account has already been activated. Use a password reset instead.');
  if (Number(u.active) !== 1) throw new Denied(409, 'This account is deactivated.');
  const token = await issue(db, u.id, now), url = link(baseUrl, token);
  await audit(db, actor, 'account-invite-resend', u.id);
  const queued = await queueEmail(db, {kind: 'invite', to: u.email, subject: 'Your ADIVAS account invitation', body: body(u.name, url), dedupeKey: `invite:${u.id}:${now}`}, now);
  await flushOutbox(db, 3, now).catch(() => {});
  return {inviteUrl: showLink(actor.role, u.role, url), expires: now + INVITE_TTL_MS, emailQueued: !!queued};
}

/** Account status for administrators: invited (waiting), active, or deactivated. */
export const accountStatus = (u: {active: number | string; invited_at: number | string | null; activated_at: number | string | null}): 'invited' | 'active' | 'deactivated' =>
  Number(u.active) !== 1 ? 'deactivated' : u.invited_at && !u.activated_at ? 'invited' : 'active';

/** Administrator-initiated reset: sessions are revoked, the old password stops working immediately, and the person gets a one-time link (24 hours). No password is shown to anyone. */
export async function adminResetLink(db: Db, actor: {id: string; role: string} | null, userId: string, baseUrl: string, now = Date.now()) {
  if (!actor || !['super_admin', 'institute_admin', 'admin'].includes(actor.role)) throw new Denied(403, 'Administrator access is required.');
  const u = await db.prepare('SELECT id,name,email,role,active FROM students WHERE id=?').bind(userId).first<any>();
  if (!u) throw new Denied(404, 'Account not found.');
  if (u.id === actor.id) throw new Denied(400, 'Another administrator must manage your access.');
  if (!mayCreateRole(actor.role, u.role)) throw new Denied(403, 'Only a super administrator can manage administrator accounts.');
  if (Number(u.active) !== 1) throw new Denied(409, 'This account is deactivated.');
  const salt = randomToken(16), token = randomToken(32);
  await db.batch([
    db.prepare('UPDATE students SET password_hash=?,salt=?,hash_iterations=?,must_change=1 WHERE id=?').bind(await passwordHash(randomToken(32), salt), salt, PASSWORD_ITERATIONS, u.id),
    db.prepare('DELETE FROM sessions WHERE student_id=?').bind(u.id),
    db.prepare('UPDATE password_resets SET used=1 WHERE user_id=? AND used=0').bind(u.id),
    db.prepare("INSERT INTO password_resets(token_hash,user_id,expires,created,purpose) VALUES(?,?,?,?,'reset')").bind(await digest(token), u.id, now + 24 * 3600_000, now),
  ]);
  const url = `${baseUrl.replace(/\/$/, '')}/learn/reset?token=${token}`;
  await audit(db, actor, 'account-reset-link', u.id);
  const queued = await queueEmail(db, {kind: 'admin-reset', to: u.email, subject: 'Choose a new ADIVAS password', dedupeKey: `admin-reset:${u.id}:${now}`,
    body: `Hello ${u.name},\n\nAn administrator has reset access to your ADIVAS account. Use this link to choose a new password (valid for 24 hours, one use):\n${url}\n\nIf you did not expect this, contact your institute.\n\nADIVAS`}, now);
  await flushOutbox(db, 3, now).catch(() => {});
  return {inviteUrl: showLink(actor.role, u.role, url), expires: now + 24 * 3600_000, emailQueued: !!queued};
}
