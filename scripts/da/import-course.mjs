// Creates the Data Analytics & Power BI labs and assessments as DRAFT assignments, with their dataset files, through the platform's own APIs
// (so permissions, validation and the audit trail all apply). Nothing created here is visible to learners: a trainer submits each draft for
// review and a different academic reviewer approves and publishes it (maker-checker).
//   BASE=http://localhost:3112 EMAIL=<staff email> PASSWORD=<password> node scripts/da/import-course.mjs [--dry-run]
// Needs a staff account allowed to manage assignments and edit content for the course (an academic head, institute administrator, or the assigned trainer).
// Safe to repeat: a piece of work whose code already exists for the course is skipped, and dataset files are only uploaded when something needs them.
import {readFileSync} from 'node:fs';
import {PACKS} from './datasets.mjs';
import {DATA} from './tokens.mjs';

const BASE = process.env.BASE, EMAIL = process.env.EMAIL, PASSWORD = process.env.PASSWORD, dry = process.argv.includes('--dry-run'), COURSE = 'data-analytics-power-bi';
if (!BASE || !EMAIL || !PASSWORD) { console.error('Set BASE, EMAIL and PASSWORD (see the header of this file).'); process.exit(2); }
const content = JSON.parse(readFileSync(`content/courses/${COURSE}.json`, 'utf8'));
let cookie = '';
const call = async (path, init = {}) => {
  const r = await fetch(BASE + path, {...init, headers: {Origin: BASE, Cookie: cookie, ...(init.headers || {})}});
  const set = r.headers.getSetCookie?.() || []; if (set.length) cookie = set.map(c => c.split(';')[0]).join('; ');
  const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(`${init.method || 'GET'} ${path}: ${r.status} ${j.error || ''}`.trim()); return j;
};
const post = (path, body) => call(path, {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(body)});

await post('/api/portal', {action: 'login', email: EMAIL, password: PASSWORD});
const have = new Set((await call(`/api/ops?op=assignments&course=${COURSE}`)).assignments.filter(a => a.state !== 'archived').map(a => a.code).filter(Boolean));
const todo = content.labs.filter(l => !have.has(l.code));
console.log(`${content.labs.length} labs and assessments in the content; ${have.size} already exist; ${todo.length} to create${dry ? ' (dry run)' : ''}.`);

const uploaded = {};
async function upload(packId) {
  if (uploaded[packId]) return uploaded[packId];
  const p = PACKS.find(x => x.id === packId), bytes = readFileSync(`${DATA}/packs/${p.file}`), form = new FormData();
  form.set('courseId', COURSE); form.append('files', new Blob([bytes]), p.file);
  const r = await fetch(BASE + '/api/files', {method: 'POST', headers: {Origin: BASE, Cookie: cookie}, body: form}), j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(`upload ${p.file}: ${r.status} ${j.error || ''}`); return (uploaded[packId] = j.id);
}
const brief = l => [l.objective, '', `Scenario: ${l.scenario}`, '', 'Your steps in brief:', ...l.steps.map((s, i) => `${i + 1}. ${s.title}`), '', `Submit: ${l.submission.files.join('; ')}. ${l.submission.notes}`, '', 'The full lab sheet (steps in detail, expected output, how to check your work and the rubric) is on your course page.'].join('\n').slice(0, 4900);
let made = 0;
for (const l of todo) {
  const isLab = l.kind !== 'assessment', body = {
    action: 'create-assignment', courseId: COURSE, week: l.week, title: `${l.code} ${l.title}`.slice(0, 150), brief: brief(l), rubric: l.rubric.map(r => ({criterion: r.criterion, weight: r.weight})), maxAttempts: l.code === 'DA-EXAM' ? 1 : l.code === 'DA-VIVA' ? 2 : 3,
    code: l.code, component: l.component || '', kind: isLab ? 'lab' : 'assignment',
    ...(isLab ? {labArea: 'analytics', expectedOutcome: l.expectedOutput.slice(0, 1000), competencies: l.competencies} : {}),
  };
  if (dry) { console.log(`would create ${l.code} "${l.title}" (week ${l.week}${isLab ? ', lab' : ', assessment'}, component ${l.component || 'none'}, ${l.datasets.length} dataset(s))`); continue; }
  if (isLab) body.exerciseFiles = await Promise.all(l.datasets.slice(0, 5).map(upload));
  const r = await post('/api/ops', body); made++; console.log(`created ${l.code} as draft (${r.id})`);
}
console.log(dry ? 'dry run: nothing written.' : `done: ${made} draft${made === 1 ? '' : 's'} created. A trainer submits each for review; an academic reviewer approves and publishes.`);
