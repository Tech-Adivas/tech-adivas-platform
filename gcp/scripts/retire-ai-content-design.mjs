// Catalogue retirement of "AI-Assisted Content and Design" (merged into Digital Marketing with AI and AI for Sales and Marketing, 2026-10-25).
// Preserves every curriculum version, fee and historical record; only sets active=0. Refuses to run if anyone is still actively enrolled.
// Run only after the owner approves, with the same job pattern as consolidate-office.mjs.
import{Pool}from'pg';import{randomUUID}from'node:crypto';
const p=new Pool({max:1});const db=await p.connect();
const old='ai-content-design';
try{await db.query('BEGIN');await db.query('LOCK TABLE enrolments IN SHARE MODE');
const rows=(await db.query('SELECT id,title,active FROM courses WHERE id=$1 FOR UPDATE',[old])).rows;
if(rows.length!==1)throw Error('Course not found: '+old);
const n=Number((await db.query('SELECT count(*) AS n FROM enrolments WHERE course_id=$1 AND active=1',[old])).rows[0].n);
if(n)throw Error('Active enrolments require an explicit transfer plan; no changes applied');
const open=Number((await db.query("SELECT count(*) AS n FROM batches WHERE course_id=$1 AND status IN ('planned','open','running')",[old])).rows[0].n);
if(open)throw Error('Planned, open or running batches exist for this course; close or move them first; no changes applied');
await db.query('UPDATE courses SET active=0 WHERE id=$1',[old]);
await db.query('INSERT INTO audit(id,actor,role,action,resource,created) VALUES($1,$2,$3,$4,$5,$6)',[randomUUID(),'ai-content-design-retirement','operator','course-retired',old,Date.now()]);
await db.query('COMMIT');console.log('AI_CONTENT_DESIGN_RETIRED '+JSON.stringify({retired:old,activeEnrolments:n,openBatches:open,historyPreserved:true}));
}catch(e){await db.query('ROLLBACK');throw e}finally{db.release();await p.end()}
