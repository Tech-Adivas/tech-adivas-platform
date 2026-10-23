import {EducationFooter, EducationHeader} from '@/app/education';
import '@/app/guidance.css';
import {pageMeta, breadcrumbLd} from '@/lib/seo';
import {JsonLd} from '@/app/json-ld';
import {CampusPhoto} from '@/app/campus-photo';

export const metadata = pageMeta({title: 'How it works: labs, checkpoints, portfolio project', description: 'How an ADIVAS course runs: Learn, Practise, Checkpoint and Portfolio Project, week by week, with trainer feedback and an institute certificate.', path: '/school/how-you-learn'});

// Everything here describes how the platform behaves today (lib/learning.ts, lib/passport.ts). Update it when that changes.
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
    <main id="main" className="gd">
      <section className="gd-hero"><div className="container gd-wrap">
        <p className="gd-eyebrow">How it works</p>
        <h1>Four stages, every week.</h1>
        <p className="gd-lede">Every course follows the same four stages, so you always know where you stand.</p>
      </div></section>

      <section className="gd-sec"><div className="container gd-wrap">
        <h2>The stages.</h2>
        <div className="hl-week">{stages.map(s => <div key={s.b}><b>{s.b}</b><p>{s.p}</p></div>)}</div>
      </div></section>

      <section className="gd-sec alt"><div className="container gd-wrap">
        <div className="row g-4 align-items-start"><div className="col-12 col-lg-8">
        <h2>From first call to certificate.</h2>
        <ol className="hl-steps">{journey.map(s => <li key={s.t}><h3>{s.t}</h3><p>{s.p}</p></li>)}</ol>
        </div><div className="col-12 col-lg-4"><CampusPhoto id="adivas-lab" /></div></div>
        <p>Your Skill Passport records each skill from explored to proven, based on your own work. With your consent a parent or guardian can follow your progress.</p>
        <p><a href="/school/certificates">How certificates and the Skill Passport work</a> · <a href="/school/placements">Career support</a> · <a href="/school/sample">See a sample lesson</a> · <a className="gd-btn" href="/school/path">Find my course</a></p>
      </div></section>
    </main>
    <EducationFooter />
  </>;
}
