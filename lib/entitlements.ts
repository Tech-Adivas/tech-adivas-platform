import type {Db} from '@tech-adivas-tass/platform-kit/lib/db-types';
import {Denied, audit, requirePermission, type Actor} from '@tech-adivas-tass/platform-kit/lib/rbac';

/**
 * Entitlements: why a learner may open a course. Access today still comes from active enrolments (unchanged); this is the
 * seam a subscription, trial or grant would use later. Nothing here charges anyone, and no billing is enabled.
 */
export const sources = ['enrolment', 'subscription', 'trial', 'grant'] as const;
export type Source = (typeof sources)[number];

export async function hasAccess(db: Db, studentId: string, courseId: string, now = Date.now()): Promise<{ok: boolean; source: Source | null}> {
  if (await db.prepare('SELECT 1 AS ok FROM enrolments e JOIN courses c ON c.id=e.course_id WHERE e.student_id=? AND e.course_id=? AND e.active=1 AND c.active=1').bind(studentId, courseId).first()) return {ok: true, source: 'enrolment'};
  const e = await db.prepare("SELECT x.source FROM entitlements x JOIN courses c ON c.id=x.course_id WHERE x.student_id=? AND x.course_id=? AND x.status='active' AND c.active=1 AND x.starts<=? AND (x.ends IS NULL OR x.ends>?) ORDER BY x.starts DESC LIMIT 1").bind(studentId, courseId, now, now).first<{source: Source}>();
  return e ? {ok: true, source: e.source} : {ok: false, source: null};
}

/** Staff-only. Records an entitlement; it does not by itself open any page (course pages still check enrolments). */
export async function grantEntitlement(db: Db, actor: Actor | null, studentId: string, courseId: string, source: string, endsAt?: number, now = Date.now()) {
  await requirePermission(db, actor, 'permissions.grant');
  if (!(sources as readonly string[]).includes(source) || source === 'enrolment') throw new Denied(400, 'Unknown entitlement source.');
  if (endsAt !== undefined && (!Number.isFinite(endsAt) || endsAt <= now)) throw new Denied(400, 'The end date must be in the future.');
  if (!await db.prepare('SELECT 1 AS ok FROM students WHERE id=?').bind(studentId).first() || !await db.prepare('SELECT 1 AS ok FROM courses WHERE id=?').bind(courseId).first()) throw new Denied(404, 'Learner or course not found.');
  const id = crypto.randomUUID();
  await db.prepare('INSERT INTO entitlements(id,student_id,course_id,source,starts,ends,created,created_by) VALUES(?,?,?,?,?,?,?,?)').bind(id, studentId, courseId, source, now, endsAt ?? null, now, actor!.id).run();
  await audit(db, actor!, 'entitlement-grant', id);
  return {id};
}
