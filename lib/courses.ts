import type {Db} from '@tech-adivas-tass/platform-kit/lib/db-types';
import {Denied, audit, can, requirePermission, type Actor} from '@tech-adivas-tass/platform-kit/lib/rbac';
import {programmes as allProgrammes, unlisted} from './programmes';
import {applyProgramme} from './programme-content';
import {Invalid} from '@tech-adivas-tass/platform-kit/lib/invalid';
import {check, integer, line, paragraph, type Result} from '@tech-adivas-tass/platform-kit/lib/validate';
import {courseById, courseGroups, durationLabel, groupOf, levelLabel, PUBLIC_HIDDEN} from './taxonomy';
import {isTcpsCourse} from './sites';

/**
 * The course registry: the operational `courses` table that batches, fees, leads, enrolments and learners point at. It does not feed the public
 * pages (those read lib/catalogue.ts). Fees are not edited here (they are maker-checker in lib/fees.ts), so a course made here carries fee 0.
 */
export const COURSE_ID = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
export type CourseInput = {title: string; category: string; summary: string; weeks: number};
export type Expected = {title: string; category: string; summary: string; weeks: number; active: boolean};

const idRule = (v: unknown): Result<string> => {
  if (typeof v !== 'string' || !v.trim()) return {ok: false, error: 'Enter a course id.'};
  const s = v.trim();
  if (s.length < 2 || s.length > 60) return {ok: false, error: 'The course id must be 2 to 60 characters.'};
  if (!COURSE_ID.test(s)) return {ok: false, error: 'Use lowercase letters, digits and single hyphens only, for example data-literacy.'};
  return {ok: true, value: s};
};
const fields = (b: Record<string, unknown>) => check({
  title: line(b.title, 3, 120, 'Title'), category: line(b.category, 2, 60, 'Category'), summary: paragraph(b.summary, 10, 600, 'Summary'),
  weeks: integer(b.weeks, 1, 104, 'Weeks'),
});
const bad = (f: Record<string, string>): never => { throw new Invalid(f); };

/** Where a course is shown. Catalogue courses follow lib/taxonomy.ts and lib/sites.ts; anything else exists in the registry only. */
export function siteOf(id: string): 'School' | 'TCPS' | 'Not shown' | 'Registry only' {
  if (!courseById(id)) return 'Registry only';
  if (isTcpsCourse(id)) return 'TCPS';
  return PUBLIC_HIDDEN.has(id) ? 'Not shown' : 'School';
}
export const inCatalogue = (id: string) => !!courseById(id);

export async function listCourses(db: Db, actor: Actor | null) {
  await requirePermission(db, actor, 'courses.read');
  const rows = (await db.prepare(`SELECT c.id,c.title,c.category,c.summary,c.weeks,c.duration,c.active,
    (SELECT amount FROM course_fees f WHERE f.course_id=c.id) AS fee,
    (SELECT count(*) FROM enrolments e WHERE e.course_id=c.id) AS learners,
    (SELECT count(*) FROM batches b WHERE b.course_id=c.id) AS batches,
    (SELECT count(*) FROM leads l WHERE l.interest_course_id=c.id) AS leads,
    (SELECT count(*) FROM course_content_versions v WHERE v.course_id=c.id AND v.status IN ('published','scheduled_review')) AS published
    FROM courses c ORDER BY c.title`).all()).results as any[];
  const groupLabel = (id: string) => { const c = courseById(id); return c ? courseGroups.find(g => g.id === groupOf(c))?.label ?? '' : ''; };
  const courses = rows.map(r => {
    const c = courseById(r.id), weeks = Number(r.weeks);
    return {id: r.id as string, title: r.title as string, category: r.category as string, summary: r.summary as string, weeks, months: durationLabel(weeks),
      active: Number(r.active) === 1, fee: r.fee == null ? null : Number(r.fee), site: siteOf(r.id), group: groupLabel(r.id), level: c ? levelLabel(c.level) : '', catalogue: !!c,
      learners: Number(r.learners), batches: Number(r.batches), leads: Number(r.leads), published: Number(r.published)};
  });
  // Programmes sit on the same screen. They are read-only here: their content is edited in the Content studio; the fee is shown only to people who may read fees.
  const codes = allProgrammes.map(p => p.code), mayFees = await can(db, actor, 'fees.read');
  const vers = (await db.prepare("SELECT course_id,status,version,body FROM course_content_versions WHERE course_id = ANY(?) AND status IN ('published','scheduled_review','draft','under_review','approved')").bind(codes).all<any>()).results;
  const programmes = allProgrammes.map(base => {
    const live = vers.find(v => v.course_id === base.code && ['published', 'scheduled_review'].includes(v.status)), open = vers.find(v => v.course_id === base.code && !['published', 'scheduled_review'].includes(v.status));
    const p = live ? applyProgramme(base, JSON.parse(live.body)) : base;
    return {code: p.code, slug: p.slug, title: p.title, tierName: p.tierName, duration: p.duration, hours: (String(p.hours).match(/(\d+) h/) ?? [])[1] ? (String(p.hours).match(/(\d+) h/) as RegExpMatchArray)[1] + ' h' : '', cohort: (String(p.cap).match(/^\d+/) ?? [])[0] ?? '',
      listed: !unlisted.has(p.code), liveVersion: live ? Number(live.version) : null, openStatus: open ? String(open.status) : null, fee: mayFees ? (base as any).fee ?? null : undefined};
  });
  return {courses, programmes, canWrite: await requirePermission(db, actor, 'courses.write').then(() => true, () => false)};   // the screen shows its buttons only to people who may use them
}

const summary = (r: any) => ({title: r.title, category: r.category, summary: r.summary, weeks: Number(r.weeks), duration: r.duration, active: Number(r.active) === 1});
const load = async (db: Db, id: string) => { const r = await db.prepare('SELECT id,title,category,summary,duration,weeks,active FROM courses WHERE id=?').bind(id).first<any>(); if (!r) throw new Denied(404, 'Course not found.'); return r; };

export async function createCourse(db: Db, actor: Actor | null, b: Record<string, unknown>) {
  await requirePermission(db, actor, 'courses.write');
  const idr = idRule(b.id), f = fields(b);
  const errors: Record<string, string> = {...(idr.ok ? {} : {id: idr.error}), ...(f.ok ? {} : f.errors)};
  if (Object.keys(errors).length || !idr.ok || !f.ok) return bad(errors);
  const id = idr.value, v = f.values;
  if (await db.prepare('SELECT 1 AS ok FROM courses WHERE id=?').bind(id).first()) throw new Invalid({id: 'A course with this id already exists.'});
  const duration = durationLabel(v.weeks);
  // A new course starts switched off and with no fee: it is switched on explicitly, and its fee is proposed and approved in Fees.
  await db.prepare('INSERT INTO courses(id,title,category,summary,duration,fee,weeks,active) VALUES(?,?,?,?,?,0,?,0)').bind(id, v.title, v.category, v.summary, duration, v.weeks).run();
  await audit(db, actor!, 'course-create', id, {after: {...v, duration, active: false}});
  return {id};
}

function expectedOf(b: Record<string, unknown>): Expected {
  const e = b.expected as any;
  if (!e || typeof e !== 'object' || typeof e.title !== 'string' || typeof e.category !== 'string' || typeof e.summary !== 'string' || !Number.isInteger(e.weeks) || typeof e.active !== 'boolean') throw new Denied(400, 'Reload the page and try again.');
  return e as Expected;
}
const CONFLICT = 'Someone else changed this course while you were editing. Reload the list to see the latest details, then make your change again.';

export async function updateCourse(db: Db, actor: Actor | null, id: string, b: Record<string, unknown>) {
  await requirePermission(db, actor, 'courses.write');
  const f = fields(b); if (!f.ok) return bad(f.errors);
  if (typeof b.active !== 'boolean') return bad({active: 'Choose whether the course is on or off.'});
  const exp = expectedOf(b), before = await load(db, id), v = f.values, duration = durationLabel(v.weeks);
  // Compare-and-set: the row changes only if it still holds the values this person was looking at.
  const r = await db.prepare('UPDATE courses SET title=?,category=?,summary=?,weeks=?,duration=?,active=? WHERE id=? AND title=? AND category=? AND summary=? AND weeks=? AND active=?')
    .bind(v.title, v.category, v.summary, v.weeks, duration, b.active ? 1 : 0, id, exp.title, exp.category, exp.summary, exp.weeks, exp.active ? 1 : 0).run();
  if (!r.meta.changes) throw new Denied(409, CONFLICT);
  await audit(db, actor!, 'course-update', id, {before: summary(before), after: {...v, duration, active: b.active}});
  return {id};
}

async function setActive(db: Db, actor: Actor | null, id: string, b: Record<string, unknown>, on: boolean) {
  await requirePermission(db, actor, 'courses.write');
  const before = await load(db, id), exp = expectedOf(b);
  const r = await db.prepare('UPDATE courses SET active=? WHERE id=? AND title=? AND category=? AND summary=? AND weeks=? AND active=?').bind(on ? 1 : 0, id, exp.title, exp.category, exp.summary, exp.weeks, exp.active ? 1 : 0).run();
  if (!r.meta.changes) throw new Denied(409, CONFLICT);
  await audit(db, actor!, on ? 'course-reactivate' : 'course-deactivate', id, {before: summary(before), after: {...summary(before), active: on}});
  return {id, active: on};
}
export const deactivateCourse = (db: Db, actor: Actor | null, id: string, b: Record<string, unknown>) => setActive(db, actor, id, b, false);
export const reactivateCourse = (db: Db, actor: Actor | null, id: string, b: Record<string, unknown>) => setActive(db, actor, id, b, true);

/**
 * Every place a row can point at a course: real foreign keys, plus any column named course_id, interest_course_id or won_course_id, plus the
 * course_ids lists. Found from the live schema, so a table added by a later migration is covered without editing this file.
 */
async function referencing(db: Db): Promise<{table: string; column: string; list: boolean}[]> {
  const fk = (await db.prepare(`SELECT cl.relname AS t, a.attname AS c FROM pg_constraint k JOIN pg_class cl ON cl.oid=k.conrelid JOIN pg_namespace n ON n.oid=cl.relnamespace AND n.nspname='public'
    JOIN pg_attribute a ON a.attrelid=k.conrelid AND a.attnum=ANY(k.conkey) WHERE k.contype='f' AND k.confrelid='public.courses'::regclass`).all()).results as any[];
  const named = (await db.prepare("SELECT table_name AS t, column_name AS c FROM information_schema.columns WHERE table_schema='public' AND table_name<>'courses' AND (column_name IN ('course_id','interest_course_id','won_course_id','course_ids'))").all()).results as any[];
  const seen = new Map<string, {table: string; column: string; list: boolean}>();
  for (const r of [...fk, ...named]) if (/^[a-z0-9_]+$/.test(r.t) && /^[a-z0-9_]+$/.test(r.c)) seen.set(r.t + '.' + r.c, {table: r.t, column: r.c, list: r.c === 'course_ids'});
  return [...seen.values()];
}
export async function blockers(db: Db, id: string): Promise<{table: string; count: number}[]> {
  const out: {table: string; count: number}[] = [];
  for (const r of await referencing(db)) {
    const q = r.list ? `SELECT count(*) AS n FROM "${r.table}" WHERE "${r.column}" LIKE ?` : `SELECT count(*) AS n FROM "${r.table}" WHERE "${r.column}"=?`;
    const n = Number((await db.prepare(q).bind(r.list ? `%"${id}"%` : id).first<any>())?.n ?? 0);
    if (n) { const e = out.find(x => x.table === r.table); if (e) e.count += n; else out.push({table: r.table, count: n}); }
  }
  return out.sort((a, b) => a.table.localeCompare(b.table));
}

/** Permanent removal: only for a course made in the registry that nothing refers to, and only when the id is typed back to confirm. */
export async function deleteCourse(db: Db, actor: Actor | null, id: string, confirm: unknown) {
  await requirePermission(db, actor, 'courses.write');
  const before = await load(db, id);
  if (inCatalogue(id)) throw new Denied(409, 'This course is part of the ADIVAS catalogue, which the public pages and other screens rely on. It can be deactivated but not deleted.');
  if (confirm !== id) throw new Invalid({confirm: 'Type the course id exactly to confirm.'});
  const found = await blockers(db, id);
  if (found.length) { const e: any = new Denied(409, 'This course cannot be deleted because it is still used by: ' + found.map(x => `${x.table} (${x.count})`).join(', ') + '. Deactivate it instead.'); e.conflicts = found; throw e; }
  await db.prepare('DELETE FROM courses WHERE id=?').bind(id).run();   // a foreign key still refuses if a row appeared since the check
  await audit(db, actor!, 'course-delete', id, {before: summary(before)});
  return {id};
}
