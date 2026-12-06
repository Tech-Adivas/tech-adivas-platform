import type {Db} from '@tech-adivas-tass/platform-kit/lib/db-types';
import type {Actor} from '@tech-adivas-tass/platform-kit/lib/rbac';
import {Denied} from '@tech-adivas-tass/platform-kit/lib/rbac';
import {financeRole} from './cashflow';
import {financeDate,indiaToday,text} from './cashflow-format';

export const indianFinancialYear=(date=indiaToday())=>Number(date.slice(0,4))-(Number(date.slice(5,7))<4?1:0);
export function statementYear(value:string|null,today=indiaToday()){
 if(value===null)return indianFinancialYear(today);
 if(!/^\d{4}$/.test(value)||Number(value)<1900||Number(value)>9998)throw new Denied(400,'Choose a valid starting year.');
 return Number(value);
}
const exact=(value:bigint)=>{if(value>BigInt(Number.MAX_SAFE_INTEGER)||value<BigInt(Number.MIN_SAFE_INTEGER))throw new Denied(400,'These totals are too large to calculate safely.');return Number(value);};
const amount=(row:any,key:string)=>BigInt(row?.[key]??0);

/** One SQL snapshot returns monthly aggregates, never the full ledger to the web client. */
export async function cashflowStatement(db:Db,actor:Actor|null,q=new URLSearchParams(),today=indiaToday()){
 await financeRole(db,actor);financeDate(today);
 const year=statementYear(q.get('year'),today),start=`${year}-04-01`,end=`${year+1}-04-01`;
 const result=await db.prepare(`WITH bounds AS (SELECT ?::date AS first_on,?::date AS last_on,?::date AS as_of),
 actual AS (
  SELECT CASE WHEN t.occurred_on<b.first_on THEN 'before' ELSE to_char(t.occurred_on,'YYYY-MM') END AS month,
   sum(CASE WHEN t.kind='receipt' THEN t.amount_paise WHEN t.kind='reversal' AND o.kind='receipt' THEN -o.amount_paise ELSE 0 END)::text AS customers,
   sum(CASE WHEN t.kind='funding' THEN t.amount_paise WHEN t.kind='reversal' AND o.kind='funding' THEN -o.amount_paise ELSE 0 END)::text AS funding,
   sum(CASE WHEN t.kind='loan' THEN t.amount_paise WHEN t.kind='reversal' AND o.kind='loan' THEN -o.amount_paise ELSE 0 END)::text AS loans,
   sum(CASE WHEN t.kind='payment' THEN t.amount_paise WHEN t.kind='reversal' AND o.kind='payment' THEN -o.amount_paise ELSE 0 END)::text AS spending,
   sum(CASE WHEN t.kind='receipt' THEN t.fee_paise WHEN t.kind='reversal' AND o.kind='receipt' THEN -o.fee_paise ELSE 0 END)::text AS fees
  FROM finance_transactions t LEFT JOIN finance_transactions o ON o.id=t.reversal_of CROSS JOIN bounds b
  WHERE t.occurred_on<b.last_on AND t.occurred_on<=b.as_of AND NOT t.historical AND NOT t.voided GROUP BY 1
 ), accounts AS (
  SELECT CASE WHEN a.opening_on<b.first_on THEN 'before' ELSE to_char(a.opening_on,'YYYY-MM') END AS month,
   min(a.opening_on)::text AS first_on,count(*)::int AS count,count(*) FILTER(WHERE a.opening_paise IS NULL)::int AS unknown,
   coalesce(sum(a.opening_paise),0)::text AS added
  FROM finance_accounts a CROSS JOIN bounds b WHERE a.opening_on<b.last_on GROUP BY 1
 ), planned AS (
  SELECT to_char(greatest(o.cash_due,b.as_of),'YYYY-MM') AS month,
   coalesce(sum(o.amount_paise-o.settled_paise) FILTER(WHERE o.direction='receipt'),0)::text AS received,
   coalesce(sum(o.amount_paise-o.settled_paise) FILTER(WHERE o.direction='payment'),0)::text AS paid
  FROM finance_obligations o CROSS JOIN bounds b
  WHERE o.status='open' AND o.amount_paise>o.settled_paise AND o.cash_due IS NOT NULL
   AND greatest(o.cash_due,b.as_of)>=b.first_on AND greatest(o.cash_due,b.as_of)<b.last_on
   AND (o.direction='payment' OR (o.certainty='confirmed' AND o.expected_on>=b.as_of)) GROUP BY 1
 ), warnings AS (
  SELECT count(*) FILTER(WHERE o.amount_paise IS NULL OR o.cash_due IS NULL)::int AS missing,
   count(*) FILTER(WHERE o.direction='receipt' AND o.certainty<>'confirmed')::int AS uncertain,
   count(*) FILTER(WHERE o.direction='receipt' AND o.expected_on<b.as_of)::int AS late,
   count(*) FILTER(WHERE o.direction='payment' AND o.expected_on IS NULL AND o.bill_month IS NOT NULL)::int AS month_only
  FROM finance_obligations o CROSS JOIN bounds b WHERE o.status='open' AND (o.amount_paise IS NULL OR o.settled_paise<o.amount_paise)
 ) SELECT (SELECT coalesce(jsonb_agg(actual),'[]'::jsonb) FROM actual) AS actual,
  (SELECT coalesce(jsonb_agg(accounts),'[]'::jsonb) FROM accounts) AS accounts,
  (SELECT coalesce(jsonb_agg(planned),'[]'::jsonb) FROM planned) AS planned,
  (SELECT row_to_json(warnings) FROM warnings) AS warnings,
  (SELECT row_to_json(s) FROM (SELECT tax_basis,note,checked_at,checked_by FROM finance_reporting_settings WHERE id='company') s) AS settings
 `).bind(start,end,today).first<any>();
 const actual=new Map(result.actual.map((r:any)=>[r.month,r])),accounts=new Map(result.accounts.map((r:any)=>[r.month,r])),planned=new Map(result.planned.map((r:any)=>[r.month,r]));
 const prior:any=actual.get('before'),priorAccounts:any=accounts.get('before');
 let balance=amount(priorAccounts,'added')+amount(prior,'customers')+amount(prior,'funding')+amount(prior,'loans')-amount(prior,'spending')-amount(prior,'fees');
 let accountCount=Number(priorAccounts?.count||0),unknownCount=Number(priorAccounts?.unknown||0);
 const months:Record<string,any>[]=[];let estimateBalance:bigint|null=null;
 // If this FY starts after today, carry the intervening confirmed plan into its opening.
 // Such a distant future statement needs all earlier forecast months; avoid an invented opening.
 const futureYear=start>today;
 for(let i=0;i<12;i++){
  const m=(i+3)%12+1,y=year+(i>=9?1:0),month=`${y}-${String(m).padStart(2,'0')}`,date=month+'-01';
  const last=new Date(Date.UTC(y,m,0)).toISOString().slice(0,10),a:any=actual.get(month),opening:any=accounts.get(month),p:any=planned.get(month);
  const upcoming=date>today,current=month===today.slice(0,7),openingKnown=accountCount>0&&unknownCount===0;
  const firstRecords=accountCount===0&&Number(opening?.count||0)>0;
  const openingValue=openingKnown?exact(balance):firstRecords&&Number(opening?.unknown||0)===0?exact(balance+amount(opening,'added')):null;
  accountCount+=Number(opening?.count||0);unknownCount+=Number(opening?.unknown||0);
  const customers=amount(a,'customers'),funding=amount(a,'funding'),loans=amount(a,'loans'),spending=amount(a,'spending'),fees=amount(a,'fees'),added=amount(opening,'added');
  const incoming=customers+funding+loans,outgoing=spending+fees,net=incoming-outgoing;
  balance+=added+net;
  const known=accountCount>0&&unknownCount===0;
  const actualClosing=known&&!upcoming?exact(balance):null;
  if(!upcoming)estimateBalance=known?balance:null;
  if(current&&estimateBalance!==null)estimateBalance+=amount(p,'received')-amount(p,'paid');
  if(upcoming&&estimateBalance!==null)estimateBalance+=added+amount(p,'received')-amount(p,'paid');
  const projectedOpening=current?openingValue:upcoming&&i>0?months[i-1].projectedClosing:openingValue;
  months.push({month,date,end:last,label:new Intl.DateTimeFormat('en-IN',{month:'short',year:'numeric',timeZone:'UTC'}).format(new Date(date)),
   coverage:accountCount===0?'before_records':upcoming?'future':firstRecords&&opening?.first_on&&opening.first_on>date?'partial':'recorded',
   startsOn:opening?.first_on??null,actualOpening:upcoming?null:openingValue,addedOpening:Number(opening?.unknown||0)>0?null:firstRecords?0:exact(added),
   customers:upcoming?null:exact(customers),funding:upcoming?null:exact(funding),loans:upcoming?null:exact(loans),
   actualIn:upcoming?null:exact(incoming),spending:upcoming?null:exact(spending),fees:upcoming?null:exact(fees),actualOut:upcoming?null:exact(outgoing),actualNet:upcoming?null:exact(net),actualClosing,
   expectedIn:exact(amount(p,'received')),expectedOut:exact(amount(p,'paid')),
   projectedOpening:futureYear?null:projectedOpening,projectedIn:exact(incoming+amount(p,'received')),projectedOut:exact(outgoing+amount(p,'paid')),projectedNet:exact(incoming+amount(p,'received')-outgoing-amount(p,'paid')),
   projectedClosing:futureYear||!known||estimateBalance===null?null:exact(estimateBalance),
   type:current?'actual_and_estimate':upcoming?'estimate':'actual'});
 }
 return {year,start,end,asOf:today,synthetic:process.env.FINANCE_SYNTHETIC==='1',months,warnings:result.warnings,tax:result.settings||{tax_basis:'unconfirmed',note:'GST treatment has not been checked.'},
  futureOpeningUnconfirmed:futureYear,assumptions:[
   'Recorded figures use only money already received or paid. Earlier payments included in starting balances are not counted again.',
   'Estimates use amounts still due. Only confirmed money due today or later is counted as money in. Late bills are included now. Likely or uncertain receipts and stale collection dates are excluded.',
   'A bill with only a month is set aside from that month’s first day. Missing amounts or dates can make the estimate incomplete.',
   'Account transfers do not change total money in or out. Starting balances added during a month are shown separately. Negative amounts cancel earlier entries.',
   'Estimates do not invent fees, seasonal increases or tax amounts that have not been entered.',
   'GST labels describe the saved amounts. This statement does not add, remove or calculate GST.'
  ]};
}

export async function updateStatementSettings(db:Db,actor:Actor|null,b:Record<string,unknown>){
 if(await financeRole(db,actor,true)!=='md')throw new Denied(403,'Only the Managing Director can confirm these report details.');
 const basis=text(b.taxBasis,20),note=text(b.note,2000);
 if(!['unconfirmed','included','excluded','mixed'].includes(basis)||note.length<8)throw new Denied(400,'Choose the GST basis and add a short explanation.');
 await db.prepare('SELECT finance_reporting_update(?,?,?)').bind(actor!.id,basis,note).first();return {ok:true};
}
