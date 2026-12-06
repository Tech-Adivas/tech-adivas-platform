'use client';
import {roleLabel} from '@/lib/nav';
import {useState} from 'react';
import {Gate, Msg, fmtDate, useLoad} from '@/app/portal-kit';
import {PageHeader} from '@/app/ds';
import {EnquiryErasure} from './enquiry-erasure';

export default function DataRequests() {
  const data = useLoad<any>('/api/profile?op=requests');
  const [msg, setMsg] = useState<{t: 'ok' | 'err'; m: string} | null>(null);
  async function resolve(id: string, decision: 'complete' | 'decline', who: string) {
    const note = decision === 'decline' ? prompt('Tell the person why this request is declined (at least 5 characters):') : '';
    if (decision === 'decline' && !note) return;
    if (decision === 'complete' && !confirm(`Erase the personal details of ${who}? This cannot be undone. Certificates, fee records, attendance and marks stay without their name.`)) return;
    try { const r = await fetch('/api/profile', {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify({action: 'resolve-request', id, decision, note})}), j = await r.json(); if (!r.ok) throw new Error(j.error); setMsg({t: 'ok', m: decision === 'complete' ? 'The account was anonymised.' : 'The request was declined.'}); data.reload(); } catch (e) { setMsg({t: 'err', m: (e as Error).message}); }
  }
  return (
    <main id="main" className="st">
      <PageHeader eyebrow="Administration" title="Data requests" />
      <p>People can ask for their personal data to be erased. Completing a request anonymises the account; certificates, fee records, attendance and marks are kept without the person's details.</p>
      <Msg m={msg} />
      <Gate state={data.state} error={data.error} who="staff">{data.data && (data.data.requests.length ? <div className="st-wrap"><table><thead><tr><th scope="col">Received</th><th scope="col">Person</th><th scope="col">Reason</th><th scope="col">Status</th><th scope="col" /></tr></thead><tbody>
        {data.data.requests.map((r: any) => <tr key={r.id}><td>{fmtDate(r.created)}</td><td>{r.name}<br /><small>{r.email} · {roleLabel[r.role] || r.role}</small></td><td>{r.reason || '—'}</td><td>{({open: 'Open', pending: 'Pending', done: 'Done', completed: 'Completed', rejected: 'Declined', declined: 'Declined'} as Record<string, string>)[r.status] || r.status}{r.handled_by_name ? <small> · {r.handled_by_name}</small> : ''}{r.note ? <><br /><small>{r.note}</small></> : ''}</td>
          <td>{r.status === 'open' && <><button onClick={() => void resolve(r.id, 'complete', r.name)}>Erase personal details</button> <button className="sec" onClick={() => void resolve(r.id, 'decline', r.name)}>Decline</button></>}</td></tr>)}</tbody></table></div> : <p>No requests.</p>)}</Gate>
      <EnquiryErasure />
    </main>
  );
}
