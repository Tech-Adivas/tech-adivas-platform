/**
 * Structured, editable course content. One JSON file per course in content/courses/<id>.json.
 * Content is DRAFT until the institute's academic review marks it approved (see `status`).
 * The validator below is the quality gate: it is used by `npm run validate-content` and by tests.
 */
export type Tier = 'school' | 'college' | 'professional';
export const tiers: {id: Tier; label: string; blurb: string}[] = [
  {id: 'school', label: 'School', blurb: 'Classes 6–12: everyday examples, no prior knowledge'},
  {id: 'college', label: 'College', blurb: 'Students and fresh graduates: applied, course-style problems'},
  {id: 'professional', label: 'Professional', blurb: 'Working professionals and career changers: workplace scenarios'},
];

export type Bi = {en: string; ta: string};
export type Diagram =
  | {kind: 'flow'; nodes: Bi[]; loop?: boolean; alt: Bi; caption?: Bi}
  | {kind: 'layers'; nodes: Bi[]; alt: Bi; caption?: Bi}
  | {kind: 'cycle'; nodes: Bi[]; alt: Bi; caption?: Bi}
  | {kind: 'hub'; center: Bi; nodes: Bi[]; alt: Bi; caption?: Bi}
  | {kind: 'compare'; left: {title: Bi; items: Bi[]}; right: {title: Bi; items: Bi[]}; alt: Bi; caption?: Bi}
  | {kind: 'table'; head: string[]; rows: string[][]; alt: Bi; caption?: Bi};

export type QText = {q: string; scenario?: string; options?: string[]; items?: string[]; pairs?: {l: string; r: string}[]; explain: string; hint?: string};
export type Question = {
  id: string; week: number; tier: Tier; type: 'mcq' | 'multi' | 'sequence' | 'match';
  skill: string; difficulty: 1 | 2 | 3; marks: number;
  en: QText; ta: QText;
  /** mcq: option index. multi: option indexes. sequence/match: omitted (items/pairs are stored in the correct order). */
  answer?: number | number[];
  diagram?: Diagram;
};
export type Lesson = {week: number; title: string; explain: string; steps: string[]; realWorld: string; worked: {problem: string; solution: string}; mistakes: string[]; practice: string[]; diagram: Diagram};
export type Week = {n: number; module: string; title: string; theory: string[]; lab: string; homework: string; deliverable: string; outcomes: string[]; checkpoint: string};
export type Project = {title: string; problem: string; tasks: string[]; sampleInput: string; expectedOutput: string; rubric: {criterion: string; weight: number}[]; extension: string};
export type CourseContent = {
  id: string; version: string; status: 'draft' | 'under_review' | 'approved'; reviewed?: string;
  oneLineOutcome: string;
  outcomes: {id: string; text: string}[];
  audiences: {tier: Tier; fit: string}[];
  prerequisites: string[]; tools: string[];
  modules: {id: string; title: string; objective: string; weeks: number[]}[];
  weeks: Week[];
  projects: Project[];
  lessons: Lesson[];
  assessmentBlueprint: {weeklyFormat: string; practical: string; rubric: {criterion: string; weight: number}[]};
  careerOutcomes: string[];
  questions: Question[];
};

const tamil = /[஀-௿]/;
const forbidden = /guarantee|100% placement|assured job|IIT|NPTEL|accredited by|AICTE approved/i;
const isStr = (x: unknown, min = 1): x is string => typeof x === 'string' && x.trim().length >= min;
const sum = (r: {weight: number}[]) => r.reduce((a, b) => a + b.weight, 0);

function bi(b: any, where: string, errs: string[], needTamil = true) {
  if (!b || !isStr(b.en)) errs.push(where + ': missing English text');
  if (!b || !isStr(b.ta) || (needTamil && !tamil.test(b.ta))) errs.push(where + ': missing Tamil text');
}

export function validateDiagram(d: any, where: string, errs: string[]) {
  if (!d || typeof d !== 'object') return void errs.push(where + ': diagram missing');
  bi(d.alt, where + '.alt', errs);
  const nodes = (n: any, min: number, max: number, w: string) => {
    if (!Array.isArray(n) || n.length < min || n.length > max) return void errs.push(`${w}: needs ${min}-${max} nodes`);
    n.forEach((x: any, i: number) => bi(x, `${w}[${i}]`, errs));
  };
  switch (d.kind) {
    case 'flow': nodes(d.nodes, 3, 8, where + '.nodes'); break;
    case 'layers': nodes(d.nodes, 2, 7, where + '.nodes'); break;
    case 'cycle': nodes(d.nodes, 3, 6, where + '.nodes'); break;
    case 'hub': bi(d.center, where + '.center', errs); nodes(d.nodes, 3, 8, where + '.nodes'); break;
    case 'compare':
      for (const s of ['left', 'right']) { bi(d[s]?.title, `${where}.${s}.title`, errs); nodes(d[s]?.items, 2, 6, `${where}.${s}.items`); }
      break;
    case 'table':
      if (!Array.isArray(d.head) || d.head.length < 2 || d.head.length > 6 || !d.head.every((h: any) => isStr(h))) errs.push(where + ': table head needs 2-6 strings');
      else if (!Array.isArray(d.rows) || d.rows.length < 2 || d.rows.length > 10 || !d.rows.every((r: any) => Array.isArray(r) && r.length === d.head.length && r.every((c: any) => typeof c === 'string'))) errs.push(where + ': table rows must match head width (2-10 rows)');
      break;
    default: errs.push(where + ': unknown diagram kind ' + d.kind);
  }
}

/** Validates one question object; returns problems (empty = valid). Shared by the content gate and the question-bank API. */
export function validateQuestionShape(q: any, weeks: number): string[] { const errs: string[] = []; validateQuestion(q, weeks, errs); return errs; }

function validateQuestion(q: any, weeks: number, errs: string[]) {
  const w = 'question ' + q?.id;
  if (!isStr(q?.id) || !tiers.some(t => t.id === q.tier) || !['mcq', 'multi', 'sequence', 'match'].includes(q.type)) return void errs.push(w + ': bad id, tier or type');
  if (!Number.isInteger(q.week) || q.week < 1 || q.week > weeks) errs.push(w + ': week out of range');
  if (!isStr(q.skill) || ![1, 2, 3].includes(q.difficulty) || !Number.isInteger(q.marks) || q.marks < 1 || q.marks > 5) errs.push(w + ': skill/difficulty/marks invalid');
  for (const lang of ['en', 'ta'] as const) {
    const t = q[lang];
    if (!t || !isStr(t.q, 8) || !isStr(t.explain, 8)) { errs.push(`${w}.${lang}: q and explain required`); continue; }
    if (lang === 'ta' && (!tamil.test(t.q) || !tamil.test(t.explain))) errs.push(w + '.ta: Tamil text required in q and explain');
    if (lang === 'ta' && t.scenario && !tamil.test(t.scenario)) errs.push(w + '.ta: scenario must be Tamil');
    if (lang === 'ta' && t.hint && !tamil.test(t.hint)) errs.push(w + '.ta: hint must be Tamil');
  }
  const [e, t] = [q.en, q.ta];
  if (!!e?.scenario !== !!t?.scenario) errs.push(w + ': scenario must exist in both languages or neither');
  if (q.type === 'mcq' || q.type === 'multi') {
    const ok = Array.isArray(e?.options) && Array.isArray(t?.options) && e.options.length >= 3 && e.options.length <= 5 && e.options.length === t.options.length && e.options.every(isStr) && t.options.every(isStr);
    if (!ok) return void errs.push(w + ': 3-5 options required, same count in en and ta');
    if (new Set(e.options).size !== e.options.length) errs.push(w + ': duplicate options');
    if (q.type === 'mcq' && !(Number.isInteger(q.answer) && q.answer >= 0 && q.answer < e.options.length)) errs.push(w + ': mcq answer index invalid');
    if (q.type === 'multi' && !(Array.isArray(q.answer) && q.answer.length >= 2 && q.answer.length < e.options.length && new Set(q.answer).size === q.answer.length && q.answer.every((a: any) => Number.isInteger(a) && a >= 0 && a < e.options.length))) errs.push(w + ': multi answer must list 2+ valid indexes, not all options');
  } else if (q.type === 'sequence') {
    if (!(Array.isArray(e?.items) && Array.isArray(t?.items) && e.items.length >= 3 && e.items.length <= 6 && e.items.length === t.items.length && e.items.every(isStr) && t.items.every(isStr))) errs.push(w + ': sequence needs 3-6 items in en and ta (listed in correct order)');
  } else if (q.type === 'match') {
    const okp = (p: any) => Array.isArray(p) && p.length >= 3 && p.length <= 5 && p.every((x: any) => isStr(x?.l) && isStr(x?.r));
    if (!(okp(e?.pairs) && okp(t?.pairs) && e.pairs.length === t.pairs.length)) errs.push(w + ': match needs 3-5 pairs in en and ta');
    else if (new Set(e.pairs.map((p: any) => p.r)).size !== e.pairs.length) errs.push(w + ': match right-hand items must be unique');
  }
  if (q.diagram) validateDiagram(q.diagram, w + '.diagram', errs);
}

/** Returns a list of problems; an empty list means the content passes the quality gate. */
export function validateCourse(c: any, expect: {id: string; weeks: number}): string[] {
  const errs: string[] = [];
  if (!c || c.id !== expect.id) return ['id must equal ' + expect.id];
  if (!['draft', 'under_review', 'approved'].includes(c.status)) errs.push('status invalid');
  if (!isStr(c.version)) errs.push('version required');
  if (!isStr(c.oneLineOutcome, 20) || c.oneLineOutcome.length > 160) errs.push('oneLineOutcome must be 20-160 characters');
  if (!Array.isArray(c.outcomes) || c.outcomes.length < 4 || c.outcomes.length > 12 || !c.outcomes.every((o: any) => /^O\d+$/.test(o?.id) && isStr(o?.text, 10))) errs.push('outcomes: 4-12 items with ids O1, O2…');
  const outcomeIds = new Set<string>((c.outcomes || []).map((o: any) => o.id));
  if (!Array.isArray(c.audiences) || !c.audiences.length || !c.audiences.every((a: any) => tiers.some(t => t.id === a?.tier) && isStr(a?.fit, 20))) errs.push('audiences: at least one {tier, fit}');
  if (!Array.isArray(c.prerequisites) || !c.prerequisites.length || !Array.isArray(c.tools) || !c.tools.length) errs.push('prerequisites and tools must be non-empty lists');

  // Weeks: exactly 1..N, each in a module, each mapped to known outcomes.
  const weeks: any[] = Array.isArray(c.weeks) ? c.weeks : [];
  if (weeks.length !== expect.weeks) errs.push(`weeks: expected ${expect.weeks} entries, found ${weeks.length}`);
  weeks.forEach((w, i) => {
    if (w?.n !== i + 1) errs.push(`weeks[${i}]: n must be ${i + 1}`);
    if (!isStr(w?.title) || !Array.isArray(w?.theory) || w.theory.length < 2 || !w.theory.every(isStr) || !isStr(w?.lab, 15) || !isStr(w?.homework, 10) || !isStr(w?.deliverable, 10) || !isStr(w?.checkpoint, 10)) errs.push(`week ${i + 1}: title, 2+ theory topics, lab, homework, deliverable, checkpoint required`);
    if (!Array.isArray(w?.outcomes) || !w.outcomes.length || !w.outcomes.every((o: string) => outcomeIds.has(o))) errs.push(`week ${i + 1}: outcomes must reference declared outcome ids`);
  });
  const mods: any[] = Array.isArray(c.modules) ? c.modules : [];
  if (mods.length < Math.min(2, expect.weeks) || mods.length > 16) errs.push('modules: 2-16 required (1 is allowed for a 1-week course)');
  const covered: number[] = [];
  for (const m of mods) {
    if (!/^M\d+$/.test(m?.id) || !isStr(m?.title) || !isStr(m?.objective, 15) || !Array.isArray(m?.weeks) || !m.weeks.length) { errs.push('module ' + m?.id + ': id, title, objective, weeks required'); continue; }
    covered.push(...m.weeks);
  }
  if (new Set(covered).size !== covered.length || covered.length !== expect.weeks || !weeks.every(w => covered.includes(w?.n))) errs.push('modules must cover every week exactly once');
  for (const w of weeks) { const m = mods.find(m => m.weeks?.includes(w.n)); if (m && w.module !== m.id) errs.push(`week ${w.n}: module must be ${m.id}`); }
  const used = new Set(weeks.flatMap(w => w.outcomes || []));
  for (const id of outcomeIds) if (!used.has(id)) errs.push('outcome ' + id + ' is not taught in any week');

  // Projects.
  if (!Array.isArray(c.projects) || c.projects.length < 1) errs.push('at least one project required');
  else c.projects.forEach((p: any, i: number) => {
    if (!isStr(p?.title) || !isStr(p?.problem, 40) || !Array.isArray(p?.tasks) || p.tasks.length < 3 || !isStr(p?.sampleInput) || !isStr(p?.expectedOutput) || !isStr(p?.extension)) errs.push(`project ${i + 1}: title, problem, 3+ tasks, sampleInput, expectedOutput, extension required`);
    if (!Array.isArray(p?.rubric) || p.rubric.length < 3 || sum(p.rubric) !== 100) errs.push(`project ${i + 1}: rubric needs 3+ criteria with weights summing to 100`);
  });

  // Lessons with diagrams.
  const lessons: any[] = Array.isArray(c.lessons) ? c.lessons : [];
  if (lessons.length < 2) errs.push('at least two sample lessons required');
  lessons.forEach((l, i) => {
    const w = 'lesson ' + (i + 1);
    if (!Number.isInteger(l?.week) || l.week < 1 || l.week > expect.weeks || !isStr(l?.title) || !isStr(l?.explain, 80) || !Array.isArray(l?.steps) || l.steps.length < 3 || !isStr(l?.realWorld, 30) || !isStr(l?.worked?.problem, 10) || !isStr(l?.worked?.solution, 10) || !Array.isArray(l?.mistakes) || l.mistakes.length < 2 || !Array.isArray(l?.practice) || l.practice.length < 2) errs.push(w + ': week, title, explain(80+), 3+ steps, realWorld, worked, 2+ mistakes, 2+ practice required');
    validateDiagram(l?.diagram, w + '.diagram', errs);
  });

  // Assessment blueprint, careers.
  const b = c.assessmentBlueprint;
  if (!b || !isStr(b.weeklyFormat, 40) || !isStr(b.practical, 30) || !Array.isArray(b.rubric) || b.rubric.length < 3 || sum(b.rubric) !== 100) errs.push('assessmentBlueprint: weeklyFormat, practical and a 100-point rubric required');
  if (!Array.isArray(c.careerOutcomes) || c.careerOutcomes.length < 2) errs.push('careerOutcomes: 2+ required');

  // Question bank: every tier, several types, diagrams, unique ids.
  const qs: any[] = Array.isArray(c.questions) ? c.questions : [];
  if (qs.length < 12) errs.push('questions: at least 12 required');
  if (new Set(qs.map(q => q?.id)).size !== qs.length) errs.push('question ids must be unique');
  for (const t of tiers) if (qs.filter(q => q?.tier === t.id).length < 4) errs.push(`questions: need 4+ for tier ${t.id}`);
  if (new Set(qs.map(q => q?.type)).size < 3) errs.push('questions: use at least 3 different question types');
  if (qs.filter(q => q?.diagram).length < 3) errs.push('questions: at least 3 should include a diagram');
  qs.forEach(q => validateQuestion(q, expect.weeks, errs));

  if (forbidden.test(JSON.stringify(c))) errs.push('content contains a prohibited claim (guarantee/accreditation/affiliation)');
  return errs;
}
