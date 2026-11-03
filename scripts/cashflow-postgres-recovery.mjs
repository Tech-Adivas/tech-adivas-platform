// Restore test for the synthetic container only. Refuses any other database/fixture location.
import {spawn,execFileSync} from 'node:child_process';
import {createReadStream,createWriteStream} from 'node:fs';
import {readFile,writeFile,stat} from 'node:fs/promises';
import {basename,resolve} from 'node:path';
import {performance} from 'node:perf_hooks';
const dir=resolve(process.argv[2]||''),name=basename(dir);
if(!/^codex-finance-synthetic-\d+$/.test(name)||!dir.startsWith('/private/tmp/'))throw new Error('Require the private directory of a live synthetic validation fixture');
const fixture=JSON.parse(await readFile(dir+'/fixture.json','utf8'));if(fixture.synthetic!==true||fixture.database.host!=='127.0.0.1'||fixture.database.database!=='finance_synthetic')throw new Error('Synthetic fixture guard failed');
const totals=`SELECT json_build_object('accounts',(SELECT count(*) FROM finance_accounts),'cash',(SELECT sum(balance_paise)::text FROM finance_accounts),'obligations',(SELECT count(*) FROM finance_obligations),'settled',(SELECT sum(settled_paise)::text FROM finance_obligations),'transactions',(SELECT count(*) FROM finance_transactions),'transactionAmounts',(SELECT sum(amount_paise)::text FROM finance_transactions),'audits',(SELECT count(*) FROM finance_audit),'legacyAudits',(SELECT count(*) FROM finance_legacy_audit),'priorSettlements',(SELECT count(*) FROM finance_prior_settlements),'exportJobs',(SELECT count(*) FROM finance_export_jobs),'exportParts',(SELECT count(*) FROM finance_export_parts),'identities',(SELECT count(*) FROM students),'accessHistory',(SELECT count(*) FROM finance_access_history),'accessUpdateAllowed',has_table_privilege('adivas_app','finance_access','UPDATE'),'accessHistoryInsertAllowed',has_table_privilege('adivas_app','finance_access_history','INSERT'),'ledgerReadAllowed',has_table_privilege('adivas_app','finance_transactions','SELECT'),'grantLockHelperAllowed',has_function_privilege('adivas_app','finance_access_role(text)','EXECUTE'))`;
const query=db=>JSON.parse(execFileSync('docker',['exec',name,'psql','-U','postgres','-d',db,'-Atc',totals],{encoding:'utf8',timeout:30000}));
async function processStream(args,input,output){await new Promise((ok,fail)=>{const p=spawn('docker',args,{stdio:[input?'pipe':'ignore',output?'pipe':'ignore','pipe']});let error='';p.stderr.on('data',b=>error+=b.toString());p.on('error',fail);if(input)createReadStream(input).pipe(p.stdin);if(output){const f=createWriteStream(output,{mode:0o600});p.stdout.pipe(f);f.on('error',fail);}p.on('close',code=>code===0?ok():fail(new Error(error)));});}
const before=query('finance_synthetic'),backup=dir+'/synthetic-recovery.dump';const start=performance.now();
await processStream(['exec',name,'pg_dump','-U','postgres','-d','finance_synthetic','--format=custom'],null,backup);const dumpMs=performance.now()-start;
execFileSync('docker',['exec',name,'dropdb','-U','postgres','--if-exists','finance_recovery_synthetic'],{stdio:'pipe',timeout:30000});
execFileSync('docker',['exec',name,'createdb','-U','postgres','finance_recovery_synthetic'],{stdio:'pipe',timeout:30000});
const restoreStart=performance.now();await processStream(['exec','-i',name,'pg_restore','-U','postgres','--dbname=finance_recovery_synthetic','--no-owner'],backup,null);
const after=query('finance_recovery_synthetic');if(JSON.stringify(before)!==JSON.stringify(after))throw new Error('Restored synthetic totals differ');
const report={synthetic:true,at:new Date().toISOString(),format:'PostgreSQL custom pg_dump / pg_restore into a separate database',backupBytes:(await stat(backup)).size,dumpMs,restoreMs:performance.now()-restoreStart,before,after,allTotalsMatch:true,aclBoundariesRestored:true,limitations:'Local container restore; Cloud SQL/PITR restore and production-ledger restore remain separate acceptance tasks.'};
await writeFile('docs/finance/postgres-recovery-results.json',JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify(report,null,2));
