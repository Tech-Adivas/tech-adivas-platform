import type {Db} from '@tech-adivas-tass/platform-kit/lib/db-types';
import {Denied, audit, requirePermission, type Actor} from '@tech-adivas-tass/platform-kit/lib/rbac';
import {publicCourses as courses, levels, subjects, subjectLabel, levelLabel, type Course, type Subject} from './taxonomy';

/**
 * "Recommended for you". Real signals only: the learner's enrolments, the interests they chose, and their released assessment
 * results. Points come from `recommendation_rules` (staff-editable); nothing is invented, and fees are never part of this.
 * A course is only suggested if it is active, has a curriculum, is not already taken, and is within one level of what the
 * learner already studies (a learner with no history is offered foundation and beginner courses).
 */
export type Rule = {key: string; label: string; description: string; weight: number; enabled: number};
export type Signals = {enrolled: string[]; completed: string[]; interests: Subject[]; strongSubjects: Subject[]};
export type Recommendation = {id: string; title: string; subject: string; level: string; weeks: number; hoursPerWeek: number; reasons: string[]; score: number; personalised: boolean};

const rank = (l: string) => levels.find(x => x.id === l)!.rank;
const EXCLUDED_PROGRAMS = ['junior', 'corporate'];   // different audiences; counsellors place these learners

export function recommend(rules: Rule[], sig: Signals, catalogue: readonly Course[] = courses, isAvailable: (c: Course) => boolean = () => true): Recommendation[] {
  const on = (k: string) => rules.find(r => r.key === k && r.enabled) ?? null;
  const value = (k: string, d: number) => { const r = rules.find(x => x.key === k); return r && r.enabled ? r.weight : d; };
  const limit = Math.max(1, Math.min(10, value('max_results', 3)));
  const taken = new Set([...sig.enrolled, ...sig.completed]);
  const history = catalogue.filter(c => taken.has(c.id));
  const top = new Map<string, number>();                               // highest level rank per subject already studied
  for (const c of history) top.set(c.subject, Math.max(top.get(c.subject) ?? 0, rank(c.level)));
  const highest = history.length ? Math.max(...history.map(c => rank(c.level))) : 0;
  const hasHistory = history.length > 0, interested = new Set(sig.interests), strong = new Set(sig.strongSubjects);

  const out: Recommendation[] = [];
  for (const c of catalogue) {
    if (taken.has(c.id) || EXCLUDED_PROGRAMS.includes(c.programType) || !isAvailable(c)) continue;
    const r = rank(c.level), inSubject = top.get(c.subject);
    // Prerequisite guard: never more than one level above anything already studied; newcomers start at foundation or beginner.
    const reach = Math.max(highest, inSubject ?? 0);
    if (r > (hasHistory ? reach + 1 : 2)) continue;
    let score = 0; const reasons: string[] = [];
    const add = (k: string, text: string) => { const rule = on(k); if (rule && rule.weight > 0) { score += rule.weight; reasons.push(text); } };
    if (inSubject !== undefined && r === inSubject + 1) add('next_level', `Next step after your ${subjectLabel(c.subject)} course`);
    else if (inSubject !== undefined && r === inSubject) add('same_level', `Same level as your ${subjectLabel(c.subject)} course, to broaden your skills`);
    if (interested.has(c.subject)) add('interest_match', `You said you are interested in ${subjectLabel(c.subject)}`);
    if (strong.has(c.subject) && inSubject !== undefined) add('assessment_strength', 'Your assessment results in this subject are strong');
    if (!hasHistory && r <= 2) add('beginner_friendly', 'A good place to start');
    if (score > 0) out.push({id: c.id, title: c.title, subject: subjectLabel(c.subject), level: levelLabel(c.level), weeks: c.weeks, hoursPerWeek: c.hoursPerWeek, reasons, score, personalised: hasHistory || interested.size > 0});
  }
  out.sort((a, b) => b.score - a.score || rank(levels.find(l => l.label === a.level)!.id) - rank(levels.find(l => l.label === b.level)!.id) || a.title.localeCompare(b.title));
  // One suggestion per subject first, so the list is varied; fill the remainder by score.
  const picked: Recommendation[] = [], seen = new Set<string>();
  for (const x of out) { if (picked.length >= limit) break; if (!seen.has(x.subject)) { seen.add(x.subject); picked.push(x); } }
  for (const x of out) { if (picked.length >= limit) break; if (!picked.includes(x)) picked.push(x); }
  return picked;
}

export const listRules = async (db: Db) => (await db.prepare('SELECT key,label,description,weight,enabled,updated FROM recommendation_rules ORDER BY key').all<Rule & {updated: number}>()).results;

export async function signalsFor(db: Db, studentId: string): Promise<Signals> {
  const rows = (await db.prepare('SELECT e.course_id,(SELECT 1 FROM certificates c WHERE c.student_id=e.student_id AND c.course_id=e.course_id AND c.revoked_at IS NULL) AS done FROM enrolments e WHERE e.student_id=?').bind(studentId).all<{course_id: string; done: number | null}>()).results;
  const interests = (await db.prepare('SELECT subject FROM student_interests WHERE student_id=?').bind(studentId).all<{subject: Subject}>()).results.map(r => r.subject);
  const thr = (await db.prepare("SELECT weight,enabled FROM recommendation_rules WHERE key='threshold_percent'").first<{weight: number; enabled: number}>());
  const threshold = thr && thr.enabled ? thr.weight : 70;
  const results = (await db.prepare(`SELECT q.course_id,sum(a.score)::float AS got,sum(a.max_score)::float AS max FROM quiz_attempts a JOIN quizzes q ON q.id=a.quiz_id
      WHERE a.student_id=? AND a.status='submitted' AND a.released=1 AND a.max_score>0 GROUP BY q.course_id`).bind(studentId).all<{course_id: string; got: number; max: number}>()).results;
  const bySubject = new Map<string, {got: number; max: number}>();
  for (const r of results) { const c = courses.find(x => x.id === r.course_id); if (!c) continue; const s = bySubject.get(c.subject) ?? {got: 0, max: 0}; bySubject.set(c.subject, {got: s.got + r.got, max: s.max + r.max}); }
  return {enrolled: rows.map(r => r.course_id), completed: rows.filter(r => r.done).map(r => r.course_id), interests, strongSubjects: [...bySubject].filter(([, v]) => v.max > 0 && (v.got / v.max) * 100 >= threshold).map(([k]) => k as Subject)};
}

/** The signed-in learner's own suggestions. `hasCurriculum` keeps unpublished courses out. */
export async function myRecommendations(db: Db, actor: Actor | null, hasCurriculum: (id: string) => boolean) {
  if (!actor || actor.role !== 'learner') throw new Denied(403, 'This is a learner view.');
  const [rules, sig, active] = await Promise.all([listRules(db), signalsFor(db, actor.id), db.prepare('SELECT id FROM courses WHERE active=1').all<{id: string}>()]);
  const live = new Set(active.results.map(r => r.id));
  const list = recommend(rules, sig, courses, c => live.has(c.id) && hasCurriculum(c.id));
  return {recommendations: list, interests: sig.interests, subjects: subjects.map(s => ({id: s.id, label: s.label})), personalised: list.some(x => x.personalised)};
}

export async function setInterests(db: Db, actor: Actor | null, raw: unknown, now = Date.now()) {
  if (!actor || actor.role !== 'learner') throw new Denied(403, 'This is a learner view.');
  if (!Array.isArray(raw) || raw.length > 5) throw new Denied(400, 'Choose up to 5 interests.');
  const ids = new Set(subjects.map(s => s.id as string)), clean = [...new Set(raw)].filter((x): x is Subject => typeof x === 'string' && ids.has(x));
  if (clean.length !== new Set(raw).size) throw new Denied(400, 'Unknown interest.');
  await db.batch([db.prepare('DELETE FROM student_interests WHERE student_id=?').bind(actor.id), ...clean.map(s => db.prepare('INSERT INTO student_interests(student_id,subject,created) VALUES(?,?,?)').bind(actor.id, s, now))]);
  return {interests: clean};
}

export async function updateRule(db: Db, actor: Actor | null, key: string, weight: unknown, enabled: unknown, now = Date.now()) {
  await requirePermission(db, actor, 'recommendations.manage');
  const row = await db.prepare('SELECT key,weight FROM recommendation_rules WHERE key=?').bind(key).first<{key: string; weight: number}>();
  if (!row) throw new Denied(404, 'Rule not found.');
  const max = key === 'max_results' ? 10 : 100, min = key === 'max_results' ? 1 : 0;
  if (typeof weight !== 'number' || !Number.isInteger(weight) || weight < min || weight > max) throw new Denied(400, `Enter a whole number from ${min} to ${max}.`);
  if (typeof enabled !== 'boolean') throw new Denied(400, 'Choose on or off.');
  await db.prepare('UPDATE recommendation_rules SET weight=?,enabled=?,updated=?,updated_by=? WHERE key=?').bind(weight, enabled ? 1 : 0, now, actor!.id, key).run();
  await audit(db, actor!, 'recommendation-rule', `${key}:${row.weight}->${weight}:${enabled ? 'on' : 'off'}`);
  return {ok: true};
}
