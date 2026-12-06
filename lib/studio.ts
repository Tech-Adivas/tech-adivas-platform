import * as V from '@tech-adivas-tass/platform-kit/lib/validate';
import type {Db} from '@tech-adivas-tass/platform-kit/lib/db-types';
import {notify, recipientsWith} from './notifications';
import {Denied, audit, can, requireAcademicApprover, requirePermission, type Actor, type Permission} from '@tech-adivas-tass/platform-kit/lib/rbac';
import {validateCourse, type CourseContent} from './course-content';
import {baselineProgramme, isProgrammeId, validateProgramme} from './programme-content';
import {programmes as programmesAll} from './programmes';

/**
 * Content studio: versioned course content with an academic review workflow.
 *   draft -> under_review -> approved -> published -> (scheduled_review) -> archived
 * - A new draft starts from the live version (or the baseline JSON file) and is the only open piece of work for that course.
 * - Saving uses optimistic concurrency, so nobody silently overwrites someone else's edit.
 * - Review needs a different person from the author (also a database constraint); trainers can edit but never approve or publish.
 * - Submitting for review and publishing both run the same quality gate that every shipped course passes.
 * - Publishing archives the previous live version; rolling back means starting a new draft from an older version and publishing it.
 */
export const MAX_BODY_BYTES = 3_000_000;
export const REVIEW_INTERVAL_MS = 365 * 24 * 3600_000;
export const OPEN_STATES = ['draft', 'under_review', 'approved'];
export type Source = {title: string; url: string; checked: string};
export type Baseline = (courseId: string) => CourseContent | null;

async function scoped(db: Db, actor: Actor | null, permission: Permission, courseId: string): Promise<Actor> {
  await requirePermission(db, actor, permission);
  if (actor!.role === 'trainer' && !await db.prepare('SELECT 1 AS ok FROM teaching WHERE staff_id=? AND course_id=?').bind(actor!.id, courseId).first()) throw new Denied(403, 'This course is outside your assignment.');
  return actor!;
}
async function row(db: Db, id: string) {
  const v = await db.prepare("SELECT v.*,COALESCE(c.weeks,0) AS weeks,COALESCE(c.title,v.body::jsonb->>'title') AS course_title,(c.id IS NULL) AS is_programme,a.name AS author,r.name AS reviewer FROM course_content_versions v LEFT JOIN courses c ON c.id=v.course_id JOIN students a ON a.id=v.created_by LEFT JOIN students r ON r.id=v.reviewed_by WHERE v.id=?").bind(id).first<any>();
  if (!v) throw new Denied(404, 'Version not found.');
  return v;
}
const clean = (v: any) => ({...v, body: undefined});
// A body with a missing or malformed part (a null where a section belongs) is reported as a problem, never as a crash.
const gate = (body: any, courseId: string, weeks: number): string[] => { if (isProgrammeId(courseId)) { try { return validateProgramme(body, courseId); } catch { return ['The programme content is not valid.']; } } try { return validateCourse(body, {id: courseId, weeks}); } catch { return ['The content structure is not valid: a module, week, outcome or rubric entry is missing or malformed.']; } };

export async function listStudioCourses(db: Db, actor: Actor | null) {
  await requirePermission(db, actor, 'content.edit');
  const trainer = actor!.role === 'trainer';
  const courses = (await db.prepare(`SELECT c.id,c.title,c.weeks,
      (SELECT version FROM course_content_versions v WHERE v.course_id=c.id AND v.status IN ('published','scheduled_review')) AS live_version,
      (SELECT status FROM course_content_versions v WHERE v.course_id=c.id AND v.status IN ('draft','under_review','approved')) AS open_status,
      (SELECT id FROM course_content_versions v WHERE v.course_id=c.id AND v.status IN ('draft','under_review','approved')) AS open_id,
      (SELECT review_due FROM course_content_versions v WHERE v.course_id=c.id AND v.status IN ('published','scheduled_review')) AS review_due
    FROM courses c ${trainer ? 'JOIN teaching t ON t.course_id=c.id AND t.staff_id=?' : ''} WHERE c.active=1 ORDER BY c.title`).bind(...(trainer ? [actor!.id] : [])).all<any>()).results.map(c => ({...c, kind: 'course'}));
  if (trainer) return courses;   // programmes are academic work: trainers see courses they teach only
  const ids = programmesAll.map(p => p.code);
  const rows = (await db.prepare(`SELECT id,course_id,version,status,review_due FROM course_content_versions WHERE course_id = ANY(?) AND status IN ('published','scheduled_review','draft','under_review','approved')`).bind(ids).all<any>()).results;
  const programmes = programmesAll.map(p => {
    const live = rows.find(r => r.course_id === p.code && ['published', 'scheduled_review'].includes(r.status)), open = rows.find(r => r.course_id === p.code && OPEN_STATES.includes(r.status));
    return {id: p.code, title: p.title, weeks: parseInt(p.duration, 10) || 0, live_version: live?.version ?? null, open_status: open?.status ?? null, open_id: open?.id ?? null, review_due: live?.review_due ?? null, kind: 'programme'};
  });
  return [...courses, ...programmes];
}

export async function listVersions(db: Db, actor: Actor | null, courseId: string) {
  await scoped(db, actor, 'content.edit', courseId);
  return (await db.prepare('SELECT v.id,v.version,v.status,v.change_summary,v.review_note,v.created,v.updated,v.published_at,v.review_due,a.name AS author,r.name AS reviewer FROM course_content_versions v JOIN students a ON a.id=v.created_by LEFT JOIN students r ON r.id=v.reviewed_by WHERE v.course_id=? ORDER BY v.version DESC').bind(courseId).all()).results;
}

export async function getVersion(db: Db, actor: Actor | null, id: string) {
  const v = await row(db, id);
  await requirePermission(db, actor, 'content.edit');                                   // no permission at all: a clear refusal
  try { await scoped(db, actor, 'content.edit', v.course_id); } catch { throw new Denied(404, 'Version not found.'); }   // outside your courses: looks like it does not exist
  const [mayReview, mayPublish] = await Promise.all([can(db, actor, 'content.approve'), can(db, actor, 'content.publish')]);
  const ownWork = v.created_by === actor!.id;
  return {...clean(v), body: JSON.parse(v.body), sources: JSON.parse(v.sources),
    canReview: v.status === 'under_review' && mayReview && !ownWork,
    reviewRestriction: ownWork ? 'You authored this version. A different authorised academic reviewer must approve it or send it back.' : !mayReview ? 'An authorised academic reviewer must review this version.' : null,
    canPublish: v.status === 'approved' && mayPublish};
}

/** The live (published or flagged-for-review) version of a course, if any. */
export async function liveVersion(db: Db, courseId: string) {
  const v = await db.prepare("SELECT id,version,status,body,published_at,review_due FROM course_content_versions WHERE course_id=? AND status IN ('published','scheduled_review')").bind(courseId).first<any>();
  return v ? {...v, body: JSON.parse(v.body) as CourseContent} : null;
}

export async function startDraft(db: Db, actor: Actor | null, courseId: string, baseline: Baseline, fromVersionId?: string) {
  await scoped(db, actor, 'content.edit', courseId);
  const programme = isProgrammeId(courseId);
  if (!programme && !await db.prepare('SELECT id FROM courses WHERE id=? AND active=1').bind(courseId).first()) throw new Denied(404, 'Course not found.');
  const open = await db.prepare("SELECT version,status FROM course_content_versions WHERE course_id=? AND status IN ('draft','under_review','approved')").bind(courseId).first<any>();
  if (open) throw new Denied(409, `Version ${open.version} is already in progress (${open.status.replace('_', ' ')}). Finish or discard it first.`);
  let body: any = null, basedOn: string | null = null;
  if (fromVersionId) {
    const src = await row(db, fromVersionId);
    if (src.course_id !== courseId) throw new Denied(400, 'That version belongs to a different course.');
    body = JSON.parse(src.body); basedOn = src.id;
  } else {
    const live = await liveVersion(db, courseId);
    if (live) { body = live.body; basedOn = live.id; } else body = programme ? baselineProgramme(courseId) : baseline(courseId);
  }
  if (!body) throw new Denied(404, 'There is no existing content to start from.');
  const next = ((await db.prepare('SELECT max(version) AS m FROM course_content_versions WHERE course_id=?').bind(courseId).first<{m: number | null}>())?.m || 0) + 1, id = crypto.randomUUID(), now = Date.now();
  body = {...body, status: 'draft', version: `${next}.0-draft`};
  try {
    await db.prepare('INSERT INTO course_content_versions(id,course_id,version,status,body,based_on,created_by,created,updated) VALUES(?,?,?,?,?,?,?,?,?)').bind(id, courseId, next, 'draft', JSON.stringify(body), basedOn, actor!.id, now, now).run();
  } catch (e: any) { if (/duplicate key|one_open_version|course_id_version/i.test(String(e?.message))) throw new Denied(409, 'Someone else has just started a version of this course.'); throw e; }
  await audit(db, actor!, 'content-draft-start', `${courseId}:v${next}`);
  return {id, version: next, updated: now};
}

export type SaveInput = {body: unknown; changeSummary?: unknown; sources?: unknown; expectedUpdated: unknown};

/** Saves a draft. Problems against the quality gate are returned as a list but do not block saving: drafts may be unfinished. */
export async function saveDraft(db: Db, actor: Actor | null, id: string, i: SaveInput) {
  const v = await row(db, id);
  await scoped(db, actor, 'content.edit', v.course_id);
  if (v.status !== 'draft') throw new Denied(409, 'Only a draft can be edited.');
  if (typeof i.expectedUpdated !== 'number' || i.expectedUpdated !== v.updated) throw new Denied(409, 'This draft was changed by someone else. Reload to see their changes before you save.');
  const body: any = i.body;
  if (!body || typeof body !== 'object' || Array.isArray(body)) throw new Denied(400, 'The content is not valid.');
  const text = JSON.stringify(body);
  if (text.length > MAX_BODY_BYTES) throw new Denied(400, 'The content is too large (limit about 3 MB).');
  if (body.id !== v.course_id) throw new Denied(400, 'The course id cannot be changed.');
  body.status = 'draft'; body.version = `${v.version}.0-draft`;
  let summary = v.change_summary;
  if (typeof i.changeSummary === 'string') { const c = V.paragraph(i.changeSummary, 0, 500, 'The change summary'); if (!c.ok) throw new Denied(400, c.error); summary = c.value; }
  let sources = JSON.parse(v.sources);
  if (Array.isArray(i.sources)) {
    if (i.sources.length > 30) throw new Denied(400, 'Record at most 30 sources.');
    sources = (i.sources as any[]).map((x, n) => {
      // A draft may hold an unfinished source (the link and date are checked strictly when it is sent for review); length and type are checked now.
      const t = V.line(x?.title ?? '', 0, 200, `Source ${n + 1} title`), u = V.line(x?.url ?? '', 0, 500, `Source ${n + 1} link`), d = V.line(x?.checked ?? '', 0, 10, `Source ${n + 1} date`);
      if (!t.ok) throw new Denied(400, t.error); if (!u.ok) throw new Denied(400, u.error); if (!d.ok) throw new Denied(400, d.error);
      return {title: t.value, url: u.value, checked: d.value};
    });
  }
  const now = Math.max(Date.now(), v.updated + 1);
  const r = await db.prepare("UPDATE course_content_versions SET body=?,change_summary=?,sources=?,updated=? WHERE id=? AND status='draft' AND updated=?").bind(JSON.stringify(body), summary, JSON.stringify(sources), now, id, v.updated).run();
  if (!r.meta.changes) throw new Denied(409, 'This draft was changed by someone else. Reload to see their changes before you save.');
  return {updated: now, problems: gate(body, v.course_id, v.weeks)};
}

const validSources = (s: Source[]) => Array.isArray(s) && s.every(x => typeof x.title === 'string' && x.title.trim().length >= 3 && /^https:\/\/[^\s]+$/i.test(x.url) && /^\d{4}-\d{2}-\d{2}$/.test(x.checked) && !Number.isNaN(Date.parse(x.checked)));

export async function submitForReview(db: Db, actor: Actor | null, id: string) {
  const v = await row(db, id);
  await scoped(db, actor, 'content.edit', v.course_id);
  if (v.status !== 'draft') throw new Denied(409, 'Only a draft can be sent for review.');
  const problems = gate(JSON.parse(v.body), v.course_id, v.weeks);
  if (problems.length) throw Object.assign(new Denied(409, `The content does not pass the quality check yet (${problems.length} problem${problems.length > 1 ? 's' : ''}): ` + problems.slice(0, 5).join('; ')), {problems});
  if (v.change_summary.trim().length < 10) throw new Denied(400, 'Describe what changed (at least 10 characters).');
  const srcs: Source[] = JSON.parse(v.sources);
  if (!validSources(srcs)) {
    const bad = srcs.findIndex(x => !(typeof x.title === 'string' && x.title.trim().length >= 3 && /^https:\/\/[^\s]+$/i.test(x.url) && /^\d{4}-\d{2}-\d{2}$/.test(x.checked)));
    throw new Denied(400, bad >= 0 ? `Source ${bad + 1} ("${String(srcs[bad].title).slice(0, 40)}") needs a title, an https link and the date you checked it (YYYY-MM-DD), written as: title | https://link | 2026-10-14. Save the draft after fixing it.` : 'Each source needs a title, an https link and the date you checked it (YYYY-MM-DD).');
  }
  await db.prepare("UPDATE course_content_versions SET status='under_review',review_note='',updated=? WHERE id=? AND status='draft'").bind(Date.now(), id).run();
  await audit(db, actor!, 'content-submit-review', id);
  await notify(db, await recipientsWith(db, 'content.approve', {exclude: [actor!.id]}), {kind: 'content.review_requested', title: `${v.course_title} content is waiting for your review`, body: v.change_summary, link: '/admin/studio', dedupeKey: `review-req:${id}:${v.updated}`});
  return {ok: true};
}

/** Academic review by someone other than the author. A rejection returns it to draft with the reviewer's note. */
export async function reviewVersion(db: Db, actor: Actor | null, id: string, approve: boolean, note?: unknown) {
  const v = await row(db, id);
  await scoped(db, actor, 'content.approve', v.course_id);
  requireAcademicApprover(actor);   // course content is approved by the academic head (super administrator as fallback)
  if (v.status !== 'under_review') throw new Denied(409, 'This version is not awaiting review.');
  if (v.created_by === actor!.id) throw new Denied(403, 'Another reviewer must review your work.');
  const nc = typeof note === 'string' && note.trim() ? V.paragraph(note, 1, 1000, 'The review note') : null; if (nc && !nc.ok) throw new Denied(400, nc.error);
  const n = nc?.ok ? nc.value : '';
  if (!approve && n.length < 10) throw new Denied(400, 'Tell the author what to change (at least 10 characters).');
  const now = Date.now();
  if (approve) await db.prepare("UPDATE course_content_versions SET status='approved',reviewed_by=?,reviewed_at=?,review_note=?,updated=? WHERE id=? AND status='under_review'").bind(actor!.id, now, n, now, id).run();
  else await db.prepare("UPDATE course_content_versions SET status='draft',review_note=?,updated=? WHERE id=? AND status='under_review'").bind(n, now, id).run();
  await audit(db, actor!, approve ? 'content-approve' : 'content-reject', id);
  await notify(db, [v.created_by], {kind: 'content.reviewed', title: approve ? `${v.course_title} content was approved` : `${v.course_title} content was sent back to you`, body: n, link: '/admin/studio', dedupeKey: `reviewed:${id}:${now}`});
  return {ok: true};
}

export async function publishVersion(db: Db, actor: Actor | null, id: string, now = Date.now()) {
  const v = await row(db, id);
  await scoped(db, actor, 'content.publish', v.course_id);
  requireAcademicApprover(actor);
  if (v.status !== 'approved') throw new Denied(409, 'Only an approved version can be published.');
  const body = JSON.parse(v.body), problems = gate(body, v.course_id, v.weeks);
  if (problems.length) throw new Denied(409, 'The content no longer passes the quality check: ' + problems.slice(0, 3).join('; '));
  body.status = 'approved'; body.version = `${v.version}.0`; body.reviewed = new Date(now + 19_800_000).toISOString().slice(0, 10);
  // One transaction. The first statement takes a lock on the approved version (and matches nothing if it was archived or discarded since it
  // was read); the live version is retired only while that approved row still exists, so a lost race can never leave a course with no live content.
  const done = await db.batch([
    db.prepare("UPDATE course_content_versions SET updated=updated WHERE id=? AND status='approved'").bind(id),
    db.prepare("UPDATE course_content_versions SET status='archived',updated=? WHERE course_id=? AND status IN ('published','scheduled_review') AND EXISTS (SELECT 1 FROM course_content_versions WHERE id=? AND status='approved')").bind(now, v.course_id, id),
    db.prepare("UPDATE course_content_versions SET status='published',body=?,published_by=?,published_at=?,review_due=?,updated=? WHERE id=? AND status='approved'").bind(JSON.stringify(body), actor!.id, now, now + REVIEW_INTERVAL_MS, now, id),
  ]) as Array<{meta?: {changes?: number}}>;
  if (done[0]?.meta?.changes === 0) throw new Denied(409, 'This version changed while it was being published. Nothing was changed; open it again and retry.');
  await audit(db, actor!, 'content-publish', `${v.course_id}:v${v.version}`);
  await notify(db, [v.created_by], {kind: 'content.published', title: `${v.course_title} content version ${v.version} is now live`, link: '/admin/studio', dedupeKey: `published:${id}`}, now);
  return {ok: true, version: v.version, courseId: v.course_id as string};
}

/** Marks the live version as due for its periodic review. It stays live while the review happens. */
export async function flagForReview(db: Db, actor: Actor | null, courseId: string) {
  await scoped(db, actor, 'content.publish', courseId);
  const r = await db.prepare("UPDATE course_content_versions SET status='scheduled_review',updated=? WHERE course_id=? AND status='published'").bind(Date.now(), courseId).run();
  if (!r.meta.changes) {
    if (await db.prepare("SELECT 1 AS ok FROM course_content_versions WHERE course_id=? AND status='scheduled_review'").bind(courseId).first()) return {ok: true, already: true};   // flagging twice is harmless
    throw new Denied(404, 'There is no published version to flag.');
  }
  await audit(db, actor!, 'content-flag-review', courseId);
  return {ok: true};
}

export async function dueForReview(db: Db, actor: Actor | null, now = Date.now()) {
  await requirePermission(db, actor, 'content.publish');
  return (await db.prepare("SELECT v.course_id,COALESCE(c.title,v.body::jsonb->>'title') AS title,v.version,v.status,v.review_due FROM course_content_versions v LEFT JOIN courses c ON c.id=v.course_id WHERE v.status IN ('published','scheduled_review') AND v.review_due<=? ORDER BY v.review_due").bind(now).all()).results;
}

/** Discards unfinished work, or withdraws the live version (the course then shows its baseline content again, which must be confirmed). */
export async function archiveVersion(db: Db, actor: Actor | null, id: string, confirmRevert = false) {
  const v = await row(db, id);
  const live = ['published', 'scheduled_review'].includes(v.status);
  if (v.status === 'archived') throw new Denied(409, 'This version is already archived.');
  if (live) { await scoped(db, actor, 'content.publish', v.course_id); if (!confirmRevert) throw new Denied(409, 'Archiving the live version returns this course to its original baseline content. Confirm to continue.'); }
  else {
    await scoped(db, actor, 'content.edit', v.course_id);
    const mayOverride = (await requirePermission(db, actor, 'content.edit').then(() => actor!.role !== 'trainer'));
    if (!mayOverride && v.created_by !== actor!.id) throw new Denied(403, 'Only the author, or academic staff, can discard this version.');
  }
  await db.prepare("UPDATE course_content_versions SET status='archived',updated=? WHERE id=? AND status<>'archived'").bind(Date.now(), id).run();
  await audit(db, actor!, live ? 'content-withdraw' : 'content-discard', id);
  return {ok: true, courseId: v.course_id as string};
}

// ---- who may edit a course in the studio -------------------------------------------------------------------------------------------
/** A trainer edits a course in the studio only while assigned to it (the `teaching` list). Academic and administrator roles manage that list here, per course. */
export async function courseEditors(db: Db, actor: Actor | null, courseId: string) {
  await requirePermission(db, actor, 'courses.write');
  const c = await db.prepare('SELECT id,title FROM courses WHERE id=?').bind(courseId).first<any>();
  if (!c) throw new Denied(404, 'Course not found.');
  const editors = (await db.prepare("SELECT s.id,s.name,s.email FROM teaching t JOIN students s ON s.id=t.staff_id WHERE t.course_id=? AND s.role='trainer' AND s.active=1 ORDER BY s.name").bind(courseId).all<any>()).results;
  const others = (await db.prepare("SELECT s.id,s.name,s.email FROM students s WHERE s.role='trainer' AND s.active=1 AND NOT EXISTS(SELECT 1 FROM teaching t WHERE t.staff_id=s.id AND t.course_id=?) ORDER BY s.name").bind(courseId).all<any>()).results;
  return {course: {id: c.id, title: c.title}, editors, candidates: others};
}

export async function setCourseEditor(db: Db, actor: Actor | null, courseId: string, trainerId: string, enabled: boolean, now = Date.now()) {
  const a = await requirePermission(db, actor, 'courses.write');
  const c = await db.prepare('SELECT id,title FROM courses WHERE id=?').bind(courseId).first<any>();
  if (!c) throw new Denied(404, 'Course not found.');
  const t = await db.prepare("SELECT id,name FROM students WHERE id=? AND role='trainer' AND active=1").bind(trainerId).first<any>();
  if (!t) throw new Denied(400, 'Choose an active trainer.');
  if (enabled) await db.prepare('INSERT INTO teaching(staff_id,course_id) VALUES(?,?) ON CONFLICT DO NOTHING').bind(trainerId, courseId).run();
  else {
    // a draft in progress stays with its author until it is reviewed; only future editing is withdrawn
    await db.prepare('DELETE FROM teaching WHERE staff_id=? AND course_id=?').bind(trainerId, courseId).run();
  }
  await audit(db, a, enabled ? 'course-editor-add' : 'course-editor-remove', courseId, {trainer: trainerId});
  await notify(db, [trainerId], {kind: 'studio.access', title: enabled ? `You can now edit ${c.title} in the content studio` : `Your editing access to ${c.title} in the content studio was removed`, link: '/admin/studio', dedupeKey: `studio-access:${courseId}:${trainerId}:${enabled ? 1 : 0}:${now}`}, now);
  return {ok: true};
}
