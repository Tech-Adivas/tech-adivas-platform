// Shared background worker core. All SQL is parameterized; each chunk commits its cursor and bytes together.
export const csvCell=value=>'"'+String(value??'').replace(/^[\s]*[=+@-]/,m=>"'"+m).replaceAll('"','""')+'"';
const columns=['id','occurred_on','kind','account_id','target_account_id','amount_paise','fee_paise','category','counterparty','allocation','method','reference','note','historical','obligation_id','reversal_of','actor_id','source_actor_name','voided','fee_for_id'];
export function exportBatchSize(value=process.env.FINANCE_EXPORT_BATCH_SIZE??'1000'){
 if(!/^\d+$/.test(String(value))||Number(value)<1||Number(value)>10000)throw new Error('FINANCE_EXPORT_BATCH_SIZE must be an integer from 1 to 10000');
 return Number(value);
}
export async function exportStep(client,{batchSize=exportBatchSize()}={}){
 batchSize=exportBatchSize(batchSize);
 await client.query('BEGIN');try{
 const job=(await client.query("SELECT * FROM finance_export_jobs WHERE status IN ('queued','working') AND expires_at>now() ORDER BY created_at FOR UPDATE SKIP LOCKED LIMIT 1")).rows[0];
 if(!job){await client.query('ROLLBACK');return false;}
 const grant=(await client.query('SELECT role FROM finance_access WHERE user_id=$1',[job.requested_by])).rows[0];
 if(!grant){await client.query("UPDATE finance_export_jobs SET status='failed' WHERE id=$1",[job.id]);await client.query('COMMIT');return true;}
 const rows=(await client.query(`SELECT ${columns.map(c=>c==='occurred_on'?'occurred_on::text':c).join(',')} FROM finance_transactions WHERE pg_visible_in_snapshot(write_xid,$1::pg_snapshot) AND ($2::date IS NULL OR (occurred_on,id)<($2::date,$3)) ORDER BY occurred_on DESC,id DESC LIMIT $4`,[job.snapshot,job.cursor_date,job.cursor_id,batchSize])).rows;
 const csv=(job.parts===0?'\uFEFF'+columns.map(csvCell).join(',')+'\r\n':'')+rows.map(r=>columns.map(c=>csvCell(r[c])).join(',')).join('\r\n')+(rows.length?'\r\n':'');
 await client.query('INSERT INTO finance_export_parts VALUES($1,$2,$3)',[job.id,job.parts,csv]);const last=rows.at(-1);
 await client.query('UPDATE finance_export_jobs SET status=$1,cursor_date=$2,cursor_id=$3,processed=processed+$4,parts=parts+1 WHERE id=$5',[rows.length<batchSize?'complete':'working',last?.occurred_on??job.cursor_date,last?.id??job.cursor_id,rows.length,job.id]);
 await client.query('COMMIT');return true;
 }catch(e){await client.query('ROLLBACK');throw e;}
}
