'use client';
import Link from 'next/link';
import {useCallback, useEffect, useMemo, useState} from 'react';
import {Card, Chip, Empty, PageHeader, type Tone} from '@/app/ds';
import '../desk.css';

/* Finance: every invoice with what was received and what is still owed; record payments (whole or part), refunds and cancellations. */
const money = (n: number) => '₹' + Number(n || 0).toLocaleString('en-IN');
const day = (ms: number) => new Date(ms).toLocaleDateString('en-IN', {timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short', year: 'numeric'});
const todayIst = () => new Date(Date.now() + 19_800_000).toISOString().slice(0, 10);
const atNoonIst = (d: string) => new Date(d + 'T12:00:00+05:30').getTime();
const tone: Record<string, Tone> = {due: 'warn', part: 'info', paid: 'ok', cancelled: 'neutral'};
const label = (r: any) => (r.status === 'due' && r.paid > 0 ? 'part paid' : r.status);
const methods: [string, string][] = [['upi', 'UPI'], ['cash', 'Cash'], ['card', 'Card'], ['bank_transfer', 'Bank transfer'], ['cheque', 'Cheque'], ['other', 'Other']];
async function call(url: string, body?: unknown) {
  const r = await fetch(url, body ? {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(body)} : {cache: 'no-store'});
  const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error || 'Something went wrong. Please try again.'); return j;
}

function Detail({id, onChanged, onClose}: {id: string; onChanged: () => void; onClose: () => void}) {
  const [d, setD] = useState<any>(null), [msg, setMsg] = useState<{t: 'ok' | 'err'; m: string} | null>(null), [busy, setBusy] = useState(false), [mode, setMode] = useState<'pay' | 'refund' | 'void'>('pay');
  const load = useCallback(() => call('/api/fees?op=invoice&id=' + encodeURIComponent(id)).then(j => setD(j.invoice)).catch(e => setMsg({t: 'err', m: e.message})), [id]);
  useEffect(() => { setD(null); setMsg(null); void load(); }, [load]);
  useEffect(() => { if (d) setMode(d.status === 'due' ? 'pay' : d.net > 0 ? 'refund' : 'pay'); }, [d?.status]);   // eslint-disable-line react-hooks/exhaustive-deps
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault(); const f = new FormData(e.currentTarget), amount = Number(f.get('amount')); setBusy(true); setMsg(null);
    try {
      if (mode === 'void') await call('/api/fees', {action: 'void-invoice', invoiceId: id, reason: f.get('note')});
      else await call('/api/fees', {action: mode === 'pay' ? 'record-payment' : 'record-refund', invoiceId: id, amount, method: f.get('method'), reference: f.get('reference'), note: f.get('note'), receivedOn: atNoonIst(String(f.get('date') || todayIst()))});
      setMsg({t: 'ok', m: mode === 'pay' ? 'Payment recorded.' : mode === 'refund' ? 'Refund recorded.' : 'Invoice cancelled.'}); (e.target as HTMLFormElement).reset(); await load(); onChanged();
    } catch (err) { setMsg({t: 'err', m: (err as Error).message}); } finally { setBusy(false); }
  }
  if (!d) return <Card><p role="status">{msg?.m || 'Loading…'}</p></Card>;
  const canPay = d.status === 'due', canRefund = d.net > 0, canVoid = d.status === 'due' && d.net === 0;
  return (
    <Card title={`${d.learner} · ${d.title}`} action={<button type="button" className="sec" onClick={onClose}>Close</button>}>
      <p className="dk-note">{d.learner_email} · raised {day(d.created)} · <Chip tone={tone[label(d) === 'part paid' ? 'part' : d.status] || 'neutral'}>{label(d)}</Chip>{d.void_reason ? ` · ${d.void_reason}` : ''}</p>
      <p><b>Invoice {money(d.amount)}</b> · received {money(d.paid)} · refunded {money(d.refunded)} · <b>still to collect {money(d.balance)}</b></p>
      {d.payments.length ? <div className="dk-scroll"><table className="dk-table"><thead><tr><th>Date</th><th>Receipt</th><th>Type</th><th>Method</th><th>Reference</th><th>By</th><th className="num">Amount</th></tr></thead>
        <tbody>{d.payments.map((p: any) => <tr key={p.id}><td>{day(p.received_on)}</td><td>{p.receipt_no}</td><td>{p.kind === 'refund' ? <Chip tone="danger">Refund</Chip> : <Chip tone="ok">Payment</Chip>}</td><td>{methods.find(m => m[0] === p.method)?.[1] || p.method}</td><td>{p.reference || '–'}{p.note ? <><br /><small>{p.note}</small></> : null}</td><td>{p.recorded_by}</td><td className="num">{p.kind === 'refund' ? '−' : ''}{money(p.amount)}</td></tr>)}</tbody></table></div>
        : <p className="dk-note">No money recorded yet.</p>}
      {msg && <p className={'st-msg ' + msg.t} role={msg.t === 'err' ? 'alert' : 'status'}>{msg.m}</p>}
      {(canPay || canRefund || canVoid) && <>
        <div className="ds-seg" role="group" aria-label="Action">
          {canPay && <button type="button" aria-pressed={mode === 'pay'} onClick={() => setMode('pay')}>Record payment</button>}
          {canRefund && <button type="button" aria-pressed={mode === 'refund'} onClick={() => setMode('refund')}>Refund</button>}
          {canVoid && <button type="button" aria-pressed={mode === 'void'} onClick={() => setMode('void')}>Cancel invoice</button>}
        </div>
        <form key={mode + d.payments.length} onSubmit={submit} className="dk-form" style={{display: 'grid', gap: 10, maxWidth: 520, marginTop: 12}}>
          {mode !== 'void' && <>
            <label>Amount (₹)<input name="amount" type="number" min={1} max={mode === 'pay' ? d.balance : d.net} step={1} required defaultValue={mode === 'pay' ? d.balance : d.net} /></label>
            <label>How it was paid<select name="method" required defaultValue="upi">{methods.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
            <label>{mode === 'pay' ? 'Date received' : 'Date refunded'}<input name="date" type="date" max={todayIst()} defaultValue={todayIst()} required /></label>
            <label>Reference (UPI / bank / cheque number)<input name="reference" maxLength={60} autoComplete="off" /></label>
          </>}
          <label>{mode === 'pay' ? 'Note (optional)' : 'Reason (at least 10 characters)'}<input name="note" maxLength={300} required={mode !== 'pay'} minLength={mode === 'pay' ? undefined : 10} /></label>
          <p><button type="submit" disabled={busy}>{busy ? 'Saving…' : mode === 'pay' ? 'Record payment' : mode === 'refund' ? 'Record refund' : 'Cancel this invoice'}</button></p>
          <p className="dk-note">{mode === 'pay' ? 'A part payment keeps the invoice open for the balance.' : mode === 'refund' ? 'Only money received and not yet returned can be refunded. Refunding everything on a paid invoice cancels it.' : 'Only an invoice with no money held can be cancelled.'} Entries cannot be edited later; mistakes are corrected with a refund.</p>
        </form></>}
    </Card>
  );
}

function NewInvoice({onDone}: {onDone: () => void}) {
  const [courses, setCourses] = useState<any[]>([]), [msg, setMsg] = useState<{t: 'ok' | 'err'; m: string} | null>(null), [course, setCourse] = useState(''), [amount, setAmount] = useState(''), [busy, setBusy] = useState(false);
  useEffect(() => { call('/api/fees?op=schedule').then(j => setCourses(j.fees || [])).catch(() => {}); }, []);
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault(); const f = new FormData(e.currentTarget); setBusy(true); setMsg(null);
    try { await call('/api/fees', {action: 'create-invoice', email: f.get('email'), courseId: course, amount: Number(amount)}); setMsg({t: 'ok', m: 'Invoice raised.'}); (e.target as HTMLFormElement).reset(); setAmount(''); onDone(); }
    catch (err) { setMsg({t: 'err', m: (err as Error).message}); } finally { setBusy(false); }
  }
  return (
    <Card title="Raise an invoice">
      <form onSubmit={submit} style={{display: 'grid', gap: 10, maxWidth: 520}}>
        <label>Learner's sign-in email<input name="email" type="email" required maxLength={160} autoComplete="off" /></label>
        <label>Course<select value={course} required onChange={e => { setCourse(e.target.value); const c = courses.find(x => x.course_id === e.target.value); if (c) setAmount(String(c.amount)); }}><option value="">Choose a course</option>{courses.map(c => <option key={c.course_id} value={c.course_id}>{c.title} (fee {money(c.amount)})</option>)}</select></label>
        <label>Amount (₹)<input type="number" min={1} max={10000000} step={1} required value={amount} onChange={e => setAmount(e.target.value)} /></label>
        {msg && <p className={'st-msg ' + msg.t} role={msg.t === 'err' ? 'alert' : 'status'}>{msg.m}</p>}
        <p><button type="submit" disabled={busy}>{busy ? 'Saving…' : 'Raise invoice'}</button></p>
      </form>
    </Card>
  );
}

export default function Invoices() {
  const [rows, setRows] = useState<any[] | null>(null), [err, setErr] = useState(''), [q, setQ] = useState(''), [status, setStatus] = useState(''), [open, setOpen] = useState(''), [adding, setAdding] = useState(false), [next, setNext] = useState<string | null>(null), [more, setMore] = useState(false);
  useEffect(() => { const s = new URLSearchParams(location.search).get('status'); if (s) setStatus(s); }, []);
  const load = useCallback(() => call('/api/desk?op=invoices' + (status ? '&status=' + status : '')).then(j => { setRows(j.invoices); setNext(j.next ?? null); setErr(''); }).catch(e => setErr(e.message)), [status]);
  useEffect(() => { setRows(null); void load(); }, [load]);
  const loadMore = async () => { if (!next) return; setMore(true); try { const j = await call('/api/desk?op=invoices' + (status ? '&status=' + status : '') + '&before=' + encodeURIComponent(next)); setRows(r => [...(r || []), ...j.invoices]); setNext(j.next ?? null); } catch (e) { setErr((e as Error).message); } finally { setMore(false); } };
  const shown = useMemo(() => { const t = q.trim().toLowerCase(); return (rows || []).filter(r => !t || [r.name, r.email, r.course].some(v => String(v || '').toLowerCase().includes(t))); }, [rows, q]);
  const billed = shown.filter(r => r.status !== 'cancelled').reduce((a, r) => a + r.amount, 0), got = shown.reduce((a, r) => a + r.paid - r.refunded, 0), owed = shown.reduce((a, r) => a + r.balance, 0);
  return (
    <main id="main" className="ds-page">
      <PageHeader eyebrow="Finance" title="Invoices" subtitle="Every invoice, newest first, with what was received and what is still owed." actions={<><button type="button" className="ds-btn" onClick={() => setAdding(a => !a)}>{adding ? 'Close' : 'Raise an invoice'}</button><Link prefetch={false} className="ds-btn" href="/admin/collections">Collections</Link></>} />
      {err && <p role="alert">{err}</p>}
      {adding && <NewInvoice onDone={() => { void load(); }} />}
      {open && <Detail id={open} onChanged={() => { void load(); }} onClose={() => setOpen('')} />}
      <Card>
        <div className="dk-filters">
          <label className="sf"><span className="sr-only">Search invoices</span><input type="search" placeholder="Search learner, email or course" value={q} onChange={e => setQ(e.target.value)} maxLength={80} /></label>
          <div className="ds-seg" role="group" aria-label="Invoice status">{[['', 'All'], ['due', 'Due'], ['part', 'Part paid'], ['paid', 'Paid'], ['cancelled', 'Cancelled']].map(([v, l]) => <button key={v} type="button" aria-pressed={status === v} onClick={() => setStatus(v)}>{l}</button>)}</div>
        </div>
        {!rows ? <p role="status">Loading…</p> : shown.length ? <>
          <div className="dk-scroll"><table className="dk-table"><thead><tr><th>Date</th><th>Learner</th><th>Course</th><th>Status</th><th className="num">Amount</th><th className="num">Received</th><th className="num">Balance</th><th /></tr></thead>
            <tbody>{shown.map(r => <tr key={r.id}><td>{day(r.created)}</td><td>{r.name}<br /><small>{r.email}</small></td><td>{r.course}</td><td><Chip tone={tone[label(r) === 'part paid' ? 'part' : r.status] || 'neutral'}>{label(r)}</Chip></td><td className="num">{money(r.amount)}</td><td className="num">{money(r.paid - r.refunded)}</td><td className="num">{money(r.balance)}</td><td><button type="button" className="sec" onClick={() => { setOpen(r.id); window.scrollTo({top: 0, behavior: 'smooth'}); }}>Open</button></td></tr>)}</tbody></table></div>
          {next && <p><button type="button" className="sec" onClick={loadMore} disabled={more}>{more ? 'Loading…' : 'Load more invoices'}</button></p>}
          <p className="dk-note">{shown.length} {shown.length === 1 ? 'invoice' : 'invoices'} · billed {money(billed)} · received (net of refunds) {money(got)} · still to collect {money(owed)}{next ? ' (loaded so far; more invoices are available)' : ''}</p></>
          : <Empty title="No invoices match" text="Change the search or the status filter." />}
      </Card>
    </main>
  );
}
