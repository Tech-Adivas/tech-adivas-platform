'use client';
import {STATUS_LABEL, modeLabel} from '@/lib/batch-labels';
import {CalendarClock, ClipboardCheck, GraduationCap, Layers} from 'lucide-react';
import {useState} from 'react';
import {Gate, fmtDateTime, useLoad} from '@/app/portal-kit';
import {CalendarLink} from '@/app/calendar-link';
import {Card, Chip, Empty, NextStep, PageHeader, Ring, Stat, type Tone} from '@/app/ds';

const tone: Record<string, Tone> = {running: 'ok', open: 'ok', planned: 'info', completed: 'neutral', cancelled: 'warn'};

export default function TrainerHome() {
  const {data, state, error} = useLoad<any>('/api/ops?op=batches');
  const board = useLoad<any>('/api/ops?op=attendance-board');
  const [showFinished, setShowFinished] = useState(false);
  const all: any[] = data?.batches || [];
  const isActive = (b: any) => ['running', 'open', 'planned'].includes(b.status);
  const rank = (b: any) => ({running: 0, open: 1, planned: 2, completed: 3}[b.status as string] ?? 4);
  const sorted = [...all].sort((a, b) => rank(a) - rank(b) || String(a.code).localeCompare(String(b.code)));
  const finished = sorted.filter(b => !isActive(b)), batches = showFinished ? sorted : sorted.filter(isActive);
  const learners = all.filter(isActive).reduce((a, b) => a + Number(b.members || 0), 0);
  const upcoming = all.filter(b => isActive(b) && b.next_session).sort((a, b) => a.next_session - b.next_session);
  const next = upcoming[0];
  const hello = new Date().toLocaleDateString('en-IN', {weekday: 'long', day: 'numeric', month: 'long', timeZone: 'Asia/Kolkata'});
  return (
    <main id="main" className="ds-page">
      <PageHeader eyebrow={hello} title="Today" subtitle="Your upcoming classes, batch enrolment and quiz assessments." />
      <Gate state={state} error={error} who="staff">{data && <div className="ds-stack">
        {next ? <NextStep eyebrow="Up next" icon={CalendarClock} title={`${next.code}: ${fmtDateTime(next.next_session)}`} text={next.course_title} cta="Open the batch" href={`/trainer/batch/${next.id}`} /> : <NextStep eyebrow="Assessments" icon={GraduationCap} title="Manage quizzes for your batches" text="Assign published quizzes and track learner attempts." cta="Open batch assessments" href="/trainer/quizzes" />}
        {board.data && (board.data.toMark.length > 0 || board.data.batches.some((b: any) => b.low.length)) && <Card title="Needs your attention">
          <ul className="plain">
            {board.data.toMark.length > 0 && <li><a href="/trainer/attendance">{board.data.toMark.length} class{board.data.toMark.length === 1 ? '' : 'es'} waiting to be marked</a></li>}
            {board.data.batches.filter((b: any) => b.low.length).map((b: any) => <li key={b.id}><a href={`/trainer/batch/${b.id}`}>{b.code}: {b.low.length} learner{b.low.length === 1 ? '' : 's'} below {board.data.minimum}% attendance</a> ({b.low.slice(0, 3).map((l: any) => l.name).join(', ')}{b.low.length > 3 ? '…' : ''})</li>)}
          </ul></Card>}
        <div className="ds-grid cols-4">
          <Stat icon={Layers} label={all.filter(isActive).length === 1 ? 'Active batch' : 'Active batches'} value={all.filter(isActive).length} />
          <Stat icon={GraduationCap} label="Learners" value={learners} />
          <Stat icon={ClipboardCheck} label="Assessments" value="Quizzes" href="/trainer/quizzes" />
          <Stat icon={CalendarClock} tone="info" label="Next class" value={<span style={{fontSize: '1rem'}}>{next ? fmtDateTime(next.next_session) : '—'}</span>} />
        </div>
        {finished.length > 0 && <p><button className="ds-btn" onClick={() => setShowFinished(v => !v)} aria-pressed={showFinished}>{showFinished ? 'Hide finished batches' : `Show finished batches (${finished.length})`}</button></p>}
        {batches.length ? <div className="ds-grid cols-3">{batches.map(b => {
          const pct = b.capacity ? Math.min(100, Math.round(100 * Number(b.members) / Number(b.capacity))) : 0;
          return (
            <Card key={b.id} title={b.code} action={<Chip tone={tone[b.status] ?? 'neutral'}>{STATUS_LABEL[b.status] || b.status}</Chip>}>
              <div style={{display: 'flex', gap: 16, alignItems: 'center'}}>
                <Ring value={pct} size={84} label={`${b.members}/${b.capacity}`} sub="seats" />
                <div style={{minWidth: 0}}>
                  <p style={{margin: 0, fontWeight: 600, color: 'var(--ds-ink)'}}>{b.course_title}</p>
                  <p style={{margin: '4px 0 0', color: 'var(--ds-muted)', fontSize: '.875rem'}}>{modeLabel(b.mode)} · {b.next_session ? fmtDateTime(b.next_session) : 'No class scheduled'}</p>
                </div>
              </div>
              <p style={{margin: '16px 0 0'}}><a className="ds-btn" href={`/trainer/batch/${b.id}`}>Open batch</a></p>
            </Card>);
        })}</div> : <Card><Empty icon={Layers} title="No batches are assigned to you yet" text="Your institute administrator assigns batches. They will appear here." /></Card>}
      </div>}</Gate>
      <CalendarLink />
    </main>
  );
}
