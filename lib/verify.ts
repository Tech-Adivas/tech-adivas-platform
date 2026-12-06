import {createHash, randomInt, timingSafeEqual} from 'node:crypto';
import type {Db} from '@tech-adivas-tass/platform-kit/lib/db-types';
import {Denied} from '@tech-adivas-tass/platform-kit/lib/rbac';
import {queueEmail, flushOutbox} from '@tech-adivas-tass/platform-kit/lib/outbox';

/**
 * Proof that a person controls an e-mail address. A 6-digit code is e-mailed (through the outbox), checked within 10 minutes and 5 tries,
 * and a correct code yields a single-use token that a form presents once, so the proof cannot be reused for another address or twice.
 *
 * Phone numbers cannot be proven yet: that needs an SMS or WhatsApp provider the institute has not chosen. Until one is wired in, a phone
 * number is only format-checked and stored as not verified. Nothing in the product may call it verified.
 */
export const CODE_TTL_MS = 10 * 60_000, TOKEN_TTL_MS = 30 * 60_000, RESEND_GAP_MS = 30_000, MAX_ATTEMPTS = 5, MAX_SENDS_PER_HOUR = 5;
export const phoneVerificationEnabled = () => false;

const emailOk = (e: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e) && e.length <= 200;
const norm = (v: unknown) => (typeof v === 'string' ? v.trim().toLowerCase() : '');
const hashOf = (id: string, code: string) => createHash('sha256').update(`${id}:${code}`).digest('hex');

export async function sendEmailCode(db: Db, emailIn: unknown, now = Date.now()) {
  const email = norm(emailIn);
  if (!emailOk(email)) throw new Denied(400, 'Enter a valid email address.');
  const recent = (await db.prepare("SELECT created FROM contact_verifications WHERE channel='email' AND target=? AND created>? ORDER BY created DESC").bind(email, now - 3600_000).all<{created: number}>()).results;
  if (recent[0] && now - Number(recent[0].created) < RESEND_GAP_MS) throw new Denied(429, 'A code was just sent. Please wait a few seconds before asking for another.');
  if (recent.length >= MAX_SENDS_PER_HOUR) throw new Denied(429, 'Too many codes were requested for this address. Please try again in an hour.');
  const id = crypto.randomUUID(), code = String(randomInt(0, 1_000_000)).padStart(6, '0');
  await db.prepare("INSERT INTO contact_verifications(id,channel,target,code_hash,expires,created) VALUES(?,?,?,?,?,?)").bind(id, 'email', email, hashOf(id, code), now + CODE_TTL_MS, now).run();
  const queued = await queueEmail(db, {kind: 'verify-code', to: email, subject: `Your ADIVAS verification code: ${code}`, dedupeKey: `verify:${id}`,
    body: `Your ADIVAS verification code is ${code}.\n\nIt works for 10 minutes. If you did not ask for it, you can ignore this email; nobody can use your address without this code.\n\nADIVAS School of Future Technologies`}, now);
  if (!queued) throw new Denied(400, 'Enter a valid email address.');
  await flushOutbox(db, 5, now).catch(() => {});     // the row is saved; the outbox retries if the mail provider is busy
  return {ok: true as const, expiresInMinutes: CODE_TTL_MS / 60_000};
}

export async function checkEmailCode(db: Db, emailIn: unknown, codeIn: unknown, now = Date.now()) {
  const email = norm(emailIn), code = typeof codeIn === 'string' ? codeIn.replace(/\s/g, '') : '';
  if (!emailOk(email) || !/^\d{6}$/.test(code)) throw new Denied(400, 'Enter the 6-digit code from the email.');
  const row = await db.prepare("SELECT id,code_hash,expires,attempts FROM contact_verifications WHERE channel='email' AND target=? AND verified_at=0 AND created>? ORDER BY created DESC LIMIT 1").bind(email, now - CODE_TTL_MS).first<any>();
  if (!row || row.expires < now) throw new Denied(400, 'That code has expired. Ask for a new one.');
  if (row.attempts >= MAX_ATTEMPTS) throw new Denied(429, 'Too many wrong codes. Ask for a new one.');
  await db.prepare('UPDATE contact_verifications SET attempts=attempts+1 WHERE id=?').bind(row.id).run();
  const a = Buffer.from(hashOf(row.id, code)), b = Buffer.from(row.code_hash);
  if (a.length !== b.length || !timingSafeEqual(a, b)) throw new Denied(400, 'That code is not right. Check the email and try again.');
  await db.prepare('UPDATE contact_verifications SET verified_at=? WHERE id=? AND verified_at=0').bind(now, row.id).run();
  return {ok: true as const, token: row.id as string};
}

/** Spends a token once. True only for a token that proved exactly this address within the last 30 minutes. */
export async function consumeEmailToken(db: Db, emailIn: unknown, token: unknown, now = Date.now()) {
  if (typeof token !== 'string' || token.length > 64) return false;
  const r = await db.prepare("UPDATE contact_verifications SET consumed=1 WHERE id=? AND channel='email' AND target=? AND verified_at>? AND consumed=0").bind(token, norm(emailIn), now - TOKEN_TTL_MS).run();
  return r.meta.changes === 1;
}
