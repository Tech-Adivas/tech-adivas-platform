// Assembles the authored sources into the course content file and the question bank:
//   node scripts/da/assemble.mjs
//   -> content/courses/data-analytics-power-bi.json            (course content: draft until an academic reviewer approves it in the content studio)
//   -> content/question-banks/data-analytics-power-bi.json     (250 bilingual draft questions, imported as unapproved drafts by scripts/import-question-bank.mjs)
//   -> content/datasets/data-analytics-power-bi/packs/*        (the downloadable dataset packs the labs refer to)
// Every token ({{inr:...}}, {{sql:...}}) is resolved here, every "@run" SQL example is executed, and the result is run through the same
// validator the content studio uses, so nothing can be written that the platform would later reject.
import {readFileSync, writeFileSync, mkdirSync, existsSync, rmSync, copyFileSync, statSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {join, basename} from 'node:path';
import {loadLib} from '../../tests/load-ts.mjs';
import {MODULES, PLAN, LABS, ASSESSMENTS, COMPONENTS, PASS, build, COURSE_ID} from './plan.mjs';
import {PACKS} from './datasets.mjs';
import {readParts, SRC} from './src-io.mjs';
import {resolveDeep, runExample, DATA, facts} from './tokens.mjs';

const CC = await (await loadLib(['course-content']))('course-content');
const plan = build(), course = JSON.parse(readFileSync(`${SRC}/course.json`, 'utf8')), errors = [];
const mod = id => MODULES.find(m => m.id === id), lessonOf = Object.fromEntries(plan.lessons.map(l => [l.id, l]));
const OBJECTIVES = {
  M1: 'Understand what analytics is for, define measurable KPIs, and judge whether data is good enough to trust.',
  M2: 'Clean, summarise and report on business data in Excel with tables, formulas, PivotTables and a first dashboard.',
  M3: 'Query a relational retail database in PostgreSQL to answer business questions and verify the answers.',
  M4: 'Connect Power BI to data sources and build repeatable, documented Power Query transformations.',
  M5: 'Design a star-schema model and write correct DAX measures, including filter-context and time-intelligence calculations.',
  M6: 'Design interactive, accessible report pages and tell a clear data story to management.',
  M7: 'Understand publishing, refresh, sharing, row-level security and performance tuning in the Power BI Service and in Desktop.',
  M8: 'Use AI assistants responsibly in analytics: draft quickly, then verify every result and protect confidential data.',
  M9: 'Deliver the capstone, sit the practical examination and defend the work in a viva.',
};

// ---- lessons -------------------------------------------------------------------------------------------------------------------------
const lessons = [];
for (const m of MODULES) {
  const src = readParts('lessons', m.id).list, byId = Object.fromEntries(src.map(l => [l.id, l]));
  for (const p of plan.lessons.filter(l => l.module === m.id)) {
    const s = byId[p.id]; if (!s) { errors.push('missing lesson ' + p.id); continue; }
    const l = JSON.parse(JSON.stringify(s));
    for (const e of l.examples) if (e.expected === '@run') e.expected = await runExample(e.code);
    const out = await resolveDeep({
      id: p.id, module: p.module, kind: p.kind === 'T' ? 'theory' : 'lab', minutes: p.minutes, week: p.week, title: p.title, description: l.description, objectives: l.objectives,
      explain: l.explain, topics: l.topics, realWorld: l.realWorld, steps: l.steps, examples: l.examples, worked: l.worked, mistakes: l.mistakes, troubleshooting: l.troubleshooting,
      practice: l.practice, takeaways: l.takeaways, selfCheck: l.selfCheck, completion: l.completion,
      ...(l.datasets?.length ? {datasets: l.datasets} : {}), ...(l.diagram ? {diagram: l.diagram} : {}), ...(p.lab ? {lab: p.lab} : {}), ...(course.sampleLessons.includes(p.id) ? {sample: true} : {}),
    });
    lessons.push(out);
  }
}

// ---- labs and assessments ------------------------------------------------------------------------------------------------------------
const labParts = ['labs.part1.json', 'labs.part2.json'].flatMap(f => JSON.parse(readFileSync(`${SRC}/${f}`, 'utf8')));
const labs = [];
const lessonsOfLab = code => plan.lessons.filter(l => l.lab === code);
for (const meta of [...LABS, ...ASSESSMENTS.filter(a => a.code === 'DA-CAP')]) {
  const src = labParts.find(l => l.code === meta.code); if (!src) { errors.push('missing lab ' + meta.code); continue; }
  const ls = lessonsOfLab(meta.code), isCap = meta.code === 'DA-CAP';
  const {code, ...rest} = src;
  labs.push(await resolveDeep({code: meta.code, title: meta.title, module: meta.module, difficulty: isCap ? 'Advanced' : meta.difficulty, minutes: ls.reduce((a, l) => a + l.minutes, 0), week: Math.max(...ls.map(l => l.week)), lessons: ls.map(l => l.id), ...rest, component: meta.component, kind: isCap ? 'assessment' : 'lab'}));
}
for (const x of course.assessmentsExtra) labs.push(await resolveDeep(x));
const order = [...LABS.map(l => l.code), 'DA-EXAM', 'DA-CAP', 'DA-VIVA']; labs.sort((a, b) => order.indexOf(a.code) - order.indexOf(b.code));

// ---- weeks, modules, policy ----------------------------------------------------------------------------------------------------------
const weeks = plan.weeks.map((w, i) => {
  const wl = lessons.filter(l => l.week === w.n), plan_ = course.weekPlans[i], top = [...w.segments].sort((a, b) => b.minutes - a.minutes)[0].module;
  const t = wl.filter(l => l.kind === 'theory').map(l => l.title), theory = t.length >= 2 ? t : wl.map(l => l.title).slice(0, Math.max(2, t.length));
  const wlabs = labs.filter(l => l.week === w.n);
  return {n: w.n, module: top, title: w.title, theory, lab: `Guided practice: ${wl.filter(l => l.kind === 'lab').map(l => l.title).join('; ')}.${wlabs.length ? ` Submit: ${wlabs.map(l => `${l.code} ${l.title}`).join('; ')}.` : ''}`,
    homework: plan_.homework, deliverable: plan_.deliverable, outcomes: plan_.outcomes, checkpoint: plan_.checkpoint, hours: w.minutes / 60, segments: w.segments};
});
const modules = MODULES.map(m => ({id: m.id, title: m.title, objective: OBJECTIVES[m.id], weeks: weeks.filter(w => w.segments.some(s => s.module === m.id)).map(w => w.n), hours: m.hours, theory: m.theory, practical: m.practical}));
const certification = {
  overallPercent: PASS.overall,
  components: COMPONENTS.map(c => ({id: c.id, label: c.label, weight: c.weight, items: labs.filter(l => l.component === c.id).map(l => l.code), ...(course.certificationPolicy.mandatory.includes(c.id) ? {mandatory: true} : {}), ...(course.certificationPolicy.trainerApproval.includes(c.id) ? {trainerApproval: true} : {})})),
  gates: course.certificationPolicy.gates, note: course.certificationPolicy.note,
};
const datasets = PACKS.map(p => ({id: p.id, title: p.title, note: p.note, file: p.file}));
const practice = await resolveDeep(JSON.parse(readFileSync(`${SRC}/practice-questions.json`, 'utf8')));

const content = await resolveDeep({
  id: COURSE_ID, version: '0.2', status: 'draft', oneLineOutcome: course.oneLineOutcome, outcomes: course.outcomes, audiences: course.audiences, prerequisites: course.prerequisites, tools: course.tools,
  modules, weeks, projects: course.projects, lessons, assessmentBlueprint: course.assessmentBlueprint, careerOutcomes: course.careerOutcomes, questions: practice,
  meta: course.meta, labs, datasets, certification,
});
const problems = CC.validateCourse(content, {id: COURSE_ID, weeks: 12});
if (problems.length) errors.push(...problems.map(p => 'content: ' + p));

// ---- question bank -------------------------------------------------------------------------------------------------------------------
const bank = [], seen = new Map(), words = s => new Set(s.toLowerCase().replace(/[^a-z0-9₹%.]+/g, ' ').split(' ').filter(w => w.length > 2));
const jaccard = (a, b) => { let i = 0; for (const x of a) if (b.has(x)) i++; return i / (a.size + b.size - i || 1); };
const TARGET = {M1: 20, M2: 35, M3: 40, M4: 40, M5: 55, M6: 25, M7: 15, M8: 20}, hist = {};
for (const [mid, want] of Object.entries(TARGET)) {
  const list = readParts('questions', mid).list; if (list.length !== want) errors.push(`questions ${mid}: ${list.length}, expected ${want}`);
  for (const [n, q] of list.entries()) {
    const id = `ADV-DA-${mid}-${String(n + 1).padStart(3, '0')}`, r = await resolveDeep(q), key = words(`${r.en.q} ${r.en.scenario || ''}`);
    for (const [other, ow] of seen) if (jaccard(key, ow) > 0.82) errors.push(`near-duplicate questions: ${id} and ${other}`);
    seen.set(id, key);
    const {lessonRef, style, ...keep} = r;
    bank.push({id: `${COURSE_ID}:${id}`, bankId: id, moduleRef: mid, lessonRef, caseGroup: r.caseGroup || '', week: lessonOf[lessonRef].week, ...keep, style, reviewStatus: 'machine_validated_pending_academic_review'});
    if (r.type === 'mcq') hist[r.answer] = (hist[r.answer] || 0) + 1;
  }
}
for (const q of bank) { const e = CC.validateQuestionShape({...q, id: q.id}, 12); if (e.length) errors.push(...e.map(x => q.bankId + ': ' + x)); }
if (bank.length < 250) errors.push(`question bank has ${bank.length}, needs 250`);

// ---- dataset packs -------------------------------------------------------------------------------------------------------------------
const PACKDIR = `${DATA}/packs`; rmSync(PACKDIR, {recursive: true, force: true}); mkdirSync(PACKDIR, {recursive: true});
for (const p of PACKS) {
  const files = p.from.map(f => join(DATA, f)); for (const f of files) if (!existsSync(f)) { errors.push(`pack ${p.id}: missing ${f}`); }
  if (p.file.endsWith('.zip')) { if (files.every(existsSync)) { const tmp = join(PACKDIR, '_' + p.id); mkdirSync(tmp); for (const f of files) copyFileSync(f, join(tmp, basename(f))); execFileSync('zip', ['-q', '-X', '-j', join('..', p.file), ...files.map(f => basename(f))], {cwd: tmp}); rmSync(tmp, {recursive: true}); } }
  else if (files.every(existsSync)) copyFileSync(files[0], join(PACKDIR, p.file));
}

if (errors.length) { console.error(errors.map(e => '✗ ' + e).join('\n') + `\n\n${errors.length} problem(s); nothing written`); process.exit(1); }
writeFileSync(`content/courses/${COURSE_ID}.json`, JSON.stringify(content, null, 2) + '\n');
writeFileSync(`content/question-banks/${COURSE_ID}.json`, JSON.stringify(bank, null, 1) + '\n');
console.log(`course content: ${lessons.length} lessons, ${labs.length} labs/assessments, ${weeks.length} weeks, ${(statSync(`content/courses/${COURSE_ID}.json`).size / 1024).toFixed(0)} KB`);
console.log(`question bank: ${bank.length} questions; correct-answer position (mcq) ${JSON.stringify(hist)}`);
