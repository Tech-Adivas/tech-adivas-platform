'use client';
import {useEffect, useMemo, useState} from 'react';
import {ArrowDown, ArrowUp, ArrowUpDown, CircleDollarSign, Clock3, Search, TrendingUp, Wallet} from 'lucide-react';
import {courses as catalogue, levelLabel, subjectLabel, subjects} from '@/lib/taxonomy';
import './fees.css';
import {Card, Chip, Empty, PageHeader, Stat} from '@/app/ds';
import '../finance-ui.css';
import {Skeleton} from '@tech-adivas-tass/platform-kit/ui/skeleton';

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
  const [q, setQ] = useState(''), [open, setOpen] = useState(''), [subject, setSubject] = useState(''), [sort, setSort] = useState<{k: 'title' | 'subject' | 'amount' | 'updated'; up: boolean}>({k: 'title', up: true});
  const load = () => call('/api/fees?op=schedule').then(setData).catch(e => { if (/permission|Sign in/i.test(e.message)) setDenied(true); else setMsg({t: 'err', m: e.message}); });
  useEffect(() => { void load(); }, []);
  const run = async (fn: () => Promise<unknown>, ok: string) => { try { await fn(); setMsg({t: 'ok', m: ok}); await load(); } catch (e) { setMsg({t: 'err', m: (e as Error).message}); } };

  if (denied) return <main id="main" className="ds-page fin-page"><PageHeader title="Fees" /><p role="alert">You do not have access to fee management. Fees are restricted to Finance and the Super administrator.</p></main>;
  if (!data) return <main id="main" className="ds-page fin-page"><PageHeader title="Fees" />{msg?.m ? <p role="status">{msg?.m}</p> : <Skeleton />}</main>;
  const amounts: number[] = data.fees.map((f: any) => f.amount).filter((n: number) => n > 0);
  const avg = amounts.length ? Math.round(amounts.reduce((x, y) => x + y, 0) / amounts.length) : 0;
  const money = (n: number) => '₹' + n.toLocaleString('en-IN');
  const current = (id: string) => data.fees.find((f: any) => f.course_id === id)?.amount;
  const pending = new Set(data.proposals.map((p: any) => p.course_id));
  const term = q.trim().toLowerCase();
  const shown = rows(data.fees).filter(r => (!subject || r.subjectId === subject) && (!term || (r.title + ' ' + r.course_id + ' ' + r.subject).toLowerCase().includes(term)))
    .sort((a, b) => { const x = a[sort.k] ?? '', y = b[sort.k] ?? ''; const c = typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y)); return sort.up ? c : -c; });
  const subjectsUsed = subjects.filter(s => rows(data.fees).some(r => r.subjectId === s.id));
  const head = (k: typeof sort.k, label: string, num = false) => { const on = sort.k === k; const Icon = on ? (sort.up ? ArrowUp : ArrowDown) : ArrowUpDown;
    return <th scope="col" className={num ? 'num' : ''} aria-sort={on ? (sort.up ? 'ascending' : 'descending') : 'none'}><button type="button" className="fee-sort" onClick={() => setSort({k, up: on ? !sort.up : k !== 'amount' && k !== 'updated'})}>{label}<Icon size={13} aria-hidden="true" /></button></th>; };
  return (
    <main id="main" className="ds-page fin-page">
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
            : !data.canApprove ? <div><small>Waiting for another authorised person to approve or reject this change.</small></div>
            : <div className="ds-actions"><button className="ds-btn primary" onClick={() => run(() => call('/api/fees', {action: 'decide', proposalId: p.id, approve: true}), 'Fee approved and applied.')}>Approve</button>{' '}
              <button className="ds-btn" onClick={() => run(() => call('/api/fees', {action: 'decide', proposalId: p.id, approve: false}), 'Proposal rejected.')}>Reject</button></div>}</li>; })}</ul>}
      </Card>

      <Card title="Current approved fees" action={<span className="fee-count" role="status">{shown.length} of {data.fees.length} courses</span>}>
        <div className="fee-tools">
          <label className="fee-search sf"><Search size={16} aria-hidden="true" /><span className="sr-only">Search courses</span><input type="search" value={q} onChange={e => setQ(e.target.value)} placeholder="Search by course name or code" /></label>
          <label className="fee-filter"><span className="sr-only">Subject</span><select value={subject} onChange={e => setSubject(e.target.value)}><option value="">All subjects</option>{subjectsUsed.map(s => <option key={s.id} value={s.id}>{s.label}</option>)}</select></label>
          {(q || subject) && <button type="button" className="ds-btn" onClick={() => { setQ(''); setSubject(''); }}>Clear</button>}
        </div>
        {shown.length ? <div className="fee-table-wrap"><table className="fee-table">
          <thead><tr>{head('title', 'Course')}{head('subject', 'Subject')}<th scope="col">Level</th>{head('amount', 'Fee', true)}{head('updated', 'Last updated')}<th scope="col"><span className="sr-only">Action</span></th></tr></thead>
          <tbody>{shown.map(f => <FeeRow key={f.course_id} f={f} pending={pending.has(f.course_id)} open={open === f.course_id} toggle={() => setOpen(open === f.course_id ? '' : f.course_id)} money={money}
            submit={(amount, reason) => void run(() => call('/api/fees', {action: 'propose', courseId: f.course_id, amount, reason}), 'Proposal submitted for approval.').then(() => setOpen(''))} />)}</tbody>
        </table></div> : <Empty icon={Search} title="No course matches" text="Try a different name, code or subject." action={<button type="button" className="ds-btn" onClick={() => { setQ(''); setSubject(''); }}>Clear filters</button>} />}
      </Card>
    </main>
  );
}

type FeeRowData = {course_id: string; title: string; amount: number; updated: number; subject: string; subjectId: string; level: string};
const byId = new Map(catalogue.map(c => [c.id, c]));
function rows(fees: any[]): FeeRowData[] {
  return fees.map(f => { const c = byId.get(f.course_id); return {...f, subjectId: c?.subject ?? '', subject: c ? subjectLabel(c.subject) : '', level: c ? levelLabel(c.level) : ''}; });
}
const day = (t: number) => t ? new Date(Number(t)).toLocaleDateString('en-IN', {day: 'numeric', month: 'short', year: 'numeric'}) : '—';

function FeeRow({f, pending, open, toggle, money, submit}: {f: FeeRowData; pending: boolean; open: boolean; toggle: () => void; money: (n: number) => string; submit: (amount: number, reason: string) => void}) {
  return <>
    <tr className={open ? 'is-open' : ''}>
      <th scope="row"><span className="fee-name">{f.title}</span>{pending && <Chip tone="warn">Change pending</Chip>}</th>
      <td>{f.subject || '—'}</td><td>{f.level || '—'}</td>
      <td className="num"><strong className="fee-amt">{f.amount ? money(f.amount) : '—'}</strong></td>
      <td className="fee-date">{day(f.updated)}</td>
      <td className="fee-act"><button type="button" className="ds-btn" aria-expanded={open} onClick={toggle} disabled={pending} title={pending ? 'A proposal for this course is already waiting for approval' : undefined}>{open ? 'Close' : 'Propose change'}</button></td>
    </tr>
    {open && <tr className="fee-form-row"><td colSpan={6}><form className="fee-form" onSubmit={e => { e.preventDefault(); const x = new FormData(e.currentTarget); submit(Number(x.get('amount')), String(x.get('reason'))); }}>
      <label>New fee (₹)<input name="amount" type="number" min={0} max={1000000} step={1} required inputMode="numeric" defaultValue={f.amount || undefined} /></label>
      <label>Reason<input name="reason" required minLength={10} maxLength={500} placeholder="At least 10 characters" /></label>
      <button className="ds-btn primary">Submit for approval</button></form></td></tr>}
  </>;
}
