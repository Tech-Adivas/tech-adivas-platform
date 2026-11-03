/** Normalized staging import. An adapter for the unavailable legacy JSON document is deliberately NOT guessed. */
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {Pool} from 'pg';
const fields={
 finance_accounts:['id','name','opening_on','opening_paise','balance_paise','version'],
 finance_obligations:['id','direction','amount_paise','settled_paise','original_due','expected_on','owner_id','counterparty','category','allocation','certainty','version','source_type','source_id'],
 finance_transactions:['id','request_key','payload','kind','account_id','target_account_id','occurred_on','amount_paise','fee_paise','category','counterparty','allocation','method','reference','note','obligation_id','reversal_of','historical','actor_id','created_at']
};
export async function importNormalized(client,doc,sha256,{apply=false}={}){
 if(doc.format!=='tech-adivas-finance-normalized-v1'||typeof doc.sourceId!=='string'||!doc.sourceId||!Array.isArray(doc.legacyAudit)||!doc.expected)throw new Error('Require a versioned normalized export, stable sourceId, legacyAudit and reviewed expected reconciliation');
 for(const table of Object.keys(fields))if(!Array.isArray(doc[table]))throw new Error('Missing table '+table);
 await client.query('BEGIN');try{
 await client.query('SELECT pg_advisory_xact_lock(7101071)');
 const previous=(await client.query('SELECT sha256,report FROM finance_imports WHERE source_id=$1',[doc.sourceId])).rows[0];
 if(previous){if(previous.sha256!==sha256)throw new Error('Source changed after import; review a new migration');await client.query('ROLLBACK');return {alreadyImported:true,...previous.report};}
 const existing=(await client.query('SELECT count(*)::int n FROM finance_accounts')).rows[0].n;
 if(existing)throw new Error('Import requires an empty isolated staging finance database');
 const report={counts:{},accounts:[],obligations:[],historicalPaise:'0',transactionPaise:'0',sourceId:doc.sourceId,sha256};
 await client.query('INSERT INTO finance_imports(source_id,sha256,report) VALUES($1,$2,$3)',[doc.sourceId,sha256,JSON.stringify({status:'checking'})]);
 for(const [table,columns] of Object.entries(fields)){
  const ids=new Set();
  // Chunked parameterized inserts, no individual DB call per row and no interpolated source field names.
  for(let offset=0;offset<doc[table].length;offset+=200){const chunk=doc[table].slice(offset,offset+200),values=[];
   const tuples=chunk.map(row=>{if(typeof row.id!=='string'||ids.has(row.id))throw new Error('Missing or duplicate ID in '+table);ids.add(row.id);
    for(const key of Object.keys(row))if(!columns.includes(key))throw new Error('Unmapped field '+table+'.'+key);
    return '('+columns.map(key=>{const v=row[key]??null;if(key.endsWith('_paise')&&v!==null&&!(typeof v==='number'&&Number.isSafeInteger(v)))throw new Error('Paise must be exact safe integers');values.push(key==='payload'?JSON.stringify(v):v);return '$'+values.length;}).join(',')+')';});
   await client.query(`INSERT INTO ${table}(${columns.join(',')}) VALUES ${tuples.join(',')}`,values);
  }
  report.counts[table]=doc[table].length;
 }
 for(const entry of doc.legacyAudit){if(typeof entry.id!=='string')throw new Error('Legacy audit requires stable IDs');await client.query('INSERT INTO finance_legacy_audit VALUES($1,$2,$3)',[doc.sourceId,entry.id,JSON.stringify(entry)]);}
 report.counts.legacyAudit=doc.legacyAudit.length;
 const accounts=(await client.query(`SELECT a.id,a.balance_paise::text AS actual,
 (a.opening_paise+coalesce(sum(CASE WHEN t.historical THEN 0 WHEN t.kind IN ('receipt','funding','loan') THEN t.amount_paise-t.fee_paise WHEN t.kind IN ('payment','transfer') THEN -t.amount_paise WHEN t.kind='reversal' THEN CASE WHEN o.kind='payment' THEN o.amount_paise ELSE -(o.amount_paise-o.fee_paise) END ELSE 0 END),0)+coalesce((SELECT sum(x.amount_paise) FROM finance_transactions x WHERE x.kind='transfer' AND x.target_account_id=a.id AND NOT x.historical),0))::text AS expected
 FROM finance_accounts a LEFT JOIN finance_transactions t ON t.account_id=a.id LEFT JOIN finance_transactions o ON o.id=t.reversal_of GROUP BY a.id`)).rows;
 if(accounts.some(a=>a.actual!==a.expected))throw new Error('Account balance reconciliation failed');report.accounts=accounts;
 const obligations=(await client.query(`SELECT o.id,o.settled_paise::text AS actual,coalesce(sum(CASE WHEN t.kind IN ('receipt','payment') THEN t.amount_paise ELSE 0 END),0)::text AS expected FROM finance_obligations o LEFT JOIN finance_transactions t ON t.obligation_id=o.id AND NOT EXISTS(SELECT 1 FROM finance_transactions r WHERE r.reversal_of=t.id) GROUP BY o.id`)).rows;
 if(obligations.some(o=>o.actual!==o.expected))throw new Error('Obligation settlement reconciliation failed');report.obligations=obligations;
 const totals=(await client.query('SELECT coalesce(sum(amount_paise),0)::text total,coalesce(sum(amount_paise) FILTER(WHERE historical),0)::text historical FROM finance_transactions')).rows[0];report.transactionPaise=totals.total;report.historicalPaise=totals.historical;
 if(JSON.stringify(doc.expected.counts)!==JSON.stringify(report.counts)||doc.expected.transactionPaise!==report.transactionPaise||doc.expected.historicalPaise!==report.historicalPaise)throw new Error('Reviewed source totals/counts differ from staged results');
 await client.query('UPDATE finance_imports SET report=$1 WHERE source_id=$2',[JSON.stringify(report),doc.sourceId]);
 await client.query(apply?'COMMIT':'ROLLBACK');return {dryRun:!apply,...report};
 }catch(e){await client.query('ROLLBACK');throw e;}
}
if(process.argv[1]?.endsWith('/cashflow-transfer.mjs')){
 const pool=new Pool({max:1});try{
  if(!process.env.PGDATABASE?.endsWith('_finance_staging'))throw new Error('Only an explicitly named *_finance_staging database is supported. Production import is disabled.');
  const path=process.argv[2];if(!path)throw new Error('Pass a normalized export path. Default mode rolls back; --apply-staging commits only to staging.');
  const raw=await readFile(path,'utf8'),doc=JSON.parse(raw),client=await pool.connect();
  try{const result=await importNormalized(client,doc,createHash('sha256').update(raw).digest('hex'),{apply:process.argv.includes('--apply-staging')});console.log(JSON.stringify(result,null,2));}finally{client.release();}
 }catch(e){console.error(e.message);process.exitCode=1;}finally{await pool.end();}
}
