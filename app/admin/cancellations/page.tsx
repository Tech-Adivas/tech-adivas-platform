'use client';
import {useEffect, useState} from 'react';
import {Card, Chip, Empty, PageHeader} from '@/app/ds';
import '../desk.css';
import '../finance-ui.css';
import {Skeleton} from '@tech-adivas-tass/platform-kit/ui/skeleton';

const day = (ms: number | null) => ms ? new Date(ms).toLocaleString('en-IN', {timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit'}) : '—';
const inr = (n: number) => '₹' + Number(n || 0).toLocaleString('en-IN');
const label: Record<string, string> = {cancellation: 'Cancellation', withdrawal: 'Withdrawal', batch_transfer: 'Batch transfer', cancelled_by_adivas: 'Cancelled by Adivas'};

/** Cancellation, withdrawal and transfer requests, with the server's 48-hour result shown next to each. */
export default function Cancellations() {
  const [d, setD] = useState<any>(null), [msg, setMsg] = useState(''), [err, setErr] = useState(''), [open, setOpen] = useState('');
  const [f, setF] = useState({amount: '', reason: '', method: 'bank_transfer', reference: ''});
  const load = () => fetch('/api/policy?op=requests', {cache: 'no-store'}).then(async r => { const j = await r.json(); if (!r.ok) throw new Error(j.error || 'Could not load.'); setD(j); }).catch(e => setErr(e.message));
  useEffect(() => { load(); }, []);
  async function act(body: Record<string, unknown>, ok: string) {
    setMsg(''); setErr('');
    const r = await fetch('/api/policy', {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(body)}), j = await r.json().catch(() => ({}));
    if (!r.ok) { setErr(j.error || 'Something went wrong.'); return; }
    setMsg(ok); load();
  }
  if (!d) return <main id="main" className="ds-page fin-page"><PageHeader title="Cancellations & transfers" />{err ? <p role="alert">{err}</p> : <Skeleton />}</main>;
  return (
    <main id="main" className="ds-page fin-page">
      <PageHeader eyebrow="Finance" title="Cancellations & transfers" subtitle="Every request is decided by a person. The notice result is worked out by the server from the first session time; a late request is reviewed, never rejected automatically." />
      {msg && <p className="st-msg ok" role="status">{msg}</p>}{err && <p className="st-msg err" role="alert">{err}</p>}
      <Card title="Requests">
        {d.requests.length ? <div className="dk-scroll"><table className="dk-table"><thead><tr><th>Learner</th><th>Request</th><th>Programme</th><th>Submitted</th><th>Notice</th><th className="num">Received</th><th>Status</th><th /></tr></thead><tbody>
          {d.requests.map((r: any) => <><tr key={r.id}><td>{r.learner}</td><td>{label[r.kind]}</td><td>{r.course}<br /><small>{r.invoice_no}</small></td><td>{day(r.submitted_at)}</td>
            <td>{r.within_48h_notice === null ? <Chip tone="warn">First session time unknown</Chip> : r.within_48h_notice ? <Chip tone="ok">48 hours or more ({r.hours_before} h)</Chip> : <Chip tone="warn">Under 48 hours ({r.hours_before} h)</Chip>}{r.commencement_basis === 'start_day' && <small><br />Start day assumed; confirm the time</small>}</td>
            <td className="num">{inr(r.paid - r.refunded)}</td><td><Chip tone="neutral">{r.status.replace(/_/g, ' ')}</Chip></td><td><button className="ds-btn sm" onClick={() => setOpen(open === r.id ? '' : r.id)}>{open === r.id ? 'Close' : 'Open'}</button></td></tr>
            {open === r.id && <tr key={r.id + 'x'}><td colSpan={8}><p><b>Reason:</b> {r.reason}</p>{r.decision_reason && <p><b>Decision:</b> {r.decision_reason}{r.approved_amount != null ? ` (refund ${inr(r.approved_amount)})` : ''}</p>}
              {['submitted', 'under_review', 'info_required'].includes(r.status) && <form className="fin-form" onSubmit={e => e.preventDefault()}>
                <label>Refund amount (₹)<input type="number" min={0} value={f.amount} onChange={e => setF({...f, amount: e.target.value})} /></label>
                <label>Reasons for the decision<textarea rows={2} value={f.reason} onChange={e => setF({...f, reason: e.target.value})} /></label>
                <div className="fin-actions"><button className="ds-btn sm" onClick={() => act({action: 'review', id: r.id, step: 'review'}, 'Marked under review.')}>Start review</button>
                  <button className="ds-btn sm" onClick={() => act({action: 'review', id: r.id, step: 'info', message: f.reason}, 'Asked the learner for information.')}>Ask for information</button>
                  <button className="ds-btn sm primary" onClick={() => act({action: 'decide', id: r.id, decision: 'approve', amount: Number(f.amount), reason: f.reason}, 'Approved.')}>Approve</button>
                  <button className="ds-btn sm" onClick={() => act({action: 'decide', id: r.id, decision: 'partial', amount: Number(f.amount), reason: f.reason}, 'Partly approved.')}>Approve part</button>
                  <button className="ds-btn sm" onClick={() => act({action: 'decide', id: r.id, decision: 'reject', reason: f.reason}, 'Rejected.')}>Reject</button></div></form>}
              {['approved', 'partially_approved'].includes(r.status) && r.kind !== 'batch_transfer' && <form className="fin-form" onSubmit={e => e.preventDefault()}><label>Method<select value={f.method} onChange={e => setF({...f, method: e.target.value})}><option value="bank_transfer">Bank transfer</option><option value="upi">UPI</option><option value="cash">Cash</option><option value="cheque">Cheque</option></select></label><label>Transaction reference<input value={f.reference} onChange={e => setF({...f, reference: e.target.value})} /></label><button className="ds-btn sm primary" onClick={() => act({action: 'refund', id: r.id, method: f.method, reference: f.reference}, 'Refund started.')}>Start the refund</button></form>}
              {r.status === 'refund_initiated' && <button className="ds-btn sm primary" onClick={() => act({action: 'refund-done', id: r.id}, 'Refund marked complete.')}>Mark refund completed</button>}
              {['rejected', 'refund_completed', 'approved', 'partially_approved'].includes(r.status) && <button className="ds-btn sm" onClick={() => act({action: 'close', id: r.id}, 'Closed.')}>Close request</button>}
            </td></tr>}</>)}</tbody></table></div> : <Empty title="No requests" text="Cancellation, withdrawal and batch-transfer requests from learners appear here." />}
      </Card>
    </main>
  );
}
