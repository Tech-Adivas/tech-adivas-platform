// One-off, run after release 108: the two renamed courses get their new titles in the database (ids, history and enrolments do not change).
// Guarded: a title is changed only if it still has the old value. Without --apply it only reports (the transaction is rolled back).
const {Pool} = require('pg'), crypto = require('crypto');
const map = [['advanced-excel-power-bi', 'Advanced Excel + Power BI', 'Advanced Excel, Power BI & Business Reporting'], ['data-analytics-power-bi', 'Data Analytics & Power BI', 'Applied Data Analytics & Business Intelligence']];
const apply = process.env.RENAME_APPLY === '1';
(async () => {
  const pool = new Pool({max: 1}), db = await pool.connect();
  try {
    await db.query('BEGIN');
    for (const [id, was, now] of map) {
      const r = (await db.query('SELECT title FROM courses WHERE id=$1 FOR UPDATE', [id])).rows[0];
      console.log(id, '->', r ? JSON.stringify(r.title) : 'NOT FOUND');
      if (r && r.title === was && apply) { await db.query('UPDATE courses SET title=$1 WHERE id=$2', [now, id]); await db.query('INSERT INTO audit(id,actor,role,action,resource,created) VALUES($1,$2,$3,$4,$5,$6)', [crypto.randomUUID(), 'approved-course-rename', 'operator', 'course-title-update', id, Date.now()]); console.log('  renamed to', JSON.stringify(now)); }
    }
    await db.query(apply ? 'COMMIT' : 'ROLLBACK');
  } catch (e) { await db.query('ROLLBACK'); throw e; } finally { db.release(); await pool.end(); }
})().catch(e => { console.error(e.message); process.exit(1); });
