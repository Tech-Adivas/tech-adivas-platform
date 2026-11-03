import type {Db} from './db-types';
import type {Actor} from './rbac';
import {Denied} from './rbac';
export type FinanceRole='md'|'administration'|'accountant';
export async function financeRole(db:Db,actor:Actor|null,write=false):Promise<FinanceRole>{
 if(!actor)throw new Denied(403,'Sign in to continue.');
 const grant=await db.prepare('SELECT role FROM finance_access WHERE user_id=?').bind(actor.id).first<{role:FinanceRole}>();
 if(!grant||(write&&grant.role==='accountant'))throw new Denied(403,'Company finance access is required.');
 return grant.role;
}
import {paymentMethods,text,paise,financeDate,indiaToday} from './cashflow-format';
export {rupees,financeDate,inr,indiaToday} from './cashflow-format';
const kinds=['receipt','payment','transfer','funding','loan','reversal'];
const allocations=['education','software','shared'];
export async function postMoney(db:Db,actor:Actor|null,b:Record<string,unknown>){
 await financeRole(db,actor,true);
 const kind=text(b.kind,20),method=text(b.method,30),allocation=text(b.allocation,20);
 if(!kinds.includes(kind)||!paymentMethods.includes(method)||!allocations.includes(allocation))throw new Denied(400,'Choose a valid transaction type, method and allocation.');
 const p:Record<string,unknown>={id:crypto.randomUUID(),requestKey:text(b.requestKey,120),kind,method,allocation,accountId:text(b.accountId),date:financeDate(b.date),amountPaise:paise(b.amountPaise),feePaise:b.feePaise===undefined?0:b.feePaise,category:text(b.category),counterparty:text(b.counterparty),reference:typeof b.reference==='string'?b.reference.trim().slice(0,160):'',note:typeof b.note==='string'?b.note.trim().slice(0,2000):'',historical:b.historical===true};
 if(!Number.isSafeInteger(p.feePaise)||Number(p.feePaise)<0||Number(p.feePaise)>=Number(p.amountPaise)||(kind!=='receipt'&&p.feePaise!==0))throw new Denied(400,'Check the actual gateway fee.');
 for(const key of ['targetAccountId','obligationId','reversalOf'])if(b[key]!==undefined)p[key]=text(b[key]);
 if((kind==='transfer')!==!!p.targetAccountId||(kind==='reversal')!==!!p.reversalOf)throw new Denied(400,'Check the transfer or reversal link.');
 try{return {id:(await db.prepare('SELECT finance_post(?,?::jsonb) AS id').bind(actor!.id,JSON.stringify(p)).first<{id:string}>())!.id};}
 catch(e){if(e instanceof Error&&e.message.includes('finance_'))throw new Denied(409,'The entry conflicts with the account date, balance due, request key or access. Reload and check before retrying.');throw e;}
}
export async function dashboard(db:Db,actor:Actor|null,today=indiaToday()){
 const role=await financeRole(db,actor);financeDate(today);
 const accounts=(await db.prepare('SELECT * FROM finance_accounts ORDER BY name').all()).results;
 // Accounts are materialized atomically; no scan of historical money is needed for current cash.
 const obligations=await db.prepare(`SELECT
 coalesce(sum(amount_paise-settled_paise) FILTER(WHERE direction='payment' AND expected_on<=?::date+7),0)::bigint AS due_week,
 coalesce(sum(amount_paise-settled_paise) FILTER(WHERE direction='receipt' AND expected_on<?::date),0)::bigint AS overdue,
 coalesce(sum(amount_paise-settled_paise) FILTER(WHERE direction='receipt' AND expected_on<=?::date+30 AND certainty='confirmed'),0)::bigint AS confirmed,
 coalesce(sum(amount_paise-settled_paise) FILTER(WHERE direction='payment' AND expected_on<=?::date+30),0)::bigint AS payments,
 count(*) FILTER(WHERE amount_paise IS NULL OR expected_on IS NULL)::int AS unknown
 FROM finance_obligations WHERE amount_paise IS NULL OR settled_paise<amount_paise`).bind(today,today,today,today).first<any>();
 const month=await db.prepare(`SELECT
 coalesce(sum(CASE WHEN t.kind='receipt' THEN t.amount_paise WHEN t.kind='reversal' AND o.kind='receipt' THEN -o.amount_paise ELSE 0 END),0)::bigint AS receipts,
 coalesce(sum(CASE WHEN t.kind='payment' THEN t.amount_paise WHEN t.kind='receipt' THEN t.fee_paise WHEN t.kind='reversal' AND o.kind='payment' THEN -o.amount_paise WHEN t.kind='reversal' AND o.kind='receipt' THEN -o.fee_paise ELSE 0 END),0)::bigint AS payments
 FROM finance_transactions t LEFT JOIN finance_transactions o ON o.id=t.reversal_of
 WHERE t.occurred_on>=date_trunc('month',?::date) AND t.occurred_on<=?::date AND NOT t.historical`).bind(today,today).first();
 const cash=accounts.reduce((s:number,a:any)=>s+Number(a.balance_paise),0);
 return {role,schoolUrl:process.env.EDUCATION_URL||'',financeUrl:process.env.FINANCE_URL||'',accounts,cash,month,obligations,forecast:cash+Number(obligations.confirmed)-Number(obligations.payments),updatedAt:new Date().toISOString()};
}
export async function history(db:Db,actor:Actor|null,q:URLSearchParams){
 await financeRole(db,actor);const size=50,values:unknown[]=[],where:string[]=[];
 const account=q.get('account');if(account){where.push('t.account_id=?');values.push(text(account));}
 const search=q.get('search');if(search){where.push("(strpos(lower(t.counterparty),lower(?))>0 OR strpos(lower(t.reference),lower(?))>0)");values.push(text(search,100),text(search,100));}
 const before=q.get('before');if(before){const [d,id]=before.split(':');where.push('(t.occurred_on,t.id)<(?::date,?)');values.push(financeDate(d),text(id));}
 const rows=(await db.prepare(`SELECT t.id,t.kind,t.account_id,t.occurred_on::text,t.amount_paise,t.fee_paise,t.category,t.counterparty,t.method,t.reference,t.note,t.historical,t.reversal_of,t.actor_id FROM finance_transactions t ${where.length?'WHERE '+where.join(' AND '):''} ORDER BY t.occurred_on DESC,t.id DESC LIMIT ?`).bind(...values,size+1).all()).results;
 const more=rows.length>size;rows.splice(size);const last=rows.at(-1);return {rows,next:more?`${last.occurred_on}:${last.id}`:null};
}
export async function upcoming(db:Db,actor:Actor|null){await financeRole(db,actor);return (await db.prepare('SELECT *,original_due::text AS original_due,expected_on::text AS expected_on FROM finance_obligations WHERE amount_paise IS NULL OR settled_paise<amount_paise ORDER BY expected_on NULLS LAST,id LIMIT 100').all()).results;}
export async function createObligation(db:Db,actor:Actor|null,b:Record<string,unknown>){
 await financeRole(db,actor,true);const id=crypto.randomUUID(),direction=text(b.direction,20),allocation=text(b.allocation,20),certainty=text(b.certainty,20);
 if(!['receipt','payment'].includes(direction)||!allocations.includes(allocation)||!['confirmed','likely','uncertain'].includes(certainty))throw new Denied(400,'Choose the direction, allocation and certainty.');
 const amount=b.amountPaise===null?null:paise(b.amountPaise),due=b.date===null?null:financeDate(b.date);
 await db.batch([db.prepare('INSERT INTO finance_obligations(id,direction,amount_paise,original_due,expected_on,owner_id,counterparty,category,allocation,certainty) VALUES(?,?,?,?,?,?,?,?,?,?)').bind(id,direction,amount,due,due,text(b.ownerId),text(b.counterparty),text(b.category),allocation,certainty),db.prepare("INSERT INTO finance_audit(actor_id,action,resource,after_data) VALUES(?,'obligation-create',?,?::jsonb)").bind(actor!.id,id,JSON.stringify(b))]);return {id};
}

export async function reviseObligation(db:Db,actor:Actor|null,b:Record<string,unknown>){
 await financeRole(db,actor,true);
 if(!Number.isInteger(b.version)||Number(b.version)<1)throw new Denied(400,'Reload the item before editing.');
 try{return await db.prepare('SELECT finance_revise(?,?,?,?::date,?) AS version').bind(actor!.id,text(b.id),b.version,b.date===null?null:financeDate(b.date),text(b.reason,2000)).first();}
 catch(e){if(e instanceof Error&&e.message.includes('finance_'))throw new Denied(409,'This item changed or the revision reason is missing. Reload and try again.');throw e;}
}
export async function createAccount(db:Db,actor:Actor|null,b:Record<string,unknown>){
 if(await financeRole(db,actor,true)!=='md')throw new Denied(403,'Only the MD can create opening balances.');
 if(typeof b.openingPaise!=='number'||!Number.isSafeInteger(b.openingPaise)||Math.abs(b.openingPaise)>9000000000000)throw new Denied(400,'Check the opening balance in paise.');
 const id=crypto.randomUUID();await db.batch([db.prepare('INSERT INTO finance_accounts(id,name,opening_on,opening_paise,balance_paise) VALUES(?,?,?,?,?)').bind(id,text(b.name),financeDate(b.date),b.openingPaise,b.openingPaise),db.prepare("INSERT INTO finance_audit(actor_id,action,resource,after_data) VALUES(?,'account-open',?,?::jsonb)").bind(actor!.id,id,JSON.stringify(b))]);return {id};
}
export async function recurrences(db:Db,actor:Actor|null){await financeRole(db,actor);return (await db.prepare('SELECT *,first_due::text AS first_due,ends_on::text AS ends_on FROM finance_recurrences ORDER BY first_due,id LIMIT 100').all()).results;}
export async function createRecurrence(db:Db,actor:Actor|null,b:Record<string,unknown>){
 await financeRole(db,actor,true);const id=crypto.randomUUID(),cadence=text(b.cadence),direction=text(b.direction),allocation=text(b.allocation);
 if(!['monthly','annual','usage_monthly'].includes(cadence)||!['receipt','payment'].includes(direction)||!allocations.includes(allocation))throw new Denied(400,'Check the recurrence schedule.');
 const amount=b.amountPaise===null?null:paise(b.amountPaise),start=financeDate(b.date),end=b.endsOn?financeDate(b.endsOn):null;
 await db.batch([db.prepare('INSERT INTO finance_recurrences(id,label,direction,amount_paise,cadence,first_due,ends_on,owner_id,category,allocation) VALUES(?,?,?,?,?,?,?,?,?,?)').bind(id,text(b.label),direction,amount,cadence,start,end,text(b.ownerId),text(b.category),allocation),db.prepare("INSERT INTO finance_audit(actor_id,action,resource,after_data) VALUES(?,'recurrence-create',?,?::jsonb)").bind(actor!.id,id,JSON.stringify(b))]);return {id};
}
export async function generateRecurrences(db:Db,actor:Actor|null,date:unknown){await financeRole(db,actor,true);return db.prepare('SELECT finance_generate(?,?::date) AS inserted').bind(actor!.id,financeDate(date)).first();}
export async function chartData(db:Db,actor:Actor|null,today=indiaToday()){
 await financeRole(db,actor);financeDate(today);
 const movement=(await db.prepare(`SELECT t.occurred_on::text AS date,
 sum(CASE WHEN t.kind IN ('receipt','funding','loan') THEN t.amount_paise-t.fee_paise WHEN t.kind='payment' THEN -t.amount_paise WHEN t.kind='reversal' THEN CASE WHEN o.kind='payment' THEN o.amount_paise ELSE -(o.amount_paise-o.fee_paise) END ELSE 0 END)::bigint AS net
 FROM finance_transactions t LEFT JOIN finance_transactions o ON o.id=t.reversal_of WHERE t.occurred_on BETWEEN ?::date-29 AND ?::date AND NOT t.historical GROUP BY t.occurred_on ORDER BY t.occurred_on`).bind(today,today).all()).results;
 const categories=(await db.prepare(`SELECT category,sum(amount_paise)::bigint AS amount FROM finance_transactions t
 WHERE kind='payment' AND NOT historical AND occurred_on BETWEEN date_trunc('month',?::date) AND ?::date
 AND NOT EXISTS(SELECT 1 FROM finance_transactions r WHERE r.reversal_of=t.id) GROUP BY category ORDER BY sum(amount_paise) DESC LIMIT 12`).bind(today,today).all()).results;
 const weeks=(await db.prepare(`SELECT n AS week,
 coalesce(sum(CASE WHEN direction='receipt' AND certainty='confirmed' THEN amount_paise-settled_paise ELSE 0 END),0)::bigint AS collections,
 coalesce(sum(CASE WHEN direction='payment' THEN amount_paise-settled_paise ELSE 0 END),0)::bigint AS payments
 FROM generate_series(1,4) n LEFT JOIN finance_obligations o ON o.expected_on<=?::date+7*n AND (n=1 OR o.expected_on>?::date+7*(n-1)) AND (o.amount_paise IS NULL OR o.settled_paise<o.amount_paise)
 GROUP BY n ORDER BY n`).bind(today,today).all()).results;
 return {movement,categories,weeks};
}
export async function requestExport(db:Db,actor:Actor|null){await financeRole(db,actor);const id=crypto.randomUUID();await db.batch([db.prepare('INSERT INTO finance_export_jobs(id,requested_by) VALUES(?,?)').bind(id,actor!.id),db.prepare("INSERT INTO finance_audit(actor_id,action,resource) VALUES(?,'export-request',?)").bind(actor!.id,id)]);return {id};}
export async function exportStatus(db:Db,actor:Actor|null,id:string){const role=await financeRole(db,actor);const job=await db.prepare('SELECT id,requested_by,status,processed,parts,expires_at FROM finance_export_jobs WHERE id=? AND expires_at>now()').bind(text(id)).first();if(!job||(job.requested_by!==actor!.id&&role!=='md'))throw new Denied(404);return job;}
export async function downloadExport(db:Db,actor:Actor|null,id:string){const job=await exportStatus(db,actor,id);if(job.status!=='complete')throw new Denied(409,'The export is still processing.');let part=0;const stream=new ReadableStream({async pull(controller){try{await financeRole(db,actor);const row=await db.prepare('SELECT csv FROM finance_export_parts WHERE job_id=? AND part=?').bind(job.id,part++).first<{csv:string}>();if(!row){controller.close();return;}controller.enqueue(new TextEncoder().encode(row.csv));}catch(e){controller.error(e);}}});return new Response(stream,{headers:{'Content-Type':'text/csv; charset=utf-8','Content-Disposition':'attachment; filename="company-cashflow-paise.csv"','Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'}});}

/** Compare materialized cash against immutable movements; historical rows never alter baseline cash. */
export async function reconciliation(db:Db,actor:Actor|null){
 await financeRole(db,actor);
 const rows=(await db.prepare(`SELECT a.id,a.name,a.balance_paise,
 (a.opening_paise+coalesce(sum(CASE WHEN t.historical THEN 0 WHEN t.kind IN ('receipt','funding','loan') THEN t.amount_paise-t.fee_paise WHEN t.kind IN ('payment','transfer') THEN -t.amount_paise WHEN t.kind='reversal' THEN CASE WHEN o.kind='payment' THEN o.amount_paise ELSE -(o.amount_paise-o.fee_paise) END ELSE 0 END),0)+coalesce((SELECT sum(x.amount_paise) FROM finance_transactions x WHERE x.kind='transfer' AND x.target_account_id=a.id AND NOT x.historical),0))::bigint AS calculated_paise
 FROM finance_accounts a LEFT JOIN finance_transactions t ON t.account_id=a.id LEFT JOIN finance_transactions o ON o.id=t.reversal_of GROUP BY a.id ORDER BY a.name`).all()).results;
 return {accounts:rows,balanced:rows.every(r=>Number(r.balance_paise)===Number(r.calculated_paise))};
}
