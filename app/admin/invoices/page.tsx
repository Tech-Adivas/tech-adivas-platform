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
    <h3 style={{marginTop: 16}}>Payment schedule</h3>
    <div className="dk-scroll"><table className="dk-table"><thead><tr><th>#</th><th>Due</th><th className="num">Amount</th><th className="num">Paid</th><th className="num">Balance</th><th>Status</th></tr></thead>
      <tbody>{d.instalments.map((x: any) => <tr key={x.seq}><td>{x.seq}</td><td>{day(x.due_on)}</td><td className="num">{money(x.amount)}</td><td className="num">{money(x.paid)}</td><td className="num">{money(x.balance)}</td><td><Chip tone={dueTone(x, today)}>{x.balance === 0 ? 'paid' : x.due_on < today ? 'overdue' : x.paid > 0 ? 'part paid' : 'upcoming'}</Chip></td></tr>)}
        {!d.instalments.length && <tr><td colSpan={6}>No schedule.</td></tr>}</tbody></table></div>
    {d.status === 'due' && !edit && <p><button type="button" className="sec" onClick={start}>Change the schedule</button></p>}
    {edit && <form onSubmit={save} style={{display: 'grid', gap: 8, maxWidth: 520}}>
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
    <h3 style={{marginTop: 16}}>Concessions</h3>
    <p className="dk-note">Fee {money(d.list_amount)}{d.list_amount !== d.amount ? ` · after concessions ${money(d.amount)}` : ''}. Up to {money(limit)} is applied at once; more needs a different approver.</p>
    {d.concessions.length ? <div className="dk-scroll"><table className="dk-table"><thead><tr><th>Date</th><th>Asked by</th><th>Reason</th><th className="num">Amount</th><th>Status</th><th /></tr></thead>
      <tbody>{d.concessions.map((c: any) => <tr key={c.id}><td>{day(c.created)}</td><td>{c.requested_by}</td><td>{c.reason}</td><td className="num">{money(c.amount)}</td><td><Chip tone={c.status === 'applied' ? 'ok' : c.status === 'pending' ? 'warn' : 'neutral'}>{c.status}</Chip>{c.decided_by ? <small> by {c.decided_by}</small> : null}</td>
        <td>{c.status === 'pending' && c.requested_by_id !== me && <><button type="button" disabled={busy} onClick={() => decide(c.id, true)}>Approve</button> <button type="button" className="sec" disabled={busy} onClick={() => decide(c.id, false)}>Reject</button></>}</td></tr>)}</tbody></table></div> : <p className="dk-note">No concessions.</p>}
    {d.status === 'due' && <form onSubmit={request} style={{display: 'grid', gap: 8, maxWidth: 520, marginTop: 8}}>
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
    {!d && !err ? <p role="status">Loading…</p> : d && (d.rows.length ? <><div className="dk-scroll"><table className="dk-table"><thead><tr><th>Learner</th><th>Course</th><th>#</th><th>Due</th><th className="num">Still to pay</th><th>Late</th></tr></thead>
      <tbody>{d.rows.map((r: any) => <tr key={r.invoice_id + r.seq}><td>{r.learner}<br /><small>{r.learner_email}</small></td><td>{r.course}</td><td>{r.seq}</td><td>{day(r.due_on)}</td><td className="num">{money(r.balance)}</td><td>{r.days_overdue ? <Chip tone="danger">{r.days_overdue} days</Chip> : '—'}</td></tr>)}</tbody></table></div>
      <p className="dk-note">{d.rows.length} instalments · still to collect {money(d.total)} · of which overdue {money(d.overdue)}. Learners are reminded automatically before and after the due date.</p></> : <Empty title="Nothing to collect" text="No instalments match this view." />)}
  </Card>);
}

/** Concessions and refunds above ₹5,000 waiting for a decision, for the Finance approvers (a person never decides their own request). */
function Waiting({onChanged}: {onChanged: () => void}) {
  const [c, setC] = useState<any[]>([]), [r, setR] = useState<any[]>([]), [msg, setMsg] = useState(''), [busy, setBusy] = useState(false), [me, setMe] = useState('');
  const load = useCallback(() => { call('/api/fees?op=concessions').then(j => setC(j.concessions || [])).catch(() => setC([])); call('/api/fees?op=refunds').then(j => setR(j.refunds || [])).catch(() => setR([])); }, []);
  useEffect(() => { load(); }, [load]);
  async function decide(action: string, key: string, id: string, approve: boolean) { setBusy(true); setMsg(''); try { await call('/api/fees', {action, [key]: id, approve}); load(); onChanged(); } catch (e) { setMsg((e as Error).message); } finally { setBusy(false); } }
  if (!c.length && !r.length) return null;
  const rows = [...c.map(x => ({...x, what: 'Concession', action: 'decide-concession', key: 'concessionId', text: x.reason})), ...r.map(x => ({...x, what: 'Refund', action: 'decide-refund', key: 'requestId', text: x.note}))];
  return (<Card title="Waiting for your approval">
    {msg && <p className="st-msg err" role="alert">{msg}</p>}
    <div className="dk-scroll"><table className="dk-table"><thead><tr><th>Type</th><th>Learner</th><th>Course</th><th>Asked by</th><th>Reason</th><th className="num">Amount</th><th /></tr></thead>
      <tbody>{rows.map(x => <tr key={x.what + x.id}><td><Chip tone="warn">{x.what}</Chip></td><td>{x.learner}</td><td>{x.course}</td><td>{x.requested_by}</td><td>{x.text}</td><td className="num">{money(x.amount)}</td>
        <td><button type="button" disabled={busy} onClick={() => decide(x.action, x.key, x.id, true)}>Approve</button> <button type="button" className="sec" disabled={busy} onClick={() => decide(x.action, x.key, x.id, false)}>Reject</button></td></tr>)}</tbody></table></div>
    <p className="dk-note">You cannot decide a request you made yourself. The system refuses it.</p>
  </Card>);
}

/** Correct the amount of an invoice nobody has paid yet. */
function Correct({d, onChanged}: {d: any; onChanged: () => void}) {
  const [open, setOpen] = useState(false), [msg, setMsg] = useState<{t: 'ok' | 'err'; m: string} | null>(null), [busy, setBusy] = useState(false);
  if (d.status !== 'due' || d.paid > 0 || d.refunded > 0 || d.concessions.some((c: any) => c.status !== 'rejected')) return null;
  async function save(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault(); const f = new FormData(e.currentTarget); setBusy(true); setMsg(null);
    try { await call('/api/fees', {action: 'revise-invoice', invoiceId: d.id, amount: Number(f.get('amount')), reason: f.get('reason')}); setOpen(false); onChanged(); } catch (err) { setMsg({t: 'err', m: (err as Error).message}); } finally { setBusy(false); }
  }
  return !open ? <p><button type="button" className="sec" onClick={() => setOpen(true)}>Correct the amount</button></p> : (
    <form onSubmit={save} style={{display: 'grid', gap: 8, maxWidth: 520}}>
      <label>Correct amount (₹){d.gst_percent > 0 ? ` ${d.tax_mode === 'exclusive' ? 'before' : 'including'} ${d.gst_percent}% GST` : ''}<input name="amount" type="number" min={1} step={1} required defaultValue={d.tax_mode === 'exclusive' ? d.base_amount : d.amount} /></label>
      <label>Reason (at least 10 characters)<input name="reason" required minLength={10} maxLength={300} /></label>
      {msg && <p className={'st-msg ' + msg.t} role="alert">{msg.m}</p>}
      <p><button type="submit" disabled={busy}>{busy ? 'Saving…' : 'Save the new amount'}</button> <button type="button" className="sec" onClick={() => setOpen(false)}>Cancel</button></p>
    </form>);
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
  if (!d) return <Card><p role="status">{msg?.m || 'Loading…'}</p></Card>;
  const canPay = d.status === 'due', canRefund = d.net > 0, canVoid = d.status === 'due' && d.net === 0;
  return (
    <Card title={`${d.learner} · ${d.title}`} action={<button type="button" className="sec" onClick={onClose}>Close</button>}>
      <p className="dk-note"><b>{d.invoice_no}</b> · {d.learner_email} · raised {day(d.created)} · <Chip tone={tone[label(d) === 'part paid' ? 'part' : d.status] || 'neutral'}>{label(d)}</Chip>{d.void_reason ? ` · ${d.void_reason}` : ''}</p>
      <p><b>Invoice {money(d.amount)}</b>{d.gst_percent > 0 ? <> (taxable {money(d.base_amount)} + GST {d.gst_percent}% {money(d.gst_amount)})</> : null} · received {money(d.paid)} · refunded {money(d.refunded)} · <b>still to collect {money(d.balance)}</b></p>
      {d.payments.length ? <div className="dk-scroll"><table className="dk-table"><thead><tr><th>Date</th><th>Receipt</th><th>Type</th><th>Method</th><th>Reference</th><th>By</th><th className="num">Amount</th></tr></thead>
        <tbody>{d.payments.map((p: any) => <tr key={p.id}><td>{day(p.received_on)}</td><td>{p.receipt_no}</td><td>{p.kind === 'refund' ? <Chip tone="danger">Refund</Chip> : <Chip tone="ok">Payment</Chip>}</td><td>{methods.find(m => m[0] === p.method)?.[1] || p.method}</td><td>{p.reference || '–'}{p.note ? <><br /><small>{p.note}</small></> : null}</td><td>{p.recorded_by}</td><td className="num">{p.kind === 'refund' ? '−' : ''}{money(p.amount)}</td></tr>)}</tbody></table></div>
        : <p className="dk-note">No money recorded yet.</p>}
      <Correct d={d} onChanged={() => { void load(); onChanged(); }} />
      <Schedule d={d} onChanged={() => { void load(); onChanged(); }} />
      <Concessions d={d} me={d.me} onChanged={() => { void load(); onChanged(); }} />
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
  const [courses, setCourses] = useState<any[]>([]), [msg, setMsg] = useState<{t: 'ok' | 'err'; m: string} | null>(null), [course, setCourse] = useState(''), [amount, setAmount] = useState(''), [busy, setBusy] = useState(false), [plans, setPlans] = useState<any[]>([]), [plan, setPlan] = useState(''), [email, setEmail] = useState(''), [agreed, setAgreed] = useState<any>(null), [gst, setGst] = useState('18'), [mode, setMode] = useState('inclusive');
  useEffect(() => { const q = new URLSearchParams(location.search); if (q.get('email')) setEmail(q.get('email')!); if (q.get('course')) setCourse(q.get('course')!); }, []);
  useEffect(() => { setAgreed(null); if (course && /^[^\s@]+@[^\s@]+$/.test(email)) call('/api/fees?op=agreed-fee&id=' + encodeURIComponent(course) + '&email=' + encodeURIComponent(email)).then(j => { setAgreed(j); if (j.agreed && !amount) setAmount(String(j.agreed)); }).catch(() => {}); }, [course, email]);   // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { setPlan(''); setPlans([]); if (course) call('/api/fees?op=choices&id=' + encodeURIComponent(course)).then(j => setPlans(j.plans || [])).catch(() => {}); }, [course]);
  useEffect(() => { call('/api/fees?op=schedule').then(j => setCourses(j.fees || [])).catch(() => {}); }, []);
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault(); const f = new FormData(e.currentTarget); setBusy(true); setMsg(null);
    try { await call('/api/fees', {action: 'create-invoice', email, courseId: course, amount: Number(amount), planId: plan || undefined, gstPercent: Number(gst) || 0, taxMode: mode, startOn: f.get('start') || undefined}); setMsg({t: 'ok', m: 'Invoice raised.'}); (e.target as HTMLFormElement).reset(); setAmount(''); onDone(); }
    catch (err) { setMsg({t: 'err', m: (err as Error).message}); } finally { setBusy(false); }
  }
  return (
    <Card title="Raise an invoice">
      <form onSubmit={submit} style={{display: 'grid', gap: 10, maxWidth: 520}}>
        <label>Learner's sign-in email<input name="email" type="email" required maxLength={160} autoComplete="off" value={email} onChange={e => setEmail(e.target.value)} /></label>
        <label>Course<select value={course} required onChange={e => { setCourse(e.target.value); const c = courses.find(x => x.course_id === e.target.value); if (c) setAmount(String(c.amount)); }}><option value="">Choose a course</option>{courses.map(c => <option key={c.course_id} value={c.course_id}>{c.title} (fee {money(c.amount)})</option>)}</select></label>
        <label>Amount (₹)<input type="number" min={1} max={10000000} step={1} required value={amount} onChange={e => setAmount(e.target.value)} /></label>
        {agreed?.agreed != null && <p className="dk-note" role="status">Fee agreed at admission: <b>{money(agreed.agreed)}</b>{agreed.confirmed ? '' : ' (not yet confirmed)'}.{Number(amount) && Number(amount) !== agreed.agreed ? ' The amount below is different.' : ''}</p>}
        <label>GST rate (%)<input type="number" min={0} max={28} step={1} value={gst} onChange={e => setGst(e.target.value)} /></label>
        {Number(gst) > 0 && <label>The amount above<select value={mode} onChange={e => setMode(e.target.value)}><option value="inclusive">includes GST (this is what the learner pays)</option><option value="exclusive">is before GST (GST is added)</option></select></label>}
        {(() => { const fee = courses.find(x => x.course_id === course)?.amount, amt = Number(amount); return course && fee && amt && amt !== Number(fee) ? <p className="st-msg err" role="status">The course fee is {money(Number(fee))}, but this invoice is for {money(amt)}. To give a reduction, raise the invoice at the full fee and add a concession; it is then recorded and approved.</p> : null; })()}
        <label>Pay in<select value={plan} onChange={e => setPlan(e.target.value)}><option value="">One payment</option>{plans.map((p: any) => <option key={p.id} value={p.id}>{p.name}: {p.instalments} instalments{p.down_payment_percent ? `, ${p.down_payment_percent}% down` : ''}, every {p.interval_days} days</option>)}</select></label>
        {course && plans.length === 0 && <p className="dk-note">No approved instalment plan applies to this course yet. Create one under <Link href="/admin/commercial">Commercial terms</Link>; a second person must approve it before it appears here.</p>}
        <label>{plan ? 'First payment due' : 'Payment due'}<input name="start" type="date" defaultValue={todayIst()} required /></label>
        {msg && <p className={'st-msg ' + msg.t} role={msg.t === 'err' ? 'alert' : 'status'}>{msg.m}</p>}
        <p><button type="submit" disabled={busy}>{busy ? 'Saving…' : 'Raise invoice'}</button></p>
      </form>
    </Card>
  );
}

export default function Invoices() {
  const [rows, setRows] = useState<any[] | null>(null), [err, setErr] = useState(''), [q, setQ] = useState(''), [status, setStatus] = useState(''), [open, setOpen] = useState(''), [adding, setAdding] = useState(false), [view, setView] = useState<'invoices' | 'dues'>('invoices'), [next, setNext] = useState<string | null>(null), [more, setMore] = useState(false);
  useEffect(() => { const q = new URLSearchParams(location.search), s = q.get('status'); if (s) setStatus(s); if (q.get('raise')) setAdding(true); }, []);
  const load = useCallback(() => call('/api/desk?op=invoices' + (status ? '&status=' + status : '')).then(j => { setRows(j.invoices); setNext(j.next ?? null); setErr(''); }).catch(e => setErr(e.message)), [status]);
  useEffect(() => { setRows(null); void load(); }, [load]);
  const loadMore = async () => { if (!next) return; setMore(true); try { const j = await call('/api/desk?op=invoices' + (status ? '&status=' + status : '') + '&before=' + encodeURIComponent(next)); setRows(r => [...(r || []), ...j.invoices]); setNext(j.next ?? null); } catch (e) { setErr((e as Error).message); } finally { setMore(false); } };
  const shown = useMemo(() => { const t = q.trim().toLowerCase(); return (rows || []).filter(r => !t || [r.name, r.email, r.course].some(v => String(v || '').toLowerCase().includes(t))); }, [rows, q]);
  const billed = shown.filter(r => r.status !== 'cancelled').reduce((a, r) => a + r.amount, 0), got = shown.reduce((a, r) => a + r.paid - r.refunded, 0), owed = shown.reduce((a, r) => a + r.balance, 0);
  return (
    <main id="main" className="ds-page">
      <PageHeader eyebrow="Finance" title="Invoices" subtitle="Every invoice, newest first, with what was received and what is still owed." actions={<><button type="button" className="ds-btn" onClick={() => setAdding(a => !a)}>{adding ? 'Close' : 'Raise an invoice'}</button><Link prefetch={false} className="ds-btn" href="/admin/collections">Collections</Link></>} />
      <div className="ds-seg" role="group" aria-label="View"><button type="button" aria-pressed={view === 'invoices'} onClick={() => setView('invoices')}>Invoices</button><button type="button" aria-pressed={view === 'dues'} onClick={() => setView('dues')}>Payments due</button></div>
      {err && <p role="alert">{err}</p>}
      {view === 'dues' && <Dues />}
      <Waiting onChanged={() => { void load(); }} />
      {adding && <NewInvoice onDone={() => { void load(); }} />}
      {open && <Detail id={open} onChanged={() => { void load(); }} onClose={() => setOpen('')} />}
      {view === 'invoices' && <Card>
        <div className="dk-filters">
          <label className="sf"><span className="sr-only">Search invoices</span><input type="search" placeholder="Search learner, email or course" value={q} onChange={e => setQ(e.target.value)} maxLength={80} /></label>
          <div className="ds-seg" role="group" aria-label="Invoice status">{[['', 'All'], ['due', 'Due'], ['part', 'Part paid'], ['paid', 'Paid'], ['cancelled', 'Cancelled']].map(([v, l]) => <button key={v} type="button" aria-pressed={status === v} onClick={() => setStatus(v)}>{l}</button>)}</div>
        </div>
        {!rows ? <p role="status">Loading…</p> : shown.length ? <>
          <div className="dk-scroll"><table className="dk-table"><thead><tr><th>Date</th><th>Learner</th><th>Course</th><th>Status</th><th className="num">Amount</th><th className="num">Received</th><th className="num">Balance</th><th /></tr></thead>
            <tbody>{shown.map(r => <tr key={r.id}><td>{day(r.created)}</td><td>{r.name}<br /><small>{r.invoice_no} · {r.email}</small></td><td>{r.course}</td><td><Chip tone={tone[label(r) === 'part paid' ? 'part' : r.status] || 'neutral'}>{label(r)}</Chip></td><td className="num">{money(r.amount)}</td><td className="num">{money(r.paid - r.refunded)}</td><td className="num">{money(r.balance)}</td><td><button type="button" className="sec" onClick={() => { setOpen(r.id); window.scrollTo({top: 0, behavior: 'smooth'}); }}>Open</button></td></tr>)}</tbody></table></div>
          {next && <p><button type="button" className="sec" onClick={loadMore} disabled={more}>{more ? 'Loading…' : 'Load more invoices'}</button></p>}
          <p className="dk-note">{shown.length} {shown.length === 1 ? 'invoice' : 'invoices'} · billed {money(billed)} · received (net of refunds) {money(got)} · still to collect {money(owed)}{next ? ' (loaded so far; more invoices are available)' : ''}</p></>
          : <Empty title="No invoices match" text="Change the search or the status filter." />}
      </Card>}
    </main>
  );
}
