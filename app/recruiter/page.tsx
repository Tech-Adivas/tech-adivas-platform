'use client';
import {useState} from 'react';
import {BadgeCheck, Briefcase, Users} from 'lucide-react';
import {Gate, Msg, api, fmtDate, useLoad} from '@/app/portal-kit';
import {Card, Chip, Empty, PageHeader, Stat, type Tone} from '@/app/ds';

const tone: Record<string, Tone> = {published: 'ok', draft: 'neutral', closed: 'neutral', applied: 'info', shortlisted: 'brand', interview: 'warn', offered: 'ok', joined: 'ok', rejected: 'danger'};
const move: Record<string, string> = {shortlisted: 'Shortlist', interview: 'Invite to interview', offered: 'Make an offer', rejected: 'Not taking forward'};

export default function Recruiter() {
  const {data, state, error, reload} = useLoad<any>('/api/recruiter');
  const [open, setOpen] = useState<string>(''), [msg, setMsg] = useState<{t: 'ok' | 'err'; m: string} | null>(null);
  const apps = useLoad<any>(open ? '/api/recruiter?op=applicants&id=' + encodeURIComponent(open) : null, [open]);
  async function act(id: string, status: string) {
    try { await api('/api/recruiter', {action: 'status', id, status}); setMsg({t: 'ok', m: 'Updated. The applicant is notified.'}); apps.reload(); reload(); } catch (e) { setMsg({t: 'err', m: (e as Error).message}); }
  }
  const total = data ? data.openings.reduce((a: number, o: any) => a + o.applicants, 0) : 0;
  return (
    <main id="main" className="ds-page">
      <PageHeader eyebrow="Hiring" title={data ? data.employer.name : 'Recruiter workspace'} subtitle="Your openings and the people who applied to them. You see only applicants, and only what they chose to send." />
      <Msg m={msg} />
      <Gate state={state} error={error} who="staff">{data && <div className="ds-stack">
        <div className="ds-grid cols-3">
          <Stat icon={Briefcase} label="Openings" value={data.openings.length} />
          <Stat icon={Users} tone="info" label="Applicants" value={total} />
          <Stat icon={BadgeCheck} tone="ok" label="Published" value={data.openings.filter((o: any) => o.status === 'published').length} />
        </div>
        {!data.openings.length ? <Card><Empty icon={Briefcase} title="No openings yet" text="The institute adds your openings. Contact your ADIVAS placement officer to publish one." /></Card> : <Card title="Openings" pad={false}>
          <ul className="ds-list rc-list">{data.openings.map((o: any) => <li key={o.id}>
            <div><strong>{o.title}</strong><br /><small>{o.kind} · {o.mode}{o.location ? ' · ' + o.location : ''} · apply by {fmtDate(o.apply_by)}</small></div>
            <div className="rc-right"><Chip tone={tone[o.status] || 'neutral'}>{o.status}</Chip> <Chip>{o.applicants} applicant{o.applicants === 1 ? '' : 's'}</Chip>
              <button type="button" className="ds-btn" aria-expanded={open === o.id} onClick={() => { setOpen(open === o.id ? '' : o.id); setMsg(null); }}>{open === o.id ? 'Hide' : 'View applicants'}</button></div>
          </li>)}</ul></Card>}
        {open && <Gate state={apps.state} error={apps.error} who="staff">{apps.data && <Card title={'Applicants: ' + apps.data.opening}>
          {!apps.data.applicants.length ? <Empty icon={Users} title="No applicants yet" text="People who apply appear here." /> : <div className="rc-apps">{apps.data.applicants.map((a: any) => <article key={a.id} className="rc-app">
            <header><div><h3>{a.name}</h3><p>{[a.place, a.courses].filter(Boolean).join(' · ')}</p></div><Chip tone={tone[a.status] || 'neutral'}>{a.status}</Chip></header>
            {a.headline && <p className="rc-quote">“{a.headline}”</p>}
            {a.note && <p><strong>Note with the application:</strong> {a.note}</p>}
            <p className="rc-meta">Applied {fmtDate(a.applied)}</p>
            {(a.certificates.length > 0 || a.competencies.length > 0) && <div className="rc-verified"><strong>Verified by ADIVAS</strong>
              {a.certificates.map((c: any) => <p key={c.code}>Certificate: {c.course}, issued {fmtDate(c.issued)}. <a href={'/verify/' + c.code} target="_blank" rel="noreferrer">Check the certificate</a></p>)}
              {a.competencies.length > 0 && <p>Skills a trainer verified from accepted work: {a.competencies.map((c: any) => c.competency).join(', ')}</p>}
              <small>ADIVAS records, not an external qualification.</small></div>}
            <p className="rc-contact">{a.contact ? <>Contact: <a href={'mailto:' + a.contact.email}>{a.contact.email}</a>{a.contact.phone ? ' · ' + a.contact.phone : ''}</> : 'Contact details were not shared. Ask the institute to put you in touch.'}</p>
            {a.moves.length > 0 && <div className="rc-actions">{a.moves.map((m: string) => <button key={m} type="button" className={'ds-btn' + (m === 'rejected' ? '' : m === 'offered' ? ' primary' : '')} onClick={() => void act(a.id, m)}>{move[m]}</button>)}</div>}
          </article>)}</div>}
        </Card>}</Gate>}
      </div>}</Gate>
    </main>
  );
}
