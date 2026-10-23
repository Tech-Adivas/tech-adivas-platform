'use client';
import {Gate, useLoad} from '@/app/portal-kit';
import {PageHeader} from '@/app/ds';

const fmt = (n: number) => n.toLocaleString('en-IN');
const OUT: Record<string, string> = {ai: 'Answered by the AI assistant', facts: 'Answered from site facts (no AI)', handoff: 'Handed to a counsellor', refused: 'Refused (off-topic or contact details)', error: 'Error'};
export default function AskInsights() {
  const d = useLoad<any>('/api/ask?op=insights'), u = d.data;
  return (
    <main id="main" className="st">
      <PageHeader eyebrow="Administration" title="Ask ADIVAS insights" />
      <p>What visitors ask on the school home page and which skills they look for in job adverts, for the last 30 days. Only counts and the meaningful words of unanswered questions are kept (contact details are never stored, and topics are deleted after 90 days).</p>
      <Gate state={d.state} error={d.error} who="staff">{u && <>
        <p role="status">{u.aiConfigured ? 'The AI assistant is switched on.' : 'The AI assistant is not switched on: visitors get the matching facts from the site instead.'} Tamil replies are {u.tamilReplies ? 'on' : 'off until a Tamil reader has checked them'}. Monthly budget for this feature: {fmt(u.budget)} tokens.</p>
        <section className="db-hero"><h2>Questions and advert checks</h2>
          {u.events.length ? <div className="st-wrap"><table><thead><tr><th scope="col">Tool</th><th scope="col">What happened</th><th scope="col">Times</th></tr></thead><tbody>
            {u.events.map((e: any) => <tr key={e.kind + e.outcome}><td>{e.kind === 'xray' ? 'Job-advert check' : 'Question'}</td><td>{OUT[e.outcome] ?? e.outcome}</td><td>{fmt(e.n)}</td></tr>)}</tbody></table></div> : <p>Nothing yet.</p>}
        </section>
        <section className="db-hero"><h2>Questions the site could not answer</h2>
          <p>Add an answer for the ones that repeat (lib/ask-facts.ts), or a course if it is a skill people want.</p>
          {u.unanswered.length ? <div className="st-wrap"><table><thead><tr><th scope="col">Topic words</th><th scope="col">Times</th></tr></thead><tbody>
            {u.unanswered.map((r: any) => <tr key={r.topic}><td>{r.topic}</td><td>{r.n}</td></tr>)}</tbody></table></div> : <p>None yet.</p>}
        </section>
        <section className="db-hero"><h2>Skills visitors look for that we do not teach</h2>
          {u.notTaught.length ? <div className="st-wrap"><table><thead><tr><th scope="col">Skill</th><th scope="col">Times in adverts</th></tr></thead><tbody>
            {u.notTaught.map((r: any) => <tr key={r.skill}><td>{r.skill}</td><td>{r.n}</td></tr>)}</tbody></table></div> : <p>None yet.</p>}
          <h3>Most looked-up skills</h3>
          {u.topSkills.length ? <div className="st-wrap"><table><thead><tr><th scope="col">Skill</th><th scope="col">Taught?</th><th scope="col">Times</th></tr></thead><tbody>
            {u.topSkills.map((r: any) => <tr key={r.skill}><td>{r.skill}</td><td>{r.covered ? 'Yes' : 'No'}</td><td>{r.n}</td></tr>)}</tbody></table></div> : <p>None yet.</p>}
        </section></>}</Gate>
    </main>
  );
}
