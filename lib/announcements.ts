import type {Db} from '@tech-adivas-tass/platform-kit/lib/db-types';
import {Denied, audit, can, requirePermission, type Actor} from '@tech-adivas-tass/platform-kit/lib/rbac';
import {notify, notifyAudience} from './notifications';
import * as V from '@tech-adivas-tass/platform-kit/lib/validate';
import {assertValid} from '@tech-adivas-tass/platform-kit/lib/invalid';

/**
 * Announcements. A trainer writes to the batches they teach; academic and administrative staff can write to any batch, or to every learner.
 * Learners read the ones for the batches they are in (and the all-learner ones). Each new announcement also reaches them as a notification.
 */
export const MAX_ACTIVE_PER_HOUR = 20;

async function ownsBatch(db: Db, actor: Actor, batch: {trainer_id: string | null}) {
  if (await can(db, actor, 'batches.manage')) return true;
  return batch.trainer_id === actor.id;
}

export async function postAnnouncement(db: Db, actor: Actor | null, i: {batchId?: unknown; title: unknown; body: unknown}, now = Date.now()) {
  await requirePermission(db, actor, 'announcements.post');
  const v = assertValid(V.check({title: V.line(i.title, 3, 150, 'The title'), body: V.paragraph(i.body, 1, 3000, 'The message')})).values;
  const everyone = i.batchId === undefined || i.batchId === null || i.batchId === '';
  let batch: any = null;
  if (everyone) { if (!await can(db, actor, 'batches.manage')) throw new Denied(403, 'Only operations staff can write to every learner. Choose one of your batches.'); }
  else {
    batch = typeof i.batchId === 'string' ? await db.prepare('SELECT id,code,trainer_id,status FROM batches WHERE id=?').bind(i.batchId).first<any>() : null;
    if (!batch) throw new Denied(404, 'Batch not found.');
    if (!await ownsBatch(db, actor!, batch)) throw new Denied(403, 'You can write only to batches you teach.');
    if (!['planned', 'open', 'running'].includes(batch.status)) throw new Denied(409, `This batch is ${batch.status}. Announcements can be posted only to planned, open or running batches.`);
  }
  const recent = (await db.prepare('SELECT count(*)::int AS n FROM announcements WHERE author_id=? AND created>?').bind(actor!.id, now - 3600_000).first<{n: number}>())!.n;
  if (recent >= MAX_ACTIVE_PER_HOUR) throw new Denied(429, 'You have posted a lot in the last hour. Please wait a little before posting again.');
  const id = crypto.randomUUID();
  await db.prepare('INSERT INTO announcements(id,batch_id,author_id,title,body,created) VALUES(?,?,?,?,?,?)').bind(id, batch?.id ?? null, actor!.id, v.title, v.body, now).run();
  // One statement for the whole audience (it used to be one INSERT per learner inside the request).
  const notified = await notifyAudience(db, everyone ? "SELECT id AS uid FROM students WHERE role='learner' AND active=1" : "SELECT student_id AS uid FROM batch_members WHERE batch_id=? AND status='active'", everyone ? [] : [batch.id], {kind: 'announcement.new', title: v.title, body: v.body.slice(0, 200), link: '/learn/home', dedupeKey: `announcement:${id}`}, now);
  await audit(db, actor!, 'announcement-post', `${id}:${batch?.id ?? 'all'}`);
  return {id, notified};
}

export async function removeAnnouncement(db: Db, actor: Actor | null, id: unknown, now = Date.now()) {
  await requirePermission(db, actor, 'announcements.post');
  const a = typeof id === 'string' ? await db.prepare('SELECT id,author_id,removed_at FROM announcements WHERE id=?').bind(id).first<any>() : null;
  if (!a) throw new Denied(404, 'Announcement not found.');
  if (a.removed_at) throw new Denied(409, 'It was already removed.');
  if (a.author_id !== actor!.id && !await can(db, actor, 'batches.manage')) throw new Denied(403, 'You can remove only your own announcements.');
  await db.prepare('UPDATE announcements SET removed_at=? WHERE id=?').bind(now, a.id).run();
  // Retract what was already sent: the notifications created for this announcement (same dedupe key as postAnnouncement) disappear from learners' inboxes.
  const retracted = (await db.prepare('DELETE FROM notifications WHERE dedupe_key=?').bind(`announcement:${a.id}`).run()).meta.changes;
  await audit(db, actor!, 'announcement-remove', a.id, {notificationsRetracted: retracted});
  return {ok: true, retracted};
}

/** Correct the wording of an announcement. The audience cannot change; learners who already received it see the corrected text, and nobody is notified again. */
export async function editAnnouncement(db: Db, actor: Actor | null, id: unknown, i: {title: unknown; body: unknown}, now = Date.now()) {
  await requirePermission(db, actor, 'announcements.post');
  const a = typeof id === 'string' ? await db.prepare('SELECT id,author_id,title,body,removed_at FROM announcements WHERE id=?').bind(id).first<any>() : null;
  if (!a) throw new Denied(404, 'Announcement not found.');
  if (a.removed_at) throw new Denied(409, 'A removed announcement cannot be edited.');
  if (a.author_id !== actor!.id && !await can(db, actor, 'batches.manage')) throw new Denied(403, 'You can edit only your own announcements.');
  const v = assertValid(V.check({title: V.line(i.title, 3, 150, 'The title'), body: V.paragraph(i.body, 1, 3000, 'The message')})).values;
  await db.prepare('UPDATE announcements SET title=?,body=? WHERE id=?').bind(v.title, v.body, a.id).run();
  await db.prepare('UPDATE notifications SET title=?,body=? WHERE dedupe_key=?').bind(v.title, v.body.slice(0, 200), `announcement:${a.id}`).run();
  await audit(db, actor!, 'announcement-edit', a.id, {was: a.title});
  return {ok: true};
}

/** What the signed-in learner may read: their batches' announcements and the all-learner ones, newest first. */
export async function learnerAnnouncements(db: Db, actor: Actor | null, limit = 10) {
  if (!actor || actor.role !== 'learner') throw new Denied(403, 'Sign in as a learner to read announcements.');
  const n = Math.min(Math.max(Math.floor(limit) || 10, 1), 50);
  return (await db.prepare(`SELECT a.id,a.title,a.body,a.created,b.code AS batch,u.name AS author FROM announcements a JOIN students u ON u.id=a.author_id LEFT JOIN batches b ON b.id=a.batch_id
      WHERE a.removed_at IS NULL AND (a.batch_id IS NULL OR a.batch_id IN (SELECT batch_id FROM batch_members WHERE student_id=? AND status='active')) ORDER BY a.created DESC LIMIT ${n}`).bind(actor.id).all<any>()).results;
}

/** Staff view: the batches they may write to, and what they and (for operations staff) everyone has posted recently. */
export async function staffAnnouncements(db: Db, actor: Actor | null) {
  await requirePermission(db, actor, 'announcements.post');
  const all = await can(db, actor, 'batches.manage');
  const batches = (await db.prepare(`SELECT b.id,b.code,c.title AS course_title,b.status,(SELECT count(*)::int FROM batch_members m WHERE m.batch_id=b.id AND m.status='active') AS members
      FROM batches b JOIN courses c ON c.id=b.course_id WHERE b.status IN ('planned','open','running') ${all ? '' : 'AND b.trainer_id=?'} ORDER BY b.code`).bind(...(all ? [] : [actor!.id])).all<any>()).results;
  const posted = (await db.prepare(`SELECT a.id,a.title,a.body,a.created,a.removed_at,b.code AS batch,u.name AS author FROM announcements a JOIN students u ON u.id=a.author_id LEFT JOIN batches b ON b.id=a.batch_id
      ${all ? '' : 'WHERE a.author_id=?'} ORDER BY a.created DESC LIMIT 40`).bind(...(all ? [] : [actor!.id])).all<any>()).results;
  return {batches, posted, canBroadcast: all};
}
