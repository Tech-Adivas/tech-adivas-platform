import {EducationFooter, EducationHeader} from '@/app/education';
import '@/app/styles/ui.css';
import {pageMeta, breadcrumbLd} from '@/lib/seo';
import {JsonLd} from '@/app/json-ld';

export const metadata = pageMeta({title: 'How it works: labs, checkpoints, portfolio project', description: 'How an ADIVAS course runs: Learn, Practise, Checkpoint and Portfolio Project, week by week, with trainer feedback and an institute certificate.', path: '/school/how-you-learn'});

// Everything here describes how the platform behaves today (lib/learning.ts). Update it when that changes.
const stages = [
  {b: 'Learn', p: 'Read the week’s lessons. Each topic opens when its week begins.'},
  {b: 'Practise', p: 'Work through a guided lab, then finish the homework and the week’s deliverable.'},
  {b: 'Checkpoint', p: 'Take the checkpoint. Your trainer decides when results are released.'},
  {b: 'Portfolio Project', p: 'Build work you can show, with feedback from your trainer.'},
];
const journey = [
  {t: 'Talk to a counsellor', p: 'Pick a course. A counsellor confirms the fee, batch dates, timings and what to know first.'},
  {t: 'Join a batch', p: 'You get a trainer, a class schedule and a learner account with your timetable.'},
  {t: 'Learn week by week', p: 'Your dashboard shows weeks completed, attendance, upcoming checkpoints and trainer feedback.'},
  {t: 'Finish with a certificate', p: 'An ADIVAS certificate, with a code anyone can check. See Careers and Certificates.'},
];

export default function Page() {
  return <>
    <JsonLd data={breadcrumbLd([{name: 'School', path: '/school'}, {name: 'How it works', path: '/school/how-you-learn'}])} />
    <EducationHeader />
    <main id="main" className="ui"><header className="ui-phero"><div className="ui-phero__in">
      <ol className="ui-crumbs" aria-label="Breadcrumb"><li><a href="/school">ADIVAS</a></li><li aria-current="page">How it works</li></ol>
      <h1>Four stages, every week.</h1>
      <p className="ui-lede">Every course follows the same four stages, so you always know where you stand.</p>
    </div></header><div className="ui-wrap">
      

      <section className="ui-sec" aria-labelledby="h-stages"><h2 id="h-stages">The stages</h2>
        <ol className="ui-cards ui-cards--4">{stages.map((s, i) => <li key={s.b}><small className="ui-num">Stage {i + 1}</small><b>{s.b}</b><span>{s.p}</span></li>)}</ol></section>

      <section className="ui-sec" aria-labelledby="h-journey"><h2 id="h-journey">From first call to certificate</h2>
        <ol className="ui-steps">{journey.map((s, i) => <li key={s.t}><p><b>Step {i + 1}</b> <strong>{s.t}</strong></p><p>{s.p}</p></li>)}</ol>
        <p>With your consent a parent or guardian can follow your progress.</p>
        <p className="ui-actions"><a className="ui-btn" href="/school/path">Find my course</a><a className="ui-btn ui-btn--ghost" href="/school/certificates">How certificates work</a><a className="ui-btn ui-btn--ghost" href="/school/sample">See a sample lesson</a></p>
      </section>
    </div></main>
    <EducationFooter />
  </>;
}
