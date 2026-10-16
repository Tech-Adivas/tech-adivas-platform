'use client';
import {useEffect, useState} from 'react';
import {CircleDollarSign, Clock3, Search, TrendingUp, Wallet} from 'lucide-react';
import './fees.css';
import {Card, Chip, Empty, PageHeader, Stat} from '@/app/ds';

async function call(url: string, body?: unknown) {
  const r = await fetch(url, body ? {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(body)} : {cache: 'no-store'});
  const j = await r.json();
  if (!r.ok) throw new Error(j.error || 'Request failed');
  return j;
}

export default function FeesPage() {
  const [data, setData] = useState<any>(null);
  const [msg, setMsg] = useState<{t: 'ok' | 'err'; m: string} | null>(null);
  const [denied, setDenied] = useState(false);
  const [q, setQ] = useState(''), [open, setOpen] = useState('');
  const load = () => call('/api/fees?op=schedule').then(setData).catch(e => { if (/permission|Sign in/i.test(e.message)) setDenied(true); else setMsg({t: 'err', m: e.message}); });
  useEffect(() => { void load(); }, []);
  const run = async (fn: () => Promise<unknown>, ok: string) => { try { await fn(); setMsg({t: 'ok', m: ok}); await load(); } catch (e) { setMsg({t: 'err', m: (e as Error).message}); } };

  if (denied) return <main id="main" className="ds-page"><PageHeader title="Fees" /><p role="alert">You do not have access to fee management. Fees are restricted to authorised finance and administration staff.</p></main>;
  if (!data) return <main id="main" className="ds-page"><PageHeader title="Fees" /><p role="status">{msg?.m || 'Loading…'}</p></main>;
  const amounts: number[] = data.fees.map((f: any) => f.amount).filter((n: number) => n > 0);
  const avg = amounts.length ? Math.round(amounts.reduce((x, y) => x + y, 0) / amounts.length) : 0;
  const money = (n: number) => '₹' + n.toLocaleString('en-IN');
  const shown = data.fees.filter((f: any) => !q.trim() || f.title.toLowerCase().includes(q.trim().toLowerCase()));
  const current = (id: string) => data.fees.find((f: any) => f.course_id === id)?.amount;
  return (
    <main id="main" className="ds-page">
      <PageHeader eyebrow="Finance" title="Fee schedule" subtitle="Internal only. Every change is a proposal that a different authorised person approves, and every view is audited." />
      <div className="ds-grid cols-4 ds-mb">
        <Stat icon={Wallet} label="Courses with a fee" value={amounts.length} hint={`of ${data.fees.length}`} />
        <Stat icon={CircleDollarSign} tone="info" label="Average fee" value={money(avg)} />
        <Stat icon={TrendingUp} tone="ok" label="Highest" value={amounts.length ? money(Math.max(...amounts)) : '–'} />
        <Stat icon={Clock3} tone={data.proposals.length ? 'warn' : 'ok'} label="Waiting for approval" value={data.proposals.length} />
      </div>
      {msg && <p className={'st-msg ' + msg.t} role={msg.t === 'err' ? 'alert' : 'status'}>{msg.m}</p>}

      <Card title="Pending proposals" className="ds-mb">
        {!data.proposals.length ? <Empty icon={Clock3} title="Nothing waiting" text="Proposed fee changes appear here for a second person to approve." /> : <ul className="ds-list">
          {data.proposals.map((p: any) => { const was = current(p.course_id), d = was ? p.proposed_amount - was : 0; return <li key={p.id}>
            <div><strong>{p.title}</strong><br /><small>{was ? money(was) + ' → ' : ''}{money(p.proposed_amount)} {was ? <Chip tone={d > 0 ? 'warn' : 'ok'}>{d > 0 ? '+' : ''}{money(d)}</Chip> : null}</small><br /><small>{p.reason}</small></div>
            {p.proposed_by === data.me ? <div><small>Your proposal. Another authorised person decides it.</small><br /><button className="ds-btn" onClick={() => { if (confirm(`Withdraw your proposal for ${p.title}?`)) void run(() => call('/api/fees', {action: 'withdraw', proposalId: p.id}), 'Proposal withdrawn.'); }}>Withdraw</button></div>
            : <div className="ds-actions"><button className="ds-btn primary" onClick={() => run(() => call('/api/fees', {action: 'decide', proposalId: p.id, approve: true}), 'Fee approved and applied.')}>Approve</button>{' '}
              <button className="ds-btn" onClick={() => run(() => call('/api/fees', {action: 'decide', proposalId: p.id, approve: false}), 'Proposal rejected.')}>Reject</button></div>}</li>; })}</ul>}
      </Card>

      <Card title="Current approved fees" action={<span className="fee-count" role="status">{shown.length} of {data.fees.length} courses</span>}>
        <label className="fee-search"><Search size={16} aria-hidden="true" /><span className="sr-only">Search courses</span><input type="search" value={q} onChange={e => setQ(e.target.value)} placeholder="Search a course" /></label>
        {shown.length ? <ul className="fee-list">{shown.map((f: any) => <li key={f.course_id}>
          <div className="fee-row"><span className="fee-name">{f.title}</span><strong className="fee-amt">{f.amount ? money(f.amount) : '—'}</strong>
            <button type="button" className="ds-btn" aria-expanded={open === f.course_id} onClick={() => setOpen(open === f.course_id ? '' : f.course_id)}>{open === f.course_id ? 'Close' : 'Propose change'}</button></div>
          {open === f.course_id && <form className="fee-form" onSubmit={e => { e.preventDefault(); const x = new FormData(e.currentTarget); void run(() => call('/api/fees', {action: 'propose', courseId: f.course_id, amount: Number(x.get('amount')), reason: x.get('reason')}), 'Proposal submitted for approval.').then(() => setOpen('')); }}>
            <label>New fee (₹)<input name="amount" type="number" min={0} max={1000000} step={1} required inputMode="numeric" /></label>
            <label>Reason<input name="reason" required minLength={10} maxLength={500} placeholder="At least 10 characters" /></label>
            <button className="ds-btn primary">Submit for approval</button></form>}
        </li>)}</ul> : <Empty icon={Search} title="No course matches" text="Try a different search." />}
      </Card>
    </main>
  );
}
