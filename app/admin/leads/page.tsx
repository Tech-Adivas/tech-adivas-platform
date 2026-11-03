'use client';
import {useEffect, useState} from 'react';

async function call(url: string, body?: unknown) {
  const r = await fetch(url, body ? {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(body)} : {cache: 'no-store'});
  const j = await r.json();
  if (!r.ok) throw new Error(j.error || 'Request failed');
  return j;
}
const statuses = [['new', 'New'], ['contacted', 'Contacted'], ['qualified', 'Qualified'], ['demo_scheduled', 'Demo scheduled'], ['demo_attended', 'Demo attended'], ['admission_offered', 'Admission offered'], ['enrolled', 'Enrolled'], ['lost', 'Lost']];
const types: Record<string, string> = {enquiry: 'Question', fee_request: 'Fee request', demo: 'Free demo', counselling: 'Counselling', callback: 'Callback'};

export default function LeadsPage() {
  const [leads, setLeads] = useState<any[] | null>(null);
  const [counsellors, setCounsellors] = useState<any[] | null>(null);
  const [msg, setMsg] = useState<{t: 'ok' | 'err'; m: string} | null>(null);
  const [denied, setDenied] = useState(false);
  const load = () => {
    call('/api/leads').then(j => setLeads(j.leads)).catch(e => { if (/permission|Sign in/i.test(e.message)) setDenied(true); else setMsg({t: 'err', m: e.message}); });
    call('/api/leads?op=counsellors').then(j => setCounsellors(j.counsellors)).catch(() => setCounsellors(null));   // only administrators may assign
  };
  useEffect(load, []);
  const run = async (fn: () => Promise<unknown>, ok: string) => { try { await fn(); setMsg({t: 'ok', m: ok}); load(); } catch (e) { setMsg({t: 'err', m: (e as Error).message}); } };

  if (denied) return <main id="main" className="st"><h1>Admissions leads</h1><p role="alert">You do not have access to lead management.</p></main>;
  if (!leads) return <main id="main" className="st"><h1>Admissions leads</h1><p role="status">{msg?.m || 'Loading…'}</p></main>;
  return (
    <main id="main" className="st">
      <h1>Admissions leads</h1>
      <p>Visitors who asked for fees, a demo, counselling or a callback. Counsellors see only the leads assigned to them. Prospects are kept separate from enrolled students.</p>
      {msg && <p className={'st-msg ' + msg.t} role={msg.t === 'err' ? 'alert' : 'status'}>{msg.m}</p>}
      {!leads.length ? <p>No leads to show yet.</p> : <div className="st-wrap"><table><thead><tr><th scope="col">Received</th><th scope="col">Prospect</th><th scope="col">Request</th><th scope="col">Status</th>{counsellors && <th scope="col">Assigned to</th>}<th scope="col">Follow up</th></tr></thead><tbody>
        {leads.map(l => <tr key={l.id}>
          <td>{new Date(l.created).toLocaleDateString('en-IN')}</td>
          <td><strong>{l.name}</strong><br /><a href={'tel:' + l.phone}>{l.phone}</a>{l.email && <><br />{l.email}</>}<br /><small>Prefers {l.contact_pref}{l.interest_course_id ? ' · ' + l.interest_course_id : ''}</small></td>
          <td>{types[l.request_type] || l.request_type}{l.message && <><br /><small>{l.message}</small></>}</td>
          <td><label><span className="sr-only">Status for {l.name}</span><select value={l.status} onChange={e => run(() => call('/api/leads', {action: 'update', id: l.id, status: e.target.value}), 'Status updated.')}>{statuses.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select></label></td>
          {counsellors && <td><label><span className="sr-only">Assign {l.name}</span><select value={l.owner_id || ''} onChange={e => e.target.value && run(() => call('/api/leads', {action: 'assign', id: l.id, counsellorId: e.target.value}), 'Lead assigned.')}><option value="">Unassigned</option>{counsellors.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label></td>}
          <td><label><span className="sr-only">Next follow-up for {l.name}</span><input type="date" defaultValue={l.next_follow_up ? new Date(l.next_follow_up).toISOString().slice(0, 10) : ''} onChange={e => run(() => call('/api/leads', {action: 'update', id: l.id, nextFollowUp: e.target.value ? new Date(e.target.value).getTime() : null}), 'Follow-up saved.')} /></label></td>
        </tr>)}
      </tbody></table></div>}
    </main>
  );
}
