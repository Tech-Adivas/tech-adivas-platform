// node scripts/curriculum/extract.mjs <id>...   rebuilds content/curriculum-2026/<id>.json from the merged course file (the last good state). Used to restore an overlay that was left half-edited.
import {readFileSync, writeFileSync, existsSync} from 'node:fs';
import {courseFile, overlayFile, readJson} from './lib.mjs';
for (const id of process.argv.slice(2)) {
  const c = readJson(courseFile(id)), sy = c.syllabus, arc = `content/archive/pre-curriculum-2026/${id}.json`;
  const before = new Set(existsSync(arc) ? (readJson(arc).syllabus?.reviewActions ?? []).map(r => r.action) : []);
  const o = {id, oneLineOutcome: c.oneLineOutcome, prerequisites: c.prerequisites, tools: c.tools, careerOutcomes: c.careerOutcomes, outcomes: c.outcomes,
    modules: c.modules.map((m, i) => ({id: m.id, objective: m.objective, units: sy.modules[i].units, labBrief: sy.modules[i].labBrief, evidence: sy.modules[i].evidence, assessment: sy.modules[i].assessment})),
    weeks: c.weeks.map(w => ({n: w.n, title: w.title, theory: w.theory, lab: w.lab, ...(w.homework ? {homework: w.homework} : {}), deliverable: w.deliverable, checkpoint: w.checkpoint})),
    labs: sy.labs.map(l => ({id: l.id, title: l.title, brief: l.brief, evidence: l.evidence, tools: l.tools, rubric: l.rubric})),
    project: (({title, problem, tasks, sampleInput, expectedOutput, rubric, extension}) => ({title, problem, tasks, sampleInput, expectedOutput, rubric, ...(extension ? {extension} : {})}))(c.projects[0]),
    sources: c.sources, reviewNotes: sy.reviewActions.filter(r => !before.has(r.action)).map(r => r.action)};
  writeFileSync(overlayFile(id), JSON.stringify(o, null, 1)); console.log('restored', id);
}
