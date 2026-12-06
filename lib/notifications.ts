import type {Db} from '@tech-adivas-tass/platform-kit/lib/db-types';
import {Denied, roleMatrix, type Actor, type Permission, type Role} from '@tech-adivas-tass/platform-kit/lib/rbac';
import {sendMail} from '@tech-adivas-tass/platform-kit/lib/mailer';

/**
 * Notifications are a convenience, never a dependency: creating one must not break the action that caused it, so notify() swallows its own errors.
 * Rules: in-app text may be specific, but EMAIL carries only the title and a sign-in link (no scores, feedback, names or amounts).
 * Recipients are chosen by permission (and course scope for trainers), never by what a client sends.
 */
export type Notice = {kind: string; title: string; body?: string; link?: string; dedupeKey?: string};
const MAX_EMAIL_ATTEMPTS = 5;
const clip = (s: unknown, n: number) => (typeof s === 'string' ? s.trim().slice(0, n) : '');
const safeLink = (l: unknown) => (typeof l === 'string' && /^\/[A-Za-z0-9/_\-?=&.%]*$/.test(l) && !l.startsWith('//') ? l : '');

export async function notify(db: Db, userIds: string[], n: Notice, now = Date.now()): Promise<number> {
  let created = 0;
  try {
    const title = clip(n.title, 140);
    if (!title) return 0;
    for (const uid of [...new Set(userIds)]) {
      const r = await db.prepare('INSERT INTO notifications(id,user_id,kind,title,body,link,dedupe_key,created) VALUES(?,?,?,?,?,?,?,?) ON CONFLICT DO NOTHING')
        .bind(crypto.randomUUID(), uid, clip(n.kind, 40), title, clip(n.body, 500), safeLink(n.link), n.dedupeKey ?? null, now).run();
      created += r.meta.changes ? 1 : 0;
    }
    if (created) await deliverPending(db, 20, now).catch(() => {});                                  // opportunistic; the scheduled job retries failures
  } catch (e) { console.error('notify failed', e instanceof Error ? e.message : 'unknown'); }
  return created;
}

/**
 * The same as notify(), for a whole audience chosen by a query: one statement instead of one INSERT per person (an announcement to every learner was one round-trip each).
 * `audienceSql` must select one column named uid; its placeholders are bound from `binds`. Existing dedupe keys are skipped, as in notify().
 */
export async function notifyAudience(db: Db, audienceSql: string, binds: unknown[], n: Notice, now = Date.now()): Promise<number> {
  try {
    const title = clip(n.title, 140);
    if (!title) return 0;
    const r = await db.prepare(`INSERT INTO notifications(id,user_id,kind,title,body,link,dedupe_key,created) SELECT gen_random_uuid()::text, x.uid, ?, ?, ?, ?, ?, ? FROM (${audienceSql}) x ON CONFLICT DO NOTHING`)
      .bind(clip(n.kind, 40), title, clip(n.body, 500), safeLink(n.link), n.dedupeKey ?? null, now, ...binds).run();
    if (r.meta.changes) await deliverPending(db, 20, now).catch(() => {});
    return Number(r.meta.changes ?? 0);
  } catch (e) { console.error('notify audience failed', e instanceof Error ? e.message : 'unknown'); return 0; }
}

/** Users who hold a permission through their role, limited to staff who teach the course when one is given. Optionally excludes the actor. */
export async function recipientsWith(db: Db, permission: Permission, opts: {courseId?: string; exclude?: string[]} = {}): Promise<string[]> {
  const roles = (Object.keys(roleMatrix) as Role[]).filter(r => roleMatrix[r].includes(permission));
  if (!roles.length) return [];
  const ph = roles.map(() => '?').join(',');
  const rows = (await db.prepare(`SELECT id,role FROM students WHERE role IN (${ph}) AND active=1`).bind(...roles).all<{id: string; role: string}>()).results;
  let ids = rows.filter(r => r.role !== 'trainer').map(r => r.id);
  const trainers = rows.filter(r => r.role === 'trainer');
  if (trainers.length && opts.courseId) {
    const t = (await db.prepare('SELECT staff_id FROM teaching WHERE course_id=?').bind(opts.courseId).all<{staff_id: string}>()).results.map(x => x.staff_id);
    ids = ids.concat(trainers.filter(r => t.includes(r.id)).map(r => r.id));
  }
  return ids.filter(i => !(opts.exclude ?? []).includes(i));
}

type Send = (m: {to: string; subject: string; text: string}) => Promise<boolean>;
export const emailConfigured = () => !!process.env.MAIL_PROVIDER;

/** Sends emails for notifications that have not been emailed yet. Safe to call repeatedly; each notification is claimed once per attempt. */
export async function deliverPending(db: Db, limit = 50, now = Date.now(), send: Send = sendMail, force = false) {
  if (!force && !emailConfigured()) return {sent: 0, failed: 0};
  const base = (process.env.PUBLIC_BASE_URL || '').replace(/\/$/, '');
  const rows = (await db.prepare(`SELECT n.id,n.title,n.link,u.email FROM notifications n JOIN students u ON u.id=n.user_id
      LEFT JOIN notification_prefs p ON p.user_id=n.user_id
      WHERE n.emailed_at IS NULL AND n.email_attempts<? AND COALESCE(p.email_enabled,1)=1 AND u.active=1 ORDER BY n.created LIMIT ?`).bind(MAX_EMAIL_ATTEMPTS, limit).all<any>()).results;
  let sent = 0, failed = 0;
  for (const r of rows) {
    const claim = await db.prepare('UPDATE notifications SET email_attempts=email_attempts+1 WHERE id=? AND emailed_at IS NULL AND email_attempts<?').bind(r.id, MAX_EMAIL_ATTEMPTS).run();
    if (!claim.meta.changes) continue;
    const ok = await send({to: r.email, subject: `ADIVAS: ${r.title}`, text: `${r.title}\n\nSign in to see the details: ${base}${r.link || '/notifications'}\n\nYou can turn these emails off in your notification settings.`}).catch(() => false);
    if (ok) { await db.prepare('UPDATE notifications SET emailed_at=? WHERE id=?').bind(now, r.id).run(); sent++; } else failed++;
  }
  return {sent, failed};
}

/** Reminds the people who can publish about live content whose periodic review date has passed (once per version). */
export async function notifyReviewsDue(db: Db, now = Date.now()) {
  const due = (await db.prepare("SELECT v.course_id,COALESCE(c.title,v.body::jsonb->>'title') AS title,v.version FROM course_content_versions v LEFT JOIN courses c ON c.id=v.course_id WHERE v.status IN ('published','scheduled_review') AND v.review_due<=?").bind(now).all<any>()).results;
  const who = await recipientsWith(db, 'content.publish');
  for (const d of due) await notify(db, who, {kind: 'content.review_due', title: `${d.title} is due for its content review`, link: '/admin/studio', dedupeKey: `review-due:${d.course_id}:${d.version}`}, now);
  return {courses: due.length};
}

// ---- reading and managing your own notifications -------------------------------------------------------------------------
const me = (actor: Actor | null) => { if (!actor) throw new Denied(403, 'Sign in to continue.'); return actor; };
/** scope 'unread' (default, the bell) lists unread only; 'all' adds read history, newest first. The unread count is the same either way. */
export async function myNotifications(db: Db, actor: Actor | null, limit = 30, scope: 'unread' | 'all' = 'unread') {
  const a = me(actor);
  const items = (await db.prepare('SELECT id,kind,title,body,link,created,read_at FROM notifications WHERE user_id=?'+(scope === 'all' ? '' : ' AND read_at IS NULL')+' ORDER BY created DESC,id DESC LIMIT ?').bind(a.id, Math.min(Math.max(limit, 1), 100)).all()).results;
  const unread = Number((await db.prepare('SELECT count(*)::int AS n FROM notifications WHERE user_id=? AND read_at IS NULL').bind(a.id).first<{n: number}>())!.n);
  const pref = await db.prepare('SELECT email_enabled FROM notification_prefs WHERE user_id=?').bind(a.id).first<{email_enabled: number}>();
  return {items, unread, emailEnabled: pref ? Number(pref.email_enabled) === 1 : true, emailAvailable: emailConfigured()};
}
export async function unreadCount(db: Db, actor: Actor | null) {
  const a = me(actor);
  return Number((await db.prepare('SELECT count(*)::int AS n FROM notifications WHERE user_id=? AND read_at IS NULL').bind(a.id).first<{n: number}>())!.n);
}
/** Marks one (or all, when id is omitted) of YOUR notifications as read. Someone else's id changes nothing and reveals nothing. */
export async function markRead(db: Db, actor: Actor | null, id?: string, now = Date.now()) {
  const a = me(actor);
  const r = id ? await db.prepare('UPDATE notifications SET read_at=? WHERE id=? AND user_id=? AND read_at IS NULL').bind(now, id, a.id).run()
    : await db.prepare('UPDATE notifications SET read_at=? WHERE user_id=? AND read_at IS NULL').bind(now, a.id).run();
  return {updated: r.meta.changes, unread: await unreadCount(db, actor)};
}
export async function setEmailPreference(db: Db, actor: Actor | null, enabled: unknown, now = Date.now()) {
  const a = me(actor);
  if (typeof enabled !== 'boolean') throw new Denied(400, 'Choose on or off.');
  await db.prepare('INSERT INTO notification_prefs(user_id,email_enabled,updated) VALUES(?,?,?) ON CONFLICT(user_id) DO UPDATE SET email_enabled=EXCLUDED.email_enabled,updated=EXCLUDED.updated').bind(a.id, enabled ? 1 : 0, now).run();
  return {emailEnabled: enabled};
}
