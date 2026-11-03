// Synthetic-only validation. Starts a disposable official PostgreSQL container; never accepts a production connection.
import {spawn,execFileSync} from 'node:child_process';
import {randomBytes,createHash,pbkdf2Sync,createCipheriv} from 'node:crypto';
import {readFile,readdir,writeFile,mkdir} from 'node:fs/promises';
import {Pool} from 'pg';
import {performance} from 'node:perf_hooks';
import {cpus,totalmem,platform,arch} from 'node:os';
const password=randomBytes(24).toString('hex'),appPassword=randomBytes(24).toString('hex'),name='codex-finance-synthetic-'+process.pid;
const setting=(name,fallback,min=1,max=10000000)=>{const value=process.env[name]??String(fallback);if(!/^\d+$/.test(value)||Number(value)<min||Number(value)>max)throw new Error(name+' must be an integer from '+min+' to '+max);return Number(value);};
const employees=setting('FINANCE_TEST_EMPLOYEES',1100),students=setting('FINANCE_TEST_STUDENTS',110000),concurrency=setting('FINANCE_TEST_CONCURRENCY',10,1,100),requests=setting('FINANCE_TEST_REQUESTS',60,1,100000),port=setting('FINANCE_TEST_PGPORT',5559,1024,65535),appPort=setting('FINANCE_TEST_APP_PORT',3129,1024,65535),privateDir='/private/tmp/'+name,keep=process.argv.includes('--keep');
let pool,app;let started=false;
const pause=ms=>new Promise(r=>setTimeout(r,ms));
const sql=async(q,values=[])=>pool.query(q,values);
async function cleanup(){if(app)app.kill('SIGTERM');if(pool)await pool.end();if(started)try{execFileSync('docker',['stop',name],{stdio:'ignore',timeout:15000});}catch{}}
process.on('SIGINT',async()=>{await cleanup();process.exit(0);});process.on('SIGTERM',async()=>{await cleanup();process.exit(0);});
try{
 console.log('Starting isolated PostgreSQL; synthetic data only.');
 execFileSync('docker',['run','-d','--rm','--name',name,'--shm-size=512m','--env','POSTGRES_PASSWORD','--env','POSTGRES_DB=finance_synthetic','-p','127.0.0.1:'+port+':5432','postgres:17-alpine'],{env:{...process.env,POSTGRES_PASSWORD:password},stdio:['ignore','pipe','inherit'],timeout:180000});started=true;
 pool=new Pool({host:'127.0.0.1',port,user:'postgres',password,database:'finance_synthetic',max:20});
 for(let n=0;;n++){try{await sql('SELECT 1');break;}catch(e){if(n>60)throw e;await pause(500);}}
 const roleSQL=(await sql("SELECT format('CREATE ROLE adivas_app LOGIN PASSWORD %L',$1::text) AS command",[appPassword])).rows[0].command;await sql(roleSQL);
 for(const file of (await readdir('gcp/migrations')).filter(x=>x.endsWith('.sql')).sort()){try{await sql(await readFile('gcp/migrations/'+file,'utf8'));}catch(e){throw new Error(file+': '+e.message+' at '+(e.position||e.internalPosition||'unknown'));}}
 console.log('Schema applied. Seeding synthetic identities and financial records.');
 await sql('GRANT USAGE ON SCHEMA public TO adivas_app; GRANT SELECT,INSERT,UPDATE,DELETE ON ALL TABLES IN SCHEMA public TO adivas_app; GRANT USAGE,SELECT ON ALL SEQUENCES IN SCHEMA public TO adivas_app; REVOKE INSERT,UPDATE,DELETE,TRUNCATE ON finance_access,finance_access_history FROM adivas_app');
 const t=performance.now();
 await sql(`INSERT INTO students(id,name,email,phone,place,password_hash,salt,must_change,created,role,audience)
 SELECT CASE WHEN n<=$1 THEN 'employee-'||n ELSE 'student-'||(n-$1) END,'SYNTHETIC '||n,'synthetic-'||n||'@example.invalid','0','SYNTHETIC','h','s',0,0,CASE WHEN n<=$1 THEN 'trainer' ELSE 'learner' END,'college' FROM generate_series(1,$2::int) n`,[employees,employees+students]);
 const operator='synthetic-finance-operator',salt=randomBytes(16).toString('hex'),demoPassword='SyntheticFinanceOnly2026!';
 await sql("INSERT INTO students(id,name,email,phone,place,password_hash,salt,hash_iterations,must_change,created,role,audience) VALUES($1,'SYNTHETIC Finance operator','finance@techadivas.com','0','SYNTHETIC',$2,$3,600000,0,0,'finance_admin','professional')",[operator,pbkdf2Sync(demoPassword,salt,600000,32,'sha256').toString('hex'),salt]);
 // User confirmed the intended MD role. This identity exists only in this newly-created disposable database.
 await sql("INSERT INTO finance_access VALUES($1,'md')",[operator]);
 const mfaKey=randomBytes(32),secret=randomBytes(20),iv=randomBytes(12),cipher=createCipheriv('aes-256-gcm',mfaKey,iv),ciphertext=Buffer.concat([cipher.update(secret),cipher.final()]);
 await sql('INSERT INTO mfa_secrets(user_id,secret_enc,enabled,last_step,created) VALUES($1,$2,1,0,0)',[operator,[iv,cipher.getAuthTag(),ciphertext].map(v=>v.toString('base64')).join(':')]);
 await sql("INSERT INTO finance_accounts(id,name,opening_on,opening_paise,balance_paise,account_kind) VALUES('bank','SYNTHETIC company bank','2025-11-01',100000000,100000000,'bank'),('cash','SYNTHETIC petty cash','2025-11-01',0,0,'cash')");
 await sql(`INSERT INTO finance_obligations(id,direction,amount_paise,settled_paise,original_due,expected_on,owner_id,counterparty,category,allocation,certainty,source_type,source_id,subject_user_id)
 SELECT 'fee-'||n||'-'||part,'receipt',100000,CASE WHEN part=1 THEN 100000 ELSE 50000 END,'2026-11-10','2026-11-10',$1,'SYNTHETIC learner '||n,'Student fees','education','confirmed','school-invoice','synthetic-'||n||'-'||part,'student-'||n FROM generate_series(1,$2::int) n CROSS JOIN generate_series(1,2) part`,[operator,students]);
 await sql(`INSERT INTO finance_obligations(id,direction,amount_paise,settled_paise,original_due,expected_on,owner_id,counterparty,category,allocation,certainty,payroll_month,subject_user_id)
 SELECT 'salary-'||n||'-'||month,'payment',1000000,CASE WHEN month<12 THEN 1000000 ELSE 0 END,('2025-12-01'::date+(month-1)*interval '1 month')::date,('2025-12-01'::date+(month-1)*interval '1 month')::date,$1,'SYNTHETIC employee '||n,'Salaries (net pay)','shared','confirmed',to_char('2025-12-01'::date+(month-1)*interval '1 month','YYYY-MM'),'employee-'||n FROM generate_series(1,$2::int) n CROSS JOIN generate_series(1,12) month`,[operator,employees]);
 await sql(`INSERT INTO finance_transactions(id,request_key,payload,kind,account_id,occurred_on,amount_paise,category,counterparty,allocation,method,obligation_id,actor_id)
 SELECT 'receipt-'||id,'synthetic-'||id,'{}','receipt','bank','2026-11-03',settled_paise,category,counterparty,allocation,'upi',id,$1 FROM finance_obligations WHERE direction='receipt';
 `,[operator]);
 await sql(`INSERT INTO finance_transactions(id,request_key,payload,kind,account_id,occurred_on,amount_paise,category,counterparty,allocation,method,obligation_id,actor_id)
 SELECT 'payment-'||id,'synthetic-'||id,'{}','payment','bank',expected_on,settled_paise,category,counterparty,allocation,'neft',id,$1 FROM finance_obligations WHERE direction='payment' AND settled_paise>0`,[operator]);
 await sql("UPDATE finance_accounts SET balance_paise=opening_paise+(SELECT sum(CASE WHEN kind='receipt' THEN amount_paise ELSE -amount_paise END) FROM finance_transactions) WHERE id='bank'; ANALYZE");
 const seedMs=performance.now()-t;
 // Independent connections race on the same obligation: only one 6,000-paise settlement can fit a 10,000-paise balance.
 await sql("INSERT INTO finance_obligations(id,direction,amount_paise,original_due,expected_on,owner_id,counterparty,category,allocation,certainty) VALUES('race','receipt',10000,'2026-11-03','2026-11-03',$1,'SYNTHETIC race','Student fees','education','confirmed')",[operator]);
 const post={kind:'receipt',accountId:'bank',date:'2026-11-03',amountPaise:6000,feePaise:0,category:'Student fees',counterparty:'SYNTHETIC race',allocation:'education',method:'upi',obligationId:'race'};
 const appPool=new Pool({host:'127.0.0.1',port,user:'adivas_app',password:appPassword,database:'finance_synthetic',max:20});
 const race=await Promise.allSettled(Array.from({length:10},(_,i)=>appPool.query('SELECT finance_post($1,$2::jsonb)',[operator,JSON.stringify({...post,id:'race-'+i,requestKey:'race-request-'+i})])));
 if(race.filter(r=>r.status==='fulfilled').length!==1)throw new Error('Independent settlement race did not admit exactly one payment: '+JSON.stringify(race.map(r=>r.status==='rejected'?r.reason.message:r.value.rows)));
 const retry={...post,obligationId:undefined,id:'idempotent',requestKey:'same-idempotent-request'};
 const duplicate=await Promise.all(Array.from({length:10},(_,i)=>appPool.query('SELECT finance_post($1,$2::jsonb)',[operator,JSON.stringify({...retry,id:'retry-'+i})])));
 if(new Set(duplicate.map(r=>r.rows[0].finance_post)).size!==1)throw new Error('Idempotency failed across connections');
 let privilegeDenied=false;try{await appPool.query("UPDATE finance_access SET role='accountant' WHERE user_id=$1",[operator]);}catch(e){privilegeDenied=e.code==='42501';}if(!privilegeDenied)throw new Error('Web role could mutate finance grants');
 await appPool.end();
 await mkdir(privateDir,{mode:0o700});await writeFile(privateDir+'/fixture.json',JSON.stringify({synthetic:true,email:'finance@techadivas.com',password:demoPassword,mfaSecretHex:secret.toString('hex'),database:{host:'127.0.0.1',port,user:'adivas_app',password:appPassword,database:'finance_synthetic'}}),{mode:0o600});
 const loadOperators=[];
 for(let i=1;i<concurrency;i++){
  const id='synthetic-load-'+i,email='synthetic-load-'+i+'@example.invalid',pass=randomBytes(18).toString('hex')+'Aa1!',s=randomBytes(16).toString('hex'),factor=randomBytes(20),v=randomBytes(12),enc=createCipheriv('aes-256-gcm',mfaKey,v),ciphertext=Buffer.concat([enc.update(factor),enc.final()]);
  await sql("INSERT INTO students(id,name,email,phone,place,password_hash,salt,hash_iterations,must_change,created,role,audience) VALUES($1,$2,$3,'0','SYNTHETIC',$4,$5,600000,0,0,'finance_admin','professional')",[id,'SYNTHETIC operator '+i,email,pbkdf2Sync(pass,s,600000,32,'sha256').toString('hex'),s]);
  await sql("INSERT INTO finance_access VALUES($1,'administration')",[id]);
  await sql('INSERT INTO mfa_secrets(user_id,secret_enc,enabled,last_step,created) VALUES($1,$2,1,0,0)',[id,[v,enc.getAuthTag(),ciphertext].map(b=>b.toString('base64')).join(':')]);
  loadOperators.push({email,password:pass,secret:factor});
 }
 const appEnv={...process.env,PGHOST:'127.0.0.1',PGPORT:String(port),PGUSER:'adivas_app',PGPASSWORD:appPassword,PGDATABASE:'finance_synthetic',PG_POOL_SIZE:'10',BOT_FILTER:'off',MFA_REQUIRED:'1',MFA_ENCRYPTION_KEY:mfaKey.toString('hex'),PUBLIC_BASE_URL:'http://localhost:'+appPort,APP_SURFACE:'education',FINANCE_SYNTHETIC:'1',MAIL_PROVIDER:'log',NEXT_DIST_DIR:process.env.NEXT_DIST_DIR||'.next-finance-validation'};
 app=spawn(process.execPath,['node_modules/next/dist/bin/next','dev','--webpack','-p',String(appPort)],{env:appEnv,stdio:['ignore','pipe','pipe']});
 const {createWriteStream}=await import('node:fs');const appLog=createWriteStream(privateDir+'/app.log',{mode:0o600});app.stdout.pipe(appLog);app.stderr.pipe(appLog);
 let ready=false;for(let i=0;i<120;i++){try{if((await fetch('http://localhost:'+appPort+'/finance')).ok){ready=true;break;}}catch{}await pause(500);}if(!ready)throw new Error('Synthetic app did not start');
 // Real school password/MFA sign-in; no browser role or header-based bypass.
 let cookie='';const base='http://localhost:'+appPort;
 async function req(path,body,authCookie=cookie){const r=await fetch(base+path,{method:body?'POST':'GET',headers:{Origin:base,'Content-Type':'application/json',...(authCookie?{Cookie:authCookie}:{})},...(body?{body:JSON.stringify(body)}:{})});const set=r.headers.get('set-cookie');if(set)cookie=set.split(';')[0];return {status:r.status,body:await r.json()};}
 const login=await req('/api/portal',{action:'login',email:'finance@techadivas.com',password:demoPassword});if(login.status!==200)throw new Error('Synthetic password sign-in failed');
 const {loadLib}=await import('../tests/load-ts.mjs');const mfa=await (await loadLib(['mfa']))('mfa');const code=mfa.hotp(secret,mfa.timeStep(Date.now()));
 const verified=await req('/api/auth',{action:'mfa-verify',code});if(verified.status!==200)throw new Error('Synthetic MFA sign-in failed: '+JSON.stringify(verified.body));

 // A finance grant must force MFA even for an otherwise password-only learner identity, without granting school Finance privileges.
 const mdCookie=cookie,reviewer='synthetic-readonly-reviewer',reviewSalt=randomBytes(16).toString('hex'),reviewPassword='SyntheticReviewerOnly2026!';
 await sql("INSERT INTO students(id,name,email,phone,place,password_hash,salt,hash_iterations,must_change,created,role,audience) VALUES($1,'SYNTHETIC reviewer','reviewer@example.invalid','0','SYNTHETIC',$2,$3,600000,0,0,'learner','college')",[reviewer,pbkdf2Sync(reviewPassword,reviewSalt,600000,32,'sha256').toString('hex'),reviewSalt]);
 const plain=await req('/api/portal',{action:'login',email:'reviewer@example.invalid',password:reviewPassword});if(plain.status!==200||plain.body.mfa!==null)throw new Error('Password-only control sign-in did not match fixture policy');
 await sql("INSERT INTO finance_access VALUES($1,'accountant')",[reviewer]);
 if((await req('/api/cashflow')).status!==403)throw new Error('A pre-grant password-only session survived finance assignment');
 const reviewLogin=await req('/api/portal',{action:'login',email:'reviewer@example.invalid',password:reviewPassword});if(reviewLogin.status!==200||reviewLogin.body.mfa!=='setup')throw new Error('Finance grant did not require MFA setup for a non-finance school role');
 if((await req('/api/cashflow')).status!==403)throw new Error('Pending MFA exposed company finance');
 const setup=await req('/api/auth',{action:'mfa-setup-start'});if(setup.status!==200)throw new Error('Finance MFA setup was unavailable');
 const confirm=await req('/api/auth',{action:'mfa-setup-confirm',code:mfa.hotp(mfa.base32Decode(setup.body.secret),mfa.timeStep(Date.now()))});if(confirm.status!==200)throw new Error('Reviewer finance MFA setup failed');
 if((await req('/api/cashflow')).status!==200)throw new Error('Verified accountant could not review finances');
 if((await req('/api/cashflow',{kind:'receipt',requestKey:'readonly-must-not-post',accountId:'bank',date:'2026-11-03',amountPaise:1,category:'Student fees',counterparty:'SYNTHETIC denied',allocation:'education',method:'upi'})).status!==403)throw new Error('Accountant could write financial data');
 await sql('DELETE FROM finance_access WHERE user_id=$1',[reviewer]);if((await req('/api/cashflow')).status!==403)throw new Error('Revoked company grant retained a valid session');
 cookie=mdCookie;
 const currentDashboard=await req('/api/cashflow'),statement=await req('/api/cashflow?op=statement');if(statement.status!==200||statement.body.months.length!==12)throw new Error('Cash flow statement did not load');const thisMonth=new Date().toLocaleDateString('en-CA',{timeZone:'Asia/Kolkata',year:'numeric',month:'2-digit'}).slice(0,7);if(statement.body.months.find(m=>m.month===thisMonth)?.actualClosing!==currentDashboard.body.cash)throw new Error('Statement balance differs from the live ledger');await req('/api/cashflow?op=history');
 const operatorCookies=[cookie];
 for(const operator of loadOperators){
  const signed=await req('/api/portal',{action:'login',email:operator.email,password:operator.password});if(signed.status!==200||signed.body.mfa!=='required')throw new Error('Synthetic load operator sign-in failed');
  const second=await req('/api/auth',{action:'mfa-verify',code:mfa.hotp(operator.secret,mfa.timeStep(Date.now()))});if(second.status!==200)throw new Error('Synthetic load operator MFA failed');operatorCookies.push(cookie);
 }
 cookie=mdCookie;
 const latencies=[],errors=[];
 const loadStart=performance.now();for(let i=0;i<requests;i+=concurrency)await Promise.all(Array.from({length:Math.min(concurrency,requests-i)},async(_,j)=>{const t=performance.now();try{const path=['','?op=history','?op=register&type=students','?op=statement'][(i+j)%4];const r=await req('/api/cashflow'+path,undefined,operatorCookies[(i+j)%operatorCookies.length]);if(r.status!==200)errors.push({status:r.status});}catch(e){errors.push({message:e.message});}latencies.push(performance.now()-t);}));
 latencies.sort((a,b)=>a-b);const counts=(await sql('SELECT (SELECT count(*)::int FROM students WHERE id LIKE \'employee-%\') employees,(SELECT count(*)::int FROM students WHERE id LIKE \'student-%\') students,(SELECT count(*)::int FROM finance_obligations) obligations,(SELECT count(*)::int FROM finance_transactions) transactions')).rows[0];
 const dockerResources=JSON.parse(execFileSync('docker',['info','--format','{"cpus":{{.NCPU}},"memoryBytes":{{.MemTotal}}}'],{encoding:'utf8',timeout:10000}));
 const imageDigest=execFileSync('docker',['image','inspect','postgres:17-alpine','--format','{{index .RepoDigests 0}}'],{encoding:'utf8',timeout:10000}).trim();
 const report={synthetic:true,at:new Date().toISOString(),database:(await sql('SELECT version() v')).rows[0].v,appRuntime:process.version,host:{os:platform(),arch:arch(),cpuThreads:cpus().length,memoryBytes:totalmem()},dockerResources,imageDigest,authenticatedIdentities:operatorCookies.length,workload:['dashboard','history','student register','cash flow statement'],statementBalanceMatchesLedger:true,warmup:'Dashboard/history warm-up; Next development compilation cache retained',infrastructure:'Official PostgreSQL 17 Alpine container on local Docker Desktop (512 MiB shared memory); Next.js dev server; loopback HTTP; 10-connection web pool; no Cloud Run/Cloud SQL/network TLS',...counts,pageSize:Number(appEnv.FINANCE_PAGE_SIZE||50),exportBatchSize:Number(appEnv.FINANCE_EXPORT_BATCH_SIZE||1000),seedMs,concurrency,requests,elapsedMs:performance.now()-loadStart,latencyMs:{p50:latencies[Math.floor(requests*.5)],p95:latencies[Math.floor(requests*.95)],max:latencies.at(-1)},errors,independentConnectionSettlementRace:{requests:10,posted:1},independentConnectionIdempotency:{requests:10,posted:1},grantMutationDenied:privilegeDenied,nonFinanceAcademicRoleMfaRequired:true,preGrantSessionsRevoked:true,accountantWriteDenied:true,revokedGrantSessionDenied:true,limitations:'Development build and local hardware, not a production capacity guarantee. Forecast and export performance are reported separately.'};
 if(errors.length)throw new Error('HTTP load errors: '+JSON.stringify(errors));
 await writeFile(process.env.FINANCE_TEST_REPORT||'docs/finance/postgres-scale-results.json',JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify({...report,preview:base+'/finance',privateFixture:privateDir+'/fixture.json'},null,2));
 if(keep){console.log('Synthetic preview retained until interrupted.');await new Promise(()=>{});}
} catch(e){console.error('Synthetic validation failed: '+e.message);process.exitCode=1;}finally{await cleanup();}
