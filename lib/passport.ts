import {createHash, randomBytes} from 'node:crypto';
import type {Db} from './db-types';
import {Denied} from './rbac';
import type {CourseContent} from './course-content';

/**
 * Skill Passport: a learner's evidence-based record of what they can do, per course outcome.
 *   Explored    - a week that covers the outcome is marked complete (self-marked)
 *   Practising  - work for such a week has been submitted
 *   Proficient  - a trainer ACCEPTED work for such a week
 *   Proven      - Proficient, and the institute has issued (and not revoked) the course completion certificate
 * Levels come only from these records. No scores, rankings, placement claims or external accreditation are implied.
 */
export const levels = ['none', 'explored', 'practising', 'proficient', 'proven'] as const;
export type Level = typeof levels[number];
export const MAX_ACTIVE_SHARES = 3;
export const DEFAULT_SHARE_DAYS = 90;
export const MAX_SHARE_DAYS = 365;
type Actor = {id: string; role: string};
type Getter = (id: string) => Promise<CourseContent | null>;

export type OutcomeSkill = {id: string; text: string; level: Level; evidence: {weeksCovered: number; weeksDone: number; workSubmitted: number; workAccepted: number}};
export type PassportCourse = {courseId: string; title: string; certificate: {code: string; issued: number} | null; skills: OutcomeSkill[]; summary: Record<Level, number>};

const hash = (t: string) => createHash('sha256').update(t).digest('hex');
const me = (actor: Actor | null) => { if (!actor) throw new Denied(403, 'Sign in to continue.'); if (actor.role !== 'learner') throw new Denied(403, 'The Skill Passport is for learners.'); return actor; };

export async function courseSkills(db: Db, studentId: string, courseId: string, title: string, content: CourseContent | null): Promise<PassportCourse> {
  const done = new Set((await db.prepare('SELECT lesson_id FROM progress WHERE student_id=? AND lesson_id LIKE ?').bind(studentId, `wk:${courseId}:%`).all<{lesson_id: string}>()).results.map(r => Number(r.lesson_id.split(':')[2])));
  const work = (await db.prepare(`SELECT a.week,s.status FROM assignment_submissions s JOIN assignments a ON a.id=s.assignment_id WHERE s.student_id=? AND a.course_id=?`).bind(studentId, courseId).all<{week: number; status: string}>()).results;
  const cert = await db.prepare('SELECT verify_code,issued_at FROM certificates WHERE student_id=? AND course_id=? AND revoked_at IS NULL').bind(studentId, courseId).first<{verify_code: string; issued_at: number}>();
  const skills: OutcomeSkill[] = (content?.outcomes ?? []).map(o => {
    const weeks = (content?.weeks ?? []).filter(w => w.outcomes.includes(o.id)).map(w => w.n);
    const submitted = work.filter(w => weeks.includes(Number(w.week))), accepted = submitted.filter(w => w.status === 'accepted');
    const evidence = {weeksCovered: weeks.length, weeksDone: weeks.filter(w => done.has(w)).length, workSubmitted: submitted.length, workAccepted: accepted.length};
    let level: Level = 'none';
    if (evidence.weeksDone) level = 'explored';
    if (evidence.workSubmitted) level = 'practising';
    if (evidence.workAccepted) level = 'proficient';
    if (level === 'proficient' && cert) level = 'proven';
    return {id: o.id, text: o.text, level, evidence};
  });
  const summary = Object.fromEntries(levels.map(l => [l, skills.filter(s => s.level === l).length])) as Record<Level, number>;
  return {courseId, title, certificate: cert ? {code: cert.verify_code, issued: Number(cert.issued_at)} : null, skills, summary};
}

async function build(db: Db, studentId: string, getContent: Getter, only?: string[]) {
  const rows = (await db.prepare('SELECT e.course_id,c.title FROM enrolments e JOIN courses c ON c.id=e.course_id WHERE e.student_id=? ORDER BY e.starts DESC').bind(studentId).all<{course_id: string; title: string}>()).results;
  const out: PassportCourse[] = [];
  for (const r of rows) if (!only || only.includes(r.course_id)) out.push(await courseSkills(db, studentId, r.course_id, r.title, await getContent(r.course_id)));
  return out;
}

export async function myPassport(db: Db, actor: Actor | null, getContent: Getter) {
  const a = me(actor);
  return {courses: await build(db, a.id, getContent)};
}

export async function createShare(db: Db, actor: Actor | null, courseIds: unknown, showName: unknown, days: unknown, now = Date.now()) {
  const a = me(actor);
  if (!Array.isArray(courseIds) || !courseIds.length || courseIds.length > 20 || !courseIds.every(c => typeof c === 'string')) throw new Denied(400, 'Choose at least one course to share.');
  const own = (await db.prepare('SELECT course_id FROM enrolments WHERE student_id=?').bind(a.id).all<{course_id: string}>()).results.map(r => r.course_id);
  const chosen = [...new Set(courseIds as string[])];
  if (!chosen.every(c => own.includes(c))) throw new Denied(400, 'You can only share courses you are enrolled in.');
  const d = days === undefined ? DEFAULT_SHARE_DAYS : Number(days);
  if (!Number.isInteger(d) || d < 1 || d > MAX_SHARE_DAYS) throw new Denied(400, `Choose between 1 and ${MAX_SHARE_DAYS} days.`);
  const active = Number((await db.prepare('SELECT count(*)::int AS n FROM passport_shares WHERE user_id=? AND revoked_at IS NULL AND expires>?').bind(a.id, now).first<{n: number}>())!.n);
  if (active >= MAX_ACTIVE_SHARES) throw new Denied(409, `You can have ${MAX_ACTIVE_SHARES} active links. Remove one first.`);
  const token = randomBytes(24).toString('base64url'), id = crypto.randomUUID();
  await db.prepare('INSERT INTO passport_shares(id,user_id,token_hash,course_ids,show_name,created,expires) VALUES(?,?,?,?,?,?,?)').bind(id, a.id, hash(token), JSON.stringify(chosen), showName === true ? 1 : 0, now, now + d * 86400_000).run();
  return {id, token, path: `/passport/${token}`, expires: now + d * 86400_000};     // the token is shown once; only its hash is kept
}
export async function myShares(db: Db, actor: Actor | null, now = Date.now()) {
  const a = me(actor);
  return (await db.prepare('SELECT id,course_ids,show_name,created,expires,revoked_at FROM passport_shares WHERE user_id=? ORDER BY created DESC LIMIT 20').bind(a.id).all<any>()).results
    .map(r => ({id: r.id, courseIds: JSON.parse(r.course_ids), showName: Number(r.show_name) === 1, created: Number(r.created), expires: Number(r.expires), status: r.revoked_at ? 'revoked' : Number(r.expires) <= now ? 'expired' : 'active'}));
}
export async function revokeShare(db: Db, actor: Actor | null, id: string, now = Date.now()) {
  const a = me(actor);
  const r = await db.prepare('UPDATE passport_shares SET revoked_at=? WHERE id=? AND user_id=? AND revoked_at IS NULL').bind(now, id, a.id).run();
  if (!r.meta.changes) throw new Denied(404, 'Link not found.');
  return {ok: true};
}

/** What a visitor with a valid link sees. Unknown, expired and revoked links are indistinguishable (all return null). */
export async function publicPassport(db: Db, token: string, getContent: Getter, now = Date.now()) {
  if (typeof token !== 'string' || token.length < 20 || token.length > 100) return null;
  const s = await db.prepare('SELECT s.user_id,s.course_ids,s.show_name,s.expires,s.revoked_at,u.name FROM passport_shares s JOIN students u ON u.id=s.user_id WHERE s.token_hash=? AND u.active=1').bind(hash(token)).first<any>();
  if (!s || s.revoked_at || Number(s.expires) <= now) return null;
  return {name: Number(s.show_name) === 1 ? String(s.name) : null, expires: Number(s.expires), courses: await build(db, s.user_id, getContent, JSON.parse(s.course_ids))};
}
