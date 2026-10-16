// Prints a review sheet for one course: its weekly plan, then every practice question with its week, level, skill, correct answer and scope,
// plus automatic warnings (levels with too few questions, weeks with none, a question tagged to a week that does not exist).
//   node scripts/question-sheet.mjs <course-id> > sheet.md        node scripts/question-sheet.mjs all   (writes docs/adivas/research/question-review/sheets/)
import {readFileSync, readdirSync, mkdirSync, writeFileSync} from 'node:fs';
const answerText = q => { const e = q.en; if (q.type === 'mcq') return e.options[q.answer]; if (q.type === 'multi') return q.answer.map(i => e.options[i]).join(' / '); if (q.type === 'sequence') return e.items.join(' > '); return e.pairs.map(p => `${p.l} = ${p.r}`).join('; '); };
function sheet(id) {
  const c = JSON.parse(readFileSync(`content/courses/${id}.json`, 'utf8')), n = c.weeks.length, out = [];
  out.push(`# Question review sheet: ${id}\n`, `${n} weeks. Mark each question: KEEP / FIX (say what) / REPLACE / COURSE-ONLY (add "scope": "course" in the JSON).\n`, '## Weekly plan\n');
  for (const w of c.weeks) out.push(`- **Week ${w.n}: ${w.title}**: ${(w.theory || []).slice(0, 6).map(t => t.replace(/\s+/g, ' ').slice(0, 90)).join(' | ')}`);
  const per = {school: 0, college: 0, professional: 0}, weeks = new Set(); for (const q of c.questions) { per[q.tier]++; weeks.add(q.week); }
  out.push('\n## Automatic warnings\n');
  const warn = []; for (const [t, k] of Object.entries(per)) if (k < 8) warn.push(`${t}: only ${k} questions (aim for at least 8)`);
  for (const q of c.questions) if (!Number.isInteger(q.week) || q.week < 1 || q.week > n) warn.push(`${q.id}: week ${q.week} is outside 1..${n}`);
  const none = c.weeks.filter(w => !weeks.has(w.n)).map(w => w.n); if (n <= 12 && none.length) warn.push(`weeks with no question: ${none.join(', ')}`);
  const stems = new Map(); for (const q of c.questions) { const k = q.en.q.trim().toLowerCase(); if (stems.has(k)) warn.push(`${q.id} repeats the wording of ${stems.get(k)}`); else stems.set(k, q.id); }
  out.push(warn.length ? warn.map(w => '- ' + w).join('\n') : '- none');
  out.push('\n## Questions\n', '| Id | Level | Week | Course-only | Skill | Question | Correct answer | Your verdict |', '|---|---|---|---|---|---|---|---|');
  for (const q of [...c.questions].sort((a, b) => a.tier.localeCompare(b.tier) || a.week - b.week))
    out.push(`| ${q.id} | ${q.tier} | ${q.week} | ${q.scope ? 'yes' : ''} | ${q.skill} | ${q.en.q.replace(/\s+/g, ' ').replace(/\|/g, '/')} | ${answerText(q).replace(/\|/g, '/').slice(0, 140)} | |`);
  return out.join('\n') + '\n';
}
const arg = process.argv[2];
if (arg === 'all') { mkdirSync('docs/adivas/research/question-review/sheets', {recursive: true}); for (const f of readdirSync('content/courses').filter(f => f.endsWith('.json'))) { const id = f.replace('.json', ''); writeFileSync(`docs/adivas/research/question-review/sheets/${id}.md`, sheet(id)); } console.log('written'); }
else console.log(sheet(arg));
