'use client';
import {useState} from 'react';
import {Gate, api, fmtDateTime, useLoad} from '@/app/portal-kit';

/** For one class: the check-in code learners type to record their own arrival, and the leave requests waiting for a decision. */
export function SessionExtras({sessionId, onChanged}: {sessionId: string; onChanged: () => void}) {
  const code = useLoad<any>(`/api/ops?op=checkin-code&id=${sessionId}`, [sessionId]), leave = useLoad<any>(`/api/ops?op=leave-requests&id=${sessionId}`, [sessionId]);
  const [msg, setMsg] = useState<{t: 'ok' | 'err'; m: string} | null>(null), [note, setNote] = useState<Record<string, string>>({});
  async function newCode() { setMsg(null); try { await api('/api/ops', {action: 'make-checkin-code', sessionId}, {reason: true}); code.reload(); } catch (e) { setMsg({t: 'err', m: (e as Error).message}); } }
  async function decide(id: string, decision: 'approve' | 'reject') { setMsg(null); try { await api('/api/ops', {action: 'decide-leave', id, decision, note: note[id] ?? ''}, {reason: true}); setMsg({t: 'ok', m: decision === 'approve' ? 'Leave approved. The learner is marked excused.' : 'Leave not approved. The learner has been told.'}); leave.reload(); onChanged(); } catch (e) { setMsg({t: 'err', m: (e as Error).message}); } }
  const rows: any[] = leave.data?.requests ?? [];
  return (
    <div className="att-extras">
      {msg && <p className={'st-msg ' + msg.t} role={msg.t === 'err' ? 'alert' : 'status'}>{msg.m}</p>}
      <section aria-label="Check-in code" className="att-code">
        <h3>Check-in code</h3>
        <Gate state={code.state} error={code.error} who="staff">{code.data && <>
          {code.data.code ? <p className="att-code__value" aria-live="polite">{code.data.code}</p> : <p>No code yet. Make one when the class starts and show it to the room or share it on screen.</p>}
          <p><button type="button" className="sec" onClick={newCode}>{code.data.code ? 'Make a new code' : 'Make a check-in code'}</button> <small>Learners type it on My attendance. It works from 15 minutes before the class until 30 minutes after it ends. {code.data.checkedIn} checked in so far.</small></p></>}</Gate>
      </section>
      <section aria-label="Leave requests"><h3>Leave requests ({rows.filter(r => r.status === 'pending').length} waiting)</h3>
        {!rows.length ? <p>No one has asked for leave from this class.</p> : <ul className="plain">{rows.map(r => <li key={r.id}><strong>{r.learner}</strong>: {r.reason} <small>(asked {fmtDateTime(r.created)})</small>
          {r.status === 'pending' ? <div><label className="fld"><span className="sr-only">Note for {r.learner}</span><input value={note[r.id] ?? ''} maxLength={300} placeholder="Note (needed to reject)" onChange={e => setNote(n => ({...n, [r.id]: e.target.value}))} /></label> <button type="button" onClick={() => void decide(r.id, 'approve')}>Approve</button> <button type="button" className="sec" onClick={() => void decide(r.id, 'reject')}>Reject</button></div> : <> <em>{r.status === 'approved' ? 'Approved' : r.status === 'rejected' ? 'Not approved' : 'Withdrawn'}</em>{r.decisionNote ? `: ${r.decisionNote}` : ''}</>}</li>)}</ul>}
      </section>
    </div>
  );
}
