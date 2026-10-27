import {EducationHeader, EducationFooter} from '@/app/education';
import {pageMeta} from '@/lib/seo';
import '@/app/styles/ui.css';
import {GitCommitHorizontal, Video, FileText, BarChart3} from 'lucide-react';
import {Features} from '@/app/page-blocks';
export const metadata = pageMeta({title: 'Proof of competence', description: 'See how ADIVAS learners show their work: a sample AI audit log, and verifiable artefacts added after each cohort defence.', path: '/school/proof'});

/** Written by the school as a teaching sample. It is not a learner's record. */
const sample = [
  {t: '2026-11-03 14:10', task: 'Remove duplicate orders from the sales table', ai: 'Suggested deleting rows with the same customer name.', d: 'Modified', ev: 'Names repeat for different people. Matched on order number plus date instead: 18,402 rows became 17,951; checked 3 rows by hand against the source file.'},
  {t: '2026-11-03 15:40', task: 'Explain why the report total is lower than the till total', ai: 'Said the difference was rounding.', d: 'Rejected', ev: 'The gap is ₹4,180, far too large for rounding. Found 12 refunds stored as negative rows that the report filter dropped.'},
];
const later = [
  {icon: GitCommitHorizontal, t: 'Commit trail', d: 'A learner’s commit history from a capstone repository, with a link to the public repository.'},
  {icon: Video, t: 'Defence clip', d: 'A 60-second excerpt of an oral defence: the panel’s question, the answer and the follow-up.'},
  {icon: FileText, t: 'Field handover memo', d: 'An anonymised memo from a One Street, One Solution pilot: baseline, change, results and rollback plan.'},
  {icon: BarChart3, t: 'Cohort facts', d: 'Dated numbers on cohorts run and defences passed, with how each was measured.'},
];

export default function Page() {
  return <><EducationHeader />
    <main id="main" className="ui"><header className="ui-phero"><div className="ui-phero__in">
      <ol className="ui-crumbs" aria-label="Breadcrumb"><li><a href="/school">ADIVAS</a></li><li aria-current="page">Proof</li></ol>
      <p className="ui-eyebrow">Proof of competence</p>
      <h1>We show the work, not star ratings.</h1>
      <p className="ui-lede">Every learner keeps an AI audit log in their repository: what the AI suggested, what they accepted or rejected, and the evidence behind each decision. Here is how one looks.</p>
    </div></header><div className="ui-wrap">

      <section aria-labelledby="pf-log" className="ui-sec">
        <h2 id="pf-log">A sample AI audit log</h2>
        <p className="ui-hint">Written by ADIVAS as a teaching sample. It is not a learner&rsquo;s record.</p>
        <ol className="ui-log">{sample.map(e => <li key={e.t}>
          <header><time>{e.t}</time><span className={'ui-tag ' + e.d.toLowerCase()}>{e.d}</span></header>
          <h3>{e.task}</h3>
          <dl><dt>AI said</dt><dd>{e.ai}</dd><dt>Evidence</dt><dd>{e.ev}</dd></dl>
        </li>)}</ol>
        <a className="ui-btn ui-btn--ghost" href="/ai-audit-log-template.md" download>Download the template</a>
      </section>

      <section aria-labelledby="pf-next" className="ui-sec">
        <h2 id="pf-next">Added after each cohort defence</h2>
        <p>These appear here only when a learner or merchant has agreed in writing and the evidence can be checked. Nothing is shown until it exists.</p>
        <Features items={later} cols={2} />
      </section>
    </div></main><EducationFooter /></>;
}
