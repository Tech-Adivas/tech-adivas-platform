import type {Db} from './db-types';
import {requirePermission, type Actor} from './rbac';
import {sendMail} from './mailer';

/**
 * Reliable e-mail: every message is stored first, then sent. If the provider is down or not configured the row stays "pending" and is
 * retried (up to 5 attempts), so no enquiry, invitation or reset link is lost and nothing claims delivery that did not happen.
 * Statuses: pending (not sent yet), sent (the provider accepted it), failed (gave up after 5 attempts), skipped (stale, never sent).
 */
export const MAX_ATTEMPTS = 5;
export const STALE_MS = 7 * 24 * 3600_000;
export type Mail = {kind: string; to: string; subject: string; body: string; dedupeKey?: string};
type Send = (m: {to: string; subject: string; text: string}) => Promise<boolean>;
export const mailConfigured = () => !!process.env.MAIL_PROVIDER;

const emailOk = (e: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e) && e.length <= 200;

/** Stores a message. Returns its id, or null when the address is invalid or the same dedupe key was already queued. */
export async function queueEmail(db: Db, m: Mail, now = Date.now()): Promise<string | null> {
  const to = m.to.trim().toLowerCase();
  if (!emailOk(to)) return null;
  const id = crypto.randomUUID();
  const r = await db.prepare('INSERT INTO email_outbox(id,kind,to_email,subject,body,dedupe_key,created) VALUES(?,?,?,?,?,?,?) ON CONFLICT DO NOTHING')
    .bind(id, m.kind.slice(0, 40), to, m.subject.slice(0, 200), m.body.slice(0, 8000), m.dedupeKey ?? null, now).run();
  return r.meta.changes ? id : null;
}

/** Sends pending messages. Safe to call often and from several instances: each attempt is claimed with an atomic counter. */
export async function flushOutbox(db: Db, limit = 25, now = Date.now(), send: Send = sendMail, force = false) {
  const out = {sent: 0, failed: 0, retry: 0, skipped: 0, blocked: false};
  await db.prepare("UPDATE email_outbox SET status='skipped',last_error='too old to send' WHERE status='pending' AND created<?").bind(now - STALE_MS).run();
  if (!force && !mailConfigured()) { out.blocked = true; return out; }                       // nothing is lost; it waits for a provider
  const rows = (await db.prepare("SELECT id,to_email,subject,body,attempts FROM email_outbox WHERE status='pending' AND attempts<? ORDER BY created LIMIT ?").bind(MAX_ATTEMPTS, limit).all<any>()).results;
  for (const r of rows) {
    const claim = await db.prepare("UPDATE email_outbox SET attempts=attempts+1 WHERE id=? AND status='pending' AND attempts=?").bind(r.id, r.attempts).run();
    if (!claim.meta.changes) continue;
    let ok = false, err = '';
    try { ok = await send({to: r.to_email, subject: r.subject, text: r.body}); if (!ok) err = 'the mail provider did not accept the message'; } catch { err = 'the mail provider could not be reached'; }
    if (ok) { await db.prepare("UPDATE email_outbox SET status='sent',sent_at=?,last_error='' WHERE id=?").bind(now, r.id).run(); out.sent++; }
    else if (Number(r.attempts) + 1 >= MAX_ATTEMPTS) { await db.prepare("UPDATE email_outbox SET status='failed',last_error=? WHERE id=?").bind(err, r.id).run(); out.failed++; }
    else { await db.prepare('UPDATE email_outbox SET last_error=? WHERE id=?').bind(err, r.id).run(); out.retry++; }
  }
  return out;
}

/** Queue then try once straight away. The caller can rely on the message being stored even if sending fails. */
export async function sendQueued(db: Db, m: Mail, now = Date.now()) {
  const id = await queueEmail(db, m, now);
  if (id) await flushOutbox(db, 5, now).catch(() => {});
  return id;
}

/** For administrators: counts and the latest problems, with no message bodies. */
export async function outboxSummary(db: Db, actor: Actor | null) {
  await requirePermission(db, actor, 'audit.read');
  const counts = (await db.prepare('SELECT status,count(*)::int AS n FROM email_outbox GROUP BY status').all<{status: string; n: number}>()).results;
  const recent = (await db.prepare("SELECT id,kind,status,attempts,last_error,created,sent_at,regexp_replace(to_email,'^(.).*@','\\1***@') AS to_masked FROM email_outbox ORDER BY created DESC LIMIT 50").all()).results;
  return {configured: mailConfigured(), counts: Object.fromEntries(counts.map(c => [c.status, Number(c.n)])), recent};
}
