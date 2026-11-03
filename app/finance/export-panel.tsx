'use client';
import {financeLabel} from '@/lib/finance-language';
type ExportJob={id:string;status:string;processed?:number;expires_at?:string};
export default function ExportPanel({job,busy,checking,onPrepare,onCheck}:{job:ExportJob|null;busy:boolean;checking:boolean;onPrepare:()=>void;onCheck:()=>void}){
 const expired=!!job?.expires_at&&Date.parse(job.expires_at)<=Date.now();
 const pending=!!job&&!expired&&['queued','working'].includes(job.status);
 const ready=job?.status==='complete'&&!expired;
 return <section className="ui-export" aria-label="Spreadsheet export">
  <div className="ui-export-heading"><div><h3>Spreadsheet</h3><p>All past entries · amounts in paise (100 paise = ₹1).</p></div>
   <div className="ui-export-actions"><button type="button" className="ui-btn ui-btn--ghost ui-btn--utility" disabled={busy||checking||pending} onClick={onPrepare}>{job?.status==='failed'||expired?'Prepare again':'Prepare spreadsheet'}</button>{ready&&<a className="ui-btn ui-btn--utility" href={'/api/cashflow?op=export-download&id='+encodeURIComponent(job.id)}>Download CSV</a>}</div>
  </div>
  {job&&<div className="ui-export-status"><div role="status" aria-live="polite"><strong>{expired?'Link expired':financeLabel(job.status)}</strong><span>{(job.processed||0).toLocaleString('en-IN')} rows{pending?' · Check again shortly.':''}</span>{ready&&job.expires_at&&<small>Available until {new Date(job.expires_at).toLocaleString('en-IN',{timeZone:'Asia/Kolkata'})} IST</small>}{job.status==='failed'&&<small>The file could not be prepared. Please try again.</small>}</div>{pending&&<button type="button" className="ui-btn ui-btn--ghost ui-btn--utility" disabled={busy||checking} onClick={onCheck}>{checking?'Checking…':'Check progress'}</button>}</div>}
 </section>;
}
