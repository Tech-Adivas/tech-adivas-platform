'use client';
import {ArrowUpRight, CheckCircle2, Circle, CircleDot, MinusCircle} from 'lucide-react';
import {Gate, useLoad} from '@/app/portal-kit';
import {Card, Chip, PageHeader, type Tone} from '@/app/ds';

const label: Record<string, {t: string; tone: Tone; icon: typeof Circle}> = {
  done: {t: 'Done', tone: 'ok', icon: CheckCircle2}, started: {t: 'In progress', tone: 'info', icon: CircleDot},
  todo: {t: 'Not started', tone: 'neutral', icon: Circle}, na: {t: 'Not available yet', tone: 'neutral', icon: MinusCircle},
};

/** Career Launchpad: the career features as one prioritised checklist built from the learner's own records. Facts and next actions only. */
export default function Launchpad() {
  const {data, state, error} = useLoad<any>('/api/learn?op=launchpad');
  return (
    <main id="main" className="ds-page">
      <PageHeader eyebrow="Grow" title="Career launchpad" subtitle="Your skills, work, resume, interview practice and placement support in one place. It shows what you have actually done, and what to do next." />
      <Gate state={state} error={error}>{data && <>
        {data.next && <Card className="lp-next"><p className="ds-eyebrow">Your next step</p><h2>{data.next.title}</h2><a className="ds-btn primary" href={data.next.href}>{data.next.cta} <ArrowUpRight size={16} aria-hidden="true" /></a></Card>}
        <ol className="lp-list">
          {data.stages.map((s: any, i: number) => { const l = label[s.status]; const Icon = l.icon; return (
            <li key={s.id} className={'lp-stage ' + s.status}>
              <span className="lp-n" aria-hidden="true"><Icon size={20} /></span>
              <div className="lp-body">
                <h3><span className="lp-step">Step {i + 1}</span> {s.title} <Chip tone={l.tone}>{l.t}</Chip></h3>
                <p>{s.why}</p>
                <ul>{s.facts.map((f: string) => <li key={f}>{f}</li>)}</ul>
              </div>
              <a className="ds-btn" href={s.href}>{s.cta}</a>
            </li>); })}
        </ol>
        <p className="lp-fine">Only skills your trainer has verified are counted. Placement support is optional and cannot promise a job. Interview practice is for learning and is not a measure of how an employer will judge you.</p>
      </>}</Gate>
    </main>
  );
}
