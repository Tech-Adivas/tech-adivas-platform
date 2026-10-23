#!/usr/bin/env node
// What do real job descriptions ask for, and does the syllabus teach it?
//   1. Copy 20 to 40 entry-level job descriptions for ONE role (for example "Junior Accountant, Madurai") from Naukri, Indeed, LinkedIn or Apna
//      into a text file, separating each description with a line containing only ---
//   2. node scripts/job-skills-count.mjs jobs-accountant.txt "Accounting"
//      (the second word picks the role family from scripts/market-terms.mjs; leave it out to try every family)
// Prints how many descriptions mention each skill, and which courses teach it. Terms with many mentions and no course are the curriculum gaps.
import {readFileSync, readdirSync} from 'node:fs';
import {AREAS} from './market-terms.mjs';
const [file, family] = process.argv.slice(2);
if (!file) { console.error('Usage: node scripts/job-skills-count.mjs <jobs.txt> [role family word]'); process.exit(1); }
const jobs = readFileSync(file, 'utf8').split(/^\s*---\s*$/m).map(s => s.toLowerCase().replace(/\s+/g, ' ').trim()).filter(s => s.length > 40);
const dir = 'content/courses', courses = readdirSync(dir).filter(f => f.endsWith('.json')).map(f => ({id: f.replace('.json', ''), t: readFileSync(`${dir}/${f}`, 'utf8').toLowerCase()}));
console.log(`${jobs.length} job descriptions read from ${file}`);
for (const [area, {terms}] of Object.entries(AREAS)) {
  if (family && !area.toLowerCase().includes(family.toLowerCase())) continue;
  const rows = terms.map(t => ({t, n: jobs.filter(j => j.includes(t)).length, taught: courses.filter(c => c.t.includes(t)).map(c => c.id)})).filter(r => r.n).sort((a, b) => b.n - a.n);
  if (!rows.length) continue;
  console.log(`\n== ${area}`);
  for (const r of rows) console.log(`  ${String(r.n).padStart(3)}/${jobs.length} (${Math.round(100 * r.n / jobs.length)}%)  ${r.t.padEnd(22)} ${r.taught.length ? `taught in ${r.taught.length} course(s)` : '*** NOT IN ANY SYLLABUS ***'}`);
}
