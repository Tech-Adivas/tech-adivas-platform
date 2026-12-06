'use client';
import Link from 'next/link';
import {useEffect, useState} from 'react';
import {AlarmClock, Armchair, Flame, PhoneCall, Target} from 'lucide-react';
import {Card, Chip, Empty, PageHeader, Stat, type Tone} from '@/app/ds';
import '../desk.css';
import {Skeleton} from '@tech-adivas-tass/platform-kit/ui/skeleton';

/* Counsellor home: today's calls, new leads against their reply target, the pipeline, seats left, applications and lead sources. */
const label: Record<string, string> = {new: 'New', contacted: 'Contacted', qualified: 'Qualified', demo_scheduled: 'Demo scheduled', demo_attended: 'Demo attended', admission_offered: 'Admission offered', enrolled: 'Enrolled', lost: 'Lost'};
const appTone: Record<string, Tone> = {submitted: 'info', approved: 'ok', rejected: 'danger', withdrawn: 'neutral'};
const day = (ms: number) => new Date(ms).toLocaleDateString('en-IN', {timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short'});
const left = (ms: number) => { const h = Math.round(Math.abs(ms) / 3600_000); return h < 1 ? 'under an hour' : h < 48 ? h + (h === 1 ? ' hour' : ' hours') : Math.round(h / 24) + ' days'; };
const tel = (p: string) => 'tel:' + String(p || '').replace(/[^\d+]/g, '');

export default function MyDay() {
  const [d, setD] = useState<any>(null), [err, setErr] = useState('');
  useEffect(() => { fetch('/api/desk?op=counsellor', {cache: 'no-store'}).then(async r => { const j = await r.json(); if (!r.ok) throw new Error(j.error || 'Could not load your day.'); setD(j); }).catch(e => setErr(e.message)); }, []);
  if (err) return <main id="main" className="ds-page"><PageHeader title="My day" /><p role="alert">{err}</p></main>;
  if (!d) return <main id="main" className="ds-page"><PageHeader title="My day" /><Skeleton /></main>;
  const now = Date.now(), urgent = d.fresh.filter((l: any) => l.late || l.soon).length, max = Math.max(1, ...d.pipeline.map((p: any) => p.count));
  return (
    <main id="main" className="ds-page">
      <PageHeader eyebrow="Admissions" title="My day" subtitle={d.scope === 'team' ? 'The whole admissions team: calls due, new leads, the pipeline and seats.' : 'Your calls for today, new leads waiting for a reply, your pipeline and seats you can offer.'} actions={<Link prefetch={false} className="ds-btn" href="/admin/leads">Open all leads</Link>} />
      <div className="ds-grid cols-4 ds-mb">
        <Stat label="Follow-ups due" value={d.due.length} hint={d.due.filter((l: any) => l.overdue).length + ' overdue'} icon={PhoneCall} tone={d.due.length ? 'warn' : 'ok'} />
        <Stat label="New leads to contact" value={d.fresh.length} hint={urgent ? urgent + ' near or past the reply target' : 'all within the reply target'} icon={Flame} tone={urgent ? 'danger' : 'neutral'} />
        <Stat label="Open leads" value={d.open} hint={d.total + ' in total'} icon={Target} />
        <Stat label="Conversion" value={d.conversion == null ? '–' : d.conversion + '%'} hint="enrolled out of decided leads" icon={AlarmClock} tone="brand" />
      </div>

      <div className="dk-two">
        <Card title="Calls due today">
          {d.due.length ? <ul className="dk-list">{d.due.map((l: any) => <li key={l.id}><b>{l.name} {l.overdue && <Chip tone="danger">Overdue · {day(l.next_follow_up)}</Chip>}</b><small>{label[l.status] || l.status}{l.course ? ' · ' + l.course : ''}</small><a className="dk-call" href={tel(l.phone)}>Call</a></li>)}</ul>
            : <Empty icon={PhoneCall} title="No follow-ups due" text="Set a follow-up date on a lead and it shows here on that day." />}
        </Card>
        <Card title="New leads waiting for a reply">
          {d.fresh.length ? <ul className="dk-list">{d.fresh.map((l: any) => <li key={l.id}><b>{l.name} <Chip tone={l.priority === 'hot' ? 'danger' : l.priority === 'warm' ? 'warn' : 'neutral'}>{l.priority || 'normal'}</Chip></b>
              <small>{l.late ? 'Reply target passed ' + left(now - l.deadline) + ' ago' : 'Reply within ' + left(l.deadline - now)}{l.course ? ' · ' + l.course : ''}</small><a className="dk-call" href={tel(l.phone)}>Call</a></li>)}</ul>
            : <Empty icon={Flame} title="No new leads" text="New enquiries assigned to you appear here first." />}
        </Card>
      </div>

      <div className="dk-two">
        <Card title="Pipeline">
          <ul className="dk-funnel" style={{listStyle: 'none', margin: 0, padding: 0}}>{d.pipeline.map((p: any) => <li key={p.status}><span>{label[p.status]}</span><i style={{width: (p.count / max * 100) + '%'}} aria-hidden="true" /><span>{p.count}</span></li>)}</ul>
        </Card>
        <Card title="Seats left in upcoming batches">
          {d.seats.length ? <ul className="dk-list">{d.seats.map((b: any) => <li key={b.code}><b>{b.course}</b><small>{b.code} · starts {day(b.starts_on)} · {b.mode}</small><span style={{gridRow: '1/span 2', gridColumn: 2}}><Chip tone={b.seats_left === 0 ? 'danger' : b.seats_left <= 3 ? 'warn' : 'ok'}>{b.seats_left === 0 ? 'Full' : b.seats_left + ' of ' + b.capacity + ' left'}</Chip></span></li>)}</ul>
            : <Empty icon={Armchair} title="No upcoming batches" text="Planned and open batches appear here with the seats still free." />}
        </Card>
      </div>

      <div className="dk-two">
        <Card title="Applications from your leads">
          {d.applications.length ? <div className="dk-scroll"><table className="dk-table"><thead><tr><th>Name</th><th>Course</th><th>Status</th><th>Fee</th></tr></thead>
            <tbody>{d.applications.map((a: any) => <tr key={a.id}><td>{a.name}</td><td>{a.course}</td><td><Chip tone={appTone[a.status] || 'neutral'}>{a.status}</Chip></td><td>{a.fee_confirmed ? 'Confirmed' : 'Not yet'}</td></tr>)}</tbody></table></div>
            : <Empty title="No applications yet" text="When one of your leads applies, you can follow it here." />}
        </Card>
        <Card title="Where leads come from">
          {d.sources.length ? <div className="dk-scroll"><table className="dk-table"><thead><tr><th>Source</th><th className="num">Leads</th><th className="num">Enrolled</th><th className="num">Rate</th></tr></thead>
            <tbody>{d.sources.map((s: any) => <tr key={s.source}><td>{s.source}</td><td className="num">{s.total}</td><td className="num">{s.enrolled}</td><td className="num">{s.total ? Math.round(s.enrolled / s.total * 100) + '%' : '–'}</td></tr>)}</tbody></table></div>
            : <Empty title="No leads yet" />}
        </Card>
      </div>
    </main>
  );
}
