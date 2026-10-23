import {createHmac, timingSafeEqual} from 'node:crypto';
import {publicCourses as courses, levels, subjects, levelLabel, type Course, type Subject} from './taxonomy';
import {gradeQuestion, seededOrder} from './grading';
import {baselineContent} from './content-store';
import {diagramEnglishOnly, type CourseContent, type Question, type Tier} from './course-content';
import {isQuarantined} from './quarantine';

/**
 * ADIVAS Skill Challenge: a short, stateless, server-graded taste of practical learning. The challenge needs no account: a short sign-up (name, contact details, level, place) comes first so the result can be emailed and a counsellor can follow up. Answers are not stored,
 * and the result explains itself. It is a learning aid, not a test of aptitude and not a career prediction.
 */
export const CHALLENGE_SIZE = 15;
// `courses` here is the PUBLIC list only (the school site teaches AI and full-stack): questions, roadmaps and e-mail links never mention a course that has no page on the school site.
/** Subjects with at least one public programme; the others are not offered, so nobody is sent to a course the site does not show. */
export const offeredSubjects = (): Subject[] => subjects.filter(s => courses.some(c => c.subject === s.id)).map(s => s.id);
export const MIN_DIAGRAMS = 5;          // at least this many diagram-based questions when the pool has them
const MAX_TICKET_IDS = 25;
const TTL_MS = 2 * 60 * 60 * 1000;
const secret = () => process.env.CHALLENGE_SECRET || process.env.MFA_ENCRYPTION_KEY || (globalThis as any).__challengeSecret || ((globalThis as any).__challengeSecret = Math.random().toString(36) + Date.now());

export type Provider = (id: string) => CourseContent | null;
const fromBaseline: Provider = id => baselineContent(id);

type Ticket = {t: Tier; s: Subject; ids: string[]; seed: string; exp: number};
const b64 = (s: string) => Buffer.from(s).toString('base64url');
/** Short-lived signed tokens for the sign-up that precedes a challenge (same secret and signing as tickets). */
export function signPayload(obj: Record<string, unknown>): string { const body = b64(JSON.stringify(obj)); return body + '.' + createHmac('sha256', secret()).update(body).digest('base64url'); }
export function readPayload<T = Record<string, any>>(token: unknown, now = Date.now()): T | null {
  const [body, sig] = String(token ?? '').split('.');
  if (!body || !sig) return null;
  const good = createHmac('sha256', secret()).update(body).digest('base64url');
  if (sig.length !== good.length || !timingSafeEqual(Buffer.from(sig), Buffer.from(good))) return null;
  try { const t = JSON.parse(Buffer.from(body, 'base64url').toString()); return typeof t.exp === 'number' && t.exp > now ? t as T : null; } catch { return null; }
}
export function signTicket(t: Ticket): string { const body = b64(JSON.stringify(t)); return body + '.' + createHmac('sha256', secret()).update(body).digest('base64url'); }
export function readTicket(token: string, now = Date.now()): Ticket | null {
  const [body, sig] = String(token).split('.');
  if (!body || !sig) return null;
  const good = createHmac('sha256', secret()).update(body).digest('base64url');
  if (sig.length !== good.length || !timingSafeEqual(Buffer.from(sig), Buffer.from(good))) return null;
  try { const t = JSON.parse(Buffer.from(body, 'base64url').toString()) as Ticket; return t.exp > now && Array.isArray(t.ids) && t.ids.length <= MAX_TICKET_IDS ? t : null; } catch { return null; }
}

const startLevels: Record<Tier, string[]> = {school: ['foundation', 'beginner'], college: ['foundation', 'beginner', 'intermediate', 'advanced'], professional: ['beginner', 'intermediate', 'advanced']};
const maxDifficulty: Record<Tier, number> = {school: 2, college: 3, professional: 3};
const qid = (c: CourseContent, q: Question) => `${c.id}:${q.id}`;

/** Subjects whose questions top up a small pool, most closely related first, so every level always gets a full set. Same audience level only. */
const related: Partial<Record<Subject, Subject[]>> = {
  'cloud-devops': ['hardware-security', 'fundamentals', 'programming'], 'hardware-security': ['cloud-devops', 'fundamentals'], 'digital-business': ['employability', 'fundamentals'],
  // AI & Data has a large pool of its own (50+ per level); borrowing programming questions put full-stack items into AI challenges.
  'ai-data': [], 'accounting': ['fundamentals', 'digital-business', 'employability'], 'cad-design': ['fundamentals'], 'employability': ['fundamentals'], 'fundamentals': ['programming'], 'programming': ['fundamentals'],
};
type Item = {course: Course; content: CourseContent; q: Question};
/** Diploma and postgraduate programmes are not for school students, so at school level their questions are never used. */
const higherProgramme = (c: Course) => c.programType === 'diploma' || c.programType === 'advanced-diploma';
function poolOf(subject: Subject, tier: Tier, provide: Provider, higher: 'exclude' | 'only' | 'any' = 'any'): Item[] {
  const out: Item[] = [];
  for (const course of courses.filter(c => c.subject === subject && (higher === 'any' || (higher === 'only') === higherProgramme(c)))) {
    const content = provide(course.id);
    if (!content || !content.audiences.some(a => a.tier === tier)) continue;   // a course only lends questions to the audiences it is written for
    for (const q of content.questions) if (q.tier === tier && q.difficulty <= maxDifficulty[tier] && q.scope !== 'course' && !isQuarantined(course.id, q.id)) out.push({course, content, q});
  }
  return out;
}
/** The subject's own questions, plus only as many from related subjects as are missing to reach `size` (closest subject first). */
const stemOf = (it: Item) => it.q.en.q.trim().toLowerCase().replace(/\s+/g, ' ');
/** The same wording from two courses is asked once. */
const dedupe = (items: Item[], seen = new Set<string>()) => items.filter(it => { const k = stemOf(it); if (seen.has(k)) return false; seen.add(k); return true; });
function pool(subject: Subject, tier: Tier, provide: Provider, size: number, seed: string): Item[] {
  const school = tier === 'school', seen = new Set<string>(), own = dedupe(poolOf(subject, tier, provide, school ? 'exclude' : 'any'), seen), out = [...own];
  for (const r of related[subject] ?? []) {
    const need = size - out.length; if (need <= 0) break;
    const extra = dedupe(poolOf(r, tier, provide, school ? 'exclude' : 'any'), seen); out.push(...seededOrder(extra.length, seed + r).slice(0, need).map(i => extra[i]));
  }
  // Diagram questions matter: when the pool has too few, borrow some from related subjects at the same level.
  for (const r of related[subject] ?? []) {
    const missing = MIN_DIAGRAMS - out.filter(x => x.q.diagram).length; if (missing <= 0) break;
    const have = new Set(out.map(x => `${x.course.id}:${x.q.id}`)), extra = dedupe(poolOf(r, tier, provide, school ? 'exclude' : 'any').filter(x => x.q.diagram && !have.has(`${x.course.id}:${x.q.id}`)), seen);
    out.push(...seededOrder(extra.length, seed + 'd' + r).slice(0, missing).map(i => extra[i]));
  }
  return out;
}

/**
 * Picks a varied set of `size` questions: mixed types, spread across courses and weeks, at least MIN_DIAGRAMS diagram-based questions when the pool has them,
 * and ordered from easier to harder so the challenge builds. Deterministic for a seed. Small pools are topped up from related subjects at the same level.
 */
export function selectQuestions(subject: Subject, tier: Tier, seed: string, size = CHALLENGE_SIZE, provide: Provider = fromBaseline) {
  const all = pool(subject, tier, provide, size, seed);
  const order = seededOrder(all.length, seed), shuffled = order.map(i => all[i]);
  const courseCount = new Set(all.map(x => x.course.id)).size || 1, cap = Math.max(3, Math.ceil(size / courseCount));
  const chosen: Item[] = [], seenTypes = new Set<string>(), perCourse = new Map<string, number>();
  const take = (it: Item) => { chosen.push(it); seenTypes.add(it.q.type); perCourse.set(it.course.id, (perCourse.get(it.course.id) || 0) + 1); };
  const own = (it: Item) => it.course.subject === subject;
  for (const it of shuffled.filter(x => x.q.diagram && own(x))) if (chosen.filter(x => x.q.diagram).length < MIN_DIAGRAMS && (perCourse.get(it.course.id) || 0) < cap) take(it);
  for (const it of shuffled.filter(x => x.q.diagram)) if (chosen.filter(x => x.q.diagram).length < MIN_DIAGRAMS && !chosen.includes(it)) take(it);
  for (const it of shuffled) if (chosen.length < size && !chosen.includes(it) && !seenTypes.has(it.q.type) && (perCourse.get(it.course.id) || 0) < cap) take(it);
  for (const it of shuffled) if (chosen.length < size && !chosen.includes(it) && (perCourse.get(it.course.id) || 0) < cap) take(it);
  for (const it of shuffled) if (chosen.length < size && !chosen.includes(it)) take(it);
  return chosen.slice(0, size).sort((a, b) => a.q.difficulty - b.q.difficulty || a.q.week - b.q.week || String(a.q.id).localeCompare(String(b.q.id)));
}

const find = (id: string, provide: Provider) => { const [cid, rest] = [id.slice(0, id.indexOf(':')), id.slice(id.indexOf(':') + 1)]; const c = provide(cid); const q = c?.questions.find(x => x.id === rest); const course = courses.find(x => x.id === cid); return c && q && course ? {content: c, q, course} : null; };

function present(q: Question, perm: number[]) {
  const lang = (l: any) => { const o: any = {q: l.q, hint: l.hint}; if (l.scenario) o.scenario = l.scenario;
    if (q.type === 'mcq' || q.type === 'multi') o.options = perm.map(i => l.options[i]);
    if (q.type === 'sequence') o.items = perm.map(i => l.items[i]);
    if (q.type === 'match') { o.lefts = l.pairs.map((p: any) => p.l); o.rights = perm.map(i => l.pairs[i].r); }
    return o; };
  return {type: q.type, marks: q.marks, skill: q.skill, tier: q.tier, diagram: q.tier === 'school' ? q.diagram : diagramEnglishOnly(q.diagram), en: lang(q.en), ta: q.tier === 'school' ? lang(q.ta) : null};   // Tamil is for school students only
}
const permFor = (q: Question, seed: string, id: string) => seededOrder(q.type === 'sequence' ? q.en.items!.length : q.type === 'match' ? q.en.pairs!.length : q.en.options!.length, seed + id);

/** Whether a subject can offer a challenge at a level. At school level that needs enough questions from programmes other than diplomas and postgraduate programmes. */
export function subjectAvailable(subject: Subject, tier: Tier, provide: Provider = fromBaseline): boolean {
  if (!offeredSubjects().includes(subject)) return false;                 // no public programme in this subject
  if (tier === 'school') return dedupe(poolOf(subject, tier, provide, 'exclude')).length >= 10;
  return pool(subject, tier, provide, CHALLENGE_SIZE, 'availability').length >= CHALLENGE_SIZE;   // public programmes (and the closest public subjects) must supply a full set
}
export function startChallenge(subject: Subject, tier: Tier, seed: string, now = Date.now(), provide: Provider = fromBaseline) {
  if (!offeredSubjects().includes(subject) || !['school', 'college', 'professional'].includes(tier)) return null;
  if (!subjectAvailable(subject, tier, provide)) return null;
  const picks = selectQuestions(subject, tier, seed, CHALLENGE_SIZE, provide);
  if (picks.length < 10) return null;
  const ids = picks.map(p => qid(p.content, p.q));
  // borrowed: how many questions came from related subjects to complete the set, so the page can say so only when it is true
  const borrowed = picks.filter(p => p.course.subject !== subject).length;
  return {ticket: signTicket({t: tier, s: subject, ids, seed, exp: now + TTL_MS}), borrowed, questions: picks.map((p, i) => ({id: ids[i], ...present(p.q, permFor(p.q, seed, ids[i]))}))};
}

const toOriginal = (q: Question, perm: number[], r: unknown): unknown => {
  const ok = (n: unknown) => Number.isInteger(n) && (n as number) >= 0 && (n as number) < perm.length;
  if (q.type === 'mcq') return ok(r) ? perm[r as number] : undefined;
  if (!Array.isArray(r) || !r.every(ok)) return undefined;
  if (q.type === 'multi') return [...new Set(r as number[])].map(d => perm[d]);
  return r.length === perm.length && (q.type === 'match' || new Set(r as number[]).size === perm.length) ? (r as number[]).map(d => perm[d]) : undefined;
};

const levelRank = (id: string) => levels.find(l => l.id === id)!.rank;

/** Grades on the server, explains, and builds an explainable roadmap. */
export function gradeChallenge(token: string, responses: Record<string, unknown>, now = Date.now(), provide: Provider = fromBaseline) {
  const t = readTicket(token, now);
  if (!t) return null;
  const items = t.ids.map(id => ({id, f: find(id, provide)})).filter(x => x.f) as {id: string; f: NonNullable<ReturnType<typeof find>>}[];
  if (items.length !== t.ids.length) return null;
  const review = items.map(({id, f}) => {
    const perm = permFor(f.q, t.seed, id), n = f.q.type === 'sequence' ? f.q.en.items!.length : f.q.type === 'match' ? f.q.en.pairs!.length : f.q.en.options!.length;
    const g = gradeQuestion({type: f.q.type, marks: f.q.marks, itemCount: n, answer: f.q.answer as any}, toOriginal(f.q, perm, responses[id]));
    return {id, skill: f.q.skill, course: f.course, earned: g.earned, max: f.q.marks, correct: g.correct, explanation: {en: f.q.en.explain, ta: f.q.tier === 'school' ? f.q.ta.explain : null}};
  });
  const earned = review.reduce((a, r) => a + r.earned, 0), max = review.reduce((a, r) => a + r.max, 0), percent = max ? Math.round(100 * earned / max) : 0;
  const strengths = [...new Set(review.filter(r => r.correct).map(r => r.skill))], toDevelop = [...new Set(review.filter(r => !r.correct).map(r => r.skill))];

  // Recommendation: the chosen subject, ordered from a starting level that reflects the result. Explainable, not a prediction.
  const inSubject = courses.filter(c => c.subject === t.s);
  const nonDiploma = inSubject.filter(c => !['diploma', 'advanced-diploma'].includes(c.programType));
  const subjectCourses = nonDiploma.length ? nonDiploma : inSubject;     // some subjects only have diploma programmes
  const allowed = startLevels[t.t];
  const bump = percent >= 80 ? 1 : 0;                                   // a strong result starts one step further along
  const sorted = [...subjectCourses].sort((x, y) => levelRank(x.level) - levelRank(y.level) || x.hours - y.hours || x.title.localeCompare(y.title));
  // One step per level; other programmes at the same level are alternatives, not extra steps.
  const groups: Course[][] = [];
  for (const c of sorted) { const g = groups[groups.length - 1]; if (g && levelRank(g[0].level) === levelRank(c.level)) g.push(c); else groups.push([c]); }
  const fit = groups.findIndex(g => allowed.includes(g[0].level));
  const startGroup = Math.min(Math.max(0, fit) + bump, Math.max(0, groups.length - 1));
  type Step = {primary: Course; alternatives: Course[]};
  let steps: Step[] = groups.slice(startGroup, startGroup + 4).map(g => ({primary: g[0], alternatives: g.slice(1)}));
  // Nothing in this subject at the learner's starting level: begin with the nearest foundation programme, then continue.
  const foundationFirst = fit < 0 && t.s !== 'fundamentals';
  if (foundationFirst) {
    const base = courses.filter(c => c.subject === 'fundamentals' && !['diploma', 'advanced-diploma'].includes(c.programType) && allowed.includes(c.level)).sort((x, y) => levelRank(x.level) - levelRank(y.level) || x.hours - y.hours)[0];
    if (base) steps = [{primary: base, alternatives: []}, ...groups.slice(0, 3).map(g => ({primary: g[0], alternatives: g.slice(1)}))];
  }
  const path = steps.map(x => x.primary);
  const first = path[0] ? provide(path[0].id) : null;
  const roadmap = {
    summary: `You tried ${items.length} questions in ${subjects.find(s => s.id === t.s)!.label} at the ${t.t} level and answered ${review.filter(r => r.correct).length} fully. This is a measured snapshot of this one session, not a judgement about your future.`,
    startAt: path[0] ? {id: path[0].id, title: path[0].title, level: levelLabel(path[0].level), why: foundationFirst ? 'There is no programme in this area at your starting level yet, so the route begins at the nearest programme. Check what to know first on its page and ask a counsellor how to prepare.' : percent >= 80 ? 'You handled most of these questions well, so you can start a step beyond the very first programme.' : percent >= 50 ? 'You know part of this already; starting at the beginning of the pathway will fill the gaps.' : 'These ideas are new for you, which is fine: the gentlest programme in this area is the best place to start.'} : null,
    path: steps.map((x, i) => ({step: i + 1, id: x.primary.id, title: x.primary.title, level: levelLabel(x.primary.level), weeks: x.primary.weeks, subject: x.primary.subject, alternatives: x.alternatives.map(a => ({id: a.id, title: a.title, weeks: a.weeks}))})),
    practiceFirst: toDevelop.slice(0, 4),
    firstWeeks: first ? first.weeks.slice(0, 2).map(w => ({week: w.n, title: w.title, lab: w.lab})) : [],
    prerequisites: first ? first.prerequisites : [],
    notes: ['Measured: your answers in this session. Expressed: the subject you chose. Estimated: the suggested pathway above, based on those two things only.', 'A counsellor can talk this through with you. You never have to register or buy anything to use this roadmap.'],
  };
  return {percent, earned, max, review: review.map(({course, ...r}) => r), strengths, toDevelop, roadmap};
}
