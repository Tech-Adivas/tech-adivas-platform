import {Denied} from '@tech-adivas-tass/platform-kit/lib/rbac';
/** Page bounds limit one request's work, never the number of records in the ledger. */
export function financePageSize(q=new URLSearchParams()){
 const configured=process.env.FINANCE_PAGE_SIZE??'50';
 if(!/^\d+$/.test(configured)||Number(configured)<1||Number(configured)>200)throw new Error('FINANCE_PAGE_SIZE must be an integer from 1 to 200');
 const requested=q.get('limit');if(requested===null)return Number(configured);
 if(!/^\d+$/.test(requested)||Number(requested)<1||Number(requested)>200)throw new Denied(400,'Choose between 1 and 200 items per page.');
 return Number(requested);
}
