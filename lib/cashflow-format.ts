import {Denied} from './rbac';
export const paymentMethods=['unknown','other','net_banking','debit_card','card_settlement','cheque','autodebit','upi','cash','neft','rtgs','imps','bank_transfer','card','gateway','wallet','cleared_cheque','auto_debit'];
export function text(v:unknown,max=160){if(typeof v!=='string'||!v.trim()||v.length>max)throw new Denied(400,'Complete the required fields.');return v.trim();}
export function paise(v:unknown){if(typeof v!=='number'||!Number.isSafeInteger(v)||v<=0||v>9000000000000)throw new Denied(400,'Enter an amount above zero with up to two decimal places.');return v;}
export function financeDate(v:unknown){const s=text(v,10);if(!/^\d{4}-\d{2}-\d{2}$/.test(s)||!Number.isFinite(Date.parse(s))||new Date(s).toISOString().slice(0,10)!==s)throw new Denied(400,'Enter a valid date.');return s;}
export function rupees(v:string){if(!/^\d+(\.\d{1,2})?$/.test(v))throw new Error('Enter rupees with up to two decimal places.');const [a,b='']=v.split('.');return paise(Number(a)*100+Number(b.padEnd(2,'0')));}
export const inr=(n:number|null|undefined)=>n==null?'Not confirmed':new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR'}).format(n/100);
export const indiaToday=()=>new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Kolkata',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
