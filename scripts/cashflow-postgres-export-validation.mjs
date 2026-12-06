// Financial export volume test, restricted to the disposable synthetic PostgreSQL fixture.
import {readFile,writeFile} from 'node:fs/promises';
import {Pool} from 'pg';import {performance} from 'node:perf_hooks';
import {exportStep,exportBatchSize} from '../lib/cashflow-export.mjs';
import {loadLib} from '../tests/load-ts.mjs';
const dir=process.argv[2],fixture=JSON.parse(await readFile(dir+'/fixture.json','utf8'));
if(fixture.synthetic!==true||fixture.database.host!=='127.0.0.1'||fixture.database.database!=='finance_synthetic')throw new Error('Synthetic guard failed');
const pool=new Pool({...fixture.database,max:3}),convert=sql=>{let n=0;return sql.replace(/'(?:''|[^'])*'|"(?:""|[^"])*"|\?/g,m=>m==='?'?'$'+(++n):m);};
const statement=(sql,values=[])=>({sql,values,bind:(...v)=>statement(sql,v),first:async()=>((await pool.query(convert(sql),values)).rows[0]??null),all:async()=>({results:(await pool.query(convert(sql),values)).rows}),run:async()=>({meta:{changes:(await pool.query(convert(sql),values)).rowCount}})});
const db={prepare:sql=>statement(sql),async batch(list){const c=await pool.connect();try{await c.query('BEGIN');for(const s of list)await c.query(convert(s.sql),s.values);await c.query('COMMIT');return [];}catch(e){await c.query('ROLLBACK');throw e;}finally{c.release();}}};
try{
 const F=await (await loadLib(['cashflow']))('cashflow'),actor={id:'synthetic-finance-operator',role:'finance_admin'},job=await F.requestExport(db,actor),start=performance.now(),c=await pool.connect();
 try{for(;;){const progress=await F.exportStatus(db,actor,job.id);if(progress.status==='complete')break;if(progress.status==='failed'||!await exportStep(c))throw new Error('Synthetic export stopped making progress');}}finally{c.release();}
 const progress=await F.exportStatus(db,actor,job.id);if(progress.status!=='complete')throw new Error('Export did not complete');const generationMs=performance.now()-start;
 const downloadStart=performance.now(),response=await F.downloadExport(db,actor,job.id),reader=response.body.getReader();let bytes=0,lines=0;
 for(;;){const {value,done}=await reader.read();if(done)break;bytes+=value.byteLength;for(const ch of value)if(ch===10)lines++;}
 const expected=(await pool.query('SELECT count(*)::int n FROM finance_transactions')).rows[0].n;if(lines!==expected+1||progress.processed!==expected)throw new Error('Export line or progress totals differ');
 const report={synthetic:true,at:new Date().toISOString(),transactions:expected,batchSize:exportBatchSize(),parts:progress.parts,generationMs,streamReadMs:performance.now()-downloadStart,bytes,rowsMatch:true,snapshot:'PostgreSQL pg_snapshot/xid8',permissions:'Limited adivas_app role; export download rechecks explicit finance access',limitations:'Database-backed CSV parts in local Docker, not a production throughput or storage-cost guarantee.'};
 await writeFile('docs/finance/postgres-export-results.json',JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify(report,null,2));
}finally{await pool.end();}
