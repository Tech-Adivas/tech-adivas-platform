import type {Db} from '@tech-adivas-tass/platform-kit/lib/db-types';
import {PASSWORD_ITERATIONS, digest, passwordHash, passwordProblem, randomToken} from '@tech-adivas-tass/platform-kit/lib/passwords';
import {Denied, audit} from '@tech-adivas-tass/platform-kit/lib/rbac';

export const RESET_TTL_MS = 30 * 60 * 1000;

/**
 * Creates a single-use reset token for an active account. Returns the token (to be emailed) or null when no such active account exists.
 * Callers must give the SAME response either way so email addresses cannot be probed. Only a hash is stored.
 */
export async function createResetToken(db: Db, email: string, now = Date.now()): Promise<{token: string; name: string; email: string} | null> {
  const u = await db.prepare('SELECT id,name,email FROM students WHERE email=? AND active=1').bind(email.trim().toLowerCase()).first<any>();
  if (!u) return null;
  const token = randomToken(32);
  await db.batch([
    db.prepare('UPDATE password_resets SET used=1 WHERE user_id=? AND used=0').bind(u.id),          // a newer request invalidates older links
    db.prepare('INSERT INTO password_resets(token_hash,user_id,expires,created) VALUES(?,?,?,?)').bind(await digest(token), u.id, now + RESET_TTL_MS, now),
  ]);
  await audit(db, {id: u.id, role: 'user'}, 'password-reset-requested', u.id);
  return {token, name: u.name, email: u.email};
}

export async function completeReset(db: Db, token: string, newPassword: string, now = Date.now()) {
  if (typeof token !== 'string' || !/^[0-9a-f]{64}$/.test(token)) throw new Denied(400, 'This reset link is not valid.');
  const hash = await digest(token);
  // Check the password against the account's role before using up the one-time link, so a too-short password can be corrected and retried.
  const who = await db.prepare('SELECT s.role FROM password_resets r JOIN students s ON s.id=r.user_id WHERE r.token_hash=?').bind(hash).first<{role: string}>();
  const bad = passwordProblem(newPassword, who?.role); if (bad) throw new Denied(400, bad);
  const claimed = await db.prepare('UPDATE password_resets SET used=1 WHERE token_hash=? AND used=0 AND expires>?').bind(hash, now).run();   // atomic one-time claim
  if (!claimed.meta.changes) throw new Denied(400, 'This reset link is invalid, expired or already used.');
  const row = await db.prepare('SELECT r.user_id,r.purpose,s.active FROM password_resets r JOIN students s ON s.id=r.user_id WHERE r.token_hash=?').bind(hash).first<any>();
  if (Number(row.active) !== 1) throw new Denied(400, 'This link is invalid, expired or already used.');                  // deactivated accounts cannot be activated or reset
  const salt = randomToken(16);
  await db.batch([
    db.prepare('UPDATE students SET password_hash=?,salt=?,hash_iterations=?,must_change=0,activated_at=COALESCE(activated_at,?) WHERE id=?').bind(await passwordHash(newPassword, salt), salt, PASSWORD_ITERATIONS, Date.now(), row.user_id),
    db.prepare('DELETE FROM sessions WHERE student_id=?').bind(row.user_id),                         // sign out everywhere
  ]);
  await audit(db, {id: row.user_id, role: 'user'}, row.purpose === 'invite' ? 'account-activated' : 'password-reset-completed', row.user_id);
  return {ok: true, activated: row.purpose === 'invite'};
}
