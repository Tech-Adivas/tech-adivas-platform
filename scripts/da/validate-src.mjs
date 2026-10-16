// Checks the authored SOURCE files of the Data Analytics & Power BI course before they are assembled.
//   node scripts/da/validate-src.mjs lessons M3 [M4 …]     lesson files content/da/src/lessons/<module>.json
//   node scripts/da/validate-src.mjs questions M3 [...]     question files content/da/src/questions/<module>.json
//   node scripts/da/validate-src.mjs labs                   content/da/src/labs.json
//   node scripts/da/validate-src.mjs all                    everything that exists
// Prints every problem (not just the first) and exits 1 when there are any. Tokens are resolved and every "@run" SQL example is executed.
import {readFileSync, existsSync} from 'node:fs';
import {loadLib} from '../../tests/load-ts.mjs';
import {MODULES, PLAN, build} from './plan.mjs';
import {PACK_IDS} from './datasets.mjs';
import {resolve, runExample, sqlKeys, hasTokens} from './tokens.mjs';
import {readParts} from './src-io.mjs';

const lib = await loadLib(['course-content']), CC = await lib('course-content');
const SRC = 'content/da/src', plan = build(), planIds = plan.lessons.map(l => l.id), byId = Object.fromEntries(plan.lessons.map(l => [l.id, l]));
export const QUESTION_COUNTS = {M1: 20, M2: 35, M3: 40, M4: 40, M5: 55, M6: 25, M7: 15, M8: 20};
export const STYLES = ['concept', 'scenario', 'data_interpretation', 'calculation', 'sql_analysis', 'dax_troubleshooting', 'pq_troubleshooting', 'dashboard_evaluation', 'excel_formula', 'ordering', 'matching'];
const isStr = (x, min = 1, max = 100000) => typeof x === 'string' && x.trim().length >= min && x.length <= max;
const errs = [], err = (w, m) => errs.push(`${w}: ${m}`);
const forbidden = /guarantee|100% placement|assured job|microsoft (certified|certificate)|official microsoft|PL-300 (certificate|certification) (issued|awarded)|accredited by|AICTE approved|\bIIT\b|NPTEL/i;
const LANGS = ['sql', 'dax', 'm', 'excel', 'text'];

async function tokensOk(where, v) {
  const walk = async (x, p) => {
    if (typeof x === 'string') { if (hasTokens(x)) { try { await resolve(x); } catch (e) { err(where + p, 'token problem: ' + e.message); } } if (forbidden.test(x)) err(where + p, 'prohibited claim: ' + x.match(forbidden)[0]); if (/\bTODO\b|lorem ipsum|placeholder/i.test(x)) err(where + p, 'placeholder text'); }
    else if (Array.isArray(x)) for (const [i, y] of x.entries()) await walk(y, `[${i}]`);
    else if (x && typeof x === 'object') for (const [k, y] of Object.entries(x)) await walk(y, '.' + k);
  };
  await walk(v, '');
}

async function lessons(mod, partial = false) {
  let parts; try { parts = readParts('lessons', mod); } catch (e) { return err(`lessons ${mod}`, e.message); }
  const list = parts.list, file = `${SRC}/lessons/${mod}*.json`; if (!list.length) return err(file, 'missing');
  const want = PLAN[mod].map((_, i) => `${mod}-L${String(i + 1).padStart(2, '0')}`);
  if (partial) { const seen = new Set(); for (const l of list) { if (!want.includes(l?.id)) err(file, `unknown lesson id ${l?.id}`); if (seen.has(l?.id)) err(file, `duplicate lesson id ${l?.id}`); seen.add(l?.id); } }
  else if (list.map(l => l?.id).join() !== want.join()) return err(file, `parts together must hold exactly these ids in this order: ${want.join(', ')}; found ${list.map(l => l?.id).join(', ')}`);
  for (const l of list) {
    const w = `${l.id} "${byId[l.id].title}"`, kind = byId[l.id].kind;
    const need = ['id', 'description', 'objectives', 'explain', 'topics', 'realWorld', 'steps', 'examples', 'worked', 'mistakes', 'troubleshooting', 'practice', 'takeaways', 'selfCheck', 'completion'];
    for (const k of need) if (l[k] === undefined) err(w, 'missing ' + k);
    const allowed = new Set([...need, 'datasets', 'diagram']); for (const k of Object.keys(l)) if (!allowed.has(k)) err(w, 'unknown field ' + k);
    if (!isStr(l.description, 40, 320)) err(w, 'description must be 40-320 characters');
    if (!Array.isArray(l.objectives) || l.objectives.length < 3 || l.objectives.length > 5 || !l.objectives.every(o => isStr(o, 15, 220))) err(w, 'objectives: 3-5 items of 15-220 characters, each starting with a verb');
    const minExplain = byId[l.id].minutes >= 60 ? 900 : 600; if (!isStr(l.explain, minExplain, 7000)) err(w, `explain must be ${minExplain}-7000 characters (paragraphs separated by a blank line); it has ${l.explain?.length ?? 0}`);
    if (!Array.isArray(l.topics) || l.topics.length < 2 || l.topics.length > 5 || !l.topics.every(t => isStr(t?.title, 3, 120) && Array.isArray(t.points) && t.points.length >= 2 && t.points.length <= 6 && t.points.every(p => isStr(p, 10, 400)))) err(w, 'topics: 2-5 {title, points[2-6 strings of 10-400 characters]}');
    if (!isStr(l.realWorld, 120, 1500)) err(w, 'realWorld must be 120-1500 characters and use the Tamarind Lane Retail case');
    if (!Array.isArray(l.steps) || l.steps.length < 3 || l.steps.length > 12 || !l.steps.every(s => isStr(s, 10, 500))) err(w, 'steps: 3-12 strings of 10-500 characters');
    if (!Array.isArray(l.examples) || l.examples.length < 1 || l.examples.length > 4) err(w, 'examples: 1-4 required');
    else for (const [i, e] of l.examples.entries()) {
      const ew = `${w} example ${i + 1}`;
      if (!LANGS.includes(e?.lang) || !isStr(e?.title, 3, 120) || !isStr(e?.code, 5, 3500)) { err(ew, `needs lang (${LANGS.join('/')}), title and code (5-3500 characters)`); continue; }
      if (e.note !== undefined && !isStr(e.note, 5, 500)) err(ew, 'note must be 5-500 characters');
      if (e.expected === '@run') {
        if (e.lang !== 'sql') err(ew, '"@run" is only for sql examples');
        else { try { e.expected = await runExample(e.code); if (/^\s*$/.test(e.expected)) err(ew, 'no result'); } catch (x) { err(ew, 'SQL did not run on the retail database: ' + x.message); } }
      } else if (e.expected !== undefined && !isStr(e.expected, 2, 1500)) err(ew, 'expected must be 2-1500 characters or "@run"');
      if (e.lang === 'sql' && e.expected === undefined) err(ew, 'a SQL example needs expected ("@run" runs it for you)');
      if ((e.lang === 'dax' || e.lang === 'excel' || e.lang === 'm') && e.expected === undefined && kind === 'P') err(ew, 'a practical DAX/Excel/M example needs an expected result (use {{inr:...}}-style tokens)');
    }
    if (!isStr(l.worked?.problem, 20, 900) || !isStr(l.worked?.solution, 40, 1800)) err(w, 'worked: problem (20-900) and solution (40-1800) required');
    if (!Array.isArray(l.mistakes) || l.mistakes.length < 2 || l.mistakes.length > 5 || !l.mistakes.every(m => isStr(m, 20, 500))) err(w, 'mistakes: 2-5 strings of 20-500 characters');
    if (!Array.isArray(l.troubleshooting) || l.troubleshooting.length < 2 || l.troubleshooting.length > 4 || !l.troubleshooting.every(t => isStr(t?.problem, 10, 300) && isStr(t?.fix, 20, 600))) err(w, 'troubleshooting: 2-4 {problem, fix}');
    if (!Array.isArray(l.practice) || l.practice.length < 2 || l.practice.length > 4 || !l.practice.every(p => isStr(p, 25, 600))) err(w, 'practice: 2-4 exercises of 25-600 characters');
    if (!Array.isArray(l.takeaways) || l.takeaways.length < 3 || l.takeaways.length > 5 || !l.takeaways.every(t => isStr(t, 10, 250))) err(w, 'takeaways: 3-5 strings of 10-250 characters');
    if (!Array.isArray(l.selfCheck) || l.selfCheck.length !== 3 || !l.selfCheck.every(s => isStr(s?.q, 15, 400) && isStr(s?.a, 10, 700))) err(w, 'selfCheck: exactly 3 {q, a}');
    if (!isStr(l.completion, 40, 400)) err(w, 'completion: 40-400 characters saying what the learner must have done to count the lesson as complete');
    if (l.datasets !== undefined && (!Array.isArray(l.datasets) || !l.datasets.every(d => PACK_IDS.includes(d)))) err(w, `datasets must be ids from ${PACK_IDS.join(', ')}`);
    if (l.diagram !== undefined) CC.validateDiagram(l.diagram, w + '.diagram', errs);
    await tokensOk(w, l);
  }
}

async function questions(spec) {
  const m = /^(M\d)(?:\.([a-z0-9]+):(\d+))?$/.exec(spec); if (!m) return err('questions ' + spec, 'use M3 (all parts) or M3.a:20 (one part, with its count)');
  const mod = m[1], part = m[2]; let list;
  try { list = part ? JSON.parse(readFileSync(`${SRC}/questions/${mod}.${part}.json`, 'utf8')) : readParts('questions', mod).list; } catch (e) { return err(`questions ${spec}`, e.message); }
  const file = `${SRC}/questions/${mod}${part ? '.' + part : ''}.json`, expected = part ? Number(m[3]) : QUESTION_COUNTS[mod];
  if (!Array.isArray(list) || list.length !== expected) return err(file, `needs exactly ${expected} questions, has ${Array.isArray(list) ? list.length : 'none'}`);
  const lessonIds = new Set(planIds.filter(i => i.startsWith(mod + '-')));
  for (const [n, q] of list.entries()) {
    const w = `${mod} question ${n + 1} ("${String(q?.en?.q).slice(0, 50)}")`;
    if (!lessonIds.has(q.lessonRef)) { err(w, `lessonRef must be one of ${[...lessonIds][0]}…${[...lessonIds].at(-1)}`); continue; }
    if (!STYLES.includes(q.style)) err(w, `style must be one of ${STYLES.join(', ')}`);
    if (!['college', 'professional'].includes(q.tier)) err(w, 'tier must be college or professional');
    const shaped = {...q, id: 'x', week: byId[q.lessonRef].week}; for (const e of CC.validateQuestionShape(shaped, 12)) err(w, e.replace(/^question x/, '').trim());
    const keys = Object.keys(q).filter(k => !['lessonRef', 'style', 'tier', 'type', 'skill', 'difficulty', 'marks', 'en', 'ta', 'answer', 'caseGroup'].includes(k)); if (keys.length) err(w, 'unknown field(s) ' + keys.join(', '));
    if (q.difficulty === 3 && q.marks < 2) err(w, 'difficulty 3 questions carry 2 marks');
    if (q.type === 'mcq' && q.en?.options && q.answer !== undefined) { const lens = q.en.options.map(o => o.length); if (lens[q.answer] === Math.max(...lens) && Math.max(...lens) > 2 * (lens.reduce((a, b) => a + b, 0) / lens.length)) err(w, 'the correct option is much longer than the others (a giveaway)'); }
    await tokensOk(w, q);
  }
  const dist = [1, 2, 3].map(d => list.filter(q => q.difficulty === d).length), types = new Set(list.map(q => q.type)), styles = new Set(list.map(q => q.style));
  if (list.length >= 15 && (dist[0] < list.length * 0.15 || dist[2] < list.length * 0.15)) err(file, `difficulty mix ${dist.join('/')} is too lopsided (each of easy and hard needs at least 15%)`);
  if (!part && list.length >= 20 && (!types.has('multi') || styles.size < 4)) err(file, 'use multi-select questions and at least 4 different styles');
}

async function labs(part) {
  const all = Array.from({length: 18}, (_, i) => `DA-L${String(i + 1).padStart(2, '0')}`), codes = part === 1 ? all.slice(0, 9) : part === 2 ? [...all.slice(9), 'DA-CAP'] : [...all, 'DA-CAP'];
  const files = part ? [`${SRC}/labs.part${part}.json`] : [`${SRC}/labs.part1.json`, `${SRC}/labs.part2.json`], list = [];
  for (const f of files) { if (!existsSync(f)) return err(f, 'missing'); try { list.push(...JSON.parse(readFileSync(f, 'utf8'))); } catch (e) { return err(f, 'invalid JSON: ' + e.message); } }
  const file = files.join(' + ');
  if (list.map(l => l?.code).join() !== codes.join()) return err(file, `must hold exactly these labs in this order: ${codes.join(', ')}`);
  for (const l of list) {
    const w = l.code, planned = plan.lessons.filter(x => x.lab === l.code);
    const need = ['code', 'title', 'objective', 'difficulty', 'prerequisites', 'software', 'datasets', 'scenario', 'steps', 'expectedOutput', 'verification', 'submission', 'rubric', 'competencies', 'commonProblems'];
    for (const k of need) if (l[k] === undefined) err(w, 'missing ' + k);
    for (const k of Object.keys(l)) if (![...need, 'trainerNote'].includes(k)) err(w, 'unknown field ' + k);
    if (!isStr(l.title, 8, 120) || !isStr(l.objective, 60, 600) || !isStr(l.scenario, 120, 1500)) err(w, 'title (8-120), objective (60-600) and scenario (120-1500) required');
    if (!['Beginner', 'Intermediate', 'Advanced'].includes(l.difficulty)) err(w, 'difficulty must be Beginner, Intermediate or Advanced');
    if (!Array.isArray(l.prerequisites) || !l.prerequisites.length || !l.prerequisites.every(p => isStr(p, 8, 200))) err(w, 'prerequisites: 1+ strings');
    if (!Array.isArray(l.software) || !l.software.length || !l.software.every(s => isStr(s?.name, 3, 80) && isStr(s?.note, 10, 300))) err(w, 'software: [{name, note}] (give a free option and say so when a tool is Windows-only or paid)');
    if (!Array.isArray(l.datasets) || !l.datasets.every(d => PACK_IDS.includes(d)) || l.datasets.length > 3) err(w, `datasets: up to 3 ids from ${PACK_IDS.join(', ')}`);
    if (!Array.isArray(l.steps) || l.steps.length < 6 || l.steps.length > 16 || !l.steps.every(s => isStr(s?.title, 5, 120) && isStr(s?.detail, 40, 900))) err(w, 'steps: 6-16 {title (5-120), detail (40-900)} with concrete actions');
    if (!isStr(l.expectedOutput, 80, 1800)) err(w, 'expectedOutput: 80-1800 characters, with tokens for every figure');
    if (!Array.isArray(l.verification) || l.verification.length < 4 || l.verification.length > 10 || !l.verification.every(v => isStr(v, 20, 400))) err(w, 'verification: 4-10 checks, each stating a value or condition the learner can test');
    if (!Array.isArray(l.submission?.files) || !l.submission.files.length || !l.submission.files.every(f => isStr(f, 8, 200)) || !isStr(l.submission?.notes, 20, 600)) err(w, 'submission: {files: [..], notes}');
    if (!Array.isArray(l.rubric) || l.rubric.length < 3 || l.rubric.length > 8 || l.rubric.reduce((a, r) => a + r.weight, 0) !== 100 || !l.rubric.every(r => isStr(r?.criterion, 8, 150) && Number.isInteger(r.weight) && r.weight >= 5 && isStr(r?.descriptor, 20, 400))) err(w, 'rubric: 3-8 {criterion, weight (integer >= 5), descriptor}, weights summing to 100');
    if (!Array.isArray(l.competencies) || l.competencies.length < 3 || l.competencies.length > 6 || !l.competencies.every(c => isStr(c, 12, 120))) err(w, 'competencies: 3-6 statements of 12-120 characters, e.g. "Writes a LEFT JOIN that keeps unmatched rows"');
    if (!Array.isArray(l.commonProblems) || l.commonProblems.length < 2 || !l.commonProblems.every(c => isStr(c?.problem, 10, 300) && isStr(c?.fix, 20, 500))) err(w, 'commonProblems: 2+ {problem, fix}');
    if (l.trainerNote !== undefined && !isStr(l.trainerNote, 20, 1500)) err(w, 'trainerNote 20-1500');
    if (l.code !== 'DA-CAP' && !planned.length) err(w, 'no lesson in the plan belongs to this lab');
    await tokensOk(w, l);
  }
  if (part !== 1) { const draftFile = `${SRC}/ai_drafts_to_verify.txt`; if (!existsSync(draftFile)) err(file, 'content/da/src/ai_drafts_to_verify.txt is missing (the AI lab dataset DS-07)'); }
}

const args = process.argv.slice(2), partial = args.includes('--partial'), [what, ...mods] = args.filter(a => !a.startsWith('--'));
const all = what === 'all', has = (kind, m) => readParts(kind, m).files.length > 0;
if (what === 'lessons' || all) for (const m of (all ? MODULES.map(x => x.id) : mods)) if (!all || has('lessons', m)) await lessons(m, partial);
if (what === 'questions' || all) for (const m of (all ? Object.keys(QUESTION_COUNTS) : mods)) if (!all || has('questions', m)) await questions(m);
if (what === 'labs' || all) { const part = args.includes('--part1') ? 1 : args.includes('--part2') ? 2 : 0; if (!all || existsSync(`${SRC}/labs.part1.json`)) await labs(part); }
if (!what) { console.log('usage: validate-src.mjs lessons <M1..> [--partial] | questions <M1|M3.a:20..> | labs | all'); process.exit(2); }
console.log(errs.length ? errs.map(e => '✗ ' + e).join('\n') + `\n\n${errs.length} problem(s)` : 'ok');
process.exit(errs.length ? 1 : 0);
