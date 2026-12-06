'use client';
import Link from 'next/link';
import {useEffect, useState} from 'react';
import {FileText, Hourglass, ReceiptIndianRupee, UserPlus, Wallet} from 'lucide-react';
import {Card, Chip, Empty, PageHeader, Stat} from '@/app/ds';
import '../desk.css';
import '../finance-ui.css';
import {Skeleton} from '@tech-adivas-tass/platform-kit/ui/skeleton';

/* Finance home: what is still owed, invoices raised this month, fee changes waiting for a second person, approved learners not yet billed. */
const money = (n: number) => '₹' + Number(n || 0).toLocaleString('en-IN');
const day = (ms: number) => new Date(ms).toLocaleDateString('en-IN', {timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short', year: 'numeric'});

export default function Collections() {
  const [d, setD] = useState<any>(null), [err, setErr] = useState('');
  useEffect(() => { fetch('/api/desk?op=finance', {cache: 'no-store'}).then(async r => { const j = await r.json(); if (!r.ok) throw new Error(j.error || 'Could not load collections.'); setD(j); }).catch(e => setErr(e.message)); }, []);
  if (err) return <main id="main" className="ds-page fin-page"><PageHeader title="Collections" /><p role="alert">{err}</p></main>;
  if (!d) return <main id="main" className="ds-page fin-page"><PageHeader title="Collections" /><Skeleton /></main>;
  return (
    <main id="main" className="ds-page fin-page">
      <PageHeader eyebrow="Finance" title="Collections" subtitle="What is still owed, what was billed this month, fee changes waiting for approval and learners who still need an invoice." actions={<><Link prefetch={false} className="ds-btn" href="/admin/invoices">All invoices</Link><Link prefetch={false} className="ds-btn" href="/admin/fees">Fees</Link></>} />
      <div className="ds-grid cols-4 ds-mb" style={{gridTemplateColumns: 'repeat(auto-fit,minmax(200px,1fr))'}}>
        <Stat label="Outstanding" value={money(d.owed)} hint={d.owedCount + (d.owedCount === 1 ? ' invoice due' : ' invoices due')} icon={Wallet} tone={d.owed ? 'warn' : 'ok'} href="/admin/invoices?status=due" />
        <Stat label="Billed this month" value={money(d.monthAmount)} hint={d.monthCount + (d.monthCount === 1 ? ' invoice raised' : ' invoices raised')} icon={ReceiptIndianRupee} tone="brand" />
        <Stat label="Collected this month" value={money(d.receivedMonth - d.refundedMonth)} hint={money(d.receivedMonth) + ' received' + (d.refundedMonth ? ', ' + money(d.refundedMonth) + ' refunded' : '')} icon={Wallet} tone="ok" />
        <Stat label="Learners to bill" value={d.toBill.length} hint="approved, no invoice yet" icon={UserPlus} tone={d.toBill.length ? 'warn' : 'ok'} />
        <Stat label="Fee changes waiting" value={d.proposals.length} hint="need a second person to approve" icon={Hourglass} tone={d.proposals.length ? 'info' : 'neutral'} href="/admin/fees" />
      </div>

      <Card title="Learners to bill" className="ds-mb">
        {d.toBill.length ? <div className="dk-scroll"><table className="dk-table"><thead><tr><th>Learner</th><th>Course</th><th>Approved</th><th className="num">Current fee</th><th>Fee confirmed</th><th /></tr></thead>
          <tbody>{d.toBill.map((a: any) => <tr key={a.id}><td>{a.name}<br /><small>{a.email}</small></td><td>{a.course}</td><td>{a.decided_at ? day(a.decided_at) : '–'}</td><td className="num">{a.fee == null ? 'Not set' : money(a.fee)}</td><td>{a.fee_confirmed ? <Chip tone="ok">Yes</Chip> : <Chip tone="warn">Not yet</Chip>}</td><td><Link href={`/admin/invoices?raise=1&email=${encodeURIComponent(a.email || '')}&course=${encodeURIComponent(a.course_id)}`}>Raise invoice</Link></td></tr>)}</tbody></table></div>
          : <Empty icon={UserPlus} title="Everyone approved has an invoice" text="Approved applications without an invoice appear here." />}
      </Card>

      <div className="dk-two">
        <Card title="Outstanding by course">
          {d.byCourse.length ? <div className="dk-scroll"><table className="dk-table"><thead><tr><th>Course</th><th className="num">Invoices</th><th className="num">Owed</th></tr></thead>
            <tbody>{d.byCourse.map((r: any) => <tr key={r.course}><td>{r.course}</td><td className="num">{r.n}</td><td className="num">{money(r.owed)}</td></tr>)}</tbody></table></div>
            : <Empty icon={Wallet} title="Nothing outstanding" />}
        </Card>
        <Card title="Outstanding by learner">
          {d.byLearner.length ? <div className="dk-scroll"><table className="dk-table"><thead><tr><th>Learner</th><th className="num">Invoices</th><th className="num">Owed</th></tr></thead>
            <tbody>{d.byLearner.map((r: any) => <tr key={r.email}><td>{r.name}<br /><small>{r.email}</small></td><td className="num">{r.n}</td><td className="num">{money(r.owed)}</td></tr>)}</tbody></table></div>
            : <Empty icon={Wallet} title="Nothing outstanding" />}
        </Card>
      </div>

      <Card title="Fee changes waiting for approval">
        {d.proposals.length ? <ul className="dk-list">{d.proposals.map((p: any) => <li key={p.id}><b>{p.course} → {money(p.proposed_amount)}</b><small>Proposed by {p.by} on {day(p.created)}</small><Link prefetch={false} className="dk-call" href="/admin/fees">Review</Link></li>)}</ul>
          : <Empty icon={FileText} title="No fee changes waiting" />}
        <p className="dk-note">Outstanding is the unpaid balance of open invoices. Payments, part payments and refunds are recorded on each invoice (Finance and the super administrator only).</p>
      </Card>
    </main>
  );
}
