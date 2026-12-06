// Shared helpers of the 2026 curriculum authoring pipeline: the brief given to an author, and the quality gate every authored overlay must pass.
// An OVERLAY (content/curriculum-2026/<id>.json) holds only wording. The structure (weeks, hours, modules, segments, outcome ids, lab ids, lessons,
// questions) always comes from the course file, so an overlay can never change hours, weeks or what a certificate depends on.
import {readFileSync, existsSync} from 'node:fs';
import {loadLib} from '../../tests/load-ts.mjs';

export const PROTECTED = ['computer-basics', 'tally-prime-gst', 'business-accounting', 'data-analytics-power-bi'];
export const CHECKED = '2026-10-14';
export const lib = await loadLib(['course-content', 'catalogue']);
export const CC = await lib('course-content'), CAT = await lib('catalogue');
export const courseFile = id => `content/courses/${id}.json`, overlayFile = id => `content/curriculum-2026/${id}.json`, briefFile = id => `content/curriculum-2026/briefs/${id}.json`;
export const readJson = f => JSON.parse(readFileSync(f, 'utf8'));
export const allIds = () => CAT.catalogue.map(c => c.id).filter(id => !PROTECTED.includes(id) && existsSync(courseFile(id)));

/** Everything an author needs to know about one course, and nothing they may change. */
export function buildBrief(id) {
  const c = readJson(courseFile(id)), cat = CAT.catalogue.find(x => x.id === id), sy = c.syllabus;
  const skillsByWeek = {}; for (const q of c.questions) (skillsByWeek[q.week] ??= new Set()).add(q.skill);
  const siblings = CAT.catalogue.filter(x => x.id !== id && x.subject === cat.subject).map(x => `${x.title} (${x.level}, ${x.weeks} weeks, ${x.hours} h)`);
  return {
    id, code: sy.courseCode, title: cat.title, level: cat.level, subjectArea: sy.subjectArea, weeks: c.weeks.length, hours: cat.hours, audiences: c.audiences, framework: sy.framework,
    currentTools: c.tools, currentPrerequisites: c.prerequisites, currentOneLineOutcome: c.oneLineOutcome,
    modules: sy.modules.map(m => ({id: 'M' + m.seq, seq: m.seq, title: m.title, hours: m.hours, theoryHours: m.theory, labHours: m.lab, workbookUnits: m.units})),
    weekSkeleton: c.weeks.map(w => ({n: w.n, hours: w.hours, theoryHours: w.theoryHours, labHours: w.labHours, primaryModule: w.module, segments: w.segments, questionSkillsAlreadyInBank: [...(skillsByWeek[w.n] || [])]})),
    outcomeIds: c.outcomes.map(o => o.id), labs: sy.labs.map(l => ({id: l.id, module: l.module, capstone: l.capstone, workbookTitle: l.title})),
    existingLessonsToStayConsistentWith: c.lessons.map(l => ({week: l.week, title: l.title})), relatedCoursesInThisSubjectArea: siblings,
    workbookCapstoneOutput: sy.framework.capstoneOutput, reviewActionsFromInstitute: sy.reviewActions.map(r => r.action),
  };
}

const TEMPLATED = [/demonstrate and independently apply/i, /weekly deliverable:/i, /supervised m\d/i, /validate results/i, /explain and demonstrate:/i, /using a fictional, permitted case/i, /artefact with a reproducible result/i, /trainer feedback and checkpoint$/i, /integrated assessed capstone/i, /^plan, build, demonstrate and critically review/i, /\bTBD\b|lorem|placeholder|to be decided/i];
const CLAIMS = /guarantee|100% placement|assured (job|placement)|job assurance|accredited by|AICTE|UGC approved|NSDC|government (certified|approved)|microsoft (certified|certification awarded)|certified by (microsoft|google|aws|oracle|cisco)|official(ly)? (microsoft|google|aws|oracle|cisco) (partner|certificate)/i;
const len = (s, lo, hi) => typeof s === 'string' && s.trim().length >= lo && s.trim().length <= hi;
const dupRatio = arr => { const n = arr.map(s => s.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()); return 1 - new Set(n).size / n.length; };

/** Returns a list of problems; an empty list means the overlay passes. */
export function lintOverlay(o, brief) {
  const e = [], add = m => e.push(m);
  if (o?.id !== brief.id) add(`id must be "${brief.id}"`);
  if (!len(o.oneLineOutcome, 40, 190)) add('oneLineOutcome: 40-190 characters');
  if (!Array.isArray(o.prerequisites) || !o.prerequisites.length || !o.prerequisites.every(x => len(x, 10, 220))) add('prerequisites: 1+ sentences of 10-220 characters');
  if (!Array.isArray(o.tools) || o.tools.length < 3 || o.tools.length > 9 || !o.tools.every(x => len(x, 6, 200))) add('tools: 3-9 entries of 6-200 characters');
  if (!Array.isArray(o.careerOutcomes) || o.careerOutcomes.length < 3 || o.careerOutcomes.length > 5 || !o.careerOutcomes.every(x => len(x, 30, 260))) add('careerOutcomes: 3-5 entries of 30-260 characters');
  const ids = brief.outcomeIds;
  if (!Array.isArray(o.outcomes) || o.outcomes.length !== ids.length || !o.outcomes.every((x, i) => x.id === ids[i] && len(x.text, 25, 200))) add(`outcomes: exactly ${ids.length} entries with ids ${ids.join(',')} and text of 25-200 characters`);
  // modules
  if (!Array.isArray(o.modules) || o.modules.length !== brief.modules.length) add(`modules: exactly ${brief.modules.length} entries`);
  else o.modules.forEach((m, i) => {
    const b = brief.modules[i], w = 'module ' + b.id;
    if (m.id !== b.id) add(`${w}: id must be ${b.id}`);
    if (!len(m.objective, 50, 240)) add(`${w}: objective 50-240 characters`);
    if (!Array.isArray(m.units) || m.units.length < 4 || m.units.length > 9 || !m.units.every((u, k) => len(u, 14, 150) && u.startsWith(`Unit ${b.seq}.${k + 1}: `))) add(`${w}: 4-9 units, each "Unit ${b.seq}.<n>: <specific topic>" of 14-150 characters, numbered in order`);
    if (!len(m.labBrief, 80, 380)) add(`${w}: labBrief 80-380 characters`);
    if (!len(m.evidence, 50, 260)) add(`${w}: evidence 50-260 characters`);
    if (!len(m.assessment, 50, 260)) add(`${w}: assessment 50-260 characters`);
  });
  // weeks
  if (!Array.isArray(o.weeks) || o.weeks.length !== brief.weeks) add(`weeks: exactly ${brief.weeks} entries numbered 1..${brief.weeks}`);
  else {
    o.weeks.forEach((w, i) => {
      const t = 'week ' + (i + 1);
      if (w.n !== i + 1) add(`${t}: n must be ${i + 1}`);
      if (!len(w.title, 12, 90)) add(`${t}: title 12-90 characters`);
      if (!Array.isArray(w.theory) || w.theory.length < 3 || w.theory.length > 6 || !w.theory.every(x => len(x, 18, 150))) add(`${t}: theory needs 3-6 specific topics of 18-150 characters`);
      if (!len(w.lab, 60, 300)) add(`${t}: lab 60-300 characters`);
      if (!len(w.deliverable, 35, 220)) add(`${t}: deliverable 35-220 characters`);
      if (!len(w.checkpoint, 35, 220)) add(`${t}: checkpoint 35-220 characters`);
      if (w.homework !== undefined && !len(w.homework, 25, 220)) add(`${t}: homework 25-220 characters`);
    });
    for (const k of ['title', 'deliverable', 'lab', 'checkpoint']) { const r = dupRatio(o.weeks.map(w => w[k] || '')); if (r > 0.05) add(`weeks: ${k} text repeats across weeks (${Math.round(r * 100)}% duplicates); every week must be specific to its own content`); }
    // Practice questions already in the bank are tagged to a week: that week's plan must visibly cover each such skill (as a recap if it was first taught earlier).
    const STOP = new Set(['the', 'and', 'with', 'from', 'that', 'this', 'your', 'into', 'what', 'when', 'right', 'choose', 'order', 'steps', 'step', 'spot', 'match', 'use', 'using', 'read', 'reading', 'make', 'check', 'identify', 'understand', 'apply', 'write', 'safe', 'safely']);
    const toks = t => (t.toLowerCase().match(/[a-z0-9+#]{3,}/g) || []).filter(x => !STOP.has(x));
    brief.weekSkeleton.forEach((b, i) => { const w = o.weeks[i]; if (!w) return; const text = [w.title, ...(w.theory || []), w.lab, w.checkpoint, w.homework || ''].join(' ').toLowerCase();
      for (const sk of b.questionSkillsAlreadyInBank) { const t = toks(sk); if (t.length && !t.some(x => text.includes(x.length > 5 ? x.slice(0, x.length - 1) : x))) add(`week ${b.n}: practice questions in the bank test the skill "${sk}" but the week's plan never mentions it; add it (a short recap line is fine if it was taught earlier)`); } });
    const topics = o.weeks.flatMap(w => w.theory || []); if (dupRatio(topics) > 0.12) add('weeks: theory topics repeat too often across weeks');
  }
  // labs and project
  const labIds = brief.labs.map(l => l.id);
  if (!Array.isArray(o.labs) || o.labs.length !== labIds.length || !o.labs.every((l, i) => l.id === labIds[i] && len(l.title, 8, 110) && len(l.brief, 80, 380) && len(l.evidence, 40, 260) && len(l.tools, 10, 260) && /\d+%/.test(l.rubric || '') && len(l.rubric, 40, 300))) add(`labs: exactly ${labIds.length} entries with ids ${labIds.join(', ')}; each with title, brief, evidence, tools and a rubric that states percentages`);
  const p = o.project;
  if (!p || !len(p.title, 10, 110) || !len(p.problem, 90, 460) || !Array.isArray(p.tasks) || p.tasks.length < 4 || p.tasks.length > 7 || !p.tasks.every(x => len(x, 20, 200)) || !len(p.sampleInput, 30, 360) || !len(p.expectedOutput, 40, 360) || (p.extension !== undefined && !len(p.extension, 20, 300))) add('project: title, problem (90-460), 4-7 tasks, sampleInput, expectedOutput required');
  if (!p || !Array.isArray(p.rubric) || p.rubric.length < 4 || p.rubric.length > 6 || p.rubric.reduce((a, r) => a + r.weight, 0) !== 100 || !p.rubric.every(r => len(r.criterion, 8, 90) && Number.isInteger(r.weight) && r.weight >= 5)) add('project.rubric: 4-6 criteria, whole-number weights of at least 5 that add up to 100');
  // sources and notes
  if (!Array.isArray(o.sources) || o.sources.length < 2 || o.sources.length > 8 || !o.sources.every(s => len(s.title, 6, 140) && /^https:\/\/[^\s<>"']+$/.test(s.url || '') && s.checked === CHECKED)) add(`sources: 2-8 official references with title, https url and checked "${CHECKED}" (only pages you actually opened)`);
  if (!Array.isArray(o.reviewNotes) || o.reviewNotes.length < 1 || !o.reviewNotes.every(x => len(x, 20, 300))) add('reviewNotes: 1+ notes for the academic team (what to validate before publishing)');
  // global text rules
  const all = []; const walk = (v, path) => { if (typeof v === 'string') all.push([path, v]); else if (Array.isArray(v)) v.forEach((x, i) => walk(x, path + '[' + i + ']')); else if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) walk(x, path + '.' + k); };
  walk({...o, sources: undefined}, 'overlay');
  for (const [path, s] of all) {
    if (TEMPLATED.some(r => r.test(s))) add(`${path}: generic template wording ("${s.slice(0, 60)}...")`);
    if (CLAIMS.test(s)) add(`${path}: a prohibited claim (guarantee, accreditation or external certification promise)`);
    if (/[஀-௿]/.test(s)) add(`${path}: Tamil text is only for school-level questions`);
  }
  return e;
}

/** Merges an overlay into the course. Structure, hours, ids and lessons are untouched; only wording changes. */
export function merge(course, o) {
  const c = structuredClone(course);
  c.version = '0.3-curriculum-2026'; c.reviewed = undefined; delete c.reviewed;
  c.oneLineOutcome = o.oneLineOutcome; c.prerequisites = o.prerequisites; c.tools = o.tools; c.careerOutcomes = o.careerOutcomes; c.sources = o.sources;
  c.outcomes = c.outcomes.map((x, i) => ({id: x.id, text: o.outcomes[i].text}));
  c.modules = c.modules.map((m, i) => ({...m, objective: o.modules[i].objective}));
  c.weeks = c.weeks.map((w, i) => { const x = o.weeks[i]; const n = {...w, title: x.title, theory: x.theory, lab: x.lab, deliverable: x.deliverable, checkpoint: x.checkpoint}; if (x.homework) n.homework = x.homework; else delete n.homework; return n; });
  c.projects = [{...c.projects[0], ...o.project}, ...c.projects.slice(1)];
  c.syllabus = {...c.syllabus, modules: c.syllabus.modules.map((m, i) => ({...m, outcome: o.outcomes[i]?.text ?? m.outcome, units: o.modules[i].units, labBrief: o.modules[i].labBrief, evidence: o.modules[i].evidence, assessment: o.modules[i].assessment})),
    labs: c.syllabus.labs.map((l, i) => ({...l, title: o.labs[i].title, brief: o.labs[i].brief, evidence: o.labs[i].evidence, tools: o.labs[i].tools, rubric: o.labs[i].rubric})), reviewActions: [...c.syllabus.reviewActions.filter(r => !o.reviewNotes.includes(r.action)), ...o.reviewNotes.map(n => ({action: n, status: 'Academic review pending', priority: 'Medium', responsible: 'Trainer/Academic Lead'}))]};
  return c;
}
