'use client';
import Link from 'next/link';
import {useCallback, useEffect, useState} from 'react';
import {Card, Chip, Empty, PageHeader, Stat, type Tone} from '@/app/ds';
import {ClipboardCheck, GraduationCap, Hourglass, UserCheck} from 'lucide-react';
import '../desk.css';
import {Skeleton} from '@tech-adivas-tass/platform-kit/ui/skeleton';

/* Admissions pipeline: applications raised from leads, decided by a second administrator, then enrolled into a batch. Finance raises the invoice afterwards. */
const money = (n: number | null | undefined) => (n == null ? 'Not set' : '₹' + Number(n).toLocaleString('en-IN'));
const day = (ms: number) => new Date(ms).toLocaleDateString('en-IN', {timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short', year: 'numeric'});
const tone: Record<string, Tone> = {submitted: 'warn', approved: 'info', enrolled: 'ok', rejected: 'danger', withdrawn: 'neutral'};
const label: Record<string, string> = {submitted: 'Waiting for decision', approved: 'Approved, to enrol', enrolled: 'Enrolled', rejected: 'Rejected', withdrawn: 'Withdrawn'};
const tabs: [string, string][] = [['submitted', 'Waiting'], ['approved', 'To enrol'], ['enrolled', 'Enrolled'], ['rejected', 'Rejected'], ['withdrawn', 'Withdrawn'], ['', 'All']];
async function call(url: string, body?: unknown) {
  const r = await fetch(url, body ? {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(body)} : {cache: 'no-store'});
  const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error || 'Something went wrong. Please try again.'); return j;
}

function Detail({id, canDecide, canEnrol, onChanged, onClose}: {id: string; canDecide: boolean; canEnrol: boolean; onChanged: () => void; onClose: () => void}) {
  const [a, setA] = useState<any>(null), [msg, setMsg] = useState<{t: 'ok' | 'err'; m: string} | null>(null), [busy, setBusy] = useState(false), [mode, setMode] = useState<'approve' | 'reject' | 'enrol' | 'withdraw'>('approve'), [link, setLink] = useState('');
  const load = useCallback(() => call('/api/admissions?op=one&id=' + encodeURIComponent(id)).then(j => setA(j.application)).catch(e => setMsg({t: 'err', m: e.message})), [id]);
  useEffect(() => { setA(null); setMsg(null); setLink(''); void load(); }, [load]);
  useEffect(() => { if (a) setMode(a.status === 'submitted' ? (canDecide ? 'approve' : 'withdraw') : a.status === 'approved' ? (canEnrol ? 'enrol' : 'withdraw') : 'withdraw'); }, [a?.status, canDecide, canEnrol]);   // eslint-disable-line react-hooks/exhaustive-deps
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault(); const f = new FormData(e.currentTarget); setBusy(true); setMsg(null);
    try {
      let r: any;
      if (mode === 'approve') r = await call('/api/admissions', {action: 'approve', id, feeAmount: f.get('fee') ? Number(f.get('fee')) : undefined, reason: f.get('reason')});
      else if (mode === 'reject') r = await call('/api/admissions', {action: 'reject', id, reason: f.get('reason')});
      else if (mode === 'enrol') r = await call('/api/admissions', {action: 'enrol', id, batchId: f.get('batch')});
      else r = await call('/api/admissions', {action: 'withdraw', id, reason: f.get('reason')});
      setMsg({t: 'ok', m: mode === 'approve' ? 'Application approved.' : mode === 'reject' ? 'Application rejected.' : mode === 'enrol' ? `Enrolled in batch ${r.batch}.${r.emailQueued ? ' An invitation e-mail is on its way.' : ''} Finance has been told to raise the invoice.` : 'Application withdrawn.'});
      if (r.inviteUrl) setLink(r.inviteUrl);
      await load(); onChanged();
    } catch (err) { setMsg({t: 'err', m: (err as Error).message}); } finally { setBusy(false); }
  }
  if (!a) return <Card>{msg?.m ? <p role="status">{msg?.m}</p> : <Skeleton />}</Card>;
  const open = a.status === 'submitted' || a.status === 'approved';
  return (
    <Card title={`${a.name || 'Applicant'} · ${a.course}`} action={<button type="button" className="sec" onClick={onClose}>Close</button>}>
      <p className="dk-note">{a.reference} · <Chip tone={tone[a.status] || 'neutral'}>{label[a.status] || a.status}</Chip> · raised {day(a.created)}{a.created_by_name ? ' by ' + a.created_by_name : ''}</p>
      <p>{a.email} · <a href={'tel:' + a.phone}>{a.phone}</a>{a.place ? ' · ' + a.place : ''} · {a.audience} stage</p>
      <p><b>Agreed fee: {money(a.fee_amount)}</b>{a.course_fee != null && a.fee_amount !== a.course_fee ? <small> (course fee on file {money(a.course_fee)})</small> : null}{a.batch_id ? '' : ''}</p>
      {a.note && <p><small>Note from the counsellor: {a.note}</small></p>}
      {a.decision_reason && <p><small>Reason: {a.decision_reason}</small></p>}
      <ol className="dk-list">{a.events.map((e: any, i: number) => <li key={i}><b>{e.kind}</b> · {day(e.created)}{e.actor ? ' · ' + e.actor : ''}{e.note ? <><br /><small>{e.note}</small></> : null}</li>)}</ol>
      {msg && <p className={'st-msg ' + msg.t} role={msg.t === 'err' ? 'alert' : 'status'}>{msg.m}</p>}
      {link && <p className="st-msg ok">Sign-in link for the learner (one use): <code style={{wordBreak: 'break-all'}}>{link}</code></p>}
      {open && <>
        <div className="ds-seg" role="group" aria-label="Action">
          {canDecide && a.status === 'submitted' && <><button type="button" aria-pressed={mode === 'approve'} onClick={() => setMode('approve')}>Approve</button><button type="button" aria-pressed={mode === 'reject'} onClick={() => setMode('reject')}>Reject</button></>}
          {canEnrol && a.status === 'approved' && <button type="button" aria-pressed={mode === 'enrol'} onClick={() => setMode('enrol')}>Enrol</button>}
          <button type="button" aria-pressed={mode === 'withdraw'} onClick={() => setMode('withdraw')}>Withdraw</button>
        </div>
        <form key={mode + a.status} onSubmit={submit} style={{display: 'grid', gap: 10, maxWidth: 520, marginTop: 12}}>
          {mode === 'approve' && <><label>Agreed fee (₹)<input name="fee" type="number" min={1} step={1} defaultValue={a.fee_amount ?? ''} required={a.fee_amount == null} /></label><label>Note (optional)<input name="reason" maxLength={300} /></label></>}
          {mode === 'reject' && <label>Reason (at least 10 characters)<input name="reason" required minLength={10} maxLength={300} /></label>}
          {mode === 'withdraw' && <label>Why is it being withdrawn?<input name="reason" required minLength={5} maxLength={300} /></label>}
          {mode === 'enrol' && <label>Batch<select name="batch" required defaultValue={a.preferred_batch_id && a.batches.some((b: any) => b.id === a.preferred_batch_id && b.seats > 0) ? a.preferred_batch_id : ''}><option value="">Choose a batch</option>{a.batches.map((b: any) => <option key={b.id} value={b.id} disabled={b.seats <= 0}>{b.code} · {b.mode} · starts {day(b.starts_on)} · {b.seats > 0 ? b.seats + ' seats left' : 'full'}</option>)}</select></label>}
          <p><button type="submit" disabled={busy}>{busy ? 'Saving…' : mode === 'approve' ? 'Approve application' : mode === 'reject' ? 'Reject application' : mode === 'enrol' ? 'Enrol the applicant' : 'Withdraw application'}</button></p>
          <p className="dk-note">{mode === 'approve' ? 'Someone other than the person who raised it must approve. The fee you confirm is passed to Finance.' : mode === 'enrol' ? 'Creates the learner account if there is none (an invitation is e-mailed), seats them in the batch, and tells Finance to raise the invoice.' : 'This is recorded on the timeline and in the audit log.'}</p>
        </form></>}
    </Card>
  );
}

export default function Admissions() {
  const [data, setData] = useState<any>(null), [err, setErr] = useState(''), [status, setStatus] = useState('submitted'), [q, setQ] = useState(''), [open, setOpen] = useState(''), [rows, setRows] = useState<any[]>([]);
  const load = useCallback((offset = 0) => call(`/api/admissions?status=${status}&q=${encodeURIComponent(q)}&offset=${offset}`).then(j => { setData(j); setRows(r => offset ? [...r, ...j.applications] : j.applications); setErr(''); }).catch(e => setErr(e.message)), [status, q]);
  useEffect(() => { setData(null); const t = setTimeout(() => void load(0), q ? 250 : 0); return () => clearTimeout(t); }, [load, q]);
  const c = data?.counts || {};
  return (
    <main id="main" className="ds-page">
      <PageHeader eyebrow="Admissions" title="Applications" subtitle="From enquiry to enrolment: a counsellor starts an application on the Leads page, another administrator decides it, then the applicant is enrolled into a batch." actions={<Link prefetch={false} className="ds-btn" href="/admin/leads">Leads</Link>} />
      {err && <p role="alert">{err}</p>}
      <div className="ds-grid cols-4 ds-mb" style={{gridTemplateColumns: 'repeat(auto-fit,minmax(180px,1fr))'}}>
        <Stat label="Waiting for decision" value={c.submitted || 0} icon={Hourglass} tone={c.submitted ? 'warn' : 'neutral'} />
        <Stat label="Approved, to enrol" value={c.approved || 0} icon={ClipboardCheck} tone={c.approved ? 'info' : 'neutral'} />
        <Stat label="Enrolled" value={c.enrolled || 0} icon={GraduationCap} tone="ok" />
        <Stat label="Rejected or withdrawn" value={(c.rejected || 0) + (c.withdrawn || 0)} icon={UserCheck} tone="neutral" />
      </div>
      {open && data && <Detail id={open} canDecide={data.canDecide} canEnrol={data.canEnrol} onChanged={() => void load(0)} onClose={() => setOpen('')} />}
      <Card>
        <div className="dk-filters">
          <label className="sf"><span className="sr-only">Search applications</span><input type="search" placeholder="Search name, email, phone or reference" value={q} onChange={e => setQ(e.target.value)} maxLength={80} /></label>
          <div className="ds-seg" role="group" aria-label="Application status">{tabs.map(([v, l]) => <button key={v} type="button" aria-pressed={status === v} onClick={() => setStatus(v)}>{l}{v && c[v] ? ` (${c[v]})` : ''}</button>)}</div>
        </div>
        {!data ? <Skeleton /> : rows.length ? <>
          <div className="dk-scroll"><table className="dk-table"><thead><tr><th>Raised</th><th>Applicant</th><th>Course</th><th>Status</th><th className="num">Fee</th><th>Batch</th><th /></tr></thead>
            <tbody>{rows.map(r => <tr key={r.id}><td>{day(r.created)}<br /><small>{r.reference}</small></td><td>{r.name || '—'}<br /><small>{r.email}</small></td><td>{r.course}</td><td><Chip tone={tone[r.status] || 'neutral'}>{label[r.status] || r.status}</Chip></td><td className="num">{money(r.fee_amount)}</td><td>{r.batch || '—'}</td><td><button type="button" className="sec" onClick={() => { setOpen(r.id); window.scrollTo({top: 0, behavior: 'smooth'}); }}>Open</button></td></tr>)}</tbody></table></div>
          {data.hasMore && <p><button type="button" className="sec" onClick={() => void load(data.nextOffset)}>Load more</button></p>}</>
          : <Empty title="No applications here" text="Start one from a lead on the Leads page (the 'Start application' link on a lead)." />}
      </Card>
    </main>
  );
}
