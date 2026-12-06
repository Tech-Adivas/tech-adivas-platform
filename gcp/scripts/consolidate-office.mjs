// Approved catalogue retirement. Preserve all curriculum versions, fees and historical records.
import{Pool}from'pg';import{randomUUID}from'node:crypto';
const p=new Pool({max:1});const db=await p.connect();
const old='complete-beginner-complete-beginner-office-programme',keep='office-office-skills-word-excel-powerpoint';
try{await db.query('BEGIN');await db.query('LOCK TABLE enrolments IN SHARE MODE');
const rows=(await db.query('SELECT id,title,active FROM courses WHERE id=ANY($1) FOR UPDATE',[[old,keep]])).rows;
if(rows.length!==2)throw Error('Expected both Office courses');
const n=Number((await db.query('SELECT count(*) AS n FROM enrolments WHERE course_id=$1 AND active=1',[old])).rows[0].n);
if(n)throw Error('Active enrolments require an explicit transfer plan; no changes applied');
await db.query('UPDATE courses SET active=0 WHERE id=$1',[old]);
await db.query('UPDATE courses SET title=$1,summary=$2 WHERE id=$3',['Office Productivity: Word, Excel & PowerPoint','Create professional Word documents, Excel worksheets and PowerPoint presentations. A beginner bridge covers computer, file and email basics before the eight-week programme.',keep]);
await db.query('INSERT INTO audit(id,actor,role,action,resource,created) VALUES($1,$2,$3,$4,$5,$6)',[randomUUID(),'office-consolidation','operator','course-retired',old,Date.now()]);
await db.query('COMMIT');console.log('OFFICE_CONSOLIDATED '+JSON.stringify({retired:old,retained:keep,activeEnrolments:n,historyPreserved:true}));
}catch(e){await db.query('ROLLBACK');throw e}finally{db.release();await p.end()}
