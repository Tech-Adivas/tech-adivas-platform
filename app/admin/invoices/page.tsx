'use client';
import Link from 'next/link';
import {useCallback, useEffect, useMemo, useState} from 'react';
import {AlertTriangle, ReceiptIndianRupee, Wallet} from 'lucide-react';
import {Card, Chip, Empty, PageHeader, Stat, type Tone} from '@/app/ds';
import '../desk.css';
import '../finance-ui.css';
import {buildSchedule, dayStart} from '@/lib/instalments';
import {Skeleton} from '@tech-adivas-tass/platform-kit/ui/skeleton';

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


const dueTone = (x: any, today: number): Tone => (x.balance === 0 ? 'ok' : x.due_on < today ? 'danger' : 'warn');
const dayStartIst = () => Math.floor((Date.now() + 19_800_000) / 86_400_000) * 86_400_000 - 19_800_000;

/** The instalment schedule of one invoice, and a way to change the unpaid part of it. */
function Schedule({d, onChanged}: {d: any; onChanged: () => void}) {
  const [edit, setEdit] = useState(false), [rows, setRows] = useState<{date: string; amount: string}[]>([]), [msg, setMsg] = useState<{t: 'ok' | 'err'; m: string} | null>(null), [busy, setBusy] = useState(false);
  const today = dayStartIst(), open = d.instalments.filter((x: any) => x.balance > 0), locked = d.instalments.filter((x: any) => x.balance === 0).reduce((a: number, x: any) => a + x.amount, 0), target = d.amount - locked;
  const start = () => { setRows(open.map((x: any) => ({date: new Date(x.due_on + 19_800_000).toISOString().slice(0, 10), amount: String(x.amount)}))); setMsg(null); setEdit(true); };
  const sum = rows.reduce((a, r) => a + (Number(r.amount) || 0), 0);
  async function save(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault(); const f = new FormData(e.currentTarget); setBusy(true); setMsg(null);
    try { await call('/api/fees', {action: 'replan-invoice', invoiceId: d.id, reason: f.get('reason'), instalments: rows.map(r => ({dueOn: r.date, amount: Number(r.amount)}))}); setEdit(false); onChanged(); }
    catch (err) { setMsg({t: 'err', m: (err as Error).message}); } finally { setBusy(false); }
  }
  return (<>
    <h3>Payment schedule</h3>
    <div className="dk-scroll"><table className="dk-table"><thead><tr><th>#</th><th>Due</th><th className="num">Amount</th><th className="num">Paid</th><th className="num">Balance</th><th>Status</th></tr></thead>
      <tbody>{d.instalments.map((x: any) => <tr key={x.seq}><td>{x.seq}</td><td>{day(x.due_on)}</td><td className="num">{money(x.amount)}</td><td className="num">{money(x.paid)}</td><td className="num">{money(x.balance)}</td><td><Chip tone={dueTone(x, today)}>{x.balance === 0 ? 'paid' : x.due_on < today ? 'overdue' : x.paid > 0 ? 'part paid' : 'upcoming'}</Chip></td></tr>)}
        {!d.instalments.length && <tr><td colSpan={6}>No schedule.</td></tr>}</tbody></table></div>
    {d.status === 'due' && !edit && <p><button type="button" className="sec" onClick={start}>Change the schedule</button></p>}
    {edit && <form onSubmit={save} className="fin-form">
      <p className="dk-note">Instalments already paid stay as they are. The ones below must add up to {money(target)} (now {money(sum)}).</p>
      {rows.map((r, i) => <div key={i} style={{display: 'flex', gap: 8}}><label style={{flex: 1}}>Due date<input type="date" required value={r.date} onChange={e => setRows(rows.map((x, j) => (j === i ? {...x, date: e.target.value} : x)))} /></label>
        <label style={{flex: 1}}>Amount (₹)<input type="number" min={1} step={1} required value={r.amount} onChange={e => setRows(rows.map((x, j) => (j === i ? {...x, amount: e.target.value} : x)))} /></label>
        {rows.length > 1 && <button type="button" className="sec" aria-label={`Remove instalment ${i + 1}`} onClick={() => setRows(rows.filter((_, j) => j !== i))}>Remove</button>}</div>)}
      <p><button type="button" className="sec" onClick={() => setRows([...rows, {date: rows.at(-1)?.date || todayIst(), amount: ''}])}>Add an instalment</button></p>
      <label>Reason (at least 10 characters)<input name="reason" required minLength={10} maxLength={300} /></label>
      {msg && <p className={'st-msg ' + msg.t} role="alert">{msg.m}</p>}
      <p><button type="submit" disabled={busy || sum !== target}>{busy ? 'Saving…' : 'Save schedule'}</button> <button type="button" className="sec" onClick={() => setEdit(false)}>Cancel</button></p>
    </form>}
  </>);
}

/** Concessions on one invoice: those already given, the request form, and decisions by a different approver. */
function Concessions({d, me, onChanged}: {d: any; me: string; onChanged: () => void}) {
  const [choices, setChoices] = useState<any>(null), [msg, setMsg] = useState<{t: 'ok' | 'err'; m: string} | null>(null), [busy, setBusy] = useState(false), [offer, setOffer] = useState('');
  useEffect(() => { if (d.status === 'due') call('/api/fees?op=choices&id=' + encodeURIComponent(d.course_id)).then(setChoices).catch(() => {}); }, [d.status, d.course_id]);
  async function request(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault(); const f = new FormData(e.currentTarget); setBusy(true); setMsg(null);
    try { const r = await call('/api/fees', {action: 'request-concession', invoiceId: d.id, offerId: offer || undefined, amount: offer ? undefined : Number(f.get('amount')), reason: f.get('reason')}); setMsg({t: 'ok', m: r.status === 'applied' ? 'Concession applied.' : 'Sent for approval by another Finance approver.'}); (e.target as HTMLFormElement).reset(); setOffer(''); onChanged(); }
    catch (err) { setMsg({t: 'err', m: (err as Error).message}); } finally { setBusy(false); }
  }
  async function decide(id: string, approve: boolean) { setBusy(true); setMsg(null); try { await call('/api/fees', {action: 'decide-concession', concessionId: id, approve}); onChanged(); } catch (err) { setMsg({t: 'err', m: (err as Error).message}); } finally { setBusy(false); } }
  const limit = choices?.limit ?? 5000;
  return (<>
    <h3>Concessions</h3>
    <p className="dk-note">Fee {money(d.list_amount)}{d.list_amount !== d.amount ? ` · after concessions ${money(d.amount)}` : ''}. Up to {money(limit)} is applied at once; more needs a different approver.</p>
    {d.concessions.length ? <div className="dk-scroll"><table className="dk-table"><thead><tr><th>Date</th><th>Asked by</th><th>Reason</th><th className="num">Amount</th><th>Status</th><th /></tr></thead>
      <tbody>{d.concessions.map((c: any) => <tr key={c.id}><td>{day(c.created)}</td><td>{c.requested_by}</td><td>{c.reason}</td><td className="num">{money(c.amount)}</td><td><Chip tone={c.status === 'applied' ? 'ok' : c.status === 'pending' ? 'warn' : 'neutral'}>{c.status}</Chip>{c.decided_by ? <small> by {c.decided_by}</small> : null}</td>
        <td className="act">{c.status === 'pending' && c.requested_by_id !== me && <><button type="button" className="sm" disabled={busy} onClick={() => decide(c.id, true)}>Approve</button><button type="button" className="sec sm" disabled={busy} onClick={() => decide(c.id, false)}>Reject</button></>}</td></tr>)}</tbody></table></div> : <p className="dk-note">No concessions.</p>}
    {d.status === 'due' && <form onSubmit={request} className="fin-form" style={{marginTop: 8}}>
      {choices?.offers?.length > 0 && <label>Use an approved offer<select value={offer} onChange={e => setOffer(e.target.value)}><option value="">No, enter an amount</option>{choices.offers.map((o: any) => <option key={o.id} value={o.id}>{o.title} ({money(o.discount_amount)})</option>)}</select></label>}
      {!offer && <label>Amount to reduce (₹)<input name="amount" type="number" min={1} max={d.balance} step={1} required /></label>}
      <label>{offer ? 'Note (optional)' : 'Reason (at least 10 characters)'}<input name="reason" maxLength={300} required={!offer} minLength={offer ? undefined : 10} /></label>
      {msg && <p className={'st-msg ' + msg.t} role={msg.t === 'err' ? 'alert' : 'status'}>{msg.m}</p>}
      <p><button type="submit" disabled={busy}>{busy ? 'Saving…' : 'Give concession'}</button></p>
    </form>}
  </>);
}

/** Every instalment still to collect: overdue first. */
function Dues() {
  const [filter, setFilter] = useState('overdue'), [d, setD] = useState<any>(null), [err, setErr] = useState('');
  useEffect(() => { setD(null); call('/api/fees?op=dues&filter=' + filter).then(j => { setD(j); setErr(''); }).catch(e => setErr(e.message)); }, [filter]);
  return (<Card title="Payments due">
    <div className="ds-seg" role="group" aria-label="Show">{[['overdue', 'Overdue'], ['today', 'Due today'], ['week', 'Next 7 days'], ['all', 'All']].map(([v, l]) => <button key={v} type="button" aria-pressed={filter === v} onClick={() => setFilter(v)}>{l}</button>)}</div>
    {err && <p role="alert">{err}</p>}
    {!d && !err ? <Skeleton /> : d && (d.rows.length ? <><div className="dk-scroll"><table className="dk-table"><thead><tr><th>Learner</th><th>Course</th><th>#</th><th>Due</th><th className="num">Still to pay</th><th>Late</th></tr></thead>
      <tbody>{d.rows.map((r: any) => <tr key={r.invoice_id + r.seq}><td>{r.learner}<br /><small>{r.learner_email}</small></td><td>{r.course}</td><td>{r.seq}</td><td>{day(r.due_on)}</td><td className="num">{money(r.balance)}</td><td>{r.days_overdue ? <Chip tone="danger">{r.days_overdue} days</Chip> : '—'}</td></tr>)}</tbody></table></div>
      <p className="dk-note">{d.rows.length} instalments · still to collect {money(d.total)} · of which overdue {money(d.overdue)}. Learners are reminded automatically before and after the due date.</p></> : <Empty title="Nothing to collect" text="No instalments match this view." />)}
  </Card>);
}

/** Concessions and refunds above ₹5,000 waiting for a decision, for the Finance approvers (a person never decides their own request). */
function Waiting({onChanged}: {onChanged: () => void}) {
  const [c, setC] = useState<any[]>([]), [r, setR] = useState<any[]>([]), [msg, setMsg] = useState(''), [busy, setBusy] = useState(false), [me, setMe] = useState('');
  const load = useCallback(() => { call('/api/fees?op=concessions').then(j => { setC(j.concessions || []); setMe(j.me || ''); }).catch(() => setC([])); call('/api/fees?op=refunds').then(j => setR(j.refunds || [])).catch(() => setR([])); }, []);
  useEffect(() => { load(); }, [load]);
  async function decide(action: string, key: string, id: string, approve: boolean) { setBusy(true); setMsg(''); try { await call('/api/fees', {action, [key]: id, approve}); load(); onChanged(); } catch (e) { setMsg((e as Error).message); } finally { setBusy(false); } }
  if (!c.length && !r.length) return null;
  const rows = [...c.map(x => ({...x, what: 'Concession', action: 'decide-concession', key: 'concessionId', text: x.reason})), ...r.map(x => ({...x, what: 'Refund', action: 'decide-refund', key: 'requestId', text: x.note}))];
  return (<Card title="Waiting for your approval">
    {msg && <p className="st-msg err" role="alert">{msg}</p>}
    <div className="dk-scroll"><table className="dk-table"><thead><tr><th>Type</th><th>Learner</th><th>Course</th><th>Asked by</th><th>Reason</th><th className="num">Amount</th><th className="act" /></tr></thead>
      <tbody>{rows.map(x => <tr key={x.what + x.id}><td><Chip tone="warn">{x.what}</Chip></td><td>{x.learner}</td><td>{x.course}</td><td>{x.requested_by}</td><td>{x.text}</td><td className="num">{money(x.amount)}</td>
        <td className="act">{x.requested_by_id === me ? <span className="fin-note">Waiting for another approver</span> : <div className="fin-actions" style={{justifyContent: 'flex-end'}}><button type="button" className="sm" disabled={busy} onClick={() => decide(x.action, x.key, x.id, true)}>Approve</button><button type="button" className="sec sm" disabled={busy} onClick={() => decide(x.action, x.key, x.id, false)}>Reject</button></div>}</td></tr>)}</tbody></table></div>
    <p className="dk-note">A different Finance approver must decide each request; you cannot decide your own.</p>
  </Card>);
}

/** Correct the amount of an invoice nobody has paid yet. */
function Correct({d, onChanged}: {d: any; onChanged: () => void}) {
  const [open, setOpen] = useState(false), [msg, setMsg] = useState<{t: 'ok' | 'err'; m: string} | null>(null), [busy, setBusy] = useState(false);
  if (d.status === 'cancelled' || d.refunded > 0 || d.concessions.some((c: any) => c.status !== 'rejected')) return null;
  async function save(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault(); const f = new FormData(e.currentTarget); setBusy(true); setMsg(null);
    try { await call('/api/fees', {action: 'revise-invoice', invoiceId: d.id, amount: Number(f.get('amount')), reason: f.get('reason'), dueOn: f.get('dueOn') || undefined}); setOpen(false); onChanged(); } catch (err) { setMsg({t: 'err', m: (err as Error).message}); } finally { setBusy(false); }
  }
  return !open ? <p><button type="button" className="sec" onClick={() => setOpen(true)}>{d.paid > 0 ? 'Raise the amount to the full fee' : 'Correct the amount'}</button></p> : (
    <form onSubmit={save} className="fin-form">
      <label>{d.paid > 0 ? 'New full amount (₹)' : 'Correct amount (₹)'}{d.gst_percent > 0 ? ` ${d.tax_mode === 'exclusive' ? 'before' : 'including'} ${d.gst_percent}% GST` : ''}<input name="amount" type="number" min={d.paid > 0 ? d.amount + 1 : 1} step={1} required defaultValue={d.paid > 0 ? undefined : d.tax_mode === 'exclusive' ? d.base_amount : d.amount} /></label>
      {d.paid > 0 && <label>The rest is due on<input name="dueOn" type="date" required defaultValue={new Date(Date.now() + 19_800_000 + 30 * 86_400_000).toISOString().slice(0, 10)} /></label>}
      {d.paid > 0 && <p className="fin-note wide">₹{Number(d.paid).toLocaleString('en-IN')} already received stays recorded. The difference becomes a new instalment and the invoice is open again.</p>}
      <label>Reason (at least 10 characters)<input name="reason" required minLength={10} maxLength={300} /></label>
      {msg && <p className={'st-msg ' + msg.t} role="alert">{msg.m}</p>}
      <p><button type="submit" disabled={busy}>{busy ? 'Saving…' : 'Save the new amount'}</button> <button type="button" className="sec" onClick={() => setOpen(false)}>Cancel</button></p>
    </form>);
}

/** Cheques recorded but not yet cleared by the bank. */
function Cheques() {
  const [rows, setRows] = useState<any[] | null>(null), [msg, setMsg] = useState(''), [busy, setBusy] = useState(false);
  const load = useCallback(() => call('/api/fees?op=clearances').then(j => setRows(j.clearances)).catch(e => setMsg(e.message)), []);
  useEffect(() => { void load(); }, [load]);
  async function decide(id: string, verdict: string) {
    const note = verdict === 'bounced' ? (prompt('Why did it bounce? (for example insufficient funds)') || '') : '';
    if (verdict === 'bounced' && note.trim().length < 5) return;
    setBusy(true); setMsg(''); try { await call('/api/fees', {action: 'decide-clearance', paymentId: id, verdict, note}); await load(); } catch (e) { setMsg((e as Error).message); } finally { setBusy(false); }
  }
  return (<Card title="Cheques waiting for clearance">
    {msg && <p className="st-msg err" role="alert">{msg}</p>}
    {!rows ? <Skeleton /> : rows.length ? <div className="dk-scroll"><table className="dk-table"><thead><tr><th>Received</th><th>Learner</th><th>Invoice</th><th>Cheque no.</th><th>Receipt</th><th className="num">Amount</th><th className="act" /></tr></thead>
      <tbody>{rows.map(r => <tr key={r.id}><td>{day(r.received_on)}</td><td>{r.learner}<br /><small>{r.course}</small></td><td>{r.invoice_no}</td><td>{r.reference || '–'}</td><td>{r.receipt_no}</td><td className="num">{money(r.amount)}</td>
        <td className="act"><button type="button" className="sm" disabled={busy} onClick={() => decide(r.id, 'cleared')}>Cleared</button><button type="button" className="sec sm" disabled={busy} onClick={() => decide(r.id, 'bounced')}>Bounced</button></td></tr>)}</tbody></table></div>
      : <Empty title="No cheques waiting" text="Cheques you record appear here until the bank clears them. A bounced cheque stops counting as money received." />}
  </Card>);
}

/** Money received and returned, by day, person and method, for the cash handed over and what to expect in the bank. */
function Report() {
  const ymd = (off: number) => new Date(Date.now() + 19_800_000 + off * 86_400_000).toISOString().slice(0, 10);
  const [from, setFrom] = useState(ymd(-6)), [to, setTo] = useState(ymd(0)), [d, setD] = useState<any>(null), [err, setErr] = useState('');
  useEffect(() => { setD(null); setErr(''); call(`/api/fees?op=collection-report&from=${from}&to=${to}`).then(setD).catch(e => setErr(e.message)); }, [from, to]);
  const csv = () => { if (!d) return; const lines: (string | number)[][] = [['Date', 'Person', 'Method', 'Receipts', 'Received (₹)', 'Refunded (₹)', 'Net (₹)'], ...d.rows.map((r: any) => [r.day, r.person, methods.find(m => m[0] === r.method)?.[1] || r.method, r.receipts, r.received, r.refunded, r.net])]; const blob = new Blob(['﻿' + lines.map(l => l.map((v: string | number) => '"' + String(v).replace(/"/g, '""') + '"').join(',')).join('\n')], {type: 'text/csv'}); const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `collections-${from}-to-${to}.csv`; a.click(); };
  return (<Card title="Collections report">
    <div style={{display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'end'}}><label>From<input type="date" value={from} max={to} onChange={e => setFrom(e.target.value)} /></label><label>To<input type="date" value={to} min={from} onChange={e => setTo(e.target.value)} /></label><button type="button" className="sec" onClick={csv} disabled={!d || !d.rows.length}>Download CSV</button></div>
    {err && <p role="alert">{err}</p>}
    {!d && !err ? <Skeleton /> : d && (d.rows.length ? <>
      <div className="dk-scroll"><table className="dk-table"><thead><tr><th>Date</th><th>Taken by</th><th>Method</th><th className="num">Receipts</th><th className="num">Received</th><th className="num">Refunded</th><th className="num">Net</th></tr></thead>
        <tbody>{d.rows.map((r: any, i: number) => <tr key={i}><td>{r.day.split('-').reverse().join('/')}</td><td>{r.person}</td><td>{methods.find(m => m[0] === r.method)?.[1] || r.method}{r.uncleared ? <small> · {r.uncleared} awaiting clearance</small> : null}</td><td className="num">{r.receipts}</td><td className="num">{money(r.received)}</td><td className="num">{money(r.refunded)}</td><td className="num"><b>{money(r.net)}</b></td></tr>)}</tbody></table></div>
      <p className="dk-note">Total {money(d.total)}. {(Object.entries(d.byMethod) as [string, number][]).map(([m, v]) => `${methods.find(x => x[0] === m)?.[1] || m}: ${money(Number(v))}`).join(' · ')}. Cash handed over is the Cash line for each person and day. Bounced cheques are left out.</p></> : <Empty title="No money recorded" text="Nothing was received or refunded between these dates." />)}
  </Card>);
}

/** Raise invoices for a whole batch at once, after checking the list. */
function Bulk({onDone}: {onDone: () => void}) {
  const [batches, setBatches] = useState<any[]>([]), [batch, setBatch] = useState(''), [plans, setPlans] = useState<any[]>([]), [pp, setPp] = useState<Pay>(newPay), [gst, setGst] = useState('18'), [mode, setMode] = useState('inclusive');
  const [preview, setPreview] = useState<any>(null), [result, setResult] = useState<any>(null), [msg, setMsg] = useState(''), [busy, setBusy] = useState(false);
  useEffect(() => { call('/api/fees?op=batches').then(j => setBatches(j.batches)).catch(e => setMsg(e.message)); }, []);
  const chosen = batches.find(b => b.id === batch);
  useEffect(() => { setPp(newPay()); setPlans([]); setPreview(null); setResult(null); if (chosen) call('/api/fees?op=choices&id=' + encodeURIComponent(chosen.course_id)).then(j => setPlans(j.plans || [])).catch(() => {}); }, [batch]);   // eslint-disable-line react-hooks/exhaustive-deps
  const body = (dryRun: boolean) => ({action: 'bulk-invoice', batchId: batch, gstPercent: Number(gst) || 0, taxMode: mode, dryRun, ...payBody(pp)});
  async function check() { setBusy(true); setMsg(''); setResult(null); try { setPreview(await call('/api/fees', body(true))); } catch (e) { setMsg((e as Error).message); } finally { setBusy(false); } }
  async function run() { setBusy(true); setMsg(''); try { setResult(await call('/api/fees', body(false))); setPreview(null); onDone(); } catch (e) { setMsg((e as Error).message); } finally { setBusy(false); } }
  return (<Card title="Invoice a whole batch">
    <div className="fin-form">
      <label>Batch<SearchSelect id="bulk-batch" value={batch} placeholder="Type to search the batches" onChange={setBatch} options={batches.map(b => ({value: b.id, label: `${b.code} · ${b.course}`, hint: `${b.unbilled} to bill`}))} /></label>
      <PayIn pp={pp} setPp={p => { setPp(p); setPreview(null); }} plans={plans} total={null} allowCustom={false} />
      <label>GST rate (%)<input type="number" min={0} max={28} step={1} value={gst} onChange={e => setGst(e.target.value)} /></label>
      {Number(gst) > 0 && <label>The fee<select value={mode} onChange={e => setMode(e.target.value)}><option value="inclusive">includes GST</option><option value="exclusive">is before GST (GST is added)</option></select></label>}
      {msg && <p className="st-msg err" role="alert">{msg}</p>}
      <p><button type="button" disabled={!batch || busy} onClick={check}>{busy ? 'Checking…' : 'Check who will be billed'}</button></p>
    </div>
    {preview && <><div className="dk-scroll"><table className="dk-table"><thead><tr><th>Learner</th><th className="num">Amount</th><th>Fee from</th></tr></thead><tbody>{preview.learners.map((l: any) => <tr key={l.id}><td>{l.name}<br /><small>{l.email}</small></td><td className="num">{l.amount == null ? '—' : money(l.amount)}</td><td>{l.source}</td></tr>)}{!preview.learners.length && <tr><td colSpan={3}>Everyone in this batch already has an invoice.</td></tr>}</tbody></table></div>
      {preview.learners.length > 0 && <p><button type="button" disabled={busy} onClick={run}>{busy ? 'Raising…' : `Raise ${preview.learners.filter((l: any) => l.amount != null).length} invoices`}</button></p>}</>}
    {result && <div role="status"><p><b>{result.created.length}</b> invoices raised{result.skipped.length ? `, ${result.skipped.length} skipped` : ''}.</p>{result.skipped.length > 0 && <ul>{result.skipped.map((x: any) => <li key={x.name}>{x.name}: {x.reason}</li>)}</ul>}</div>}
  </Card>);
}

function Detail({id, onChanged, onClose}: {id: string; onChanged: () => void; onClose: () => void}) {
  const [d, setD] = useState<any>(null), [msg, setMsg] = useState<{t: 'ok' | 'err'; m: string} | null>(null), [busy, setBusy] = useState(false), [mode, setMode] = useState<'pay' | 'refund' | 'void'>('pay');
  const load = useCallback(() => call('/api/fees?op=invoice&id=' + encodeURIComponent(id)).then(j => setD(j.invoice)).catch(e => setMsg({t: 'err', m: e.message})), [id]);
  useEffect(() => { setD(null); setMsg(null); void load(); }, [load]);
  useEffect(() => { if (d) setMode(d.status === 'due' ? 'pay' : d.net > 0 ? 'refund' : 'pay'); }, [d?.status]);   // eslint-disable-line react-hooks/exhaustive-deps
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault(); const f = new FormData(e.currentTarget), amount = Number(f.get('amount')); setBusy(true); setMsg(null); let res: any = null;
    try {
      if (mode === 'void') await call('/api/fees', {action: 'void-invoice', invoiceId: id, reason: f.get('note')});
      else res = await call('/api/fees', {action: mode === 'pay' ? 'record-payment' : 'record-refund', invoiceId: id, amount, method: f.get('method'), reference: f.get('reference'), note: f.get('note'), receivedOn: atNoonIst(String(f.get('date') || todayIst()))});
      setMsg({t: 'ok', m: mode === 'pay' ? 'Payment recorded.' : mode === 'refund' ? (res?.status === 'pending' ? 'Sent for approval by another Finance approver. Nothing is refunded until it is approved.' : 'Refund recorded.') : 'Invoice cancelled.'}); (e.target as HTMLFormElement).reset(); await load(); onChanged();
    } catch (err) { setMsg({t: 'err', m: (err as Error).message}); } finally { setBusy(false); }
  }
  if (!d) return <Card>{msg?.m ? <p role="status">{msg?.m}</p> : <Skeleton />}</Card>;
  const canPay = d.status === 'due', canRefund = d.net > 0, canVoid = d.status === 'due' && d.net === 0;
  return (
    <Card title={`${d.learner} · ${d.title}`} action={<button type="button" className="sec" onClick={onClose}>Close</button>}>
      <div className="fin-detail-head"><p className="dk-note" style={{margin: 0}}><b>{d.invoice_no}</b> · {d.learner_email} · raised {day(d.created)} · <Chip tone={tone[label(d) === 'part paid' ? 'part' : d.status] || 'neutral'}>{label(d)}</Chip>{d.void_reason ? ` · ${d.void_reason}` : ''}</p><a className="fin-btn ds-btn" style={{background: 'var(--color-surface)', color: 'var(--ds-ink)', borderColor: 'var(--color-line-strong)'}} href={`/fee-print?id=${encodeURIComponent(d.id)}`} target="_blank" rel="noopener">Print or save as PDF</a></div>
      <div className="fin-amounts">
        <div><span>Invoice total</span><strong>{money(d.amount)}</strong>{d.gst_percent > 0 ? <small>taxable {money(d.base_amount)} + GST {d.gst_percent}% {money(d.gst_amount)}</small> : null}</div>
        <div><span>Received</span><strong>{money(d.paid)}</strong></div>
        <div><span>Refunded</span><strong>{money(d.refunded)}</strong></div>
        <div className="due"><span>Still to collect</span><strong>{money(d.balance)}</strong></div>
      </div>
      <div className="fin-section"><h3>Payments and receipts</h3>
      {d.payments.length ? <div className="dk-scroll"><table className="dk-table"><thead><tr><th>Date</th><th>Receipt</th><th>Type</th><th>Method</th><th>Reference</th><th>By</th><th className="num">Amount</th></tr></thead>
        <tbody>{d.payments.map((p: any) => <tr key={p.id}><td>{day(p.received_on)}</td><td><a href={`/fee-print?id=${encodeURIComponent(d.id)}&receipt=${encodeURIComponent(p.receipt_no)}`} target="_blank" rel="noopener">{p.receipt_no}</a></td><td>{p.kind === 'refund' ? <Chip tone="danger">Refund</Chip> : <Chip tone="ok">Payment</Chip>}</td><td>{methods.find(m => m[0] === p.method)?.[1] || p.method}</td><td>{p.reference || '–'}{p.note ? <><br /><small>{p.note}</small></> : null}</td><td>{p.recorded_by}</td><td className="num">{p.kind === 'refund' ? '−' : ''}{money(p.amount)}</td></tr>)}</tbody></table></div>
        : <p className="fin-note">No money recorded yet.</p>}</div>
      <div className="fin-section"><Correct d={d} onChanged={() => { void load(); onChanged(); }} /><Schedule d={d} onChanged={() => { void load(); onChanged(); }} /></div>
      <div className="fin-section"><Concessions d={d} me={d.me} onChanged={() => { void load(); onChanged(); }} /></div>
      {msg && <p className={'st-msg ' + msg.t} role={msg.t === 'err' ? 'alert' : 'status'}>{msg.m}</p>}
      {(canPay || canRefund || canVoid) && <div className="fin-section"><h3>Record money</h3>
        <div className="ds-seg" role="group" aria-label="Action">
          {canPay && <button type="button" aria-pressed={mode === 'pay'} onClick={() => setMode('pay')}>Record payment</button>}
          {canRefund && <button type="button" aria-pressed={mode === 'refund'} onClick={() => setMode('refund')}>Refund</button>}
          {canVoid && <button type="button" aria-pressed={mode === 'void'} onClick={() => setMode('void')}>Cancel invoice</button>}
        </div>
        <form key={mode + d.payments.length} onSubmit={submit} className="fin-form" style={{marginTop: 14}}>
          {mode !== 'void' && <>
            <label>Amount (₹)<input name="amount" type="number" min={1} max={mode === 'pay' ? d.balance : d.net} step={1} required defaultValue={mode === 'pay' ? d.balance : d.net} /></label>
            <label>How it was paid<select name="method" required defaultValue="upi">{methods.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
            <label>{mode === 'pay' ? 'Date received' : 'Date refunded'}<input name="date" type="date" max={todayIst()} defaultValue={todayIst()} required /></label>
            <label>Reference (UPI / bank / cheque number)<input name="reference" maxLength={60} autoComplete="off" /></label>
          </>}
          <label className="wide">{mode === 'pay' ? 'Note (optional)' : 'Reason (at least 10 characters)'}<input name="note" maxLength={300} required={mode !== 'pay'} minLength={mode === 'pay' ? undefined : 10} /></label>
          <p><button type="submit" disabled={busy}>{busy ? 'Saving…' : mode === 'pay' ? 'Record payment' : mode === 'refund' ? 'Record refund' : 'Cancel this invoice'}</button></p>
          <p className="dk-note">{mode === 'pay' ? 'A part payment keeps the invoice open for the balance.' : mode === 'refund' ? 'Only money received and not yet returned can be refunded. Refunding everything on a paid invoice cancels it.' : 'Only an invoice with no money held can be cancelled.'} Entries cannot be edited later; mistakes are corrected with a refund.</p>
        </form></div>}
    </Card>
  );
}

type Pay = {mode: 'one' | 'split' | 'custom' | 'plan'; planId: string; count: string; every: string; down: string; start: string; rows: {date: string; amount: string}[]};
const newPay = (): Pay => ({mode: 'one', planId: '', count: '3', every: '30', down: '0', start: todayIst(), rows: [{date: todayIst(), amount: ''}, {date: '', amount: ''}]});
/** What the learner pays in total once GST is counted (the same sums the server does). */
const totalWithGst = (entered: number, pct: number, mode: string) => (pct > 0 && mode === 'exclusive' ? entered + Math.round(entered * pct / 100) : entered);
function payBody(pp: Pay) {
  if (pp.mode === 'plan') return {planId: pp.planId, startOn: pp.start};
  if (pp.mode === 'split') return {startOn: pp.start, split: {count: Number(pp.count), intervalDays: Number(pp.every), downPercent: Number(pp.down)}};
  if (pp.mode === 'custom') return {startOn: pp.rows[0]?.date || pp.start, instalments: pp.rows.filter(r => r.date || r.amount).map(r => ({dueOn: r.date, amount: Number(r.amount)}))};
  return {startOn: pp.start};
}
/** "Pay in": one payment, equal instalments, custom dates and amounts, or an approved plan. Shows the schedule before anything is saved. */
function PayIn({pp, setPp, plans, total, allowCustom = true}: {pp: Pay; setPp: (p: Pay) => void; plans: any[]; total: number | null; allowCustom?: boolean}) {
  const set = (patch: Partial<Pay>) => setPp({...pp, ...patch});
  const sel = pp.mode === 'plan' ? 'plan:' + pp.planId : pp.mode;
  let preview: {due_on: number; amount: number}[] = [];
  try {
    if (total && pp.mode === 'split') preview = buildSchedule(total, {instalments: Number(pp.count), down_payment_percent: Number(pp.down), interval_days: Number(pp.every)}, dayStart(pp.start) ?? 0);
    else if (total && pp.mode === 'plan') { const p = plans.find(x => x.id === pp.planId); if (p) preview = buildSchedule(total, {instalments: p.instalments, down_payment_percent: p.down_payment_percent, interval_days: p.interval_days}, dayStart(pp.start) ?? 0); }
  } catch { preview = []; }
  const customSum = pp.rows.reduce((a, r) => a + (Number(r.amount) || 0), 0);
  return (<>
    <label>Pay in<select value={sel} onChange={e => { const v = e.target.value; set(v.startsWith('plan:') ? {mode: 'plan', planId: v.slice(5)} : {mode: v as Pay['mode'], planId: ''}); }}>
      <option value="one">One payment</option><option value="split">Equal instalments</option>{allowCustom && <option value="custom">Custom dates and amounts</option>}
      {plans.length > 0 && <optgroup label="Approved plans">{plans.map((p: any) => <option key={p.id} value={'plan:' + p.id}>{p.name}: {p.instalments} instalments{p.down_payment_percent ? `, ${p.down_payment_percent}% down` : ''}, every {p.interval_days} days</option>)}</optgroup>}
    </select></label>
    {pp.mode !== 'custom' && <label>{pp.mode === 'one' ? 'Payment due' : 'First payment due'}<input type="date" value={pp.start} onChange={e => set({start: e.target.value})} required /></label>}
    {pp.mode === 'split' && <>
      <label>Number of instalments<input type="number" min={2} max={60} step={1} value={pp.count} onChange={e => set({count: e.target.value})} required /></label>
      <label>Days between instalments<input type="number" min={1} max={180} step={1} value={pp.every} onChange={e => set({every: e.target.value})} required /></label>
      <label>Down payment (% of the total, 0 for none)<input type="number" min={0} max={90} step={1} value={pp.down} onChange={e => set({down: e.target.value})} /></label>
    </>}
    {pp.mode === 'custom' && <div className="wide fin-rows">
      <p className="fin-note">Add each payment with its date and amount. Together they must add up to {total ? money(total) : 'the invoice total'} (now {money(customSum)}).</p>
      {pp.rows.map((r, i) => <div className="fin-row" key={i}><label>Due date<input type="date" value={r.date} onChange={e => set({rows: pp.rows.map((x, j) => (j === i ? {...x, date: e.target.value} : x))})} /></label>
        <label>Amount (₹)<input type="number" min={1} step={1} value={r.amount} onChange={e => set({rows: pp.rows.map((x, j) => (j === i ? {...x, amount: e.target.value} : x))})} /></label>
        <button type="button" className="sec sm" disabled={pp.rows.length <= 2} onClick={() => set({rows: pp.rows.filter((_, j) => j !== i)})} aria-label={`Remove payment ${i + 1}`}>Remove</button></div>)}
      <p><button type="button" className="sec sm" onClick={() => set({rows: [...pp.rows, {date: '', amount: ''}]})}>Add a payment</button></p>
    </div>}
    {preview.length > 0 && <div className="wide"><p className="fin-note">Schedule: {preview.map((x, i) => <span key={i} className="fin-chip">{i + 1}. {day(x.due_on)} · {money(x.amount)}</span>)}</p></div>}
    {pp.mode === 'plan' || plans.length > 0 ? null : <p className="fin-note wide">Want the same split offered to everyone? Create an instalment plan under <Link href="/admin/commercial">Commercial terms</Link>; a second person approves it, and it then appears in this list.</p>}
  </>);
}

/** A dropdown you can type into: filters as you type, arrow keys and Enter pick, Escape closes. */
function SearchSelect({id, value, onChange, options, placeholder = 'Search…', required = false}: {id: string; value: string; onChange: (v: string) => void; options: {value: string; label: string; hint?: string}[]; placeholder?: string; required?: boolean}) {
  const chosen = options.find(o => o.value === value), [text, setText] = useState(''), [open, setOpen] = useState(false), [at, setAt] = useState(0);
  const shown = useMemo(() => { const t = text.trim().toLowerCase(); return options.filter(o => !t || (o.label + ' ' + (o.hint || '') + ' ' + o.value).toLowerCase().includes(t)).slice(0, 80); }, [options, text]);
  const pick = (o: {value: string}) => { onChange(o.value); setText(''); setOpen(false); };
  return (
    <div className="fin-combo sf" onBlur={e => { if (!e.currentTarget.contains(e.relatedTarget as Node)) { setOpen(false); setText(''); } }}>
      <input id={id} role="combobox" aria-expanded={open} aria-controls={id + '-list'} aria-autocomplete="list" autoComplete="off" required={required && !value} placeholder={chosen ? chosen.label : placeholder}
        value={open ? text : chosen ? chosen.label : ''} onFocus={() => { setOpen(true); setAt(0); }} onChange={e => { setText(e.target.value); setOpen(true); setAt(0); }}
        onKeyDown={e => {
          if (e.key === 'ArrowDown') { e.preventDefault(); setOpen(true); setAt(a => Math.min(a + 1, shown.length - 1)); }
          else if (e.key === 'ArrowUp') { e.preventDefault(); setAt(a => Math.max(a - 1, 0)); }
          else if (e.key === 'Enter' && open && shown[at]) { e.preventDefault(); pick(shown[at]); }
          else if (e.key === 'Escape') { setOpen(false); setText(''); }
        }} />
      {value && <button type="button" className="fin-combo-clear" aria-label="Clear the choice" onClick={() => { onChange(''); setText(''); }}>×</button>}
      {open && <ul id={id + '-list'} role="listbox" className="fin-combo-list">
        {shown.length === 0 ? <li className="fin-combo-empty">No match. Try part of the course name.</li> : shown.map((o, i) => <li key={o.value} role="option" aria-selected={o.value === value} className={i === at ? 'on' : ''} onMouseDown={e => e.preventDefault()} onClick={() => pick(o)} onMouseEnter={() => setAt(i)}><span>{o.label}</span>{o.hint && <small>{o.hint}</small>}</li>)}
      </ul>}
    </div>
  );
}

function NewInvoice({onDone}: {onDone: () => void}) {
  const [courses, setCourses] = useState<any[]>([]), [msg, setMsg] = useState<{t: 'ok' | 'err'; m: string} | null>(null), [course, setCourse] = useState(''), [amount, setAmount] = useState(''), [busy, setBusy] = useState(false), [plans, setPlans] = useState<any[]>([]), [pp, setPp] = useState<Pay>(newPay), [email, setEmail] = useState(''), [agreed, setAgreed] = useState<any>(null), [gst, setGst] = useState('18'), [mode, setMode] = useState('inclusive');
  useEffect(() => { const q = new URLSearchParams(location.search); if (q.get('email')) setEmail(q.get('email')!); if (q.get('course')) setCourse(q.get('course')!); }, []);
  useEffect(() => { setAgreed(null); if (course && /^[^\s@]+@[^\s@]+$/.test(email)) call('/api/fees?op=agreed-fee&id=' + encodeURIComponent(course) + '&email=' + encodeURIComponent(email)).then(j => { setAgreed(j); if (j.agreed && !amount) setAmount(String(j.agreed)); }).catch(() => {}); }, [course, email]);   // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { setPp(p => ({...p, mode: p.mode === 'plan' ? 'one' : p.mode, planId: ''})); setPlans([]); if (course) call('/api/fees?op=choices&id=' + encodeURIComponent(course)).then(j => setPlans(j.plans || [])).catch(() => {}); }, [course]);
  useEffect(() => { call('/api/fees?op=schedule').then(j => setCourses(j.fees || [])).catch(() => {}); }, []);
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault(); setBusy(true); setMsg(null);
    try { const r = await call('/api/fees', {action: 'create-invoice', email, courseId: course, amount: Number(amount), gstPercent: Number(gst) || 0, taxMode: mode, ...payBody(pp)}); setMsg({t: 'ok', m: `Invoice ${r.invoiceNo} raised.`}); setAmount(''); setPp(newPay()); onDone(); }
    catch (err) { setMsg({t: 'err', m: (err as Error).message}); } finally { setBusy(false); }
  }
  return (
    <Card title="Raise an invoice" className="fin-card">
      <form onSubmit={submit} className="fin-form">
        <label>Learner's sign-in email<input name="email" type="email" required maxLength={160} autoComplete="off" value={email} onChange={e => setEmail(e.target.value)} /></label>
        <label>Course<SearchSelect id="inv-course" required value={course} placeholder="Type to search the courses" onChange={v => { setCourse(v); const c = courses.find(x => x.course_id === v); if (c) setAmount(String(c.amount)); }} options={courses.map(c => ({value: c.course_id, label: c.title, hint: 'fee ' + money(c.amount)}))} /></label>
        <label>Amount (₹)<input type="number" min={1} max={10000000} step={1} required value={amount} onChange={e => setAmount(e.target.value)} /></label>
        <label>GST rate (%)<input type="number" min={0} max={28} step={1} value={gst} onChange={e => setGst(e.target.value)} /></label>
        {Number(gst) > 0 && <label className="wide">The amount above<select value={mode} onChange={e => setMode(e.target.value)}><option value="inclusive">includes GST (this is what the learner pays)</option><option value="exclusive">is before GST (GST is added)</option></select></label>}
        {agreed?.agreed != null && <p className="dk-note" role="status">Fee agreed at admission: <b>{money(agreed.agreed)}</b>{agreed.confirmed ? '' : ' (not yet confirmed)'}.{Number(amount) && Number(amount) !== agreed.agreed ? ' The amount below is different.' : ''}</p>}
        {(() => { const fee = courses.find(x => x.course_id === course)?.amount, amt = Number(amount); return course && fee && amt && amt !== Number(fee) ? <p className="st-msg err" role="status">The course fee is {money(Number(fee))}, but this invoice is for {money(amt)}. To give a reduction, raise the invoice at the full fee and add a concession; it is then recorded and approved.</p> : null; })()}
        <PayIn pp={pp} setPp={setPp} plans={plans} total={Number(amount) > 0 ? totalWithGst(Number(amount), Number(gst) || 0, mode) : null} />
        {msg && <p className={'st-msg ' + msg.t} role={msg.t === 'err' ? 'alert' : 'status'}>{msg.m}</p>}
        <p><button type="submit" disabled={busy}>{busy ? 'Saving…' : 'Raise invoice'}</button></p>
      </form>
    </Card>
  );
}

export default function Invoices() {
  const [rows, setRows] = useState<any[] | null>(null), [err, setErr] = useState(''), [q, setQ] = useState(''), [status, setStatus] = useState(''), [open, setOpen] = useState(''), [adding, setAdding] = useState(false), [view, setView] = useState<'invoices' | 'dues' | 'cheques' | 'report' | 'bulk'>('invoices'), [next, setNext] = useState<string | null>(null), [more, setMore] = useState(false);
  const [counts, setCounts] = useState<any>(null), [kpi, setKpi] = useState<any>(null), [overdue, setOverdue] = useState<number | null>(null), [cheques, setCheques] = useState(0);
  useEffect(() => { const q = new URLSearchParams(location.search), s = q.get('status'); if (s) setStatus(s); if (q.get('raise')) setAdding(true); }, []);
  const load = useCallback(() => call('/api/desk?op=invoices' + (status ? '&status=' + status : '')).then(j => { setRows(j.invoices); setNext(j.next ?? null); setCounts(j.counts ?? null); setErr(''); }).catch(e => setErr(e.message)), [status]);
  const loadKpis = useCallback(() => {
    call('/api/desk?op=finance').then(setKpi).catch(() => {});
    call('/api/fees?op=dues&filter=overdue').then(j => setOverdue(j.overdue)).catch(() => {});
    call('/api/fees?op=clearances').then(j => setCheques(j.clearances.length)).catch(() => {});
  }, []);
  useEffect(() => { void loadKpis(); }, [loadKpis]);
  useEffect(() => { setRows(null); void load(); }, [load]);
  const changed = () => { void load(); void loadKpis(); };
  const loadMore = async () => { if (!next) return; setMore(true); try { const j = await call('/api/desk?op=invoices' + (status ? '&status=' + status : '') + '&before=' + encodeURIComponent(next)); setRows(r => [...(r || []), ...j.invoices]); setNext(j.next ?? null); } catch (e) { setErr((e as Error).message); } finally { setMore(false); } };
  const shown = useMemo(() => { const t = q.trim().toLowerCase(); return (rows || []).filter(r => !t || [r.name, r.email, r.course, r.invoice_no].some(v => String(v || '').toLowerCase().includes(t))); }, [rows, q]);
  const billed = shown.filter(r => r.status !== 'cancelled').reduce((a, r) => a + r.amount, 0), got = shown.reduce((a, r) => a + r.paid - r.refunded, 0), owed = shown.reduce((a, r) => a + r.balance, 0);
  const tabs: [typeof view, string, number?][] = [['invoices', 'Invoices'], ['dues', 'Payments due'], ['cheques', 'Cheques', cheques], ['report', 'Collections report'], ['bulk', 'Bill a batch']];
  const filters: [string, string][] = [['', 'All'], ['due', 'Due'], ['part', 'Part paid'], ['paid', 'Paid'], ['cancelled', 'Cancelled']];
  const emptyText: Record<string, string> = {'': 'No invoices have been raised yet. Use Raise an invoice, or Bill a batch to invoice a whole batch.', due: 'Nothing is waiting for payment.', part: 'No invoice is part paid right now.', paid: 'No invoice is fully paid yet.', cancelled: 'No invoice has been cancelled.'};
  return (
    <main id="main" className="ds-page fin-page">
      <PageHeader eyebrow="Finance" title="Invoices" subtitle="Every invoice, newest first, with what was received and what is still owed." actions={<div className="fin-actions"><button type="button" onClick={() => { setView('invoices'); setAdding(a => !a); }}>{adding ? 'Close the form' : 'Raise an invoice'}</button><Link prefetch={false} className="fin-btn ds-btn sec" href="/admin/collections" style={{background: 'var(--color-surface)', color: 'var(--ds-ink)', borderColor: 'var(--color-line-strong)'}}>Collections</Link></div>} />
      <div className="fin-kpis">
        <Stat label="Still to collect" value={money(kpi?.owed ?? 0)} hint={kpi ? `${kpi.owedCount} open invoice${kpi.owedCount === 1 ? '' : 's'}` : 'Loading…'} icon={Wallet} tone={kpi?.owed ? 'warn' : 'ok'} />
        <Stat label="Overdue instalments" value={money(overdue ?? 0)} hint={overdue ? 'Past their due date' : 'Nothing overdue'} icon={AlertTriangle} tone={overdue ? 'danger' : 'ok'} />
        <Stat label="Billed this month" value={money(kpi?.monthAmount ?? 0)} hint={kpi ? `${kpi.monthCount} invoice${kpi.monthCount === 1 ? '' : 's'} raised` : 'Loading…'} icon={ReceiptIndianRupee} tone="brand" />
        <Stat label="Collected this month" value={money(kpi ? kpi.receivedMonth - kpi.refundedMonth : 0)} hint={kpi ? `${money(kpi.receivedMonth)} received${kpi.refundedMonth ? `, ${money(kpi.refundedMonth)} refunded` : ''}` : 'Loading…'} icon={Wallet} tone="ok" />
      </div>
      <div className="fin-tabs" role="tablist" aria-label="Invoice views">{tabs.map(([v, l, c]) => <button key={v} type="button" role="tab" aria-selected={view === v} onClick={() => setView(v)}>{l}{c ? <span className="fin-count alert">{c}</span> : null}</button>)}</div>
      {err && <p className="st-msg err" role="alert">{err}</p>}
      {view === 'invoices' && <Waiting onChanged={changed} />}
      {view === 'dues' && <Dues />}
      {view === 'cheques' && <Cheques />}
      {view === 'report' && <Report />}
      {view === 'bulk' && <Bulk onDone={changed} />}
      {view === 'invoices' && adding && <NewInvoice onDone={changed} />}
      {view === 'invoices' && open && <Detail id={open} onChanged={changed} onClose={() => setOpen('')} />}
      {view === 'invoices' && <Card>
        <div className="fin-toolbar">
          <label className="sf grow"><span className="sr-only">Search invoices</span><input type="search" placeholder="Search by learner, email, course or invoice number" value={q} onChange={e => setQ(e.target.value)} maxLength={80} /></label>
          <div className="ds-seg" role="group" aria-label="Invoice status">{filters.map(([v, l]) => <button key={v} type="button" aria-pressed={status === v} onClick={() => setStatus(v)}>{l}{counts ? <span className="fin-count">{counts[v || 'all']}</span> : null}</button>)}</div>
        </div>
        {!rows ? <Skeleton kind="list" /> : shown.length ? <>
          <div className="dk-scroll"><table className="dk-table"><thead><tr><th>Invoice</th><th>Learner</th><th>Course</th><th>Date</th><th>Status</th><th className="num">Amount</th><th className="num">Received</th><th className="num">Balance</th><th className="act"><span className="sr-only">Actions</span></th></tr></thead>
            <tbody>{shown.map(r => <tr key={r.id}><td className="strong">{r.invoice_no}</td><td>{r.name}<small>{r.email}</small></td><td>{r.course}</td><td className="nowrap" style={{whiteSpace: 'nowrap'}}>{day(r.created)}</td><td><Chip tone={tone[label(r) === 'part paid' ? 'part' : r.status] || 'neutral'}>{label(r)}</Chip></td><td className="num">{money(r.amount)}</td><td className="num">{money(r.paid - r.refunded)}</td><td className="num"><b>{money(r.balance)}</b></td><td className="act"><button type="button" className="sec sm" onClick={() => { setOpen(r.id); window.scrollTo({top: 0, behavior: 'smooth'}); }}>Open</button></td></tr>)}</tbody></table></div>
          {next && <p><button type="button" className="sec" onClick={loadMore} disabled={more}>{more ? 'Loading…' : 'Load more invoices'}</button></p>}
          <p className="fin-total"><span><b>{shown.length}</b> {shown.length === 1 ? 'invoice' : 'invoices'}</span><span>Billed <b>{money(billed)}</b></span><span>Received <b>{money(got)}</b></span><span>Still to collect <b>{money(owed)}</b></span>{next && <span>(more invoices are available)</span>}</p></>
          : <div className="fin-empty"><b>{q ? 'No invoice matches your search' : 'Nothing to show here'}</b>{q ? 'Try a different name, email, course or invoice number.' : emptyText[status]}</div>}
      </Card>}
    </main>
  );
}
