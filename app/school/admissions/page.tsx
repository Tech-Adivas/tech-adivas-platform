import {EducationHeader, EducationFooter} from '@/app/education';
import {pageMeta} from '@/lib/seo';
import '@/app/styles/ui.css';
import {ClipboardList, MailCheck, Wrench, PhoneCall, BadgeCheck, CalendarClock, CalendarRange, Briefcase} from 'lucide-react';
import {Timeline, Features} from '@/app/page-blocks';
export const metadata = pageMeta({title: 'Admissions', description: 'Admission is by diagnostic, not by payment. Small cohorts, instalment plans and a counsellor to confirm fee and intake.', path: '/school/admissions'});

const steps = [
  {icon: ClipboardList, t: 'Take the diagnostic', d: 'Fifteen practical questions at your level. No payment, and no score is shown.'},
  {icon: MailCheck, t: 'Verify your email', d: 'This unlocks your personal starting roadmap.'},
  {icon: Wrench, t: 'Visit a Saturday clinic', d: 'Meet the engineers and try a real debugging session as our guest.'},
  {icon: PhoneCall, t: 'Talk to a counsellor', d: 'Confirm the right programme, the fee and the next intake.'},
  {icon: BadgeCheck, t: 'Confirm your place', d: 'Pay the first instalment once your place is offered.'},
];
const plans = [
  {icon: CalendarClock, t: 'Short learner programmes', d: 'Two instalments: half on admission, half at the midpoint.'},
  {icon: CalendarRange, t: 'Programmes of 8–10 weeks', d: 'Three instalments: 30% on admission, 40% at about one third of the programme, 30% before the final defence.'},
  {icon: Briefcase, t: 'Executive weekend programmes', d: 'Three instalments: 40% on admission, 30% at the midpoint, 30% before the final defence.'},
];

export default function Page() {
  return <><EducationHeader />
    <main id="main" className="ui"><header className="ui-phero"><div className="ui-phero__in">
      <ol className="ui-crumbs" aria-label="Breadcrumb"><li><a href="/school">ADIVAS</a></li><li aria-current="page">Admissions</li></ol>
      <h1>Admission is by diagnostic, not by payment.</h1>
      <p className="ui-lede">Each cohort is deliberately small so every learner is observed and questioned individually. Each programme page shows the most learners we admit to a cohort. When a cohort is full you can join the waitlist for the next intake.</p>
    </div></header><div className="ui-wrap">
      <p className="ui-hint">The first cohorts are for learners aged 18 and over. Programmes for younger learners open only once a parent or guardian consent process is in place.</p>
      <p className="ui-actions"><a className="ui-btn" href="/school/diagnostic">Take the diagnostic</a><a className="ui-btn ui-btn--ghost" href="/school/contact?interest=Admissions">Talk to a counsellor</a></p>

      <section className="ui-sec" aria-labelledby="ad-steps"><h2 id="ad-steps">How admission works</h2>
        <Timeline items={steps} /></section>

      <section className="ui-sec" aria-labelledby="ad-fees"><h2 id="ad-fees">Fees and instalments</h2>
        <p>The full fee and the instalment schedule are shown together, with no hidden charges. A counsellor confirms the fee and the next intake for your programme.</p>
        <Features items={plans} cols={3} />
        <p className="ui-hint">Refund terms are given to you in writing before you pay anything.</p></section>
    </div></main><EducationFooter /></>;
}
