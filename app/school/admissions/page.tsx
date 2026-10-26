import {EducationHeader, EducationFooter} from '@/app/education';
import {pageMeta} from '@/lib/seo';
import '@/app/next-hero.css';
export const metadata = pageMeta({title: 'Admissions', description: 'Admission is by diagnostic, not by payment. Small cohorts, instalment plans and a counsellor to confirm fee and intake.', path: '/school/admissions'});

const steps = [
  ['Take the diagnostic', 'Fifteen practical questions at your level. No payment, and no score is shown.'],
  ['Verify your email', 'This unlocks your personal starting roadmap.'],
  ['Visit a Saturday clinic', 'Meet the engineers and try a real debugging session as our guest.'],
  ['Talk to a counsellor', 'Confirm the right programme, the fee and the next intake.'],
  ['Confirm your place', 'Pay the first instalment once your place is offered.'],
];
const plans = [
  ['Short learner programmes', 'Two instalments: half on admission, half at the midpoint.'],
  ['Programmes of 8–10 weeks', 'Three instalments: 30% on admission, 40% at about one third of the programme, 30% before the final defence.'],
  ['Executive weekend programmes', 'Three instalments: 40% on admission, 30% at the midpoint, 30% before the final defence.'],
];

export default function Page() {
  return <><EducationHeader />
    <main id="main" className="nx"><div className="nx-wrap nx-sec">
      <p className="nx-kick">Admissions</p>
      <h1>Admission is by diagnostic, not by payment.</h1>
      <p className="nx-lede">Each cohort is deliberately small so every learner is observed and questioned individually. Each programme page shows the most learners we admit to a cohort. When a cohort is full you can join the waitlist for the next intake.</p>
      <p className="nx-cta"><a className="nx-btn" href="/school/diagnostic">Take the diagnostic</a><a className="nx-ghost" href="/school/contact?interest=Admissions">Talk to a counsellor</a></p>

      <section className="nx-proof" aria-labelledby="ad-steps"><h2 id="ad-steps">How admission works</h2>
        <ol className="nx-log">{steps.map(([h, d], i) => <li key={h}><p><b>Step {i + 1}</b> <strong>{h}</strong></p><p>{d}</p></li>)}</ol></section>

      <section className="nx-proof" aria-labelledby="ad-fees"><h2 id="ad-fees">Fees and instalments</h2>
        <p>The full fee and the instalment schedule are shown together, with no hidden charges. A counsellor confirms the fee and the next intake for your programme.</p>
        <ul className="nx-later">{plans.map(([h, d]) => <li key={h}><strong>{h}</strong><span>{d}</span></li>)}</ul>
        <p className="nx-note">Refund terms are given to you in writing before you pay anything.</p></section>
    </div></main><EducationFooter /></>;
}
