// Imports the drafted question content (content/courses/*.json) into the question bank as UNAPPROVED DRAFTS, marked public_practice:
// these items are shown with answers on the public website, so lib/quiz.ts refuses them in any approved or published quiz.
// Nothing imported can reach a learner until a trainer submits it and an academic reviewer (not the author) approves it.
//   npm run import-questions            all courses present in the database
//   npm run import-questions -- dca cloud-devops
// Uses the PG* environment variables, like the other database jobs.
import {readdirSync, readFileSync} from 'node:fs';
import {Pool} from 'pg';

const pool = new Pool({max: 1, connectionTimeoutMillis: 10000});
const wanted = process.argv.slice(2);
let imported = 0, skipped = 0, missing = [];
try {
  const ids = readdirSync('content/courses').filter(f => f.endsWith('.json')).map(f => f.replace('.json', '')).filter(id => !wanted.length || wanted.includes(id));
  for (const id of ids) {
    const exists = (await pool.query('SELECT 1 FROM courses WHERE id=$1', [id])).rowCount;
    if (!exists) { missing.push(id); continue; }
    const c = JSON.parse(readFileSync(`content/courses/${id}.json`, 'utf8'));
    const moduleOf = w => c.modules.find(m => m.weeks.includes(w))?.id || '';
    for (const q of c.questions) {
      const qid = `${id}:${q.id}`;
      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        const r = await client.query(
          `INSERT INTO questions(id,course_id,week,module_ref,outcome,skill,tier,type,difficulty,marks,body,diagram,source,review_status,created_by,created)
           VALUES($1,$2,$3,$4,'',$5,$6,$7,$8,$9,$10,$11,'public_practice','draft','content-import',$12) ON CONFLICT(id) DO NOTHING`,
          [qid, id, q.week, moduleOf(q.week), q.skill, q.tier, q.type, q.difficulty, q.marks, JSON.stringify({en: q.en, ta: q.ta}), q.diagram ? JSON.stringify(q.diagram) : null, Date.now()]);
        if (r.rowCount) { await client.query('INSERT INTO question_keys(question_id,answer) VALUES($1,$2)', [qid, JSON.stringify(q.answer ?? null)]); imported++; } else skipped++;
        await client.query('COMMIT');
      } catch (e) { await client.query('ROLLBACK'); throw e; } finally { client.release(); }
    }
  }
  console.log(`Imported ${imported} draft questions (${skipped} already present).` + (missing.length ? ` Courses not in the database yet (initialise the catalogue first): ${missing.join(', ')}` : ''));
} finally { await pool.end(); }
