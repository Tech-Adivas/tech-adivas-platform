import {EducationHeader, EducationFooter} from '@/app/education';
import {pageMeta} from '@/lib/seo';
import '@/app/next-hero.css';
export const metadata = pageMeta({title: 'Proof of competence', description: 'See how ADIVAS learners show their work: a sample AI audit log, and verifiable artefacts added after each cohort defence.', path: '/school/proof'});

/** Written by the school as a teaching sample. It is not a learner's record. */
const sample = [
  {t: '2026-11-03 14:10', task: 'Remove duplicate orders from the sales table', ai: 'Suggested deleting rows with the same customer name.', d: 'Modified', ev: 'Names repeat for different people. Matched on order number plus date instead: 18,402 rows became 17,951; checked 3 rows by hand against the source file.'},
  {t: '2026-11-03 15:40', task: 'Explain why the report total is lower than the till total', ai: 'Said the difference was rounding.', d: 'Rejected', ev: 'The gap is ₹4,180, far too large for rounding. Found 12 refunds stored as negative rows that the report filter dropped.'},
];
const later = [
  ['Commit trail', 'A learner’s commit history from a capstone repository, with a link to the public repository.'],
  ['Defence clip', 'A 60-second excerpt of an oral defence: the panel’s question, the answer and the follow-up.'],
  ['Field handover memo', 'An anonymised memo from a One Street, One Solution pilot: baseline, change, results and rollback plan.'],
  ['Cohort facts', 'Dated numbers on cohorts run and defences passed, with how each was measured.'],
];

export default function Page() {
  return <><EducationHeader />
    <main id="main" className="nx"><div className="nx-wrap nx-sec">
      <p className="nx-kick">Proof of competence</p>
      <h1>We show the work, not star ratings.</h1>
      <p className="nx-lede">Every learner keeps an AI audit log in their repository: what the AI suggested, what they accepted or rejected, and the evidence behind each decision. Here is how one looks.</p>

      <section aria-labelledby="pf-log" className="nx-proof">
        <h2 id="pf-log">A sample AI audit log</h2>
        <p className="nx-note">Written by ADIVAS as a teaching sample. It is not a learner&rsquo;s record.</p>
        <ol className="nx-log">{sample.map(e => <li key={e.t}>
          <time>{e.t}</time>
          <p><b>Task</b> {e.task}</p><p><b>AI said</b> {e.ai}</p>
          <p><b>Decision</b> <span className={'nx-tag ' + e.d.toLowerCase()}>{e.d}</span></p>
          <p><b>Evidence</b> {e.ev}</p>
        </li>)}</ol>
        <a className="nx-ghost" href="/ai-audit-log-template.md" download>Download the template</a>
      </section>

      <section aria-labelledby="pf-next" className="nx-proof">
        <h2 id="pf-next">Added after each cohort defence</h2>
        <p>These appear here only when a learner or merchant has agreed in writing and the evidence can be checked. Nothing is shown until it exists.</p>
        <ul className="nx-later">{later.map(([h, d]) => <li key={h}><strong>{h}</strong><span>{d}</span></li>)}</ul>
      </section>
    </div></main><EducationFooter /></>;
}
