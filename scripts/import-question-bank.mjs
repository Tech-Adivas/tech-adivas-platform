// Imports the institute's 2026 question banks (content/question-banks/*.json) as UNAPPROVED DRAFTS.
// Nothing imported can reach a learner until a trainer submits it and a different academic reviewer approves it.
//   node scripts/import-question-bank.mjs                         all banks whose course exists in the database
//   node scripts/import-question-bank.mjs computer-basics         one course
//   DRY_RUN=1 node scripts/import-question-bank.mjs               count only, write nothing
// Safe to repeat: a question is skipped when its id exists or the course already holds the same English question. Uses the PG* variables, like the other jobs.
import {readdirSync, readFileSync} from 'node:fs';
import {Pool} from 'pg';

const pool = new Pool({max: 1, connectionTimeoutMillis: 10000}), wanted = process.argv.slice(2), dry = !!process.env.DRY_RUN;
const key = (type, q) => `${type}|${String(q).toLowerCase().replace(/\s+/g, ' ')}`;
let added = 0, present = 0, similar = 0; const missing = [];
try {
  const ids = readdirSync('content/question-banks').filter(f => f.endsWith('.json')).map(f => f.replace('.json', '')).filter(id => !wanted.length || wanted.includes(id));
  for (const id of ids) {
    if (!(await pool.query('SELECT 1 FROM courses WHERE id=$1', [id])).rowCount) { missing.push(id); continue; }
    const have = new Set((await pool.query('SELECT type,body FROM questions WHERE course_id=$1', [id])).rows.map(r => key(r.type, JSON.parse(r.body)?.en?.q)));
    const list = JSON.parse(readFileSync(`content/question-banks/${id}.json`, 'utf8'));
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      let a = 0, p = 0, s = 0;
      for (const q of list) {
        if (have.has(key(q.type, q.en.q))) { s++; continue; }
        if (dry) { a++; continue; }
        const r = await client.query(
          `INSERT INTO questions(id,course_id,week,module_ref,lesson_ref,outcome,case_group,skill,tier,type,difficulty,marks,body,diagram,source,review_status,created_by,created)
           VALUES($1,$2,$3,$4,$13,'',$5,$6,$7,$8,$9,$10,$11,NULL,'ai_assisted_draft','draft','bank-import',$12) ON CONFLICT(id) DO NOTHING`,
          [q.id, id, q.week, q.moduleRef || '', q.caseGroup || '', q.skill, q.tier, q.type, q.difficulty, q.marks, JSON.stringify({en: q.en, ta: q.ta}), Date.now(), q.lessonRef || '']);
        if (r.rowCount) { await client.query('INSERT INTO question_keys(question_id,answer) VALUES($1,$2)', [q.id, JSON.stringify(q.answer)]); a++; } else p++;
      }
      await client.query(dry ? 'ROLLBACK' : 'COMMIT');
      console.log(`${id}: ${dry ? 'would add' : 'added'} ${a}, already present ${p}, same question already in the bank ${s}`);
      added += a; present += p; similar += s;
    } catch (e) { await client.query('ROLLBACK'); throw e; } finally { client.release(); }
  }
  console.log(`Total ${dry ? 'would add' : 'added'} ${added} draft questions (${present} ids present, ${similar} duplicates skipped).` + (missing.length ? ` Courses not in the database: ${missing.join(', ')}` : ''));
} finally { await pool.end(); }
