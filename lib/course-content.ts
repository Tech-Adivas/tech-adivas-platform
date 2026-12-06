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
  /** 'course': valid for this course's own practice and quizzes but too specific or advanced for the general Skill Challenge of its subject area, so the challenge leaves it out. */
  scope?: 'course';
  /** The course learning outcome this question checks (an id from `outcomes`). `outcomeAuto` marks a tag set by the week-and-wording rule (2026-10-21) that a reviewer has not yet confirmed. */
  outcome?: string; outcomeAuto?: boolean;
};
export type Resource = {type: 'link' | 'video' | 'file'; title: string; url?: string; transcript?: string; fileId?: string};
export type CodeExample = {lang: 'sql' | 'dax' | 'm' | 'excel' | 'text'; title: string; code: string; note?: string; expected?: string};
/** Sample lessons (the first generation of content) carry a diagram and no id. Full lessons carry an id, a module, a kind and guided minutes, and the richer fields below. */
export type Lesson = {
  week: number; title: string; explain: string; steps: string[]; realWorld: string; worked: {problem: string; solution: string}; mistakes: string[]; practice: string[]; diagram?: Diagram; resources?: Resource[];
  id?: string; module?: string; kind?: 'theory' | 'lab'; minutes?: number; description?: string; objectives?: string[]; topics?: {title: string; points: string[]}[]; examples?: CodeExample[];
  troubleshooting?: {problem: string; fix: string}[]; takeaways?: string[]; selfCheck?: {q: string; a: string}[]; completion?: string; datasets?: string[]; lab?: string; sample?: boolean;
};
export type WeekSegment = {module: string; minutes: number; theory: number};
export type Week = {n: number; module: string; title: string; theory: string[]; lab: string; homework?: string; deliverable: string; outcomes: string[]; checkpoint: string; hours?: number; theoryHours?: number; labHours?: number; segments?: WeekSegment[]};
/** A practical lab: also an assignment of kind "lab" in the database (matched by `code`), which is how it is submitted, reviewed and graded. */
export type Lab = {
  code: string; title: string; module: string; difficulty: 'Beginner' | 'Intermediate' | 'Advanced'; minutes: number; week: number; lessons: string[]; objective: string; scenario: string;
  prerequisites: string[]; software: {name: string; note: string}[]; datasets: string[]; steps: {title: string; detail: string}[]; expectedOutput: string; verification: string[];
  submission: {files: string[]; notes: string}; rubric: {criterion: string; weight: number; descriptor: string}[]; competencies: string[]; commonProblems: {problem: string; fix: string}[]; component: string; trainerNote?: string; kind?: 'lab' | 'assessment';
};
export type Dataset = {id: string; title: string; note: string; file: string};
export type PolicyComponent = {id: string; label: string; weight: number; items: string[]; mandatory?: boolean; trainerApproval?: boolean};
/** How a learner earns the certificate in a course with weighted assessment. Evaluated by lib/certification.ts from reviewed assignment scores (0-100). */
export type CertificationPolicy = {overallPercent: number; components: PolicyComponent[]; gates: {id: string; label: string; code: string; percent: number}[]; note: string};
/** The institute's curriculum workbook (2026/27), imported as an ACADEMIC REVIEW DRAFT: module-level syllabus, labs and portfolio project specification, and the suggested assessment framework. */
export type SyllabusModule = {id: string; seq: number; title: string; units: string[]; hours: number; theory: number; lab: number; outcome: string; labBrief: string; labId: string; evidence: string; assessment: string};
export type SyllabusLab = {id: string; module: number; title: string; brief: string; evidence: string; tools: string; rubric: string; submission: string; status: string; capstone: boolean};
export type Syllabus = {
  source: string; reviewed: string; status: string; courseCode: string; subjectArea: string; level: string; positioning: string; contentStatus: string;
  modules: SyllabusModule[]; labs: SyllabusLab[];
  framework: {weeklyLabsPct: number; knowledgePct: number; assignmentsPct: number; capstonePct: number; passing: string; capstoneOutput: string; rubricFocus: string; trainer: string; certification: string};
  reviewActions: {action: string; status: string; priority: string; responsible: string}[];
};
export type CourseMeta = {code: string; subtitle: string; level: string; category: string; guidedHours: number; theoryHours: number; practicalHours: number; delivery: string; certification: string; description: string; accessNote?: string};
export type Project = {title: string; problem: string; tasks: string[]; sampleInput: string; expectedOutput: string; rubric: {criterion: string; weight: number}[]; extension?: string};
export type CourseContent = {
  id: string; version: string; status: 'draft' | 'under_review' | 'approved'; reviewed?: string;
  oneLineOutcome: string;
  sources?: {title: string; url: string; checked: string}[];
  outcomes: {id: string; text: string}[];
  audiences: {tier: Tier; fit: string}[];
  prerequisites: string[]; tools: string[];
  modules: {id: string; title: string; objective: string; weeks: number[]; hours?: number; theory?: number; practical?: number}[];
  weeks: Week[];
  projects: Project[];
  lessons: Lesson[];
  assessmentBlueprint: {weeklyFormat: string; practical: string; rubric: {criterion: string; weight: number}[]};
  careerOutcomes: string[];
  questions: Question[];
  meta?: CourseMeta; labs?: Lab[]; datasets?: Dataset[]; certification?: CertificationPolicy; syllabus?: Syllabus;
};

const tamil = /[஀-௿]/;
const forbidden = /guarantee|100% placement|assured job|IIT|NPTEL|accredited by|AICTE approved/i;
const isStr = (x: unknown, min = 1): x is string => typeof x === 'string' && x.trim().length >= min;
const sum = (r: {weight: number}[]) => r.reduce((a, b) => a + b.weight, 0);

function bi(b: any, where: string, errs: string[], needTamil = true) {
  if (!b || !isStr(b.en)) errs.push(where + ': missing English text');
  if (!b || !isStr(b.ta) || (needTamil && !tamil.test(b.ta))) errs.push(where + ': missing Tamil text');
}

export function validateDiagram(d: any, where: string, errs: string[], needTamil = true) {
  if (!d || typeof d !== 'object') return void errs.push(where + ': diagram missing');
  bi(d.alt, where + '.alt', errs, needTamil);
  const nodes = (n: any, min: number, max: number, w: string) => {
    if (!Array.isArray(n) || n.length < min || n.length > max) return void errs.push(`${w}: needs ${min}-${max} nodes`);
    n.forEach((x: any, i: number) => bi(x, `${w}[${i}]`, errs, needTamil));
  };
  switch (d.kind) {
    case 'flow': nodes(d.nodes, 3, 8, where + '.nodes'); break;
    case 'layers': nodes(d.nodes, 2, 7, where + '.nodes'); break;
    case 'cycle': nodes(d.nodes, 3, 6, where + '.nodes'); break;
    case 'hub': bi(d.center, where + '.center', errs, needTamil); nodes(d.nodes, 3, 8, where + '.nodes'); break;
    case 'compare':
      for (const s of ['left', 'right']) { bi(d[s]?.title, `${where}.${s}.title`, errs, needTamil); nodes(d[s]?.items, 2, 6, `${where}.${s}.items`); }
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
  if (!isStr(q.skill) || q.skill.length > 60 || ![1, 2, 3].includes(q.difficulty) || !Number.isInteger(q.marks) || q.marks < 1 || q.marks > 5) errs.push(w + ': skill/difficulty/marks invalid');
  for (const lang of ['en', 'ta'] as const) {
    const t = q[lang];
    if (!t || !isStr(t.q, 8) || !isStr(t.explain, 8)) { errs.push(`${w}.${lang}: q and explain required`); continue; }
    if (t.q.length > 600 || t.explain.length > 1200 || (t.scenario && String(t.scenario).length > 800) || (t.hint && String(t.hint).length > 300)) errs.push(`${w}.${lang}: text too long (question 600, explanation 1200, scenario 800, hint 300 characters)`);
    if (lang === 'ta' && q.tier === 'school') {   // Tamil is for school students only; other levels carry a copy of the English text in this slot
      if (!tamil.test(t.q) || !tamil.test(t.explain)) errs.push(w + '.ta: Tamil text required in q and explain');
      if (t.scenario && !tamil.test(t.scenario)) errs.push(w + '.ta: scenario must be Tamil');
      if (t.hint && !tamil.test(t.hint)) errs.push(w + '.ta: hint must be Tamil');
    }
  }
  const [e, t] = [q.en, q.ta];
  if (!!e?.scenario !== !!t?.scenario) errs.push(w + ': scenario must exist in both languages or neither');
  if (q.type === 'mcq' || q.type === 'multi') {
    const ok = Array.isArray(e?.options) && Array.isArray(t?.options) && e.options.length >= 3 && e.options.length <= 5 && e.options.length === t.options.length && e.options.every((x: unknown) => isStr(x)) && t.options.every((x: unknown) => isStr(x));
    if (!ok) return void errs.push(w + ': 3-5 options required, same count in en and ta');
    if (new Set(e.options).size !== e.options.length) errs.push(w + ': duplicate options');
    if (q.type === 'mcq' && !(Number.isInteger(q.answer) && q.answer >= 0 && q.answer < e.options.length)) errs.push(w + ': mcq answer index invalid');
    if (q.type === 'multi' && !(Array.isArray(q.answer) && q.answer.length >= 2 && q.answer.length < e.options.length && new Set(q.answer).size === q.answer.length && q.answer.every((a: any) => Number.isInteger(a) && a >= 0 && a < e.options.length))) errs.push(w + ': multi answer must list 2+ valid indexes, not all options');
  } else if (q.type === 'sequence') {
    if (!(Array.isArray(e?.items) && Array.isArray(t?.items) && e.items.length >= 3 && e.items.length <= 6 && e.items.length === t.items.length && e.items.every((x: unknown) => isStr(x)) && t.items.every((x: unknown) => isStr(x)))) errs.push(w + ': sequence needs 3-6 items in en and ta (listed in correct order)');
  } else if (q.type === 'match') {
    const okp = (p: any) => Array.isArray(p) && p.length >= 3 && p.length <= 5 && p.every((x: any) => isStr(x?.l) && isStr(x?.r));
    if (!(okp(e?.pairs) && okp(t?.pairs) && e.pairs.length === t.pairs.length)) errs.push(w + ': match needs 3-5 pairs in en and ta');
    else if (new Set(e.pairs.map((p: any) => p.r)).size !== e.pairs.length) errs.push(w + ': match right-hand items must be unique');
  }
  if (q.scope !== undefined && q.scope !== 'course') errs.push(w + ": scope can only be 'course'");
  if (q.diagram) validateDiagram(q.diagram, w + '.diagram', errs, q.tier === 'school');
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
    if (!isStr(w?.title) || !Array.isArray(w?.theory) || w.theory.length < 2 || !w.theory.every((x: unknown) => isStr(x)) || !isStr(w?.lab, 15) || (w?.homework !== undefined && !isStr(w.homework, 10)) || !isStr(w?.deliverable, 10) || !isStr(w?.checkpoint, 10)) errs.push(`week ${i + 1}: title, 2+ theory topics, lab, homework, deliverable, checkpoint required`);
    if (!Array.isArray(w?.outcomes) || !w.outcomes.length || !w.outcomes.every((o: string) => outcomeIds.has(o))) errs.push(`week ${i + 1}: outcomes must reference declared outcome ids`);
  });
  const mods: any[] = Array.isArray(c.modules) ? c.modules : [];
  if (mods.length < Math.min(2, expect.weeks) || mods.length > 16) errs.push('modules: 2-16 required (1 is allowed for a 1-week course)');
  const covered: number[] = [], segmented = weeks.some(w => Array.isArray(w?.segments));
  for (const m of mods) {
    if (!/^M\d+$/.test(m?.id) || !isStr(m?.title) || !isStr(m?.objective, 15) || !Array.isArray(m?.weeks) || !m.weeks.length) { errs.push('module ' + m?.id + ': id, title, objective, weeks required'); continue; }
    covered.push(...m.weeks);
  }
  if (!segmented) {
    if (new Set(covered).size !== covered.length || covered.length !== expect.weeks || !weeks.every(w => covered.includes(w?.n))) errs.push('modules must cover every week exactly once');
    for (const w of weeks) { const m = mods.find(m => m.weeks?.includes(w.n)); if (m && w.module !== m.id) errs.push(`week ${w.n}: module must be ${m.id}`); }
  } else {
    // Weeks that move from one module to the next declare `segments`. Modules then list every week they touch; each week's own module is the one with most minutes.
    if (!weeks.every(w => covered.includes(w?.n))) errs.push('every week must belong to at least one module');
    for (const w of weeks) {
      const segs: any[] = Array.isArray(w.segments) ? w.segments : [];
      if (!segs.length || !segs.every(x => mods.some(m => m.id === x?.module) && Number.isInteger(x.minutes) && x.minutes > 0 && Number.isInteger(x.theory) && x.theory >= 0 && x.theory <= x.minutes)) { errs.push(`week ${w.n}: segments must be [{module, minutes, theory}]`); continue; }
      const top = [...segs].sort((a, b) => b.minutes - a.minutes)[0].module; if (w.module !== top) errs.push(`week ${w.n}: module must be ${top} (the module with most minutes)`);
      if (typeof w.hours === 'number' && Math.abs(w.hours * 60 - segs.reduce((a, x) => a + x.minutes, 0)) > 1.5) errs.push(`week ${w.n}: hours do not match the segments`);
      for (const x of segs) if (!mods.find(m => m.id === x.module)?.weeks?.includes(w.n)) errs.push(`module ${x.module} must list week ${w.n}`);
    }
    for (const m of mods) {
      if (m.hours === undefined) continue;
      const split = m.theory !== undefined && m.practical !== undefined;
      if (!Number.isFinite(m.hours) || (split && Math.abs(m.theory + m.practical - m.hours) > 0.02)) errs.push(`module ${m.id}: theory + practical must equal hours`);
      const own = weeks.flatMap(w => (w.segments || []).filter((x: any) => x.module === m.id));
      if (Math.abs(own.reduce((a: number, x: any) => a + x.minutes, 0) - m.hours * 60) > 1.5) errs.push(`module ${m.id}: weekly segments must add up to ${m.hours} hours`);
      if (split && Math.abs(own.reduce((a: number, x: any) => a + x.theory, 0) - m.theory * 60) > 2 + own.length) errs.push(`module ${m.id}: weekly theory minutes must add up to ${m.theory} hours`);
    }
  }
  const used = new Set(weeks.flatMap(w => w.outcomes || []));
  for (const id of outcomeIds) if (!used.has(id)) errs.push('outcome ' + id + ' is not taught in any week');

  // Projects.
  if (!Array.isArray(c.projects) || c.projects.length < 1) errs.push('at least one project required');
  else c.projects.forEach((p: any, i: number) => {
    if (!isStr(p?.title) || !isStr(p?.problem, 40) || !Array.isArray(p?.tasks) || p.tasks.length < 3 || !isStr(p?.sampleInput) || !isStr(p?.expectedOutput) || (p?.extension !== undefined && !isStr(p.extension))) errs.push(`project ${i + 1}: title, problem, 3+ tasks, sampleInput, expectedOutput, extension required`);
    if (!Array.isArray(p?.rubric) || p.rubric.length < 3 || sum(p.rubric) !== 100) errs.push(`project ${i + 1}: rubric needs 3+ criteria with weights summing to 100`);
  });

  // Lessons. Sample lessons need a diagram; full lessons (with an id) are validated more strictly and reconciled with the plan below.
  const lessons: any[] = Array.isArray(c.lessons) ? c.lessons : [];
  if (lessons.length < 2) errs.push('at least two sample lessons required');
  const lessonIds = new Set<string>();
  lessons.forEach((l, i) => {
    const w = 'lesson ' + (l?.id || i + 1), full = l?.id !== undefined;
    if (!Number.isInteger(l?.week) || l.week < 1 || l.week > expect.weeks || !isStr(l?.title) || !isStr(l?.explain, 80) || !Array.isArray(l?.steps) || l.steps.length < 3 || !isStr(l?.realWorld, 30) || !isStr(l?.worked?.problem, 10) || !isStr(l?.worked?.solution, 10) || !Array.isArray(l?.mistakes) || l.mistakes.length < 2 || !Array.isArray(l?.practice) || l.practice.length < 2) errs.push(`${w}: week, title, explain (80+ characters), 3+ steps, realWorld, worked problem and solution, 2+ mistakes and 2+ practice exercises are required`);
    if (l?.diagram !== undefined || !full) validateDiagram(l?.diagram, w + '.diagram', errs);
    if (full) {
      if (!/^M\d+-L\d{2}$/.test(l.id) || lessonIds.has(l.id)) errs.push(`${w}: lesson ids look like M3-L04 and must be unique`);
      lessonIds.add(l.id);
      if (!mods.some(m => m.id === l.module) || l.id.split('-')[0] !== l.module) errs.push(`${w}: module must match the id`);
      if (!['theory', 'lab'].includes(l.kind) || !Number.isInteger(l.minutes) || l.minutes < 15 || l.minutes > 240) errs.push(`${w}: kind (theory/lab) and guided minutes (15-240) required`);
      if (!isStr(l.description, 20) || !Array.isArray(l.objectives) || l.objectives.length < 2 || !Array.isArray(l.topics) || !l.topics.length || !Array.isArray(l.examples) || !l.examples.length || !Array.isArray(l.troubleshooting) || !l.troubleshooting.length || !Array.isArray(l.takeaways) || l.takeaways.length < 2 || !Array.isArray(l.selfCheck) || l.selfCheck.length < 2 || !isStr(l.completion, 20)) errs.push(`${w}: description, objectives, topics, examples, troubleshooting, takeaways, selfCheck and completion criteria are required`);
      for (const e of Array.isArray(l.examples) ? l.examples : []) if (!['sql', 'dax', 'm', 'excel', 'text'].includes(e?.lang) || !isStr(e?.title) || !isStr(e?.code)) errs.push(`${w}: every example needs lang, title and code`);
    }
    if (l?.resources !== undefined) {
      if (!Array.isArray(l.resources) || l.resources.length > 10) errs.push(w + ': resources must be a list of at most 10');
      else l.resources.forEach((r: any, j: number) => {
        const rw = `${w}.resources[${j}]`;
        if (!['link', 'video', 'file'].includes(r?.type) || !isStr(r?.title, 3)) return void errs.push(rw + ': type and a title of at least 3 characters are required');
        if (r.type !== 'file' && !/^https:\/\/[^\s<>"']+$/i.test(String(r.url || ''))) errs.push(rw + ': a link must be a full https:// address');
        if (r.type === 'video' && !isStr(r.transcript, 40)) errs.push(rw + ': a video needs a transcript (at least 40 characters) so every learner can follow it');
        if (r.type === 'file' && !isStr(r.fileId)) errs.push(rw + ': a file resource needs an uploaded file');
      });
    }
  });
  const full = lessons.filter(l => l?.id !== undefined);
  if (full.length) {
    for (const m of mods) {
      if (m.hours === undefined) continue;
      const own = full.filter(l => l.module === m.id);
      if (!own.length) continue;
      if (Math.abs(own.reduce((a, l) => a + (l.minutes || 0), 0) - m.hours * 60) > 1.5) errs.push(`module ${m.id}: lesson minutes must add up to ${m.hours} hours`);
      if (m.theory !== undefined && Math.abs(own.filter(l => l.kind === 'theory').reduce((a, l) => a + (l.minutes || 0), 0) - m.theory * 60) > 1.5) errs.push(`module ${m.id}: theory lessons must add up to ${m.theory} hours`);
    }
    for (const wk of weeks) if (typeof wk.hours === 'number' && full.some(l => l.week === wk.n) && Math.abs(full.filter(l => l.week === wk.n).reduce((a, l) => a + (l.minutes || 0), 0) - wk.hours * 60) > 1.5) errs.push(`week ${wk.n}: lesson minutes must add up to ${wk.hours} hours`);
    for (const l of full) { const m = mods.find(x => x.id === l.module); if (m && !m.weeks.includes(l.week)) errs.push(`lesson ${l.id}: week ${l.week} is outside module ${m.id}`); }
  }

  // Course facts, datasets, labs and the certification policy (all optional; present for the weighted-assessment courses).
  const meta = c.meta;
  if (meta !== undefined) {
    if (!isStr(meta.code, 4) || !isStr(meta.subtitle, 5) || !isStr(meta.level, 3) || !isStr(meta.category, 3) || !isStr(meta.delivery, 5) || !isStr(meta.certification, 10) || !isStr(meta.description, 40)) errs.push('meta: code, subtitle, level, category, delivery, certification and description are required');
    const hours = mods.filter(m => m.hours !== undefined).reduce((a, m) => a + m.hours, 0);
    if (hours && (Math.abs(meta.guidedHours - hours) > 0.05 || Math.abs(meta.theoryHours + meta.practicalHours - meta.guidedHours) > 0.05 || Math.abs(mods.reduce((a, m) => a + (m.theory || 0), 0) - meta.theoryHours) > 0.05 || Math.abs(mods.reduce((a, m) => a + (m.practical || 0), 0) - meta.practicalHours) > 0.05)) errs.push('meta: guided, theory and practical hours must equal the module totals');
  }
  const datasets: any[] = Array.isArray(c.datasets) ? c.datasets : [], dsIds = new Set(datasets.map(d => d?.id));
  datasets.forEach(d => { if (!/^DS-\d{2}$/.test(d?.id) || !isStr(d?.title, 8) || !isStr(d?.note, 10) || !isStr(d?.file, 4)) errs.push('dataset ' + d?.id + ': id (DS-01), title, note and file required'); });
  const labs: any[] = Array.isArray(c.labs) ? c.labs : [], labCodes = new Set<string>();
  for (const l of labs) {
    const w = 'lab ' + l?.code;
    if (!/^DA-[A-Z0-9]+$/.test(l?.code ?? '') && !/^[A-Z]{2,5}-[A-Z0-9]+$/.test(l?.code ?? '')) { errs.push(w + ': code like DA-L01 required'); continue; }
    if (labCodes.has(l.code)) errs.push(w + ': duplicate code'); labCodes.add(l.code);
    if (!isStr(l.title, 8) || !isStr(l.objective, 40) || !isStr(l.scenario, 60) || !['Beginner', 'Intermediate', 'Advanced'].includes(l.difficulty) || !Number.isInteger(l.minutes) || l.minutes < 15 || !Number.isInteger(l.week) || l.week < 1 || l.week > expect.weeks) errs.push(w + ': title, objective, scenario, difficulty, minutes and week are required');
    if (!mods.some(m => m.id === l.module)) errs.push(w + ': unknown module');
    for (const id of l.lessons || []) if (lessonIds.size && !lessonIds.has(id)) errs.push(`${w}: unknown lesson ${id}`);
    for (const d of l.datasets || []) if (!dsIds.has(d)) errs.push(`${w}: unknown dataset ${d}`);
    if (!Array.isArray(l.steps) || l.steps.length < 6 || !Array.isArray(l.verification) || l.verification.length < 4 || !Array.isArray(l.rubric) || sum(l.rubric) !== 100 || !isStr(l.expectedOutput, 40) || !Array.isArray(l.competencies) || l.competencies.length < 3 || !isStr(l.submission?.notes, 10) || !Array.isArray(l.submission?.files) || !l.submission.files.length) errs.push(w + ': 6+ steps, 4+ verification checks, a rubric that sums to 100, expected output, 3+ competencies and submission requirements are required');
  }
  const pol = c.certification;
  if (pol !== undefined) {
    if (!Number.isInteger(pol.overallPercent) || pol.overallPercent < 1 || pol.overallPercent > 100 || !isStr(pol.note, 20)) errs.push('certification: overallPercent (1-100) and a note are required');
    const comps: any[] = Array.isArray(pol.components) ? pol.components : [];
    if (!comps.length || comps.reduce((a, x) => a + x.weight, 0) !== 100) errs.push('certification: component weights must sum to 100');
    const claimed = new Set<string>();
    for (const x of comps) {
      if (!isStr(x?.id, 2) || !isStr(x?.label, 5) || !Number.isInteger(x.weight) || x.weight < 1 || !Array.isArray(x.items) || !x.items.length) { errs.push('certification component ' + x?.id + ': id, label, weight and items required'); continue; }
      for (const code of x.items) { if (!labCodes.has(code)) errs.push(`certification component ${x.id}: unknown item ${code}`); if (claimed.has(code)) errs.push(`certification: ${code} counts towards two components`); claimed.add(code); const lab = labs.find(l => l.code === code); if (lab && lab.component !== x.id) errs.push(`certification: ${code} is tagged ${lab.component || 'unweighted'}, not ${x.id}`); }
    }
    for (const g of Array.isArray(pol.gates) ? pol.gates : []) if (!isStr(g?.id, 2) || !isStr(g?.label, 5) || !labCodes.has(g?.code) || !Number.isInteger(g.percent) || g.percent < 1 || g.percent > 100) errs.push('certification gate ' + g?.id + ': id, label, a known code and a percent are required');
    for (const l of labs) if (l.component && !comps.some(x => x.id === l.component)) errs.push(`lab ${l.code}: component ${l.component} is not in the certification policy`);
  }

  // Imported syllabus (optional): every module of the course has a syllabus entry, hours reconcile, labs and the framework are present.
  const sy = c.syllabus;
  if (sy !== undefined) {
    if (!isStr(sy.source, 5) || !isStr(sy.reviewed, 4) || !isStr(sy.status, 5) || !isStr(sy.courseCode, 3)) errs.push('syllabus: source, reviewed, status and courseCode are required');
    const sm: any[] = Array.isArray(sy.modules) ? sy.modules : [];
    if (sm.length !== mods.length) errs.push('syllabus: one syllabus module per module is required');
    sm.forEach((m, i) => { if (!isStr(m?.title) || !Array.isArray(m?.units) || !m.units.length || !Number.isFinite(m?.hours) || m.hours <= 0 || !isStr(m?.outcome, 10) || !isStr(m?.labBrief, 10) || !isStr(m?.evidence, 5) || !isStr(m?.assessment, 5) || m?.seq !== i + 1) errs.push(`syllabus module ${i + 1}: seq, title, units, hours, outcome, labBrief, evidence and assessment are required`); else if (mods[i] && Math.abs(mods[i].hours - m.hours) > 0.01) errs.push(`syllabus module ${i + 1}: hours differ from the module`); });
    const sl: any[] = Array.isArray(sy.labs) ? sy.labs : [];
    if (!sl.length || !sl.every(l => isStr(l?.id, 3) && isStr(l?.title) && isStr(l?.brief, 10) && isStr(l?.evidence, 5) && isStr(l?.rubric, 5))) errs.push('syllabus: labs need id, title, brief, evidence and rubric');
    const f = sy.framework; if (!f || ![f.weeklyLabsPct, f.knowledgePct, f.assignmentsPct, f.capstonePct].every(Number.isFinite) || Math.abs(f.weeklyLabsPct + f.knowledgePct + f.assignmentsPct + f.capstonePct - 100) > 0.01 || !isStr(f.passing, 5)) errs.push('syllabus: framework percentages must add up to 100 with a passing rule');
  }

  // Assessment blueprint, careers.
  const b = c.assessmentBlueprint;
  if (!b || !isStr(b.weeklyFormat, 40) || !isStr(b.practical, 30) || !Array.isArray(b.rubric) || b.rubric.length < 3 || sum(b.rubric) !== 100) errs.push('assessmentBlueprint: weeklyFormat, practical and a 100-point rubric required');
  if (!Array.isArray(c.careerOutcomes) || c.careerOutcomes.length < 2) errs.push('careerOutcomes: 2+ required');

  // Question bank: every tier, several types, diagrams, unique ids.
  const qs: any[] = Array.isArray(c.questions) ? c.questions : [];
  if (qs.length < 12) errs.push('questions: at least 12 required');
  if (new Set(qs.map(q => q?.id)).size !== qs.length) errs.push('question ids must be unique');
  for (const t of tiers) if (c.audiences?.some((a: any) => a?.tier === t.id) && qs.filter(q => q?.tier === t.id).length < 4) errs.push(`questions: need 4+ for tier ${t.id}`);
  if (new Set(qs.map(q => q?.type)).size < 3) errs.push('questions: use at least 3 different question types');
  if (qs.filter(q => q?.diagram).length < 3) errs.push('questions: at least 3 should include a diagram');
  qs.forEach(q => validateQuestion(q, expect.weeks, errs));
  // An outcome tag must name one of this course's own outcomes.
  const tagIds = new Set((c.outcomes ?? []).map((o: any) => o?.id));
  qs.forEach((q: any) => { if (q?.outcome !== undefined && !tagIds.has(q.outcome)) errs.push(`question ${q?.id}: outcome ${q.outcome} is not an outcome of this course`); });

  // A disclaimer such as "no job guarantee" or "does not guarantee placement" is allowed; a claim is not.
  const claims = JSON.stringify(c).replace(/\b(?:no|not|never|without|cannot|can't|does not|do not|doesn't)\b[^.;,"]{0,48}?guarantee[sd]?/gi, '');
  if (forbidden.test(claims)) errs.push('content contains a prohibited claim (guarantee/accreditation/affiliation)');
  return errs;
}

/** Tamil question text is for school students only. Before course content goes to a browser, college and professional questions lose their Tamil. */
export const tamilForSchoolOnly = (c: CourseContent): CourseContent => ({...c, questions: c.questions.map(q => (q.tier === 'school' ? q : ({...q, ta: undefined, diagram: q.diagram ? diagramEnglishOnly(q.diagram) : q.diagram} as unknown as typeof q)))});

/** Tamil is for school students only. For any other level the Tamil slot repeats the English text, so every quiz keeps its shape while nothing in Tamil is stored or shown. */
export const mirrorEnglishForNonSchool = <T extends {tier: string; en: any; ta: any; diagram?: any}>(q: T): T => (q.tier === 'school' ? q : {...q, ta: JSON.parse(JSON.stringify(q.en)), ...(q.diagram ? {diagram: diagramEnglishOnly(q.diagram)} : {})});

/** Replaces the Tamil of every bilingual label in a diagram with its English text (used for any level other than school). */
export const diagramEnglishOnly = (d: any): any => (Array.isArray(d) ? d.map(diagramEnglishOnly) : d && typeof d === 'object' ? ('en' in d && 'ta' in d && typeof d.en === 'string' ? {...d, ta: d.en} : Object.fromEntries(Object.entries(d).map(([k, v]) => [k, diagramEnglishOnly(v)]))) : d);
