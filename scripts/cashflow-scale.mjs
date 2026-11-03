// Disposable embedded PostgreSQL only. No production connection or credentials are used.
import {performance} from 'node:perf_hooks';
import {writeFile} from 'node:fs/promises';
import {newDb} from '../tests/pg-adapter.mjs';
import {loadLib} from '../tests/load-ts.mjs';
import {PGlite} from '@electric-sql/pglite';
import {btree_gist} from '@electric-sql/pglite/contrib/btree_gist';
const F=await (await loadLib(['cashflow']))('cashflow');
const {db,pg}=await newDb();
const started=performance.now();
await pg.exec(`INSERT INTO students(id,name,email,phone,place,password_hash,salt,created,role,audience)
 SELECT 'scale-'||n,'Synthetic '||n,'synthetic-'||n||'@example.invalid','0','SYNTHETIC','h','s',0,
 CASE WHEN n<=1000 THEN 'trainer' ELSE 'learner' END,'college' FROM generate_series(1,101000) n;
 INSERT INTO finance_access VALUES('scale-1','md');
 INSERT INTO finance_accounts(id,name,opening_on,opening_paise,balance_paise,version) VALUES('synthetic-bank','SYNTHETIC bank','2026-11-03',30000000,50000000,1);
 INSERT INTO finance_obligations(id,direction,amount_paise,original_due,expected_on,owner_id,counterparty,category,allocation,certainty,source_type,source_id)
 SELECT 'ob-'||n,'receipt',100000,'2026-11-03','2026-11-03','scale-1','Synthetic '||n,'Fees','education','confirmed','school-invoice','synthetic-'||n FROM generate_series(1,100000) n;
 INSERT INTO finance_transactions(id,request_key,payload,kind,account_id,occurred_on,amount_paise,category,counterparty,allocation,method,actor_id)
 SELECT 'tx-'||lpad(n::text,9,'0'),'synthetic-request-'||n,'{}'::jsonb,'receipt','synthetic-bank','2026-11-03',100,'Fees','Synthetic '||n,'education','upi','scale-1' FROM generate_series(1,200000) n;
 ANALYZE;`);
const seedMs=performance.now()-started,actor={id:'scale-1',role:'trainer'},latencies=[],errors=[];
const concurrent=10,requests=100;
for(let i=0;i<requests;i+=concurrent)await Promise.all(Array.from({length:concurrent},async(_,j)=>{const t=performance.now();try{if((i+j)%2)await F.dashboard(db,actor,'2026-11-03');else await F.history(db,actor,new URLSearchParams());}catch(e){errors.push(e.message);}latencies.push(performance.now()-t);}));
latencies.sort((a,b)=>a-b);
const before=await pg.query('SELECT count(*)::int n,sum(amount_paise)::text total FROM finance_transactions');
const balances=await pg.query('SELECT sum(balance_paise)::text total FROM finance_accounts');
const backup=await pg.dumpDataDir('none');const restoreStart=performance.now();
const restored=new PGlite({loadDataDir:backup,extensions:{btree_gist}});
const after=await restored.query('SELECT count(*)::int n,sum(amount_paise)::text total FROM finance_transactions');
const restoredBalances=await restored.query('SELECT sum(balance_paise)::text total FROM finance_accounts');
const recovery={format:'PGlite data directory (local fixture; not a Cloud SQL backup)',backupBytes:backup.size,restoreMs:performance.now()-restoreStart,transactionsMatch:JSON.stringify(before.rows)===JSON.stringify(after.rows),balancesMatch:JSON.stringify(balances.rows)===JSON.stringify(restoredBalances.rows)};
if(!recovery.transactionsMatch||!recovery.balancesMatch)throw new Error('Recovery reconciliation failed');
const report={at:new Date().toISOString(),runtime:process.version,infrastructure:'Local macOS; PGlite embedded single backend in WASM; no HTTP, network, browser or Cloud SQL',synthetic:true,employees:1000,students:100000,obligations:100000,transactions:200000,seedMs,queuedConcurrency:concurrent,requests,latencyMs:{p50:latencies[Math.floor(requests*.5)],p95:latencies[Math.floor(requests*.95)],max:latencies.at(-1)},errors,recovery,limitations:'Queued embedded-engine calls are not independent PostgreSQL connections. This is a data-volume regression and recovery test, not proof of production concurrent-user capacity.'};
await writeFile('docs/finance/scale-results.json',JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify(report,null,2));await restored.close();await pg.close();
