import Link from 'next/link';
import {EducationHeader, EducationFooter} from '../../education';

export const metadata = {title: 'AI learning pathways | ADIVAS'};
export default function AIPathways() {
  return <><EducationHeader /><main id="main" className="cx-page"><div className="cx-wrap pg">
    <span className="pg-eyebrow">AI pathways</span>
    <h1>Choose the right AI pathway</h1>
    <p className="pg-lead">These curriculum plans are awaiting academic review. Entry requirements and completion expectations differ.</p>

    <section className="pg-card" aria-labelledby="productivity"><h2 id="productivity">AI Productivity · Beginner</h2>
      <ul className="pg-chips"><li>Beginner</li><li>Eight weeks</li><li>48 guided hours</li><li>No programming required</li></ul>
      <p>Proposed plan: eight weeks, 48 guided hours. Use AI for checked emails, summaries and simple reports. No programming required; confident browser and file use are required.</p>
      <ol><li>Recognise useful tasks and AI errors.</li><li>Improve prompts with a version log.</li><li>Draft and verify workplace documents.</li><li>Check summaries against supplied sources.</li><li>Verify table calculations in a spreadsheet.</li><li>Protect private data and recognise untrusted instructions.</li><li>Test a repeatable workflow with human review.</li><li>Demonstrate a checked productivity portfolio.</li></ol>
      <p className="pg-small">Exit outcome: perform supervised productivity tasks and explain the checks used. This proposed programme is awaiting academic approval and is not open for enrolment.</p>
    </section>

    <section className="pg-card" aria-labelledby="development"><h2 id="development">Generative AI development · Intermediate</h2>
      <ul className="pg-chips"><li>Intermediate</li><li>Eight weeks</li><li>96 guided hours</li><li>Python entry diagnostic</li></ul>
      <p>Eight weeks, 96 guided hours. Before entry, demonstrate Python functions, CSV handling, JSON validation, an HTTP request and error handling. Complete a separate Python bridge and reassessment if needed.</p>
      <p>Exit outcome in the revised draft: build a small Python assistant with document grounding, bounded tools, evaluation evidence and human approval. Independent operation of production AI systems requires further experience.</p>
      <p className="pg-small">Beginner productivity completion does not replace the Python entry diagnostic.</p>
      <Link className="button outline" href="/school/courses/generative-ai">View the existing Generative AI course and current curriculum</Link>
    </section>

    <p className="pg-callout"><Link href="/school/courses?subject=ai-data">Explore all AI and data programmes, including the new draft courses</Link></p>
  </div></main><EducationFooter /></>;
}
