// Audits the Skill Challenge: structural checks on every subject x level, and an export of one full challenge per subject and level for a human/AI read.
//   node scripts/challenge-audit.mjs            -> prints the structural report
//   node scripts/challenge-audit.mjs export DIR  -> also writes DIR/<tier>.json (questions with correct answers and explanations)
import {mkdirSync, writeFileSync} from 'node:fs';
import {loadLib} from '../tests/load-ts.mjs';
const load = await loadLib(['challenge', 'taxonomy', 'content-store', 'course-content']);
const C = await load('challenge'), T = await load('taxonomy');
const subjects = T.subjects.map(s => s.id), tiers = ['school', 'college', 'professional'];
const problems = [], stats = [];
const ansText = (q, l) => { const o = q[l]; if (q.type === 'mcq') return o.options[q.answer]; if (q.type === 'multi') return q.answer.map(i => o.options[i]); if (q.type === 'sequence') return o.items; return o.pairs.map(p => p.l + ' -> ' + p.r); };
const exportDir = process.argv[2] === 'export' ? process.argv[3] : null; const out = {school: [], college: [], professional: []};
for (const s of subjects) for (const t of tiers) {
  let min = 99, topUp = 0, seeds = 12, sizes = new Set(), diag = [], levels = new Map(), diff = [0, 0, 0, 0];
  for (let k = 0; k < seeds; k++) {
    const picks = C.selectQuestions(s, t, 'audit-' + k); sizes.add(picks.length); min = Math.min(min, picks.length);
    const ids = new Set(picks.map(p => p.content.id + ':' + p.q.id)); if (ids.size !== picks.length) problems.push(`${s}/${t}: repeated question in a challenge`);
    const stems = picks.map(p => p.q.en.q.trim().toLowerCase()); if (new Set(stems).size !== stems.length) problems.push(`${s}/${t}: two questions with the same wording`);
    diag.push(picks.filter(p => p.q.diagram).length); topUp += picks.filter(p => p.course.subject !== s).length;
    for (const p of picks) { levels.set(p.course.level, (levels.get(p.course.level) || 0) + 1); diff[p.q.difficulty]++; }
  }
  const first = C.selectQuestions(s, t, 'audit-0');
  for (const p of first) {
    const q = p.q, e = q.en;
    if (q.type === 'mcq') { if (!Number.isInteger(q.answer) || q.answer < 0 || q.answer >= e.options.length) problems.push(`${p.content.id}:${q.id} answer index invalid`); if (new Set(e.options.map(x => x.trim().toLowerCase())).size !== e.options.length) problems.push(`${p.content.id}:${q.id} duplicate options`); }
    if (!e.explain && !e.why && !e.explanation) { /* shape varies: checked by the content validator */ }
    if (t === 'school' && !q.ta?.q) problems.push(`${p.content.id}:${q.id} school question without Tamil`);
    if (/lorem|todo|tbd|xxx/i.test(JSON.stringify(e))) problems.push(`${p.content.id}:${q.id} placeholder text`);
    out[t].push({subject: s, course: p.content.id, courseLevel: p.course.level, id: q.id, type: q.type, difficulty: q.difficulty, hasDiagram: !!q.diagram, question: e.q, scenario: e.scenario, options: e.options ?? e.items ?? e.pairs, correct: ansText(q, 'en'), explanation: e.explain ?? e.explanation ?? e.why ?? e.rationale ?? null, raw: undefined});
  }
  stats.push({s, t, min, sizes: [...sizes].join('/'), avgDiagrams: (diag.reduce((a, b) => a + b, 0) / seeds).toFixed(1), topUpPct: Math.round(100 * topUp / (seeds * 15)), levels: [...levels].map(([l, n]) => `${l}:${Math.round(100 * n / (seeds * 15))}%`).join(' '), diff: `d1 ${diff[1]} d2 ${diff[2]} d3 ${diff[3]}`});
}
for (const x of stats) console.log(`${x.s.padEnd(18)} ${x.t.padEnd(13)} size ${x.sizes.padEnd(3)} diagrams ${x.avgDiagrams.padEnd(4)} topped-up ${String(x.topUpPct).padStart(3)}%  levels ${x.levels}  ${x.diff}`);
console.log(problems.length ? '\nPROBLEMS:\n' + [...new Set(problems)].slice(0, 40).join('\n') : '\nno structural problems');
if (exportDir) { mkdirSync(exportDir, {recursive: true}); for (const t of tiers) writeFileSync(`${exportDir}/${t}.json`, JSON.stringify(out[t], null, 1)); console.log('exported to', exportDir); }
