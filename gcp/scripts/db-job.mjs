import {Pool} from 'pg';
import {readFile,readdir} from 'node:fs/promises';
import {createHash,randomBytes,pbkdf2Sync,randomUUID} from 'node:crypto';
const pool=new Pool({max:1,connectionTimeoutMillis:10000});
const command=process.argv[2];
try{
 if(command==='migrate'){
  const dir=process.env.MIGRATIONS_DIR||'gcp/migrations';if(!['gcp/migrations','gcp/migrations-business'].includes(dir))throw new Error('Unknown migration set');
  const client=await pool.connect();try{await client.query('BEGIN');await client.query('SELECT pg_advisory_xact_lock(1948642)');await client.query('CREATE TABLE IF NOT EXISTS schema_migrations(id TEXT PRIMARY KEY, hash TEXT NOT NULL, applied BIGINT NOT NULL)');
   for(const file of (await readdir(dir)).filter(x=>x.endsWith('.sql')).sort()){
    const sql=await readFile(dir+'/'+file,'utf8'),hash=createHash('sha256').update(sql).digest('hex'),exists=(await client.query('SELECT hash FROM schema_migrations WHERE id=$1',[file])).rows[0];
    if(exists){if(exists.hash!==hash)throw new Error('Applied migration changed');continue}
    await client.query(sql);await client.query('INSERT INTO schema_migrations(id,hash,applied) VALUES($1,$2,$3)',[file,hash,Date.now()]);
   }
   await client.query('COMMIT');console.log('Database migrations completed');
  }catch(e){await client.query('ROLLBACK');throw e}finally{client.release()}
 }else if(command==='bootstrap-admin'){
  const email=process.env.ADMIN_EMAIL?.trim().toLowerCase(),password=process.env.ADMIN_PASSWORD;
  if(!email||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||!password||password.length<16||password.length>128)throw new Error('Set ADMIN_EMAIL and a 16–128 character ADMIN_PASSWORD secret');
  const salt=randomBytes(16).toString('hex'),hash=pbkdf2Sync(password,salt,600000,32,'sha256').toString('hex');
  const r=await pool.query("INSERT INTO students(id,name,email,phone,place,password_hash,salt,role,audience,hash_iterations,must_change,active,created) VALUES($1,$2,$3,$4,$5,$6,$7,'admin','professional',600000,1,1,$8) ON CONFLICT(email) DO NOTHING",[randomUUID(),process.env.ADMIN_NAME||'Institute administrator',email,process.env.ADMIN_PHONE||'Not supplied',process.env.ADMIN_PLACE||'Madurai',hash,salt,Date.now()]);
  console.log(r.rowCount?'Administrator created; password replacement required':'Account already exists; no credentials were changed');
 }else if(command==='cleanup'){
  await pool.query('DELETE FROM sessions WHERE expires < $1',[Date.now()]);await pool.query('DELETE FROM limits WHERE until < $1',[Date.now()-86400000]);await pool.query('DELETE FROM password_resets WHERE expires < $1',[Date.now()-86400000]);
  console.log('Expired sessions and old rate-limit records removed. Learner data was not deleted.');
 }else if(command==='reset-mfa'){
  // Break-glass: clears a user's authenticator and recovery codes and signs them out. They must enrol again at next sign-in.
  const email=process.env.TARGET_EMAIL?.trim().toLowerCase();if(!email)throw new Error('Set TARGET_EMAIL');
  const u=(await pool.query('SELECT id FROM students WHERE email=$1',[email])).rows[0];if(!u)throw new Error('No such account');
  await pool.query('DELETE FROM mfa_recovery WHERE user_id=$1',[u.id]);await pool.query('DELETE FROM mfa_secrets WHERE user_id=$1',[u.id]);await pool.query('DELETE FROM sessions WHERE student_id=$1',[u.id]);
  await pool.query('INSERT INTO audit(id,actor,role,action,resource,created) VALUES($1,$2,$3,$4,$5,$6)',[randomUUID(),'db-job','operator','mfa-reset',u.id,Date.now()]);
  console.log('Authenticator reset. The user must set up MFA again at next sign-in.');
 }else throw new Error('Use migrate, bootstrap-admin or cleanup');
}catch(e){console.error('Database job failed:',e instanceof Error?e.message:'Unknown error');process.exitCode=1}finally{await pool.end()}
