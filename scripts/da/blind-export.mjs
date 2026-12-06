// Writes the question bank WITHOUT answers or explanations (sequence/match items shuffled) for independent solving, and compares solver answers with the keys.
//   node scripts/da/blind-export.mjs                 -> content/da/review/blind-<group>.json   (groups of about 42 questions)
//   node scripts/da/blind-export.mjs compare <file>  -> compares content/da/review/answers-<group>.json with the keys
import {readFileSync, writeFileSync, existsSync} from 'node:fs';
const bank = JSON.parse(readFileSync('content/question-banks/data-analytics-power-bi.json', 'utf8'));
const shuffle = (a, seed) => { const o = [...a]; let h = seed; for (let i = o.length - 1; i > 0; i--) { h = (Math.imul(h, 1103515245) + 12345) & 0x7fffffff; const j = h % (i + 1); [o[i], o[j]] = [o[j], o[i]]; } return o; };
const seedOf = id => [...id].reduce((a, c) => a * 31 + c.charCodeAt(0), 7) & 0x7fffffff;
const mode = process.argv[2];
if (mode !== 'compare') {
  const items = bank.map(q => {
    const e = q.en, base = {id: q.bankId, type: q.type, question: e.q, ...(e.scenario ? {scenario: e.scenario} : {})};
    if (q.type === 'mcq' || q.type === 'multi') return {...base, options: e.options, answerFormat: q.type === 'mcq' ? 'the 0-based index of the single best option' : 'an array of the 0-based indexes of ALL correct options'};
    if (q.type === 'sequence') return {...base, items: shuffle(e.items, seedOf(q.bankId)), answerFormat: 'the items rewritten in the correct order, as an array of the item texts'};
    return {...base, left: e.pairs.map(p => p.l), right: shuffle(e.pairs.map(p => p.r), seedOf(q.bankId)), answerFormat: 'an object mapping each left item to its matching right item'};
  });
  const size = 42, groups = Math.ceil(items.length / size);
  for (let g = 0; g < groups; g++) writeFileSync(`content/da/review/blind-${String.fromCharCode(97 + g)}.json`, JSON.stringify(items.slice(g * size, (g + 1) * size), null, 1));
  console.log(`${items.length} questions in ${groups} blind files`);
} else {
  const file = process.argv[3], ans = JSON.parse(readFileSync(file, 'utf8')); let ok = 0, bad = [];
  for (const [id, a] of Object.entries(ans)) {
    const q = bank.find(x => x.bankId === id); if (!q) { bad.push(id + ': unknown id'); continue; }
    let right;
    if (q.type === 'mcq') right = a === q.answer;
    else if (q.type === 'multi') right = Array.isArray(a) && [...a].sort().join() === [...q.answer].sort().join();
    else if (q.type === 'sequence') right = JSON.stringify(a) === JSON.stringify(q.en.items);
    else right = q.en.pairs.every(p => a?.[p.l] === p.r);
    right ? ok++ : bad.push(id);
  }
  console.log(`${ok} agree, ${bad.length} differ: ${bad.join(', ')}`);
}
