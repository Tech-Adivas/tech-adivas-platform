/** Operator tool: default mode uses a disposable local database and rolls the import back. Never accepts production commits. */
import {readFile,writeFile,mkdir,chmod} from 'node:fs/promises';
import {resolve,dirname,relative} from 'node:path';
import {createHash} from 'node:crypto';
import {convertBackup,reconcileImported} from '../lib/cashflow-backup.mjs';
import {importNormalized} from './cashflow-transfer.mjs';
const args=process.argv.slice(2),path=args[0];
const option=name=>{const i=args.indexOf(name);return i<0?null:args[i+1];};
let close=async()=>{};
const localRestore=args.includes('--restore-check');
if(localRestore&&args.some(a=>['--staging','--apply-staging','--validate-only'].includes(a)))throw new Error('Restore check is local-only and cannot be combined with staging or validation-only modes');
try{
 if(!path||path.startsWith('--'))throw new Error('Usage: node --experimental-strip-types scripts/cashflow-legacy-migrate.mjs BACKUP --report PRIVATE_PATH [--validate-only | --staging | --apply-staging]');
 const bytes=await readFile(path);if(bytes.length>100*1024*1024)throw new Error('Use the streaming import workflow for backups over 100 MB.');
 const sha256=createHash('sha256').update(bytes).digest('hex');if(option('--expected-sha256')&&option('--expected-sha256')!==sha256)throw new Error('Backup checksum differs from the expected source');
 const doc=convertBackup(JSON.parse(bytes.toString('utf8')),sha256);
 let report={mode:'validation-only',sourceSha256:sha256,revision:doc.sourceRevision,exportedAt:doc.exportedAt,counts:doc.expected.sourceCounts,currentCashPaise:doc.expected.cashPaise};
 if(!args.includes('--validate-only')){
  let client;
  if(args.includes('--staging')||args.includes('--apply-staging')){
   if(!process.env.PGDATABASE?.endsWith('_finance_staging'))throw new Error('Staging requires an explicit *_finance_staging database. Production writes are disabled.');
   const {Pool}=await import('pg');const pool=new Pool({max:1});client=await pool.connect();close=async()=>{client.release();await pool.end();};
  }else{const {newDb}=await import('../tests/pg-adapter.mjs');const {pg}=await newDb();client=pg;close=()=>pg.close();}
  report={...report,...await importNormalized(client,doc,sha256,{apply:args.includes('--apply-staging')||localRestore}),mode:localRestore?'local-restoration-check':args.includes('--apply-staging')?'staging-commit':'dry-run-rolled-back'};
  if(localRestore){const blob=await client.dumpDataDir('none');const {PGlite}=await import('@electric-sql/pglite'),{btree_gist}=await import('@electric-sql/pglite/contrib/btree_gist');const restored=new PGlite({loadDataDir:blob,extensions:{btree_gist}});try{await reconcileImported(restored,doc);report.restoreCheck={format:'PGlite data directory in memory; no financial backup copy written to disk',bytes:blob.size,allSourceRecordsAuditSettlementsAndForecastsMatch:true};}finally{await restored.close();}}
 }
 const output=option('--report');if(!output)throw new Error('Pass --report with a private path outside the Git checkout.');
 const full=resolve(output),repo=resolve('.'),rel=relative(repo,full);if(!rel.startsWith('..')&&!resolve(output).includes('/.finance-private/'))throw new Error('Financial reports must be outside the checkout or in ignored .finance-private/.');
 await mkdir(dirname(full),{recursive:true,mode:0o700});await writeFile(full,JSON.stringify(report,null,2)+'\n',{mode:0o600});await chmod(full,0o600);
 console.log(JSON.stringify({mode:report.mode,revision:doc.sourceRevision,sourceSha256:sha256,counts:doc.expected.sourceCounts,reconciliationPassed:!!report.sourceReconciliation||args.includes('--validate-only'),report:full}));
}catch(e){console.error('Migration stopped: '+e.message);process.exitCode=1;}finally{await close();}
