import {remaining,settled} from './cash.ts';
import type {Ledger} from './cash.ts';

export function studentFeeRegister(ledger:Ledger,stream='all'){
 return ledger.plans.filter(p=>p.direction==='in'&&p.category==='Student fees'&&(stream==='all'||p.stream===stream)).map(p=>{
  const balance=remaining(ledger,p),received=settled(ledger,p);
  const receiptDates=[p.openingSettlement?.amount?p.openingSettlement.date:null,...ledger.entries.filter(e=>e.planId===p.id&&!e.voided).map(e=>e.date)].filter((x):x is string=>!!x).sort();
  return {plan:p,received,balance,lastReceiptDate:receiptDates.at(-1)??null,status:p.status==='cancelled'?'Cancelled':balance===0?'Fully paid':p.status==='closed'?'Closed':received>0?'Part paid':'Unpaid'};
 }).sort((a,b)=>(b.plan.enrolmentDate??'').localeCompare(a.plan.enrolmentDate??'')||a.plan.party.localeCompare(b.plan.party));
}
