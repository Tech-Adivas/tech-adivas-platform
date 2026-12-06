import {financePageSize} from './finance-config';
import type {Db} from '@tech-adivas-tass/platform-kit/lib/db-types';
import type {Actor} from '@tech-adivas-tass/platform-kit/lib/rbac';
import {Denied} from '@tech-adivas-tass/platform-kit/lib/rbac';
export type FinanceRole='md'|'administration'|'accountant';
export async function financeRole(db:Db,actor:Actor|null,write=false):Promise<FinanceRole>{
 if(!actor)throw new Denied(403,'Sign in to continue.');
 const grant=await db.prepare('SELECT role FROM finance_access WHERE user_id=?').bind(actor.id).first<{role:FinanceRole}>();
 if(!grant||(write&&grant.role==='accountant'))throw new Denied(403,'You do not have permission for this finance action.');
 return grant.role;
}
import {paymentMethods,text,paise,financeDate,indiaToday} from './cashflow-format';
export {rupees,financeDate,inr,indiaToday} from './cashflow-format';
const kinds=['receipt','payment','transfer','funding','loan','reversal'];
const allocations=['education','software','shared'];
export async function postMoney(db:Db,actor:Actor|null,b:Record<string,unknown>){
 await financeRole(db,actor,true);
 const kind=text(b.kind,20),method=text(b.method,30),allocation=text(b.allocation,20);
 if(!kinds.includes(kind)||!paymentMethods.includes(method)||!allocations.includes(allocation))throw new Denied(400,'Choose an entry type, payment method and business area.');
 const p:Record<string,unknown>={id:crypto.randomUUID(),requestKey:text(b.requestKey,120),kind,method,allocation,accountId:text(b.accountId),date:financeDate(b.date),amountPaise:paise(b.amountPaise),feePaise:b.feePaise===undefined?0:b.feePaise,category:text(b.category),counterparty:text(b.counterparty),reference:typeof b.reference==='string'?b.reference.trim().slice(0,160):'',note:typeof b.note==='string'?b.note.trim().slice(0,2000):'',historical:b.historical===true,duplicateReason:typeof b.duplicateReason==='string'?b.duplicateReason.trim().slice(0,500):''};
 if(typeof p.duplicateReason==='string'&&p.duplicateReason.length>0&&p.duplicateReason.length<3)throw new Denied(400,'Explain why this is a different payment.');
 if(!Number.isSafeInteger(p.feePaise)||Number(p.feePaise)<0||Number(p.feePaise)>=Number(p.amountPaise)||(kind!=='receipt'&&p.feePaise!==0))throw new Denied(400,'Check the payment fee. It must be less than the full payment.');
 for(const key of ['targetAccountId','obligationId','reversalOf'])if(b[key]!==undefined)p[key]=text(b[key]);
 if((kind==='transfer')!==!!p.targetAccountId||(kind==='reversal')!==!!p.reversalOf)throw new Denied(400,'Choose the other account or the earlier entry to cancel.');
 try{return {id:(await db.prepare((b.emailCandidateId?'SELECT finance_email_save(?,?,?::jsonb) AS id':'SELECT finance_post(?,?::jsonb) AS id')).bind(...(b.emailCandidateId?[actor!.id,text(b.emailCandidateId),JSON.stringify(p)]:[actor!.id,JSON.stringify(p)])).first<{id:string}>())!.id};}
 catch(e){if(e instanceof Error&&e.message.includes('finance_link_fields'))throw new Denied(400,"Keep the same category and business area as the item you are paying.");if(e instanceof Error&&e.message.includes('finance_'))throw new Denied(409,'This entry could not be saved. Check the account date, amount still due and your access. Reload before trying again.');throw e;}
}
export async function dashboard(db:Db,actor:Actor|null,today=indiaToday()){
 const role=await financeRole(db,actor);financeDate(today);
 const settings=await db.prepare("SELECT *,verified_on::text AS verified_on,checked_through::text AS checked_through FROM finance_preferences WHERE id='company'").first();
 const accounts=(await db.prepare('SELECT *,opening_on::text AS opening_on FROM finance_accounts ORDER BY name').all()).results;
 // Accounts are materialized atomically; no scan of historical money is needed for current cash.
 const obligations=await db.prepare(`WITH active AS (
 SELECT *,cash_due AS cash_on
 FROM finance_obligations WHERE status='open' AND (amount_paise IS NULL OR settled_paise<amount_paise)
 ) SELECT
 coalesce(sum(amount_paise-settled_paise) FILTER(WHERE direction='payment' AND cash_on<=?::date+6),0)::bigint AS due_week,
 coalesce(sum(amount_paise-settled_paise) FILTER(WHERE direction='receipt' AND coalesce(original_due,expected_on)<?::date),0)::bigint AS overdue,
 coalesce(sum(amount_paise-settled_paise) FILTER(WHERE direction='receipt' AND expected_on BETWEEN ?::date AND ?::date+29 AND certainty='confirmed'),0)::bigint AS confirmed,
 coalesce(sum(amount_paise-settled_paise) FILTER(WHERE direction='payment' AND cash_on<=?::date+29),0)::bigint AS payments,
 count(*) FILTER(WHERE amount_paise IS NULL OR expected_on IS NULL)::int AS unknown,
 count(*) FILTER(WHERE owner_id IS NULL)::int AS unassigned_owners
 FROM active`).bind(today,today,today,today,today).first<any>();
 const month=await db.prepare(`SELECT
 coalesce(sum(CASE WHEN t.kind='receipt' THEN t.amount_paise WHEN t.kind='reversal' AND o.kind='receipt' THEN -o.amount_paise ELSE 0 END),0)::bigint AS receipts,
 coalesce(sum(CASE WHEN t.kind='payment' THEN t.amount_paise WHEN t.kind='receipt' THEN t.fee_paise WHEN t.kind='reversal' AND o.kind='payment' THEN -o.amount_paise WHEN t.kind='reversal' AND o.kind='receipt' THEN -o.fee_paise ELSE 0 END),0)::bigint AS payments
 FROM finance_transactions t LEFT JOIN finance_transactions o ON o.id=t.reversal_of
 WHERE t.occurred_on>=date_trunc('month',?::date) AND t.occurred_on<=?::date AND NOT t.historical AND NOT t.voided`).bind(today,today).first();
 const exact=(n:bigint)=>{if(n>BigInt(Number.MAX_SAFE_INTEGER)||n<BigInt(Number.MIN_SAFE_INTEGER))throw new Denied(400,'These totals are too large to calculate safely. Ask your administrator for help.');return Number(n);};
 const cash=accounts.length&&accounts.every((a:any)=>a.balance_paise!==null&&String(a.opening_on).slice(0,10)<=today)?exact(accounts.reduce((sum:bigint,a:any)=>sum+BigInt(a.balance_paise),BigInt(0))):null;
 const projected=cash===null?null:exact(BigInt(cash)+BigInt(obligations.confirmed)-BigInt(obligations.payments));
 return {role,actorId:actor!.id,synthetic:process.env.FINANCE_SYNTHETIC==='1',schoolUrl:process.env.EDUCATION_URL||'',financeUrl:process.env.FINANCE_URL||'',accounts,settings,cash,month,obligations,forecast:projected,updatedAt:new Date().toISOString()};
}
export async function history(db:Db,actor:Actor|null,q:URLSearchParams){
 await financeRole(db,actor);const size=financePageSize(q),values:unknown[]=[],where:string[]=[];
 for(const field of ['method','category','kind']){const v=q.get(field);if(v){where.push('t.'+field+'=?');values.push(text(v));}}
 for(const [key,op] of [['from','>='],['to','<=']]){const d=q.get(key);if(d){where.push('t.occurred_on'+op+'?::date');values.push(financeDate(d));}}
 const account=q.get('account');if(account){where.push('t.account_id=?');values.push(text(account));}
 const search=q.get('search');if(search){where.push("(strpos(lower(t.counterparty),lower(?))>0 OR strpos(lower(t.reference),lower(?))>0)");values.push(text(search,100),text(search,100));}
 const before=q.get('before');if(before){const parts=decodeCursor(before);if(parts.length!==3||!Number.isFinite(Date.parse(parts[1])))throw new Denied(400);where.push('(t.occurred_on,t.created_at,t.id)<(?::date,?::timestamptz,?)');values.push(financeDate(parts[0]),parts[1],text(parts[2],240));}
 const rows=(await db.prepare(`SELECT t.id,t.kind,t.account_id,t.occurred_on::text,t.created_at::text AS recorded_at,t.amount_paise,t.fee_paise,t.category,t.counterparty,t.method,t.reference,t.note,t.historical,t.reversal_of,t.actor_id,t.source_actor_name,t.voided,t.fee_for_id,t.allocation,EXISTS(SELECT 1 FROM finance_transactions rev WHERE rev.reversal_of=t.id) AS reversed,EXISTS(SELECT 1 FROM finance_transactions fee WHERE fee.fee_for_id=t.id AND NOT fee.voided) AS has_linked_fee FROM finance_transactions t ${where.length?'WHERE '+where.join(' AND '):''} ORDER BY t.occurred_on DESC,t.created_at DESC,t.id DESC LIMIT ?`).bind(...values,size+1).all()).results;
 const more=rows.length>size;rows.splice(size);const last=rows.at(-1);return {rows,pageSize:size,next:more?cursor([last.occurred_on,last.recorded_at,last.id]):null};
}
export async function upcoming(db:Db,actor:Actor|null,q=new URLSearchParams()){
 await financeRole(db,actor);const size=financePageSize(q),values:unknown[]=[],where=["status='open'","(amount_paise IS NULL OR settled_paise<amount_paise)"];
 const search=q.get('search');if(search){where.push('strpos(lower(counterparty),lower(?))>0');values.push(text(search,100));}
 const before=q.get('before');if(before){const [d,...parts]=before.split(':');where.push("(coalesce(cash_due,'9999-12-31'::date),id)>(?::date,?)");values.push(financeDate(d),text(parts.join(':'),240));}
 const rows=(await db.prepare(`SELECT *,original_due::text AS original_due,expected_on::text AS expected_on,
 (SELECT name FROM students WHERE students.id=finance_obligations.owner_id) AS owner_name,
 coalesce(cash_due,'9999-12-31'::date)::text AS sort_date
 FROM finance_obligations WHERE ${where.join(' AND ')} ORDER BY sort_date,id LIMIT ?`).bind(...values,size+1).all()).results;
 const more=rows.length>size;rows.splice(size);const last=rows.at(-1);return {rows,pageSize:size,next:more?`${last.sort_date}:${last.id}`:null};
}

export async function createObligation(db:Db,actor:Actor|null,b:Record<string,unknown>){
 await financeRole(db,actor,true);const id=crypto.randomUUID(),direction=text(b.direction,20),allocation=text(b.allocation,20),certainty=text(b.certainty,20);
 if(!['receipt','payment'].includes(direction)||!allocations.includes(allocation)||!['confirmed','likely','uncertain'].includes(certainty))throw new Denied(400,'Choose money in or out, the business area and how sure you are.');
 const amount=b.amountPaise===null?null:paise(b.amountPaise),due=b.date===null?null:financeDate(b.date);
 await db.batch([db.prepare('INSERT INTO finance_obligations(id,direction,amount_paise,original_due,expected_on,owner_id,counterparty,category,allocation,certainty) VALUES(?,?,?,?,?,?,?,?,?,?)').bind(id,direction,amount,due,due,text(b.ownerId),text(b.counterparty),text(b.category),allocation,certainty),db.prepare("INSERT INTO finance_audit(actor_id,action,resource,after_data) VALUES(?,'obligation-create',?,?::jsonb)").bind(actor!.id,id,JSON.stringify(b))]);return {id};
}

export async function reviseObligation(db:Db,actor:Actor|null,b:Record<string,unknown>){
 await financeRole(db,actor,true);
 if(!Number.isInteger(b.version)||Number(b.version)<1)throw new Denied(400,'Reload the item before editing.');
 try{return await db.prepare('SELECT finance_revise(?,?,?,?::date,?) AS version').bind(actor!.id,text(b.id),b.version,b.date===null?null:financeDate(b.date),text(b.reason,2000)).first();}
 catch(e){if(e instanceof Error&&e.message.includes('finance_'))throw new Denied(409,'This item has changed, or the reason is missing. Reload and try again.');throw e;}
}
export async function createAccount(db:Db,actor:Actor|null,b:Record<string,unknown>){
 if(await financeRole(db,actor,true)!=='md')throw new Denied(403,'Only the Managing Director can add starting balances.');
 if(typeof b.openingPaise!=='number'||!Number.isSafeInteger(b.openingPaise)||Math.abs(b.openingPaise)>9000000000000)throw new Denied(400,'Check the starting balance.');
 const id=crypto.randomUUID();await db.batch([db.prepare('INSERT INTO finance_accounts(id,name,opening_on,opening_paise,balance_paise) VALUES(?,?,?,?,?)').bind(id,text(b.name),financeDate(b.date),b.openingPaise,b.openingPaise),db.prepare("INSERT INTO finance_audit(actor_id,action,resource,after_data) VALUES(?,'account-open',?,?::jsonb)").bind(actor!.id,id,JSON.stringify(b))]);return {id};
}
export async function recurrences(db:Db,actor:Actor|null,q=new URLSearchParams()){
 await financeRole(db,actor);const size=financePageSize(q),values:unknown[]=[],where:string[]=[];
 if(q.get('before')){const parts=decodeCursor(q.get('before')!);if(parts.length!==2)throw new Denied(400,'Reload this list and try again.');where.push('(first_due,id)>(?::date,?)');values.push(financeDate(parts[0]),parts[1]);}
 const rows=(await db.prepare(`SELECT *,first_due::text AS first_due,ends_on::text AS ends_on FROM finance_recurrences s ${where.length?'WHERE '+where.join(' AND '):''} ORDER BY s.first_due,s.id LIMIT ?`).bind(...values,size+1).all()).results;
 const more=rows.length>size;rows.splice(size);const last=rows.at(-1);return {rows,pageSize:size,next:more?cursor([last.first_due,last.id]):null};
}
export async function createRecurrence(db:Db,actor:Actor|null,b:Record<string,unknown>){
 await financeRole(db,actor,true);const id=crypto.randomUUID(),cadence=text(b.cadence),direction=text(b.direction),allocation=text(b.allocation);
 if(!['monthly','annual','usage_monthly'].includes(cadence)||!['receipt','payment'].includes(direction)||!allocations.includes(allocation))throw new Denied(400,'Check how often this item should repeat.');
 const amount=b.amountPaise===null?null:paise(b.amountPaise),start=financeDate(b.date),end=b.endsOn?financeDate(b.endsOn):null;
 await db.batch([db.prepare('INSERT INTO finance_recurrences(id,label,direction,amount_paise,cadence,first_due,ends_on,owner_id,category,allocation) VALUES(?,?,?,?,?,?,?,?,?,?)').bind(id,text(b.label),direction,amount,cadence,start,end,text(b.ownerId),text(b.category),allocation),db.prepare("INSERT INTO finance_audit(actor_id,action,resource,after_data) VALUES(?,'recurrence-create',?,?::jsonb)").bind(actor!.id,id,JSON.stringify(b))]);return {id};
}
export async function generateRecurrences(db:Db,actor:Actor|null,date:unknown){await financeRole(db,actor,true);return db.prepare('SELECT finance_generate(?,?::date) AS inserted').bind(actor!.id,financeDate(date)).first();}
export async function chartData(db:Db,actor:Actor|null,today=indiaToday()){
 await financeRole(db,actor);financeDate(today);
 const movement=(await db.prepare(`SELECT t.occurred_on::text AS date,
 sum(CASE WHEN t.kind IN ('receipt','funding','loan') THEN t.amount_paise-t.fee_paise WHEN t.kind='payment' THEN -t.amount_paise WHEN t.kind='reversal' THEN CASE WHEN o.kind='payment' THEN o.amount_paise ELSE -(o.amount_paise-o.fee_paise) END ELSE 0 END)::bigint AS net
 FROM finance_transactions t LEFT JOIN finance_transactions o ON o.id=t.reversal_of WHERE t.occurred_on BETWEEN ?::date-29 AND ?::date AND NOT t.historical AND NOT t.voided GROUP BY t.occurred_on ORDER BY t.occurred_on`).bind(today,today).all()).results;
 const categories=(await db.prepare(`WITH expenses AS (
 SELECT t.category,t.amount_paise AS amount FROM finance_transactions t WHERE t.kind='payment' AND NOT t.voided AND NOT t.historical AND t.occurred_on BETWEEN date_trunc('month',?::date) AND ?::date
 UNION ALL SELECT 'Bank & payment fees',t.fee_paise FROM finance_transactions t WHERE t.kind='receipt' AND t.fee_paise>0 AND NOT t.voided AND NOT t.historical AND t.occurred_on BETWEEN date_trunc('month',?::date) AND ?::date
 UNION ALL SELECT CASE WHEN o.kind='payment' THEN o.category ELSE 'Bank & payment fees' END,-CASE WHEN o.kind='payment' THEN o.amount_paise ELSE o.fee_paise END
 FROM finance_transactions t JOIN finance_transactions o ON o.id=t.reversal_of WHERE t.kind='reversal' AND NOT t.voided AND NOT t.historical AND t.occurred_on BETWEEN date_trunc('month',?::date) AND ?::date
 ) SELECT category,sum(amount)::bigint AS amount FROM expenses GROUP BY category HAVING sum(amount)<>0 ORDER BY sum(amount) DESC LIMIT 12`).bind(today,today,today,today,today,today).all()).results;
 const forecasts=(await db.prepare('SELECT period,starts_on::text AS date,ends_on::text AS end,receipts,payments,balance FROM finance_forecast_rows(?::date)').bind(today).all()).results;
 const weeks=forecasts.filter(r=>r.period==='weekly').map((r,i)=>({...r,week:i+1,collections:r.receipts}));
 const months=forecasts.filter(r=>r.period==='monthly');
 return {movement,categories,weeks,months};
}
export async function requestExport(db:Db,actor:Actor|null){await financeRole(db,actor);const id=crypto.randomUUID();await db.batch([db.prepare('INSERT INTO finance_export_jobs(id,requested_by) VALUES(?,?)').bind(id,actor!.id),db.prepare("INSERT INTO finance_audit(actor_id,action,resource) VALUES(?,'export-request',?)").bind(actor!.id,id)]);return {id};}
export async function exportStatus(db:Db,actor:Actor|null,id:string){const role=await financeRole(db,actor);const job=await db.prepare('SELECT id,requested_by,status,processed,parts,expires_at FROM finance_export_jobs WHERE id=? AND expires_at>now()').bind(text(id)).first();if(!job||(job.requested_by!==actor!.id&&role!=='md'))throw new Denied(404);return job;}
export async function downloadExport(db:Db,actor:Actor|null,id:string){const job=await exportStatus(db,actor,id);if(job.status!=='complete')throw new Denied(409,'Your file is still being prepared.');let part=0;const stream=new ReadableStream({async pull(controller){try{await financeRole(db,actor);const row=await db.prepare('SELECT csv FROM finance_export_parts WHERE job_id=? AND part=?').bind(job.id,part++).first<{csv:string}>();if(!row){controller.close();return;}controller.enqueue(new TextEncoder().encode(row.csv));}catch(e){controller.error(e);}}});return new Response(stream,{headers:{'Content-Type':'text/csv; charset=utf-8','Content-Disposition':'attachment; filename="company-cashflow-paise.csv"','Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'}});}

/** Compare materialized cash against immutable movements; historical rows never alter baseline cash. */
export async function reconciliation(db:Db,actor:Actor|null){
 await financeRole(db,actor);
 const rows=(await db.prepare(`SELECT a.id,a.name,a.balance_paise,
 (a.opening_paise+coalesce(sum(CASE WHEN t.historical OR t.voided THEN 0 WHEN t.kind IN ('receipt','funding','loan') THEN t.amount_paise-t.fee_paise WHEN t.kind IN ('payment','transfer') THEN -t.amount_paise WHEN t.kind='reversal' THEN CASE WHEN o.kind='payment' THEN o.amount_paise ELSE -(o.amount_paise-o.fee_paise) END ELSE 0 END),0)+coalesce((SELECT sum(x.amount_paise) FROM finance_transactions x WHERE x.kind='transfer' AND x.target_account_id=a.id AND NOT x.historical AND NOT x.voided),0))::bigint AS calculated_paise
 FROM finance_accounts a LEFT JOIN finance_transactions t ON t.account_id=a.id LEFT JOIN finance_transactions o ON o.id=t.reversal_of GROUP BY a.id ORDER BY a.name`).all()).results;
 return {accounts:rows,complete:rows.length>0&&rows.every(r=>r.balance_paise!==null),balanced:rows.every(r=>r.balance_paise===null?r.calculated_paise===null:Number(r.balance_paise)===Number(r.calculated_paise))};
}
function decodeCursor(value:string){try{if(value.length>1024)throw new Error();const v=JSON.parse(Buffer.from(value,'base64url').toString('utf8'));if(!Array.isArray(v)||v.some(x=>typeof x!=='string'||x.length>240))throw new Error();return v as string[];}catch{throw new Denied(400,'Reload this list and try again.');}}
const cursor=(parts:string[])=>Buffer.from(JSON.stringify(parts)).toString('base64url');
/** Imported commitments remain linked by original ID; names never create competing employee/student identities. */
export async function registerPage(db:Db,actor:Actor|null,q:URLSearchParams){
 await financeRole(db,actor);const size=financePageSize(q),type=q.get('type')||'students',values:unknown[]=[],where:string[]=[];
 if(type==='students')where.push("o.category='Student fees'");
 else if(type==='payroll')where.push("o.category IN ('Salaries (net pay)','Salary')");
 else if(type==='subscriptions')where.push("o.payroll_month IS NULL AND (o.recurrence_source_id IS NOT NULL OR o.category IN ('Subscriptions','SaaS','Software licence','AI usage','Cloud hosting','Software licences & developer tools','AI tool subscriptions','AI API usage','Cloud hosting & databases','GPU cloud rental','Domains & SSL','Business email & workspace','Security, backup & storage'))");
 else throw new Denied(400,'Choose fees, salaries or bills.');
 const search=q.get('search');if(search){where.push('strpos(lower(o.counterparty),lower(?))>0');values.push(text(search));}
 if(q.get('before')){const parts=decodeCursor(q.get('before')!);if(parts.length!==2)throw new Denied(400);where.push('(o.counterparty,o.id)>(?,?)');values.push(...parts);}
 const rows=(await db.prepare(`SELECT o.*,o.original_due::text AS original_due,o.expected_on::text AS expected_on,o.enrolment_on::text AS enrolment_on,o.cancellation_on::text AS cancellation_on,p.amount_paise AS prior_paise,p.paid_on::text AS prior_paid_on,p.period AS prior_period,p.note AS prior_note
 FROM finance_obligations o LEFT JOIN finance_prior_settlements p ON p.obligation_id=o.id WHERE ${where.join(' AND ')} ORDER BY o.counterparty,o.id LIMIT ?`).bind(...values,size+1).all()).results;
 const more=rows.length>size;rows.splice(size);const last=rows.at(-1);return {rows,pageSize:size,next:more?cursor([last.counterparty,last.id]):null};
}
export async function financeAudit(db:Db,actor:Actor|null,q:URLSearchParams){
 await financeRole(db,actor);
 if(q.get('id')){
  if(q.get('source')){const row=await db.prepare('SELECT raw FROM finance_legacy_audit WHERE source_id=? AND legacy_id=?').bind(text(q.get('source'),240),text(q.get('id'),240)).first();if(!row)throw new Denied(404);return {detail:row.raw};}
  const ident=q.get('id')!;if(!/^\d+$/.test(ident))throw new Denied(400);const row=await db.prepare('SELECT * FROM finance_audit WHERE id=?::bigint').bind(ident).first();if(!row)throw new Denied(404);return {detail:row};
 }
 const size=financePageSize(q),values:unknown[]=[],where:string[]=[];
 if(q.get('before')){const parts=decodeCursor(q.get('before')!);if(parts.length!==3||!Number.isFinite(Date.parse(parts[0])))throw new Denied(400);where.push('(created_at,kind,id)<(?::timestamptz,?,?)');values.push(...parts);}
 const rows=(await db.prepare(`WITH records AS (
 SELECT 'legacy'::text AS kind,legacy_id AS id,source_id,revision,actor_name,raw->>'action' AS action,source_created_at AS created_at FROM finance_legacy_audit
 UNION ALL SELECT 'native',a.id::text,NULL,NULL,s.name,a.action,a.created_at FROM finance_audit a JOIN students s ON s.id=a.actor_id
 ) SELECT kind,id,source_id,revision,actor_name,action,created_at::text AS created_at FROM records ${where.length?'WHERE '+where.join(' AND '):''} ORDER BY records.created_at DESC,kind DESC,id DESC LIMIT ?`).bind(...values,size+1).all()).results;
 const more=rows.length>size;rows.splice(size);const last=rows.at(-1);return {rows,pageSize:size,next:more?cursor([last.created_at,last.kind,last.id]):null};
}

/** Update or cancel an unpaid plan; preserve its first due date, settlements and audit history. */
export async function editObligation(db:Db,actor:Actor|null,b:Record<string,unknown>){
 await financeRole(db,actor,true);
 if(!Number.isInteger(b.version)||Number(b.version)<1)throw new Denied(400,'Reload before editing.');
 const p:Record<string,unknown>={operation:b.operation==='cancel'?'cancel':'edit',reason:text(b.reason,2000)};
 if(String(p.reason).length<8)throw new Denied(400,'Give a reason of at least 8 characters.');
 if(p.operation==='edit'){
  p.amountPaise=b.amountPaise===null?null:paise(b.amountPaise);p.date=b.date===null?null:financeDate(b.date);
  p.counterparty=text(b.counterparty);p.category=text(b.category);p.allocation=text(b.allocation);p.certainty=text(b.certainty);
  if(!allocations.includes(String(p.allocation))||!['confirmed','likely','uncertain'].includes(String(p.certainty)))throw new Denied(400,'Check the business area and payment status.');
 }
 try{return await db.prepare('SELECT finance_obligation_edit(?,?,?,?::jsonb) AS version').bind(actor!.id,text(b.id),b.version,JSON.stringify(p)).first();}
 catch(e){if(e instanceof Error&&e.message.includes('finance_'))throw new Denied(409,'This item changed or has linked payments. Reload and check it before saving.');throw e;}
}

export async function editRecurrence(db:Db,actor:Actor|null,b:Record<string,unknown>){
 await financeRole(db,actor,true);
 if(!Number.isInteger(b.version)||Number(b.version)<1||typeof b.enabled!=='boolean')throw new Denied(400,'Reload the plan before editing.');
 const p={label:text(b.label),amountPaise:b.amountPaise===null?null:paise(b.amountPaise),endsOn:b.endsOn?financeDate(b.endsOn):null,enabled:b.enabled,reason:text(b.reason,2000)};
 if(p.reason.length<8)throw new Denied(400,'Give a reason of at least 8 characters.');
 try{return await db.prepare('SELECT finance_recurrence_edit(?,?,?,?::jsonb) AS version').bind(actor!.id,text(b.id),b.version,JSON.stringify(p)).first();}catch(e){if(e instanceof Error)throw new Denied(409,'This plan changed, or its end date is before its first date. Reload and check it.');throw e;}
}
