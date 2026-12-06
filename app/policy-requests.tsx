'use client';
import {useEffect, useState} from 'react';
import {FOLLOWUP, KEY, PolicyText} from '@/app/policy-review';

const day = (ms: number) => new Date(ms).toLocaleDateString('en-IN', {timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short', year: 'numeric'});

/** On My fees: the policy the learner agreed to, and cancellation or transfer requests with their progress. */
export function PolicyRequests({invoices}: {invoices: Array<{id: string; invoice_no: string; course_id?: string; course?: string; status: string}>}) {
  const [reqs, setReqs] = useState<any[]>([]), [msg, setMsg] = useState(''), [err, setErr] = useState(''), [f, setF] = useState({invoiceId: '', kind: 'cancellation', reason: ''}), [pol, setPol] = useState<any>(null), [reply, setReply] = useState('');
  const load = () => fetch('/api/policy?op=my-requests', {cache: 'no-store'}).then(r => r.ok ? r.json() : {requests: []}).then(j => setReqs(j.requests || [])).catch(() => {});
  useEffect(() => { load(); }, []);
  const live = invoices.filter(i => i.status !== 'cancelled');
  async function post(body: Record<string, unknown>, ok: string) {
    setMsg(''); setErr('');
    const r = await fetch('/api/policy', {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(body)}), j = await r.json().catch(() => ({}));
    if (!r.ok) { setErr(j.error || 'Something went wrong.'); return; }
    setMsg(ok); load();
  }
  async function showPolicy(courseId: string) { const r = await fetch('/api/policy?op=my&id=' + encodeURIComponent(courseId)); if (r.ok) setPol(await r.json()); }
  return (
    <section className="ds-card" aria-labelledby="pr-h" style={{marginTop: 16, padding: 16}}>
      <h2 id="pr-h" style={{fontSize: '1.05rem'}}>Cancellation, transfer and policy</h2>
      <p><b>{KEY}</b> {FOLLOWUP}</p>
      {live.length > 0 && <form onSubmit={e => { e.preventDefault(); post({action: 'request', ...f}, 'Your request was submitted. We will acknowledge it within two working days.'); }} style={{display: 'grid', gap: 8, maxWidth: 520}}>
        <label>Invoice<select required value={f.invoiceId} onChange={e => setF({...f, invoiceId: e.target.value})}><option value="">Choose</option>{live.map(i => <option key={i.id} value={i.id}>{i.invoice_no} {i.course || ''}</option>)}</select></label>
        <label>I would like to<select value={f.kind} onChange={e => setF({...f, kind: e.target.value})}><option value="cancellation">Cancel before the programme starts</option><option value="withdrawal">Withdraw after the programme started</option></select></label>
        <label>Reason<textarea required minLength={10} rows={3} value={f.reason} onChange={e => setF({...f, reason: e.target.value})} /></label>
        <button className="ds-btn primary" type="submit">Submit request</button>
      </form>}
      {msg && <p role="status">{msg}</p>}{err && <p role="alert" className="st-msg err">{err}</p>}
      {reqs.map(r => <article key={r.id} style={{borderTop: '1px solid #e3e3e8', marginTop: 10, paddingTop: 8}}><b>{r.course}</b> · {r.invoice_no} · {String(r.kind).replace('_', ' ')} · <b>{String(r.status).replace(/_/g, ' ')}</b> <small>({day(r.submitted_at)})</small>
        {r.messages.map((m: any, i: number) => <p key={i}><small>{m.author}, {day(m.created)}:</small> {m.body}</p>)}
        {r.status === 'info_required' && <form onSubmit={e => { e.preventDefault(); post({action: 'reply', id: r.id, message: reply}, 'Reply sent.'); setReply(''); }}><textarea required rows={2} value={reply} onChange={e => setReply(e.target.value)} aria-label="Your reply" /><button className="ds-btn sm" type="submit">Send reply</button></form>}</article>)}
      {live.length > 0 && <p style={{marginTop: 12}}>{live.map(i => i.course_id ? <button key={i.id} className="ds-btn sm" onClick={() => showPolicy(i.course_id!)}>View policy for {i.invoice_no}</button> : null)}</p>}
      {pol && <div style={{marginTop: 8}}>{pol.acknowledged ? <><p><b>You acknowledged version {pol.acknowledged.version}</b> on {day(pol.acknowledged.at)} (by {pol.acknowledged.by}).</p><PolicyText body={pol.acknowledged.body} /></> : <p>No acknowledgement is on record for this programme yet. {pol.current ? 'The current policy is available at /school/policy.' : ''}</p>}</div>}
    </section>
  );
}
