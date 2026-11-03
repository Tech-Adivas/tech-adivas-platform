'use client';
import {inr,indiaToday} from '@/lib/cashflow-format';
import {categoryLabel,financeLabel} from '@/lib/finance-language';
type Row=Record<string,any>;
const day=(value:string|null)=>value?value.slice(0,10).split('-').reverse().join('/'):'Not set';
export default function MoneyTable({rows,history,writable,actorId,onRecord,onRevise,onEdit,onReverse,busy=false}:{rows:Row[];busy?:boolean;onEdit?:(row:Row)=>void;onReverse?:(row:Row)=>void;history:boolean;writable:boolean;actorId:string;onRecord:(kind:string,row:Row)=>void;onRevise:(row:Row)=>void}){
 const actions=history?!!onReverse:!!writable;
 return <div className="ui-record-list"><table className="ui-record-table" role="table">
  <caption className="visually-hidden">{history?'Past money entries':'Money still due'}</caption>
  <thead className="ui-record-head"><tr role="row"><th scope="col">Date</th><th scope="col">Person or business</th><th scope="col">Category</th><th scope="col">{history?'Amount':'Still due'}</th><th scope="col">Details</th>{actions&&<th scope="col">Actions</th>}</tr></thead>
  <tbody>{rows.map(row=>{
   const remaining=row.amount_paise===null?null:Number(row.amount_paise)-Number(row.settled_paise);
   const late=!history&&row.expected_on&&row.expected_on<indiaToday();
   const owner=row.owner_name||row.owner_label||(row.owner_id===actorId?'You':'Not assigned');
   return <tr key={row.id} role="row">
    <td role="cell" className="ui-record-date" data-label="Date">{day(history?row.occurred_on:row.expected_on)}</td>
    <td role="cell" className="ui-record-person" data-label="Person or business"><strong>{row.counterparty}</strong></td>
    <td role="cell" className="ui-record-category" data-label="Category">{categoryLabel(row.category)}</td>
    <td role="cell" className="ui-record-amount" data-label={history?'Amount':'Still due'}><strong>{inr(history?(row.amount_paise===null?null:Number(row.amount_paise)):remaining)}</strong>{!history&&row.amount_paise!==null&&Number(row.settled_paise)>0&&<small>of {inr(Number(row.amount_paise))} total</small>}</td>
    <td role="cell" className="ui-record-details" data-label="Details">{history?<div className="ui-record-meta"><span>{financeLabel(row.kind)} · {financeLabel(row.method)}</span>{row.reference&&<span>Reference: {row.reference}</span>}{row.historical&&<span>Already included in starting balance</span>}{row.reversed&&<span>Cancelled by a later entry</span>}{row.reversal_of&&<span>Cancels an earlier entry</span>}{row.voided&&<span>Cancelled · kept in change history</span>}</div>:<div className="ui-record-meta"><div className="ui-record-tags"><span>{financeLabel(row.direction)}</span><span>{financeLabel(row.certainty)}</span>{late&&<span className="ui-status-late">Late</span>}</div><span>Person in charge: {owner}</span><span>First due: {day(row.original_due)}</span>{row.bill_month&&<span>Bill month: {row.bill_month} · day not set</span>}</div>}</td>
    {actions&&<td role="cell" className="ui-record-actions" data-label="Actions"><div className="ui-table-actions">{!history&&row.amount_paise!==null&&<button type="button" disabled={busy} className="ui-btn ui-btn--ghost ui-btn--table" aria-label={`Record money ${row.direction==='receipt'?'in':'out'} for ${row.counterparty}`} onClick={()=>onRecord(row.direction,row)}>Record money {row.direction==='receipt'?'in':'out'}</button>}{!history&&!onEdit&&<button type="button" disabled={busy} className="ui-btn ui-btn--ghost ui-btn--table" aria-label={`Change date for ${row.counterparty}`} onClick={()=>onRevise(row)}>Change date</button>}{!history&&onEdit&&<button type="button" disabled={busy} className="ui-btn ui-btn--ghost ui-btn--table" aria-label={`Edit money due for ${row.counterparty}`} onClick={()=>onEdit(row)}>Edit details</button>}{history&&onReverse&&!row.historical&&!row.voided&&!row.reversal_of&&!row.reversed&&!row.fee_for_id&&!row.has_linked_fee&&row.kind!=='transfer'&&<button type="button" disabled={busy} className="ui-btn ui-btn--ghost ui-btn--table" aria-label={`Cancel entry for ${row.counterparty}`} onClick={()=>onReverse(row)}>Cancel entry</button>}</div></td>}
   </tr>;
  })}</tbody>
 </table></div>;
}
