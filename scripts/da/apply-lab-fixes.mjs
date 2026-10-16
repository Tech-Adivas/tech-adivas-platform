// Applies the lab-text corrections recorded by the technical review (content/da/review/lab-fixes-*.json) to the lab sources.
//   node scripts/da/apply-lab-fixes.mjs         applies every entry whose path exists; prints what it changed and anything it could not place
// An entry is {lab, field, newText}; `field` is a path like  steps[2].detail  or  commonProblems[0].fix  or  scenario.  DA-EXAM and DA-VIVA live in course.json (assessmentsExtra).
import {readFileSync, writeFileSync, readdirSync} from 'node:fs';
const R = 'content/da/review', S = 'content/da/src';
const files = {p1: `${S}/labs.part1.json`, p2: `${S}/labs.part2.json`, course: `${S}/course.json`};
const data = Object.fromEntries(Object.entries(files).map(([k, f]) => [k, JSON.parse(readFileSync(f, 'utf8'))]));
const find = code => { for (const k of ['p1', 'p2']) { const o = data[k].find(l => l.code === code); if (o) return o; } return data.course.assessmentsExtra.find(l => l.code === code); };
const steps = path => [...path.matchAll(/([A-Za-z_]+)|\[(\d+)\]/g)].map(m => m[1] ?? Number(m[2]));
let applied = 0; const unplaced = [];
for (const f of readdirSync(R).filter(f => /^lab-fixes-.*\.json$/.test(f)).sort()) {
  for (const e of JSON.parse(readFileSync(`${R}/${f}`, 'utf8'))) {
    const lab = find(e.lab); if (!lab) { unplaced.push(`${f}: no lab ${e.lab}`); continue; }
    const p = steps(e.field); let o = lab; for (const k of p.slice(0, -1)) o = o?.[k];
    const last = p.at(-1); if (o === undefined || o === null || !(last in Object(o))) { unplaced.push(`${f}: ${e.lab} ${e.field} does not exist`); continue; }
    if (o[last] !== e.newText) { o[last] = e.newText; applied++; }
  }
}
for (const [k, f] of Object.entries(files)) writeFileSync(f, JSON.stringify(data[k], null, k === 'course' ? 2 : 1) + '\n');
console.log(`${applied} lab text change(s) applied.` + (unplaced.length ? '\nNot placed:\n' + unplaced.join('\n') : ''));
