import {createCipheriv, createDecipheriv, createHmac, randomBytes} from 'node:crypto';
import type {Db} from '@tech-adivas-tass/platform-kit/lib/db-types';
import {digest} from '@tech-adivas-tass/platform-kit/lib/passwords';
import {Denied, audit, type Role} from '@tech-adivas-tass/platform-kit/lib/rbac';

/** Roles that must use multi-factor authentication. Learners, parents and counsellors may enrol but are not forced. */
export const mfaRequiredRoles: Role[] = ['super_admin', 'institute_admin', 'admin', 'finance_admin', 'academic_head'];
/**
 * Two-step sign-in (authenticator app with a QR code) is built and tested but SWITCHED OFF by default: sign-in uses email and password only.
 * To turn it on, set MFA_REQUIRED=1 on the service (and keep MFA_ENCRYPTION_KEY set). Nothing else needs to change: administrator-level
 * roles are then asked to set up an authenticator, and anyone who has enrolled is asked for a code at every sign-in.
 */
export const mfaPolicyOn = () => process.env.MFA_REQUIRED === '1';
/** Roles that ALWAYS use an authenticator and a long password, even while MFA_REQUIRED is off for everyone else (decided 2026-10-20): they can see every fee, invoice and account. */
export const STRONG_SIGNIN_ROLES: Role[] = ['super_admin', 'finance_admin'];
export const strongSignIn = (role: string) => (STRONG_SIGNIN_ROLES as string[]).includes(role);
export const needsMfa = (role: string) => strongSignIn(role) || (mfaPolicyOn() && (mfaRequiredRoles as string[]).includes(role));
/** Whether two-step sign-in applies to this person at all: the global switch, or a strong-sign-in role. */
export const mfaApplies = (role: string) => mfaPolicyOn() || strongSignIn(role);

// ---- TOTP (RFC 6238, HMAC-SHA1, 30 s, 6 digits) --------------------------------------------------------------------------
const B32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
export function base32Encode(buf: Buffer): string {
  let bits = 0, value = 0, out = '';
  for (const byte of buf) { value = (value << 8) | byte; bits += 8; while (bits >= 5) { out += B32[(value >>> (bits - 5)) & 31]; bits -= 5; } }
  if (bits > 0) out += B32[(value << (5 - bits)) & 31];
  return out;
}
export function base32Decode(s: string): Buffer {
  let bits = 0, value = 0; const out: number[] = [];
  for (const c of s.replace(/=+$/, '').toUpperCase()) { const i = B32.indexOf(c); if (i < 0) throw new Error('bad base32'); value = (value << 5) | i; bits += 5; if (bits >= 8) { out.push((value >>> (bits - 8)) & 255); bits -= 8; } }
  return Buffer.from(out);
}
export function hotp(secret: Buffer, counter: number, digits = 6): string {
  const msg = Buffer.alloc(8); msg.writeBigUInt64BE(BigInt(counter));
  const h = createHmac('sha1', secret).update(msg).digest(), o = h[h.length - 1] & 15;
  const code = ((h[o] & 0x7f) << 24 | h[o + 1] << 16 | h[o + 2] << 8 | h[o + 3]) % 10 ** digits;
  return String(code).padStart(digits, '0');
}
export const timeStep = (ms: number, step = 30) => Math.floor(ms / 1000 / step);
/**
 * Why a six-digit code did not work, for a helpful message: "used" (it is a real code from a step that was already used, or the one used at setup, so wait for the next one),
 * "drift" (it is a real code but for a moment more than a minute away, so the phone's clock is off), or null (just wrong). Nothing is accepted because of this.
 */
export function explainWrongCode(secret: Buffer, code: string, nowMs: number, lastStep = 0): 'used' | 'drift' | null {
  if (!/^\d{6}$/.test(code)) return null;
  const now = timeStep(nowMs);
  for (let d = -1; d <= 1; d++) if (hotp(secret, now + d) === code && now + d <= lastStep) return 'used';
  for (let d = -20; d <= 20; d++) if (Math.abs(d) > 1 && hotp(secret, now + d) === code) return 'drift';
  return null;
}
/** Returns the matching time step (within +-1 step of clock drift) that is newer than lastStep, or null. */
export function verifyTotp(secret: Buffer, code: string, nowMs: number, lastStep = 0): number | null {
  if (!/^\d{6}$/.test(code)) return null;
  const now = timeStep(nowMs);
  for (const s of [now - 1, now, now + 1]) if (s > lastStep && hotp(secret, s) === code) return s;
  return null;
}

// ---- secret encryption at rest (AES-256-GCM) ------------------------------------------------------------------------------
export function keyFromEnv(): Buffer {
  const hex = process.env.MFA_ENCRYPTION_KEY || '';
  if (!/^[0-9a-f]{64}$/i.test(hex)) throw new Denied(403, 'Multi-factor authentication is not configured on this server.');   // fail closed
  return Buffer.from(hex, 'hex');
}
export function encryptSecret(plain: Buffer, key: Buffer): string {
  const iv = randomBytes(12), c = createCipheriv('aes-256-gcm', key, iv), data = Buffer.concat([c.update(plain), c.final()]);
  return [iv, c.getAuthTag(), data].map(b => b.toString('base64')).join(':');
}
export function decryptSecret(blob: string, key: Buffer): Buffer {
  const [iv, tag, data] = blob.split(':').map(p => Buffer.from(p, 'base64'));
  const d = createDecipheriv('aes-256-gcm', key, iv); d.setAuthTag(tag);
  return Buffer.concat([d.update(data), d.final()]);
}

// ---- service --------------------------------------------------------------------------------------------------------------
export const ISSUER = 'ADIVAS';
export const SETUP_KEEP_MS = 15 * 60_000;
const otpUri = (email: string, b32: string) => `otpauth://totp/${ISSUER}:${encodeURIComponent(email)}?secret=${b32}&issuer=${ISSUER}&algorithm=SHA1&digits=6&period=30`;
export async function mfaEnabled(db: Db, userId: string) {
  return !!await db.prepare('SELECT 1 AS ok FROM mfa_secrets WHERE user_id=? AND enabled=1').bind(userId).first();
}

export async function startSetup(db: Db, userId: string, email: string, key: Buffer = keyFromEnv()) {
  if (await mfaEnabled(db, userId)) throw new Denied(409, 'Multi-factor authentication is already on for this account.');
  // An unconfirmed key that was made a few minutes ago is shown again, not replaced: opening the setup page twice (a refresh, a second tab, the phone and the laptop) must not
  // leave the authenticator app holding a key the server has already thrown away, which made every code "not correct".
  const pending = await db.prepare('SELECT secret_enc,created FROM mfa_secrets WHERE user_id=? AND enabled=0').bind(userId).first<any>();
  if (pending && Date.now() - Number(pending.created) < SETUP_KEEP_MS) { const b32 = base32Encode(decryptSecret(pending.secret_enc, key)); return {secret: b32, uri: otpUri(email, b32)}; }
  const secret = randomBytes(20);
  await db.prepare('INSERT INTO mfa_secrets(user_id,secret_enc,enabled,last_step,created) VALUES(?,?,0,0,?) ON CONFLICT(user_id) DO UPDATE SET secret_enc=EXCLUDED.secret_enc,enabled=0,last_step=0,created=EXCLUDED.created')
    .bind(userId, encryptSecret(secret, key), Date.now()).run();
  const b32 = base32Encode(secret);
  return {secret: b32, uri: otpUri(email, b32)};
}

/** What to tell the person when a code did not work: the likely reason, so they do not just retry the same thing. */
export function wrongCodeMessage(reason: 'used' | 'drift' | null | undefined): string {
  if (reason === 'used') return 'That code was already used. Wait for the app to show a new code (every 30 seconds) and enter that one.';
  if (reason === 'drift') return "That code is from a different time: your phone's clock looks out of step. Turn on automatic date and time on your phone (in Google Authenticator: Settings, Time correction for codes, Sync now), then try again.";
  return 'That code is not correct. Make sure you are using the entry for this account, and that you type the newest code shown.';
}
const newRecoveryCode = () => { const h = randomBytes(5).toString('hex'); return `${h.slice(0, 5)}-${h.slice(5)}`; };
const normalise = (c: string) => c.trim().toLowerCase().replace(/\s+/g, '');

/** Confirms the first code from the authenticator app, turns MFA on and returns one-time recovery codes (shown once). */
export async function confirmSetup(db: Db, userId: string, code: string, key: Buffer = keyFromEnv(), now = Date.now()) {
  const row = await db.prepare('SELECT secret_enc,enabled FROM mfa_secrets WHERE user_id=?').bind(userId).first<any>();
  if (!row || row.enabled) throw new Denied(409, 'Start setup first.');
  const secret = decryptSecret(row.secret_enc, key), step = verifyTotp(secret, String(code), now, 0);
  if (step === null) throw new Denied(400, wrongCodeMessage(explainWrongCode(secret, String(code), now, 0)));
  const codes = Array.from({length: 8}, newRecoveryCode);
  await db.batch([
    db.prepare('UPDATE mfa_secrets SET enabled=1,last_step=? WHERE user_id=?').bind(step, userId),
    db.prepare('DELETE FROM mfa_recovery WHERE user_id=?').bind(userId),
    ...(await Promise.all(codes.map(async c => db.prepare('INSERT INTO mfa_recovery(user_id,code_hash) VALUES(?,?)').bind(userId, await digest(normalise(c)))))),
  ]);
  await audit(db, {id: userId, role: 'user'}, 'mfa-enabled', userId);
  return {recoveryCodes: codes};
}

/** Verifies a login code (TOTP or one recovery code). A TOTP code works once; a recovery code works once. */
export async function verifyLogin(db: Db, userId: string, input: string, key: Buffer = keyFromEnv(), now = Date.now()): Promise<{ok: boolean; recovery: boolean; reason?: 'used' | 'drift' | null}> {
  const row = await db.prepare('SELECT secret_enc,last_step FROM mfa_secrets WHERE user_id=? AND enabled=1').bind(userId).first<any>();
  if (!row) throw new Denied(409, 'Multi-factor authentication is not set up.');
  const code = input.trim();
  if (/^\d{6}$/.test(code)) {
    const secret = decryptSecret(row.secret_enc, key), step = verifyTotp(secret, code, now, Number(row.last_step));
    if (step !== null) {
      const r = await db.prepare('UPDATE mfa_secrets SET last_step=? WHERE user_id=? AND last_step<?').bind(step, userId, step).run();   // atomic: a replayed code changes nothing
      if (r.meta.changes) return {ok: true, recovery: false};
    }
    return {ok: false, recovery: false, reason: explainWrongCode(secret, code, now, Number(row.last_step))};
  }
  const r = await db.prepare('UPDATE mfa_recovery SET used=1 WHERE user_id=? AND code_hash=? AND used=0').bind(userId, await digest(normalise(code))).run();
  if (r.meta.changes) { await audit(db, {id: userId, role: 'user'}, 'mfa-recovery-used', userId); return {ok: true, recovery: true}; }
  return {ok: false, recovery: false};
}

export async function recoveryCodesLeft(db: Db, userId: string) {
  return (await db.prepare('SELECT count(*)::int AS n FROM mfa_recovery WHERE user_id=? AND used=0').bind(userId).first<{n: number}>())!.n;
}

/** Break-glass reset by an administrator (or the CLI): the user must enrol again at next sign-in. */
export async function resetMfa(db: Db, byUserId: string, byRole: string, userId: string) {
  await db.batch([db.prepare('DELETE FROM mfa_recovery WHERE user_id=?').bind(userId), db.prepare('DELETE FROM mfa_secrets WHERE user_id=?').bind(userId), db.prepare('DELETE FROM sessions WHERE student_id=?').bind(userId)]);
  await audit(db, {id: byUserId, role: byRole}, 'mfa-reset', userId);
}
