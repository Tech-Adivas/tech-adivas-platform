// Run only after release approval; course IDs, history and enrolments are unchanged.
import {Pool} from 'pg';
if(!process.argv.includes('--apply'))throw Error('Approval required: pass --apply only after release approval.');
const pool=new Pool({max:1});const db=await pool.connect();
try{await db.query('BEGIN');const old=(await db.query('SELECT title FROM courses WHERE id=$1 FOR UPDATE',['computer-basics'])).rows[0];if(!old)throw Error('Course not found');await db.query('UPDATE courses SET title=$1 WHERE id=$2',['Computer Basics & Digital Confidence','computer-basics']);await db.query('INSERT INTO audit(id,actor,role,action,resource,created) VALUES($1,$2,$3,$4,$5,$6)',[crypto.randomUUID(),'approved-course-rename','operator','course-title-update','computer-basics',Date.now()]);await db.query('COMMIT');console.log('COMPUTER_BASICS_RENAMED');}catch(e){await db.query('ROLLBACK');throw e}finally{db.release();await pool.end()}
