/**
 * Editing the WORDING of a course's curriculum safely: syllabus units, weekly plan, labs and portfolio project.
 * The structure (week count, hours, module order, ids, lessons, practice questions) always stays as it is in the draft; only text changes.
 * Used by the content studio (upload, spreadsheet files and the form) and by the authoring scripts in scripts/curriculum.
 * Problems come in two kinds: errors (the file does not fit the course, so it cannot be applied) and warnings (quality advice; a draft may be unfinished).
 */
import {parseCsv} from './question-import';

export type Overlay = any;
export type Brief = {id: string; weeks: number; outcomeIds: string[]; modules: {id: string; seq: number; title: string}[]; labs: {id: string}[]; weekSkeleton: {n: number; questionSkillsAlreadyInBank: string[]}[]};

const len = (s: unknown, lo: number, hi: number) => typeof s === 'string' && s.trim().length >= lo && s.trim().length <= hi;
const TEMPLATED = [/demonstrate and independently apply/i, /weekly deliverable:/i, /supervised m\d/i, /validate results/i, /explain and demonstrate:/i, /using a fictional, permitted case/i, /artefact with a reproducible result/i, /trainer feedback and checkpoint$/i, /integrated assessed (capstone|portfolio project)/i, /^plan, build, demonstrate and critically review/i, /\bTBD\b|lorem|placeholder|to be decided/i];
const CLAIMS = /guarantee|100% placement|assured (job|placement)|job assurance|accredited by|AICTE|UGC approved|NSDC|government (certified|approved)|microsoft (certified|certification awarded)|certified by (microsoft|google|aws|oracle|cisco)|official(ly)? (microsoft|google|aws|oracle|cisco) (partner|certificate)/i;
const dupRatio = (arr: string[]) => { const n = arr.map(s => s.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()); return 1 - new Set(n).size / n.length; };

/** The facts an overlay must fit, taken from the course content itself. Needs a course that carries the imported syllabus (one outcome and one lab per module, plus a portfolio-project lab). */
export function briefFromCourse(c: any): Brief | null {
  const sy = c?.syllabus; if (!sy?.modules?.length || !Array.isArray(c.weeks) || !Array.isArray(c.outcomes)) return null;
  const skills: Record<number, Set<string>> = {}; for (const q of c.questions ?? []) (skills[q.week] ??= new Set()).add(q.skill);
  return {id: c.id, weeks: c.weeks.length, outcomeIds: c.outcomes.map((o: any) => o.id), modules: sy.modules.map((m: any) => ({id: 'M' + m.seq, seq: m.seq, title: m.title})), labs: (sy.labs ?? []).map((l: any) => ({id: l.id})),
    weekSkeleton: c.weeks.map((w: any) => ({n: w.n, questionSkillsAlreadyInBank: [...(skills[w.n] ?? [])]}))};
}

/** The wording of a course as an overlay (the format authors and the studio exchange). */
export function overlayFromCourse(c: any): Overlay {
  const sy = c.syllabus, pr = c.projects?.[0] ?? {};
  return {id: c.id, oneLineOutcome: c.oneLineOutcome, prerequisites: c.prerequisites, tools: c.tools, careerOutcomes: c.careerOutcomes, outcomes: c.outcomes,
    modules: c.modules.map((m: any, i: number) => ({id: m.id, objective: m.objective, units: sy?.modules?.[i]?.units ?? [], labBrief: sy?.modules?.[i]?.labBrief ?? '', evidence: sy?.modules?.[i]?.evidence ?? '', assessment: sy?.modules?.[i]?.assessment ?? ''})),
    weeks: c.weeks.map((w: any) => ({n: w.n, title: w.title, theory: w.theory, lab: w.lab, ...(w.homework ? {homework: w.homework} : {}), deliverable: w.deliverable, checkpoint: w.checkpoint})),
    labs: (sy?.labs ?? []).map((l: any) => ({id: l.id, title: l.title, brief: l.brief, evidence: l.evidence, tools: l.tools, rubric: l.rubric})),
    project: {title: pr.title, problem: pr.problem, tasks: pr.tasks, sampleInput: pr.sampleInput, expectedOutput: pr.expectedOutput, rubric: pr.rubric, ...(pr.extension ? {extension: pr.extension} : {})},
    sources: c.sources ?? [], reviewNotes: (sy?.reviewActions ?? []).map((r: any) => r.action)};
}

/** Checks an overlay against a course. `errors` mean it does not fit (nothing is applied); `warnings` are quality advice. */
export function checkOverlay(o: Overlay, brief: Brief, opts: {sourcesDate?: string} = {}): {errors: string[]; warnings: string[]} {
  const errors: string[] = [], warnings: string[] = [];
  if (!o || typeof o !== 'object' || Array.isArray(o)) return {errors: ['The file is not a curriculum object.'], warnings};
  if (o.id !== brief.id) errors.push(`id must be "${brief.id}"`);
  const ids = brief.outcomeIds;
  if (!Array.isArray(o.outcomes) || o.outcomes.length !== ids.length || !o.outcomes.every((x: any, i: number) => x?.id === ids[i])) errors.push(`outcomes: exactly ${ids.length} entries with ids ${ids.join(', ')}`);
  if (!Array.isArray(o.modules) || o.modules.length !== brief.modules.length || !o.modules.every((m: any, i: number) => m?.id === brief.modules[i].id)) errors.push(`modules: exactly ${brief.modules.length} entries with ids ${brief.modules.map(m => m.id).join(', ')}`);
  if (!Array.isArray(o.weeks) || o.weeks.length !== brief.weeks || !o.weeks.every((w: any, i: number) => w?.n === i + 1)) errors.push(`weeks: exactly ${brief.weeks} entries numbered 1 to ${brief.weeks}`);
  const labIds = brief.labs.map(l => l.id);
  if (!Array.isArray(o.labs) || o.labs.length !== labIds.length || !o.labs.every((l: any, i: number) => l?.id === labIds[i])) errors.push(`labs: exactly ${labIds.length} entries with ids ${labIds.join(', ')}`);
  if (errors.length) return {errors, warnings};
  const w = (m: string) => warnings.push(m);
  if (!len(o.oneLineOutcome, 40, 190)) w('oneLineOutcome: 40 to 190 characters');
  if (!Array.isArray(o.prerequisites) || !o.prerequisites.length || !o.prerequisites.every((x: any) => len(x, 10, 220))) w('prerequisites: one or more sentences of 10 to 220 characters');
  if (!Array.isArray(o.tools) || o.tools.length < 3 || o.tools.length > 9 || !o.tools.every((x: any) => len(x, 6, 200))) w('tools: 3 to 9 entries of 6 to 200 characters');
  if (!Array.isArray(o.careerOutcomes) || o.careerOutcomes.length < 3 || o.careerOutcomes.length > 5 || !o.careerOutcomes.every((x: any) => len(x, 30, 260))) w('careerOutcomes: 3 to 5 entries of 30 to 260 characters');
  o.outcomes.forEach((x: any) => { if (!len(x.text, 25, 200)) w(`outcome ${x.id}: 25 to 200 characters`); });
  o.modules.forEach((m: any, i: number) => {
    const b = brief.modules[i], t = 'module ' + b.id;
    if (!len(m.objective, 50, 240)) w(`${t}: objective 50 to 240 characters`);
    if (!Array.isArray(m.units) || m.units.length < 4 || m.units.length > 9 || !m.units.every((u: any, k: number) => len(u, 14, 150) && String(u).startsWith(`Unit ${b.seq}.${k + 1}: `))) w(`${t}: 4 to 9 units, each "Unit ${b.seq}.<n>: <specific topic>" of 14 to 150 characters, numbered in order`);
    if (!len(m.labBrief, 80, 380)) w(`${t}: labBrief 80 to 380 characters`);
    if (!len(m.evidence, 50, 260)) w(`${t}: evidence 50 to 260 characters`);
    if (!len(m.assessment, 50, 260)) w(`${t}: assessment 50 to 260 characters`);
  });
  o.weeks.forEach((x: any, i: number) => {
    const t = 'week ' + (i + 1);
    if (!len(x.title, 12, 90)) w(`${t}: title 12 to 90 characters`);
    if (!Array.isArray(x.theory) || x.theory.length < 3 || x.theory.length > 6 || !x.theory.every((y: any) => len(y, 18, 150))) w(`${t}: 3 to 6 specific topics of 18 to 150 characters`);
    if (!len(x.lab, 60, 300)) w(`${t}: lab 60 to 300 characters`);
    if (!len(x.deliverable, 35, 220)) w(`${t}: deliverable 35 to 220 characters`);
    if (!len(x.checkpoint, 35, 220)) w(`${t}: checkpoint 35 to 220 characters`);
    if (x.homework !== undefined && x.homework !== '' && !len(x.homework, 25, 220)) w(`${t}: homework 25 to 220 characters`);
  });
  for (const k of ['title', 'deliverable', 'lab', 'checkpoint']) { const r = dupRatio(o.weeks.map((x: any) => x[k] || '')); if (r > 0.05) w(`weeks: ${k} text repeats across weeks (${Math.round(r * 100)}% duplicates); each week should be specific to its own content`); }
  if (dupRatio(o.weeks.flatMap((x: any) => x.theory || [])) > 0.12) w('weeks: theory topics repeat too often across weeks');
  const STOP = new Set(['the', 'and', 'with', 'from', 'that', 'this', 'your', 'into', 'what', 'when', 'right', 'choose', 'order', 'steps', 'step', 'spot', 'match', 'use', 'using', 'read', 'reading', 'make', 'check', 'identify', 'understand', 'apply', 'write', 'safe', 'safely']);
  const toks = (t: string) => (t.toLowerCase().match(/[a-z0-9+#]{3,}/g) || []).filter(x => !STOP.has(x));
  brief.weekSkeleton.forEach((b, i) => { const x = o.weeks[i]; const text = [x.title, ...(x.theory || []), x.lab, x.checkpoint, x.homework || ''].join(' ').toLowerCase();
    for (const sk of b.questionSkillsAlreadyInBank) { const tk = toks(sk); if (tk.length && !tk.some(y => text.includes(y.length > 5 ? y.slice(0, y.length - 1) : y))) w(`week ${b.n}: practice questions test "${sk}" but the week's plan never mentions it`); } });
  o.labs.forEach((l: any) => { if (!len(l.title, 8, 110) || !len(l.brief, 80, 380) || !len(l.evidence, 40, 260) || !len(l.tools, 10, 260) || !/\d+%/.test(l.rubric || '') || !len(l.rubric, 40, 300)) w(`lab ${l.id}: title, brief, evidence, tools and a rubric with percentages are all needed`); });
  const p = o.project;
  if (!p || !len(p.title, 10, 110) || !len(p.problem, 90, 460) || !Array.isArray(p.tasks) || p.tasks.length < 4 || p.tasks.length > 7 || !p.tasks.every((x: any) => len(x, 20, 200)) || !len(p.sampleInput, 30, 360) || !len(p.expectedOutput, 40, 360)) w('project: title, problem (90 to 460), 4 to 7 tasks, sample input and expected output are needed');
  if (!p || !Array.isArray(p.rubric) || p.rubric.length < 4 || p.rubric.length > 6 || p.rubric.reduce((a: number, r: any) => a + (r?.weight || 0), 0) !== 100) w('project rubric: 4 to 6 criteria with whole-number weights adding up to 100');
  const date = opts.sourcesDate;
  if (!Array.isArray(o.sources) || o.sources.length > 8 || !o.sources.every((s: any) => len(s?.title, 6, 140) && /^https:\/\/[^\s<>"']+$/.test(s?.url || '') && (date ? s.checked === date : /^\d{4}-\d{2}-\d{2}$/.test(s?.checked || '')))) w('sources: up to 8 official pages with a title, an https link and the date checked (YYYY-MM-DD)');
  const all: [string, string][] = []; const walk = (v: any, path: string) => { if (typeof v === 'string') all.push([path, v]); else if (Array.isArray(v)) v.forEach((x, i) => walk(x, path + '[' + i + ']')); else if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) walk(x, path + '.' + k); };
  walk({...o, sources: undefined}, 'curriculum');
  for (const [path, s] of all) {
    if (TEMPLATED.some(r => r.test(s))) w(`${path}: generic template wording ("${s.slice(0, 50)}...")`);
    if (CLAIMS.test(s)) w(`${path}: a prohibited claim (guarantee, accreditation or external certificate promise)`);
    if (/[஀-௿]/.test(s)) w(`${path}: Tamil text is only for school-level practice questions`);
  }
  return {errors, warnings};
}

/** Applies an overlay to a course. Structure, hours, ids, lessons and questions are copied from the course, never from the overlay. */
export function applyOverlay(course: any, o: Overlay): any {
  const c = structuredClone(course), sy = c.syllabus;
  c.oneLineOutcome = o.oneLineOutcome; c.prerequisites = o.prerequisites; c.tools = o.tools; c.careerOutcomes = o.careerOutcomes; if (Array.isArray(o.sources)) c.sources = o.sources;
  c.outcomes = c.outcomes.map((x: any, i: number) => ({id: x.id, text: o.outcomes[i].text}));
  c.modules = c.modules.map((m: any, i: number) => ({...m, objective: o.modules[i].objective}));
  c.weeks = c.weeks.map((w: any, i: number) => { const x = o.weeks[i], n: any = {...w, title: x.title, theory: x.theory, lab: x.lab, deliverable: x.deliverable, checkpoint: x.checkpoint}; if (x.homework) n.homework = x.homework; else delete n.homework; return n; });
  if (o.project) c.projects = [{...c.projects[0], ...o.project}, ...c.projects.slice(1)];
  if (sy) c.syllabus = {...sy, modules: sy.modules.map((m: any, i: number) => ({...m, outcome: o.outcomes[i]?.text ?? m.outcome, units: o.modules[i].units, labBrief: o.modules[i].labBrief, evidence: o.modules[i].evidence, assessment: o.modules[i].assessment})),
    labs: sy.labs.map((l: any, i: number) => ({...l, title: o.labs[i].title, brief: o.labs[i].brief, evidence: o.labs[i].evidence, tools: o.labs[i].tools, rubric: o.labs[i].rubric})),
    reviewActions: [...sy.reviewActions.filter((r: any) => !(o.reviewNotes ?? []).includes(r.action)), ...(o.reviewNotes ?? []).map((n: string) => (sy.reviewActions.find((r: any) => r.action === n) ?? {action: n, status: 'Academic review pending', priority: 'Medium', responsible: 'Trainer/Academic Lead'}))]};
  return c;
}

// ---- spreadsheet-friendly files (CSV opens in Excel and Google Sheets) -------------------------------------------------------------------
const q = (s: unknown) => { const t = String(s ?? ''); return /[",\n\r]/.test(t) ? '"' + t.replace(/"/g, '""') + '"' : t; };
const row = (cells: unknown[]) => cells.map(q).join(',');
export const WEEKS_HEADER = ['week', 'title', 'topics (one per line)', 'lab', 'deliverable', 'checkpoint', 'homework (optional)'];
export const MODULES_HEADER = ['module', 'title (read only)', 'objective', 'units (one per line)', 'lab brief', 'evidence', 'assessment'];

/** The weekly plan as a CSV: one row per week; topics are separated by line breaks inside the cell. */
export function weeksToCsv(c: any): string { return '﻿' + [row(WEEKS_HEADER), ...c.weeks.map((w: any) => row([w.n, w.title, (w.theory ?? []).join('\n'), w.lab, w.deliverable, w.checkpoint, w.homework ?? '']))].join('\r\n') + '\r\n'; }
/** The syllabus modules as a CSV: one row per module; units are separated by line breaks inside the cell. */
export function modulesToCsv(c: any): string { const sy = c.syllabus; return '﻿' + [row(MODULES_HEADER), ...c.modules.map((m: any, i: number) => row(['M' + (sy?.modules?.[i]?.seq ?? i + 1), m.title, m.objective, (sy?.modules?.[i]?.units ?? []).join('\n'), sy?.modules?.[i]?.labBrief ?? '', sy?.modules?.[i]?.evidence ?? '', sy?.modules?.[i]?.assessment ?? '']))].join('\r\n') + '\r\n'; }

const lines = (s: string) => s.split(/\r?\n|\s*\|\s*/).map(x => x.trim()).filter(Boolean);
const head = (t: string[][]) => (t[0] ?? []).map(h => h.trim().toLowerCase().replace(/\s*\(.*\)\s*$/, '').replace(/\s+/g, ' '));
export type CsvResult = {course: any; applied: number; errors: string[]};

/** Reads a weekly-plan CSV into the course. Rows are matched by week number; unknown weeks and empty required cells are reported and skipped. */
export function applyWeeksCsv(course: any, text: string): CsvResult {
  const c = structuredClone(course), errors: string[] = []; let applied = 0;
  let table: string[][]; try { table = parseCsv(text.replace(/^﻿/, '')); } catch (e) { return {course, applied: 0, errors: [(e as Error).message]}; }
  const h = head(table), col = (n: string) => h.indexOf(n);
  if (col('week') < 0 || col('title') < 0 || col('topics') < 0 || col('lab') < 0 || col('deliverable') < 0 || col('checkpoint') < 0) return {course, applied: 0, errors: ['The header row must have: week, title, topics, lab, deliverable, checkpoint (and optionally homework). Download the template to see it.']};
  for (const r of table.slice(1)) {
    const n = Number((r[col('week')] ?? '').trim()), w = c.weeks.find((x: any) => x.n === n);
    if (!Number.isInteger(n) || !w) { errors.push(`Row for week "${r[col('week')] ?? ''}" does not match a week of this course (1 to ${c.weeks.length}); skipped.`); continue; }
    const topics = lines(r[col('topics')] ?? ''), get = (k: string) => (r[col(k)] ?? '').trim();
    if (!get('title') || !topics.length || !get('lab') || !get('deliverable') || !get('checkpoint')) { errors.push(`Week ${n}: title, topics, lab, deliverable and checkpoint are all needed; skipped.`); continue; }
    w.title = get('title'); w.theory = topics; w.lab = get('lab'); w.deliverable = get('deliverable'); w.checkpoint = get('checkpoint'); const hw = col('homework') >= 0 ? get('homework') : ''; if (hw) w.homework = hw; else if (col('homework') >= 0) delete w.homework;
    applied++;
  }
  return {course: applied ? c : course, applied, errors};
}

/** Reads a syllabus-modules CSV into the course. Rows are matched by module id (M1, M2, ...). */
export function applyModulesCsv(course: any, text: string): CsvResult {
  const c = structuredClone(course), errors: string[] = []; let applied = 0;
  if (!c.syllabus?.modules?.length) return {course, applied: 0, errors: ['This course has no syllabus section to edit.']};
  let table: string[][]; try { table = parseCsv(text.replace(/^﻿/, '')); } catch (e) { return {course, applied: 0, errors: [(e as Error).message]}; }
  const h = head(table), col = (n: string) => h.indexOf(n);
  if (col('module') < 0 || col('objective') < 0 || col('units') < 0 || col('lab brief') < 0 || col('evidence') < 0 || col('assessment') < 0) return {course, applied: 0, errors: ['The header row must have: module, objective, units, lab brief, evidence, assessment. Download the template to see it.']};
  for (const r of table.slice(1)) {
    const id = (r[col('module')] ?? '').trim().toUpperCase(), i = c.modules.findIndex((m: any) => m.id === id);
    if (i < 0) { errors.push(`Module "${r[col('module')] ?? ''}" does not match a module of this course; skipped.`); continue; }
    const seq = c.syllabus.modules[i].seq, units = lines(r[col('units')] ?? '').map((u, k) => (new RegExp(`^Unit ${seq}\\.${k + 1}:`).test(u) ? u : `Unit ${seq}.${k + 1}: ${u.replace(/^Unit [\d.]+:\s*/, '')}`)), get = (k: string) => (r[col(k)] ?? '').trim();
    if (!get('objective') || !units.length || !get('lab brief') || !get('evidence') || !get('assessment')) { errors.push(`${id}: objective, units, lab brief, evidence and assessment are all needed; skipped.`); continue; }
    c.modules[i].objective = get('objective'); const sm = c.syllabus.modules[i]; sm.units = units; sm.labBrief = get('lab brief'); sm.evidence = get('evidence'); sm.assessment = get('assessment'); applied++;
  }
  return {course: applied ? c : course, applied, errors};
}

/** Works out what a chosen file is, applies it to the draft body, and reports what happened. */
export function importFile(course: any, name: string, text: string): {course: any; message: string; errors: string[]; warnings: string[]} {
  const lower = name.toLowerCase();
  if (lower.endsWith('.csv') || lower.endsWith('.txt')) {
    const h = head(parseCsv(text.replace(/^﻿/, '')).slice(0, 1)), isMod = h.includes('module'), isWeek = h.includes('week');
    if (!isMod && !isWeek) return {course, message: '', errors: ['This CSV is not a weekly plan or a syllabus table. Download a template from this page and fill it in.'], warnings: []};
    const r = isMod ? applyModulesCsv(course, text) : applyWeeksCsv(course, text);
    return {course: r.course, message: r.applied ? `Applied ${r.applied} ${isMod ? 'module' : 'week'}${r.applied === 1 ? '' : 's'} from ${name}. Save the draft to keep the changes.` : '', errors: r.applied ? [] : r.errors, warnings: r.applied ? r.errors : []};
  }
  let data: any; try { data = JSON.parse(text); } catch { return {course, message: '', errors: ['The file is not valid JSON.'], warnings: []}; }
  if (!data || typeof data !== 'object' || Array.isArray(data)) return {course, message: '', errors: ['The file is not a course or curriculum object.'], warnings: []};
  if (data.id !== course.id) return {course, message: '', errors: [`The file is for "${data.id}", but this draft is "${course.id}".`], warnings: []};
  if (Array.isArray(data.lessons) || Array.isArray(data.questions)) return {course: data, message: `Replaced the whole draft with ${name}. Save the draft to run the quality checks.`, errors: [], warnings: []};   // a full course file: the saved draft is checked by the studio's own gate
  const brief = briefFromCourse(course); if (!brief) return {course, message: '', errors: ['This course has no imported syllabus, so only a full course file can be uploaded.'], warnings: []};
  const {errors, warnings} = checkOverlay(data, brief); if (errors.length) return {course, message: '', errors, warnings};
  return {course: applyOverlay(course, data), message: `Applied the curriculum text from ${name}. Save the draft to keep the changes.`, errors: [], warnings};
}
