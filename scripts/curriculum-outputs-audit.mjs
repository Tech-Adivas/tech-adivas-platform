#!/usr/bin/env node
// Does every module end with something a learner can show? Reads content/courses/*.json (the catalogue courses only) and checks, per course:
// every week has a deliverable; the last week of every module has a specific one (not just notes, a summary or a quiz); the course has a project; tools and career outcomes are listed.
import {readdirSync, readFileSync} from 'node:fs';
const dir = 'content/courses', files = readdirSync(dir).filter(f => f.endsWith('.json'));
const ARTIFACT = /\b(report|file|dashboard|app|application|project|invoice|return|workbook|sheet|spreadsheet|website|site|page|api|database|query|queries|script|program|document|presentation|slides|resume|cv|portfolio|model|notebook|chart|diagram|drawing|plan|network|server|repository|repo|pipeline|deployment|ledger|statement|voucher|register|template|form|layout|design|prototype|lab|setup|build|checklist|pack|log|dataset|macro|code|function|class|test|certificate)\b/i;
const WEAK = /^(notes?|a short note|summary|a summary|reflection|revision|read|study|none|n\/a|review)\b/i;
const rows = [], weakWeeks = [];
for (const f of files) {
  const c = JSON.parse(readFileSync(`${dir}/${f}`, 'utf8')), id = f.replace('.json', '');
  const weeks = c.weeks || [], mods = c.modules || [];
  const noDeliv = weeks.filter(w => !(w.deliverable || '').trim()).length;
  const vague = weeks.filter(w => { const d = (w.deliverable || '').trim(); return d && (d.length < 25 || WEAK.test(d) || !ARTIFACT.test(d)); });
  for (const w of vague) weakWeeks.push({id, week: w.n, title: w.title, deliverable: w.deliverable});
  let modNoEnd = 0; const modEnds = [];
  for (const m of mods) { const last = weeks.filter(w => (m.weeks || []).includes(w.n) || w.module === m.id).sort((a, b) => a.n - b.n).pop(); const d = (last?.deliverable || '').trim(); if (!d || d.length < 25 || WEAK.test(d) || !ARTIFACT.test(d)) modNoEnd++; modEnds.push({module: m.id, title: m.title, week: last?.n, output: d}); }
  rows.push({id, weeks: weeks.length, modules: mods.length, noDeliv, vague: vague.length, modNoEnd, projects: (c.projects || []).length, tools: (c.tools || []).length, careers: (c.careerOutcomes || []).length, modEnds});
}
const tot = k => rows.reduce((a, r) => a + r[k], 0);
console.log(`Courses: ${rows.length}   weeks: ${tot('weeks')}   modules: ${tot('modules')}`);
console.log(`Weeks without a deliverable: ${tot('noDeliv')}   weeks with a weak or vague deliverable: ${tot('vague')}   modules whose last week has no specific output: ${tot('modNoEnd')}`);
console.log(`Courses without a project: ${rows.filter(r => !r.projects).length}   without tools listed: ${rows.filter(r => !r.tools).length}   without career outcomes: ${rows.filter(r => !r.careers).length}`);
console.log('\nCourses needing the most attention (modules without a specific closing output, then weak weeks):');
for (const r of rows.filter(r => r.modNoEnd || r.vague || !r.projects).sort((a, b) => (b.modNoEnd - a.modNoEnd) || (b.vague - a.vague)).slice(0, 25)) console.log(`  ${r.id}: ${r.modNoEnd}/${r.modules} modules, ${r.vague}/${r.weeks} weak weeks, projects ${r.projects}`);
console.log('\nSample of weak deliverables:'); for (const w of weakWeeks.slice(0, 14)) console.log(`  ${w.id} w${w.week} "${w.deliverable}"`);
if (process.argv.includes('--json')) { import('node:fs').then(({writeFileSync}) => writeFileSync(process.argv[process.argv.indexOf('--json') + 1], JSON.stringify({rows, weakWeeks}, null, 1))); }
