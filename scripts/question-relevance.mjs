// Checks that each practice question belongs to the course it is stored in: how many of the question's key words appear in that course's own
// syllabus, weekly plan, lessons and outcomes, and whether another course matches it much better.
//   node scripts/question-relevance.mjs [course-id ...]      (writes scripts/out/question-relevance.json too)
import {readFileSync, readdirSync, mkdirSync, writeFileSync} from 'node:fs';
const STOP = new Set('the a an and or of to in on for with is are was were be been it its as at by from that this these those which what when where who how why you your they their them can will would should could do does did not no yes into than then also use used using about after before between each per any all one two three four five new more most less only over under same such via vs'.split(' '));
const stem = w => w.replace(/(ing|ed|es|s|ly)$/,'');
const toks = s => (String(s).toLowerCase().match(/[a-z][a-z0-9+#.]{2,}/g) || []).map(w => w.replace(/\.+$/,'')).filter(w => w.length >= 4 && !STOP.has(w)).map(stem);
const files = readdirSync('content/courses').filter(f => f.endsWith('.json')), courses = {};
for (const f of files) { const c = JSON.parse(readFileSync('content/courses/' + f, 'utf8'));
  const text = [c.oneLineOutcome, ...(c.outcomes ?? []).map(o => o.text ?? o), ...(c.tools ?? []), ...c.modules.flatMap(m => [m.title, m.objective]), ...c.weeks.flatMap(w => [w.title, ...(w.theory ?? []), w.lab, w.deliverable, w.checkpoint]), ...(c.syllabus?.modules ?? []).flatMap(m => [m.title, ...(m.units ?? []), m.labBrief]), ...(c.lessons ?? []).flatMap(l => [l.title, l.explain, ...(l.steps ?? [])]), ...(c.projects ?? []).flatMap(p => [p.title, p.problem, ...(p.tasks ?? [])])].filter(Boolean).join(' ');
  courses[c.id] = {c, set: new Set(toks(text))}; }
const df = new Map(); for (const {set} of Object.values(courses)) for (const t of set) df.set(t, (df.get(t) || 0) + 1);
const N = Object.keys(courses).length, idf = t => Math.log((N + 1) / ((df.get(t) || 0) + 1)) + 0.1;
const qText = q => [q.skill, q.en.q, q.en.scenario, ...(q.en.options ?? []), ...(q.en.items ?? []), ...(q.en.pairs ?? []).flatMap(p => [p.l, p.r]), q.en.explain].filter(Boolean).join(' ');
const cover = (q, set) => { const ts = [...new Set(toks(qText(q)))]; let tot = 0, hit = 0; for (const t of ts) { const w = idf(t); tot += w; if (set.has(t)) hit += w; } return tot ? hit / tot : 0; };
const only = process.argv.slice(2), report = {};
for (const [id, {c, set}] of Object.entries(courses)) {
  if (only.length && !only.includes(id)) continue;
  const rows = c.questions.map(q => { const own = cover(q, set); let best = {id: '', s: 0}; for (const [oid, o] of Object.entries(courses)) if (oid !== id) { const s = cover(q, o.set); if (s > best.s) best = {id: oid, s}; } return {id: q.id, tier: q.tier, week: q.week, own: +own.toFixed(2), better: best.s > own + 0.12 ? best : null, text: q.en.q.slice(0, 90)}; });
  const low = rows.filter(r => r.own < 0.38 || r.better);
  report[id] = {questions: rows.length, low: low.length, misplaced: rows.filter(r => r.better).length, rows: low};
}
mkdirSync('scripts/out', {recursive: true}); writeFileSync('scripts/out/question-relevance.json', JSON.stringify(report, null, 1));
for (const [id, r] of Object.entries(report)) console.log(id.padEnd(50), String(r.questions).padStart(4), 'q  low', String(r.low).padStart(3), ' better elsewhere', String(r.misplaced).padStart(3));
