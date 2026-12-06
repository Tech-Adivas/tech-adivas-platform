'use client';
import {useCallback, useEffect, useState} from 'react';
import {Card, Empty, PageHeader} from '@/app/ds';
import '../desk.css';
import {Skeleton} from '@tech-adivas-tass/platform-kit/ui/skeleton';

type Row = {seq: number; actor: string; actor_name: string | null; role: string; action: string; resource: string; created: number; detail: string};
const when = (ms: number) => new Date(ms).toLocaleString('en-IN', {timeZone: 'Asia/Kolkata', dateStyle: 'medium', timeStyle: 'medium'});

export default function AuditPage() {
  const [f, setF] = useState({actor: '', action: '', resource: '', from: '', to: ''}), [applied, setApplied] = useState(f);
  const [rows, setRows] = useState<Row[] | null>(null), [next, setNext] = useState<number | null>(null), [err, setErr] = useState(''), [busy, setBusy] = useState(false), [check, setCheck] = useState('');
  const qs = (x: typeof f, before?: number) => { const p = new URLSearchParams({op: 'list'}); for (const [k, v] of Object.entries(x)) if (v) p.set(k, v); if (before) p.set('before', String(before)); return p.toString(); };
  const load = useCallback(async (x: typeof f, before?: number) => {
    setBusy(true); setErr('');
    try {
      const r = await fetch('/api/audit?' + qs(x, before), {cache: 'no-store'}), j = await r.json();
      if (!r.ok) throw new Error(j.error || 'Could not load the audit log.');
      setRows(old => (before ? [...(old || []), ...j.rows] : j.rows)); setNext(j.next);
    } catch (e) { setErr((e as Error).message); if (!before) setRows([]); } finally { setBusy(false); }
  }, []);
  useEffect(() => { void load(applied); }, [applied, load]);
  async function verify() {
    setCheck('Checking…');
    try { const r = await fetch('/api/audit?op=verify', {cache: 'no-store'}), j = await r.json(); if (!r.ok) throw new Error(j.error || 'Check failed.'); setCheck(j.ok ? `Intact: ${j.checked.toLocaleString('en-IN')} records verified.` : `Chain broken at record ${j.brokenAt.seq} (${j.brokenAt.action}). Contact the engineering team.`); }
    catch (e) { setCheck((e as Error).message); }
  }
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => setF({...f, [k]: e.target.value});
  return (
    <main id="main" className="ds-page">
      <PageHeader eyebrow="Administration" title="Audit log" subtitle="Who did what, newest first. Records cannot be edited or removed; use Check integrity to prove it." actions={<><a className="ds-btn" href={'/api/audit?' + qs(applied).replace('op=list', 'op=export')} download>Download CSV</a><button type="button" className="ds-btn" onClick={verify}>Check integrity</button></>} />
      {check && <p role="status">{check}</p>}
      {err && <p role="alert">{err}</p>}
      <Card>
        <form className="dk-filters" onSubmit={e => { e.preventDefault(); setRows(null); setApplied(f); }}>
          <label>Actor (name or id)<input value={f.actor} onChange={set('actor')} maxLength={100} /></label>
          <label>Action<input value={f.action} onChange={set('action')} maxLength={60} placeholder="e.g. invoice-create" /></label>
          <label>Resource contains<input value={f.resource} onChange={set('resource')} maxLength={100} /></label>
          <label>From<input type="date" value={f.from} onChange={set('from')} /></label>
          <label>To<input type="date" value={f.to} onChange={set('to')} /></label>
          <button type="submit" className="ds-btn">Apply filters</button>
        </form>
        {!rows ? <Skeleton /> : rows.length ? <>
          <div className="dk-scroll"><table className="dk-table"><thead><tr><th>#</th><th>When (IST)</th><th>Actor</th><th>Role</th><th>Action</th><th>Resource</th></tr></thead>
            <tbody>{rows.map(r => <tr key={r.seq}><td>{r.seq}</td><td>{when(r.created)}</td><td>{r.actor_name || '—'}<br /><small>{r.actor}</small></td><td>{r.role}</td><td>{r.action}</td><td>{r.resource}{r.detail && r.detail !== '{}' && <><br /><small>{r.detail}</small></>}</td></tr>)}</tbody></table></div>
          {next && <p><button type="button" className="sec" disabled={busy} onClick={() => void load(applied, next)}>{busy ? 'Loading…' : 'Load more'}</button></p>}
        </> : <Empty title="No records match" text="Change or clear the filters." />}
      </Card>
    </main>
  );
}
