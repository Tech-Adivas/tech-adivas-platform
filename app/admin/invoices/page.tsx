'use client';
import {useEffect, useMemo, useState} from 'react';
import {Card, Chip, Empty, PageHeader, type Tone} from '@/app/ds';
import '../desk.css';

/* Finance: every invoice, searchable by learner, email or course, filtered by status. */
const money = (n: number) => '₹' + Number(n || 0).toLocaleString('en-IN');
const day = (ms: number) => new Date(ms).toLocaleDateString('en-IN', {timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short', year: 'numeric'});
const tone: Record<string, Tone> = {due: 'warn', paid: 'ok', cancelled: 'neutral'};

export default function Invoices() {
  const [rows, setRows] = useState<any[] | null>(null), [err, setErr] = useState(''), [q, setQ] = useState(''), [status, setStatus] = useState('');
  useEffect(() => { const s = new URLSearchParams(location.search).get('status'); if (s) setStatus(s); }, []);
  useEffect(() => { setRows(null); fetch('/api/desk?op=invoices' + (status ? '&status=' + status : ''), {cache: 'no-store'}).then(async r => { const j = await r.json(); if (!r.ok) throw new Error(j.error || 'Could not load invoices.'); setRows(j.invoices); }).catch(e => setErr(e.message)); }, [status]);
  const shown = useMemo(() => { const t = q.trim().toLowerCase(); return (rows || []).filter(r => !t || [r.name, r.email, r.course].some(v => String(v || '').toLowerCase().includes(t))); }, [rows, q]);
  const total = shown.reduce((a, r) => a + r.amount, 0);
  return (
    <main id="main" className="ds-page">
      <PageHeader eyebrow="Finance" title="Invoices" subtitle="Every invoice, newest first." actions={<a className="ds-btn" href="/admin/collections">Collections</a>} />
      {err && <p role="alert">{err}</p>}
      <Card>
        <div className="dk-filters">
          <label><span className="sr-only">Search invoices</span><input type="search" placeholder="Search learner, email or course" value={q} onChange={e => setQ(e.target.value)} maxLength={80} /></label>
          <div className="ds-seg" role="group" aria-label="Invoice status">{[['', 'All'], ['due', 'Due'], ['paid', 'Paid'], ['cancelled', 'Cancelled']].map(([v, l]) => <button key={v} type="button" aria-pressed={status === v} onClick={() => setStatus(v)}>{l}</button>)}</div>
        </div>
        {!rows ? <p role="status">Loading…</p> : shown.length ? <>
          <div className="dk-scroll"><table className="dk-table"><thead><tr><th>Date</th><th>Learner</th><th>Course</th><th>Status</th><th className="num">Amount</th></tr></thead>
            <tbody>{shown.map(r => <tr key={r.id}><td>{day(r.created)}</td><td>{r.name}<br /><small>{r.email}</small></td><td>{r.course}</td><td><Chip tone={tone[r.status] || 'neutral'}>{r.status}</Chip></td><td className="num">{money(r.amount)}</td></tr>)}</tbody></table></div>
          <p className="dk-note">{shown.length} {shown.length === 1 ? 'invoice' : 'invoices'} · {money(total)}</p></>
          : <Empty title="No invoices match" text="Change the search or the status filter." />}
      </Card>
    </main>
  );
}
