// Imports the institute's 2026/27 curriculum and syllabus workbook (content/syllabus-source/adivas-2026-27.json, extracted from
// ADIVAS_2026_2027_All_55_Course_Curriculum_Syllabus.xlsx) into the course content files. Curriculum and syllabus only: modules, hours,
// outcomes, unit topics, weekly delivery, labs and capstone specification, suggested assessment framework. No questions are generated or changed.
//   node scripts/import-syllabus.mjs --check                    show what would change; write nothing
//   node scripts/import-syllabus.mjs                            import (every course except the protected ones below)
//   node scripts/import-syllabus.mjs --include=computer-basics  also import a protected course (its previous file is archived first)
// Imported content is a DRAFT for academic review (the workbook says so). The previous file of every changed course is copied to
// content/archive/pre-syllabus-import/ first. Existing lessons, practice questions, tools, audiences, outcomes statements for careers are kept.
import {readFileSync, writeFileSync, existsSync, mkdirSync, copyFileSync} from 'node:fs';
import {loadLib} from '../tests/load-ts.mjs';

const args = process.argv.slice(2), check = args.includes('--check'), include = (args.find(a => a.startsWith('--include=')) || '').slice(10).split(',').filter(Boolean);
const lib = await loadLib(['course-content', 'catalogue']), CC = await lib('course-content'), CAT = await lib('catalogue');
const src = JSON.parse(readFileSync('content/syllabus-source/adivas-2026-27.json', 'utf8'));
// Courses whose current curriculum was authored from a more specific institute document or brief, and which the workbook only restates as generic modules:
//  computer-basics, tally-prime-gst, business-accounting: the institute's Computer / Tally / GST / Business Accounting 2026 curriculum (modules C01-C12, T01-T12, B01-B08; 1,398 question-bank drafts refer to them)
//  data-analytics-power-bi: the 12-week, 90-hour ADV-DA-201 specification (the workbook still lists the earlier 16-week, 192-hour plan)
const PROTECTED = {'computer-basics': 'institute 2026 curriculum document (modules C01-C06, question banks refer to them)', 'tally-prime-gst': 'institute 2026 curriculum document (modules T01-T12, question banks refer to them)', 'business-accounting': 'institute 2026 curriculum document (modules T01-B08, question banks refer to them)', 'data-analytics-power-bi': 'the 12-week, 90-hour ADV-DA-201 specification (the workbook still lists the earlier 16-week, 192-hour plan)'};
// Workbook names that differ from the catalogue titles after the release-24 title corrections.
const RENAMED = {'ADV26-006': 'doas', 'ADV26-031': 'python-foundation-programming-foundation-with-python', 'ADV26-040': 'computer-basics', 'ADV26-041': 'office-office-skills-word-excel-powerpoint', 'ADV26-049': 'data-analytics-power-bi'};
const byTitle = new Map(CAT.catalogue.map(c => [c.title, c]));
const num = x => Number(x), r2 = x => Math.round(Number(x) * 100) / 100, cap = s => s.charAt(0).toUpperCase() + s.slice(1);
const group = (rows, key = 'Course Code') => { const m = new Map(); for (const r of rows) { if (!m.has(r[key])) m.set(r[key], []); m.get(r[key]).push(r); } return m; };
const SYL = group(src.syllabus), WK = group(src.weekly), LAB = group(src.labs), AF = new Map(src.framework.map(a => [a['Course Code'], a])), REV = group(src.review);
const report = [], problems = [];

for (const cat of src.catalogue) {
  const code = cat['Course Code'], entry = RENAMED[code] ? CAT.catalogue.find(c => c.id === RENAMED[code]) : byTitle.get(cat['Published Course Name']);
  if (!entry) { problems.push(`${code} ${cat['Published Course Name']}: no catalogue entry`); continue; }
  const id = entry.id;
  if (PROTECTED[id] && !include.includes(id)) { report.push(`skipped  ${id} (${code}): ${PROTECTED[id]}`); continue; }
  const file = `content/courses/${id}.json`, old = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : null;
  const mods = SYL.get(code).sort((a, b) => num(a['Module Sequence']) - num(b['Module Sequence'])), weeks = WK.get(code).sort((a, b) => num(a.Week) - num(b.Week)), af = AF.get(code), labs = LAB.get(code);
  if (weeks.length !== entry.weeks || Math.abs(num(cat['Published Hours']) - entry.hours) > 0.01) { problems.push(`${id}: weeks/hours in the workbook (${weeks.length}/${cat['Published Hours']}) differ from the catalogue (${entry.weeks}/${entry.hours})`); continue; }

  // Stream module minutes through the weekly minutes, in order: the workbook's own week-to-module mapping falls out of this (and is checked against it).
  const mm = mods.map(m => Math.round(num(m['Module Hours']) * 60)), th = mods.map(m => num(m['Theory Hours']) / num(m['Module Hours']));
  let mi = 0, left = mm[0], notes = [];
  const wkOut = weeks.map((w, wi) => {
    let need = Math.round(num(w['Weekly Hours']) * 60); const segs = [];
    if (wi === weeks.length - 1) need = left + mm.slice(mi + 1).reduce((a, b) => a + b, 0);                 // the last week takes whatever is left (the workbook's weekly hours differ by a few minutes in two courses)
    while (need > 0 && mi < mods.length) {
      const take = Math.min(need, left); segs.push({module: 'M' + (mi + 1), minutes: take, theory: Math.round(take * th[mi])}); need -= take; left -= take;
      if (left === 0) { mi++; left = mm[mi] ?? 0; }
    }
    return {w, segs};
  });
  const names = mods.map(m => m['Proposed Module / Detailed Subject']);
  for (const {w, segs} of wkOut) { const got = segs.map(s => names[+s.module.slice(1) - 1]).join(' / '); if (got !== w['Topics / Modules Covered']) notes.push(`week ${w.Week}: workbook says "${w['Topics / Modules Covered']}"`); }
  const outId = i => 'O' + (i + 1);
  const modules = mods.map((m, i) => ({id: 'M' + (i + 1), title: m['Proposed Module / Detailed Subject'], objective: m['Measurable Learning Outcome'], weeks: wkOut.filter(x => x.segs.some(s => s.module === 'M' + (i + 1))).map(x => num(x.w.Week)), hours: r2(m['Module Hours']), theory: r2(m['Theory Hours']), practical: r2(m['Lab Hours'])}));
  const weekList = wkOut.map(({w, segs}) => {
    const top = [...segs].sort((a, b) => b.minutes - a.minutes)[0].module, covered = segs.map(s => names[+s.module.slice(1) - 1]);
    return {n: num(w.Week), module: top, title: w['Topics / Modules Covered'], theory: [...covered, w['Trainer Session Focus']], lab: w['Lab Activity'], deliverable: w['Student Deliverable'], checkpoint: w.Checkpoint,
      outcomes: segs.map(s => outId(+s.module.slice(1) - 1)), hours: Math.round(segs.reduce((a, s) => a + s.minutes, 0)) / 60, theoryHours: r2(w['Theory Allocation']), labHours: r2(w['Lab Allocation']), segments: segs};
  });
  // Capstone: the last lab row; its brief, evidence and rubric become the project.
  const cap_ = labs.find(l => /CAPSTONE|-C\d/i.test(l['Lab ID'])) || labs[labs.length - 1];
  // The capstone row's own rubric is a focus statement ("trainer to prepare rubric"), so the project's weighted criteria use the workbook's standard lab quality check; the capstone's own text stays verbatim in syllabus.labs.
  const std = labs.find(l => l !== cap_)['Rubric / Quality Check'];
  const rubric = std.split(';').map(x => x.trim()).filter(Boolean).map(x => { const m = /^(.*?)\s+(\d+(?:\.\d+)?)%$/.exec(x); return m ? {criterion: cap(m[1]), weight: num(m[2])} : null; });
  if (rubric.some(x => !x) || Math.abs(rubric.reduce((a, r) => a + r.weight, 0) - 100) > 0.01) { problems.push(`${id}: lab quality check "${std}" does not parse to 100%`); continue; }
  const brief = cap_['Original Hands-on Brief'], tasks = brief.split(/[;:.]\s+|\.$/).map(x => x.trim()).filter(Boolean).map(cap);
  const project = {title: cap_['Lab / Capstone Title'], problem: brief, tasks, sampleInput: cap_['Tools and Data Requirements'], expectedOutput: cap_['Deliverable / Evidence'], rubric};
  const content = {
    ...(old || {}), id, version: '0.2-syllabus', status: 'draft', reviewed: undefined,
    oneLineOutcome: old?.oneLineOutcome ?? `${cat['Published Course Name'].replace(/^[^-]+ - /, '')}: ${names.slice(0, 2).join(' and ')}.`.slice(0, 160),
    outcomes: mods.map((m, i) => ({id: outId(i), text: m['Measurable Learning Outcome']})),
    audiences: old?.audiences ?? [{tier: 'college', fit: cat['Academic Positioning']}],
    prerequisites: [cat['Recommended Prerequisites']], tools: old?.tools?.length ? old.tools : [labs[0]['Tools and Data Requirements']],
    modules, weeks: weekList, projects: [project],
    assessmentBlueprint: {
      weeklyFormat: `Suggested weighting (for academic approval): weekly labs ${af['Weekly Labs %']}%, knowledge checks ${af['Knowledge %']}%, assignments ${af['Assignments %']}%, capstone ${af['Capstone %']}%. Every module also has a suggested module assessment, for example: ${mods[0]['Suggested Module Assessment']}`,
      practical: `Capstone output: ${af['Capstone Output']}. Suggested passing criteria: ${af['Suggested Passing Criteria']}. Rubric focus: ${af['Assessment Rubric Focus']}. ${af['Certification Status']}.`,
      rubric: [['Weekly labs', af['Weekly Labs %']], ['Knowledge checks', af['Knowledge %']], ['Assignments', af['Assignments %']], ['Capstone', af['Capstone %']]].map(([criterion, w]) => ({criterion, weight: num(w)})),
    },
    careerOutcomes: old?.careerOutcomes ?? ['Prepares you for entry-level work that uses these skills; ADIVAS does not guarantee jobs, placement or salary.'],
    lessons: old?.lessons ?? [], questions: old?.questions ?? [],
    syllabus: {
      source: src.source, reviewed: src.reviewed, status: src.status, courseCode: code, subjectArea: cat['Published Subject Area'], level: cat['Published Level'], positioning: cat['Academic Positioning'], contentStatus: cat['Content Status'],
      modules: mods.map((m, i) => ({id: m['Module ID'], seq: i + 1, title: m['Proposed Module / Detailed Subject'], units: m['Unit-wise Topics (Original 2026 Proposal)'].split(';').map(x => x.trim()).filter(Boolean), hours: r2(m['Module Hours']), theory: r2(m['Theory Hours']), lab: r2(m['Lab Hours']), outcome: m['Measurable Learning Outcome'], labBrief: m['Practical Lab Brief'], labId: m['Lab ID'], evidence: m['Required Evidence'], assessment: m['Suggested Module Assessment']})),
      labs: labs.map(l => ({id: l['Lab ID'], module: num(l.Module) || 0, title: l['Lab / Capstone Title'], brief: l['Original Hands-on Brief'], evidence: l['Deliverable / Evidence'], tools: l['Tools and Data Requirements'], rubric: l['Rubric / Quality Check'], submission: l['Submission Requirement'], status: l['Development Status'], capstone: l === cap_})),
      framework: {weeklyLabsPct: num(af['Weekly Labs %']), knowledgePct: num(af['Knowledge %']), assignmentsPct: num(af['Assignments %']), capstonePct: num(af['Capstone %']), passing: af['Suggested Passing Criteria'], capstoneOutput: af['Capstone Output'], rubricFocus: af['Assessment Rubric Focus'], trainer: af['Trainer Profile'], certification: af['Certification Status']},
      reviewActions: (REV.get(code) || []).map(r => ({action: r['Gap / Specific Quality Review Action'], status: r.Status, priority: r.Priority, responsible: r.Responsible})),
    },
  };
  delete content.reviewed;
  const errs = CC.validateCourse(content, {id, weeks: entry.weeks});
  if (errs.length) { problems.push(`${id} (${code}): ${errs.slice(0, 4).join(' | ')}${errs.length > 4 ? ` (+${errs.length - 4} more)` : ''}`); continue; }
  report.push(`${check ? 'would import' : 'imported'} ${id} (${code}): ${modules.length} modules, ${weekList.length} weeks, ${cat['Published Hours']} h${notes.length ? `; ${notes.length} week title(s) differ from the module hours stream` : ''}`);
  if (!check) {
    mkdirSync('content/archive/pre-syllabus-import', {recursive: true});
    if (old && !existsSync(`content/archive/pre-syllabus-import/${id}.json`)) copyFileSync(file, `content/archive/pre-syllabus-import/${id}.json`);
    writeFileSync(file, JSON.stringify(content, null, 2) + '\n');
  }
}
console.log(report.join('\n'));
if (problems.length) { console.error('\nNOT IMPORTED:\n' + problems.map(p => '  ' + p).join('\n')); process.exitCode = 1; }
console.log(`\n${report.filter(r => /imported|would import/.test(r)).length} course(s) ${check ? 'would be ' : ''}imported, ${report.filter(r => r.startsWith('skipped')).length} protected, ${problems.length} problem(s).`);
