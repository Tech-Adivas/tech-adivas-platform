import {accountBalance,currentCash,remaining} from './cash.ts';
import type {Ledger,Entry} from './cash.ts';
export const paymentMethods=[
 {id:'unknown',label:'Not recorded / unknown'}, {id:'upi',label:'UPI / QR'},
 {id:'cash',label:'Cash'}, {id:'neft',label:'NEFT'}, {id:'rtgs',label:'RTGS'},
 {id:'imps',label:'IMPS'}, {id:'net_banking',label:'Net banking / bank transfer'},
 {id:'debit_card',label:'Debit card'}, {id:'card_settlement',label:'Card / POS settlement'},
 {id:'gateway',label:'Payment gateway settlement'}, {id:'wallet',label:'Wallet / prepaid balance'},
 {id:'cheque',label:'Cheque / demand draft (cleared)'}, {id:'autodebit',label:'Auto-debit / NACH / standing instruction'},
 {id:'other',label:'Other method'}
] as const;
export type PaymentMethod=typeof paymentMethods[number]['id'];
export const accountTypes=[{id:'unknown',label:'Type not confirmed'},{id:'bank',label:'Bank account'},{id:'cash',label:'Cash in hand'},{id:'wallet',label:'Company wallet / prepaid cash'},{id:'other',label:'Other available funds'}] as const;
export type AccountType=typeof accountTypes[number]['id'];
export const methodLabel=(id?:string)=>paymentMethods.find(m=>m.id===id)?.label??'Not recorded / unknown';
export function validatePaymentMethod(l:Ledger,e:Pick<Entry,'direction'|'accountId'|'paymentMethod'>){
 const kind=l.accounts.find(a=>a.id===e.accountId)?.kind,method=e.paymentMethod;
 if(e.direction==='transfer')return;
 if(method==='cash'&&kind&&kind!=='unknown'&&kind!=='cash')throw new Error('Choose a cash-in-hand account for a cash receipt or payment. Use Transfer for cash deposits.');
 if(method&&method!=='unknown'&&method!=='cash'&&method!=='other'&&kind==='cash')throw new Error('Digital payments need the bank or wallet account that actually moved.');
 if(['neft','rtgs','imps','net_banking','debit_card','cheque','card_settlement','gateway','autodebit'].includes(method??'')&&kind==='wallet')throw new Error('Choose the bank account for this payment method.');
 if(['card_settlement','gateway'].includes(method??'')&&e.direction!=='in')throw new Error('Settlement methods are for money credited to the company.');
 if(method==='debit_card'&&e.direction==='in')throw new Error('For customer card payments, choose Card / POS settlement after the bank credit.');
}
export function paymentSummary(l:Ledger,month:string,asOf:string){
 const rows=l.entries.filter(e=>!e.voided&&e.direction!=='transfer'&&e.date>=l.settings.openingDate&&e.date.startsWith(month)&&e.date<=asOf);
 return paymentMethods.map(m=>{const entries=rows.filter(e=>(e.paymentMethod??'unknown')===m.id);return {...m,receipts:entries.filter(e=>e.direction==='in').reduce((s,e)=>s+e.amount,0),paid:entries.filter(e=>e.direction==='out').reduce((s,e)=>s+e.amount,0),count:entries.length};}).filter(m=>m.count>0);
}
export function reviewIssues(l:Ledger,asOf:string){
 const open=l.plans.filter(p=>p.status==='open'&&remaining(l,p)!==0);
 return [
 {id:'account',label:'Account types to confirm',count:l.accounts.filter(a=>!a.kind||a.kind==='unknown').length,target:'settings',note:'Separate bank, cash and wallet balances without changing the total.'},
 {id:'dates',label:'Commitments missing details',count:open.filter(p=>p.amount===null||!p.expectedDate).length,target:'upcoming',note:'Month-only bills reserve cash, but still need their actual due day.'},
 {id:'method',label:'Payment methods not recorded',count:l.entries.filter(e=>!e.voided&&!e.feeForId&&e.direction!=='transfer'&&(!e.paymentMethod||e.paymentMethod==='unknown')).length,target:'history',note:'Earlier unknown methods remain unknown until you confirm them.'},
 {id:'checks',label:'Accounts to reconcile',count:l.settings.accountChecks?.date===asOf?l.settings.accountChecks.items.filter(c=>c.recorded===null||c.observed!==c.recorded).length:l.accounts.length,target:'payments',note:'Compare each account with its statement; offsetting errors must not cancel out.'},
 {id:'cash',label:'Negative account balances',count:l.accounts.filter(a=>(accountBalance(l,a.id,asOf)??0)<0).length,target:'payments',note:'Check missing funding, transfers or a wrong account selection.'}
 ].filter(x=>x.count>0);
}
