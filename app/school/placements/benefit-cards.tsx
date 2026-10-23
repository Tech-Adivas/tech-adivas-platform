'use client';
import {useState} from 'react';
import {FolderKanban, Award, Mic, FileText, Search, ChevronDown} from 'lucide-react';

export type Benefit = {id: string; icon: 'portfolio' | 'passport' | 'interview' | 'resume' | 'jobs'; title: string; body: string; more: string};
const ICONS = {portfolio: FolderKanban, passport: Award, interview: Mic, resume: FileText, jobs: Search};

/** Five benefit cards. Each is a disclosure button (aria-expanded) that opens the programme-terms detail; opening one is counted by the page-wide ClickTracker (data-ev), with no personal data. */
export function BenefitCards({items}: {items: Benefit[]}) {
  const [open, setOpen] = useState<string | null>(null);
  return <div className="row g-3 g-lg-4">{items.map(b => {
    const Icon = ICONS[b.icon], isOpen = open === b.id;
    return <div className="col-12 col-md-6 col-lg-4" key={b.id}>
      <article className={'cr-card' + (isOpen ? ' open' : '')}>
        <span className="cr-ico" aria-hidden="true"><Icon size={24} /></span>
        <h3>{b.title}</h3>
        <p>{b.body}</p>
        <button type="button" className="cr-toggle" aria-expanded={isOpen} aria-controls={'cr-more-' + b.id} data-ev="goal" data-ref={'career-card-' + b.id} onClick={() => setOpen(isOpen ? null : b.id)}>
          <span>{isOpen ? 'Hide programme terms' : 'See programme terms'}</span><ChevronDown size={18} aria-hidden="true" />
        </button>
        <div id={'cr-more-' + b.id} className="cr-more" hidden={!isOpen}>{b.more}</div>
      </article>
    </div>;
  })}</div>;
}
