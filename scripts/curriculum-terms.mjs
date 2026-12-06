#!/usr/bin/env node
// Do the exact words employers put in job descriptions appear in the syllabus? Searches every course's weekly plan, modules, tools and projects for each term.
//   node scripts/curriculum-terms.mjs            (built-in market terms per area)
import {readdirSync, readFileSync} from 'node:fs';
const dir = 'content/courses';
const courses = readdirSync(dir).filter(f => f.endsWith('.json')).map(f => ({id: f.replace('.json', ''), c: JSON.parse(readFileSync(`${dir}/${f}`, 'utf8'))}));
const text = c => JSON.stringify({m: c.modules, w: (c.weeks || []).map(w => ({t: w.title, th: w.theory, l: w.lab, h: w.homework, d: w.deliverable, o: w.outcomes})), tools: c.tools, p: c.projects, o: c.outcomes, one: c.oneLineOutcome}).toLowerCase();
const TEXT = new Map(courses.map(x => [x.id, text(x.c)]));
import {AREAS} from './market-terms.mjs';
const only = process.argv[2];
for (const [area, {scope, terms}] of Object.entries(AREAS)) {
  if (only && !area.toLowerCase().includes(only.toLowerCase())) continue;
  const inScope = courses.filter(x => scope.test(x.id)).map(x => x.id);
  console.log(`\n== ${area}\n   courses searched (${inScope.length}): ${inScope.slice(0, 12).join(', ')}${inScope.length > 12 ? ', …' : ''}`);
  for (const t of terms) { const hit = inScope.filter(id => TEXT.get(id).includes(t)); console.log(`   ${hit.length ? '✓' : '✗ MISSING'}  ${t.padEnd(22)} ${hit.length ? `${hit.length} course(s): ${hit.slice(0, 4).join(', ')}${hit.length > 4 ? ', …' : ''}` : ''}`); }
}
