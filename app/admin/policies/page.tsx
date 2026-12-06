'use client';
import {useEffect, useState} from 'react';
import {Card, Chip, Empty, PageHeader} from '@/app/ds';
import {PolicyText} from '@/app/policy-review';
import '../desk.css';
import '../finance-ui.css';
import {Skeleton} from '@tech-adivas-tass/platform-kit/ui/skeleton';

const day = (ms: number | null) => ms ? new Date(ms).toLocaleDateString('en-IN', {timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short', year: 'numeric'}) : '—';
const tone: Record<string, any> = {draft: 'neutral', pending_approval: 'warn', approved: 'info', published: 'ok', archived: 'neutral'};

/** Policy administration: versions, approval, publication, and payments that arrived without an acknowledgement. */
export default function Policies() {
  const [d, setD] = useState<any>(null), [ex, setEx] = useState<any[]>([]), [msg, setMsg] = useState(''), [err, setErr] = useState(''), [view, setView] = useState<any>(null), [note, setNote] = useState('');
  const load = () => {
    fetch('/api/policy?op=list', {cache: 'no-store'}).then(async r => { const j = await r.json(); if (!r.ok) throw new Error(j.error || 'Could not load.'); setD(j); }).catch(e => setErr(e.message));
    fetch('/api/policy?op=exceptions', {cache: 'no-store'}).then(r => r.ok ? r.json() : {exceptions: []}).then(j => setEx(j.exceptions || [])).catch(() => {});
  };
  useEffect(load, []);
  async function act(body: Record<string, unknown>, ok: string) {
    setMsg(''); setErr('');
    const r = await fetch('/api/policy', {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(body)}), j = await r.json().catch(() => ({}));
    if (!r.ok) { setErr(j.error || 'Something went wrong.'); return; }
    setMsg(ok); load();
  }
  async function open(id: string) { const r = await fetch('/api/policy?op=get&id=' + id); const j = await r.json(); if (r.ok) setView(j.policy); }
  if (!d) return <main id="main" className="ds-page fin-page"><PageHeader title="Enrolment policy" />{err ? <p role="alert">{err}</p> : <Skeleton />}</main>;
  return (
    <main id="main" className="ds-page fin-page">
      <PageHeader eyebrow="Finance" title="Enrolment policy" subtitle="Draft, approve and publish the Student Enrolment, Fee Payment, Cancellation & Refund Policy. A published version never changes: editing it creates a new version."
        actions={<button className="ds-btn primary" onClick={() => act({action: 'draft', fromProposed: true}, 'A draft of the proposed Version text was created.')}>New draft from proposed text</button>} />
      <p className={'st-msg ' + (d.enforcement ? 'ok' : '')} role="note">{d.enforcement ? 'Enforcement is ON: online payments need an acknowledgement.' : 'Enforcement is OFF: publishing does not yet require acknowledgements. Production activation needs the POLICY_ENFORCE setting after management approval.'}</p>
      {msg && <p className="st-msg ok" role="status">{msg}</p>}{err && <p className="st-msg err" role="alert">{err}</p>}
      <Card title="Versions" className="ds-mb">
        {d.policies.length ? <div className="dk-scroll"><table className="dk-table"><thead><tr><th>Version</th><th>Status</th><th>Programmes</th><th>Effective</th><th className="num">Acknowledged</th><th>Author</th><th>Approved by</th><th /></tr></thead><tbody>
          {d.policies.map((p: any) => <tr key={p.id}><td>v{p.version}</td><td><Chip tone={tone[p.status]}>{p.status.replace('_', ' ')}</Chip></td><td>{p.courses.length ? p.courses.length + ' selected' : 'All'}</td><td>{day(p.effective_from)}</td><td className="num">{p.acceptances}</td><td>{p.created_by}</td><td>{p.approved_by || '—'}</td>
            <td className="fin-actions"><button className="ds-btn sm" onClick={() => open(p.id)}>View</button>
              {p.status === 'draft' && <button className="ds-btn sm" onClick={() => { const n = prompt('Record what the legal review covered and any conflicts found (required):'); if (n) act({action: 'submit', id: p.id, legalNote: n}, 'Sent for approval.'); }}>Send for approval</button>}
              {p.status === 'draft' && <button className="ds-btn sm" onClick={() => act({action: 'discard', id: p.id}, 'Draft discarded.')}>Discard</button>}
              {p.status === 'pending_approval' && <><button className="ds-btn sm primary" onClick={() => act({action: 'approve', id: p.id, approve: true}, 'Approved. It is not live until published.')}>Approve</button><button className="ds-btn sm" onClick={() => act({action: 'approve', id: p.id, approve: false}, 'Rejected.')}>Reject</button></>}
              {p.status === 'approved' && <button className="ds-btn sm primary" onClick={() => act({action: 'publish', id: p.id}, 'Published from today.')}>Publish</button>}
              {(p.status === 'published' || p.status === 'archived') && <button className="ds-btn sm" onClick={() => act({action: 'draft', body: p.body_for_copy}, '')} hidden>Copy</button>}
            </td></tr>)}</tbody></table></div> : <Empty title="No policy yet" text="Create a draft from the proposed text, then send it for legal review and approval." />}
      </Card>
      {view && <Card title={`Version ${view.version}: ${view.status.replace('_', ' ')}`} className="ds-mb">
        <p className="st-msg">Reference {String(view.content_hash).slice(0, 16)}{view.legal_review_note ? ` · Legal review note: ${view.legal_review_note}` : ''}</p>
        {view.status === 'draft' ? <form className="fin-form" onSubmit={e => { e.preventDefault(); act({action: 'edit', id: view.id, body: note || view.body}, 'Draft saved.'); }}><textarea rows={14} defaultValue={view.body} onChange={e => setNote(e.target.value)} aria-label="Policy text" /><button className="ds-btn primary" type="submit">Save draft</button></form>
          : <><PolicyText body={view.body} />{<button className="ds-btn" onClick={() => act({action: 'draft', body: view.body}, 'A new draft version was created from this text.')}>Create a new version from this</button>}</>}
      </Card>}
      <Card title="Needs follow-up: payments without an acknowledgement">
        {ex.length ? <div className="dk-scroll"><table className="dk-table"><thead><tr><th>Invoice</th><th>Learner</th><th>Programme</th><th>Since</th></tr></thead><tbody>{ex.map(e => <tr key={e.id}><td>{e.invoice_no}</td><td>{e.learner}</td><td>{e.course}</td><td>{day(e.created)}</td></tr>)}</tbody></table></div> : <Empty title="Nothing to follow up" text="Payments are never blocked for a missing acknowledgement. They appear here so someone can collect one." />}
      </Card>
    </main>
  );
}
