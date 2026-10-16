import type {Db} from './db-types';
import {Denied, audit, type Actor} from './rbac';
import {Invalid} from './invalid';
import {httpsUrl, line, paragraph} from './validate';
import {myPassport} from './passport';
import type {CourseContent} from './course-content';

/**
 * The resume builder. A learner writes the parts only they can write; the parts the institute can vouch for (certificates, skills a trainer accepted work for,
 * competencies a trainer verified) are read live and are never copied into what the learner saves, so they cannot be edited or fabricated.
 */
export type Education = {school: string; qualification: string; period: string};
export type Experience = {title: string; where: string; period: string; text: string};
export type ResumeData = {headline: string; summary: string; education: Education[]; experience: Experience[]; skills: string[]; languages: string[]; links: {label: string; url: string}[]};
export const LIMITS = {education: 4, experience: 5, skills: 25, languages: 6, links: 3};
export const emptyResume = (): ResumeData => ({headline: '', summary: '', education: [], experience: [], skills: [], languages: [], links: []});

const learner = (actor: Actor | null) => { if (!actor) throw new Denied(403, 'Sign in to continue.'); if (actor.role !== 'learner') throw new Denied(403, 'The resume builder is for learners.'); return actor; };
const asText = (v: unknown) => (typeof v === 'string' ? v.trim() : '');
const asArray = (v: unknown) => (Array.isArray(v) ? v : []);

/** Checks everything the learner typed. Every field is optional, but what is filled in must be sensible. Errors are keyed like "experience.0.title". */
export function cleanResume(input: unknown): ResumeData {
  const i = (input && typeof input === 'object' ? input : {}) as Record<string, unknown>, errors: Record<string, string> = {}, out = emptyResume();
  const opt = <T,>(key: string, v: unknown, rule: (s: string) => {ok: boolean; value?: T; error?: string}, set: (x: T) => void) => { const s = asText(v); if (!s) return; const r = rule(s); if (r.ok) set(r.value as T); else errors[key] = r.error || 'Check this field.'; };
  opt('headline', i.headline, s => line(s, 3, 90, 'The headline'), x => { out.headline = x; });
  opt('summary', i.summary, s => paragraph(s, 10, 600, 'The summary'), x => { out.summary = x; });
  const list = (key: keyof typeof LIMITS) => { const a = asArray(i[key]); if (a.length > LIMITS[key]) errors[key] = `Add at most ${LIMITS[key]}.`; return a.slice(0, LIMITS[key]); };
  list('education').forEach((e: any, n) => {
    const row = {school: asText(e?.school), qualification: asText(e?.qualification), period: asText(e?.period)};
    if (!row.school && !row.qualification && !row.period) return;
    const k = `education.${n}.`; let ok = true;
    const s = line(row.school, 2, 100, 'The school or college'); if (!s.ok) { errors[k + 'school'] = s.error; ok = false; }
    const q = row.qualification ? line(row.qualification, 2, 100, 'The qualification') : {ok: true as const, value: ''}; if (!q.ok) { errors[k + 'qualification'] = q.error; ok = false; }
    const p = row.period ? line(row.period, 2, 30, 'The years') : {ok: true as const, value: ''}; if (!p.ok) { errors[k + 'period'] = p.error; ok = false; }
    if (ok) out.education.push({school: (s as any).value, qualification: (q as any).value, period: (p as any).value});
  });
  list('experience').forEach((e: any, n) => {
    const row = {title: asText(e?.title), where: asText(e?.where), period: asText(e?.period), text: asText(e?.text)};
    if (!row.title && !row.where && !row.period && !row.text) return;
    const k = `experience.${n}.`; let ok = true;
    const t = line(row.title, 2, 100, 'The title'); if (!t.ok) { errors[k + 'title'] = t.error; ok = false; }
    const w = row.where ? line(row.where, 2, 100, 'The place') : {ok: true as const, value: ''}; if (!w.ok) { errors[k + 'where'] = w.error; ok = false; }
    const p = row.period ? line(row.period, 2, 30, 'The period') : {ok: true as const, value: ''}; if (!p.ok) { errors[k + 'period'] = p.error; ok = false; }
    const x = row.text ? paragraph(row.text, 5, 400, 'The description') : {ok: true as const, value: ''}; if (!x.ok) { errors[k + 'text'] = x.error; ok = false; }
    if (ok) out.experience.push({title: (t as any).value, where: (w as any).value, period: (p as any).value, text: (x as any).value});
  });
  const words = (key: 'skills' | 'languages', min: number, max: number, label: string) => {
    const seen = new Set<string>();
    list(key).forEach((v, n) => { const s = asText(v); if (!s) return; const r = line(s, min, max, label); if (!r.ok) { errors[`${key}.${n}`] = r.error; return; } if (!seen.has(s.toLowerCase())) { seen.add(s.toLowerCase()); out[key].push(r.value); } });
  };
  words('skills', 2, 40, 'A skill'); words('languages', 2, 30, 'A language');
  list('links').forEach((l: any, n) => {
    const label = asText(l?.label), url = asText(l?.url); if (!label && !url) return;
    const k = `links.${n}.`; const a = line(label, 2, 30, 'The link name'), b = httpsUrl(url, 'The link');
    if (!a.ok) errors[k + 'label'] = a.error; if (!b.ok) errors[k + 'url'] = b.error;
    if (a.ok && b.ok) out.links.push({label: a.value, url: b.value});
  });
  if (Object.keys(errors).length) throw new Invalid(errors);
  return out;
}

type Getter = (id: string) => Promise<CourseContent | null>;

/** The saved resume (or an empty one) together with the facts the institute can vouch for, all read now. */
export async function getResume(db: Db, actor: Actor | null, getContent: Getter) {
  const a = learner(actor);
  const row = await db.prepare('SELECT data,updated FROM resumes WHERE student_id=?').bind(a.id).first<{data: string; updated: number}>();
  const me = (await db.prepare('SELECT name,email,phone,place FROM students WHERE id=?').bind(a.id).first<{name: string; email: string; phone: string; place: string}>())!;
  const courses = (await myPassport(db, a, getContent)).courses;
  const certificates = (await db.prepare('SELECT c.title AS course,x.verify_code AS code,x.issued_at AS issued FROM certificates x JOIN courses c ON c.id=x.course_id WHERE x.student_id=? AND x.revoked_at IS NULL ORDER BY x.issued_at DESC').bind(a.id).all<any>()).results.map(r => ({course: r.course, code: r.code, issued: Number(r.issued)}));
  const competencies = (await db.prepare('SELECT k.competency,c.title AS course FROM competency_records k JOIN courses c ON c.id=k.course_id WHERE k.student_id=? ORDER BY k.verified_at DESC LIMIT 40').bind(a.id).all<any>()).results.map(r => ({competency: r.competency, course: r.course}));
  const vouched = courses.map(c => ({course: c.title, skills: c.skills.filter(s => s.level === 'proficient' || s.level === 'proven').map(s => s.text)})).filter(c => c.skills.length);
  const learning = courses.filter(c => !certificates.some(x => x.course === c.title)).map(c => ({course: c.title, done: c.skills.filter(s => s.level !== 'none').length, total: c.skills.length}));
  let data = emptyResume();
  if (row) { try { data = {...emptyResume(), ...JSON.parse(row.data)}; } catch { /* an unreadable save is treated as empty */ } }
  return {data, updated: row ? Number(row.updated) : null, profile: me, certificates, competencies, vouched, learning};
}

export async function saveResume(db: Db, actor: Actor | null, input: unknown, now = Date.now()) {
  const a = learner(actor), data = cleanResume(input);
  await db.prepare('INSERT INTO resumes(student_id,data,updated) VALUES(?,?,?) ON CONFLICT(student_id) DO UPDATE SET data=EXCLUDED.data,updated=EXCLUDED.updated').bind(a.id, JSON.stringify(data), now).run();
  await audit(db, a, 'resume-save', a.id);
  return {ok: true, data, updated: now};
}
