import {notFound} from 'next/navigation';
import {durationLabel} from '@/lib/taxonomy';
import {EducationHeader, EducationFooter} from '@/app/education';
import {JsonLd} from '@/app/json-ld';
import {LeadForm} from '@/app/lead-form';
import {breadcrumbLd, faqLd, pageMeta} from '@/lib/seo';
import {flagshipRoutes, levelOf, routeById, routeCommitment, routeCourse} from '@/lib/flagship-routes';
import {loadCourseContent} from '@/lib/course-content-server';
import {database} from '@/lib/security';
import {openBatchesFor} from '@/lib/ops';
import {modeLabel} from '@/lib/batch-labels';
import {TrackView} from '@/app/track';

export const dynamic = 'force-dynamic';   // batch availability changes as staff schedule batches
export function generateMetadata({params}: {params: Promise<{id: string}>}) {
  return params.then(({id}) => { const r = routeById(id); return r ? pageMeta({title: r.title, description: `${r.short} ${r.learner}`, path: '/school/routes/' + r.id}) : {}; });
}

const roleLabel = {start: 'Start here', core: 'Then', option: 'Optional'} as const;
const day = (ms: number) => new Date(ms).toLocaleDateString('en-IN', {timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short', year: 'numeric'});

export default async function RoutePage({params}: {params: Promise<{id: string}>}) {
  const {id} = await params, r = routeById(id);
  if (!r) notFound();
  const m = routeCommitment(r);
  const steps = r.steps.map(s => ({...s, c: routeCourse(s.course)!, content: loadCourseContent(s.course)})).filter(s => s.c);
  let batches: Awaited<ReturnType<typeof openBatchesFor>> = [];
  try { batches = await openBatchesFor(database(), steps.map(s => s.course)); } catch { batches = []; }
  const faqs: [string, string][] = [
    ['How long does this route take?', `The required steps add up to ${durationLabel(m.weeks)}. Optional steps are extra.`],
    ['What do I need before I start?', r.startingKnowledge],
    ['Will this get me a job?', `${r.notThis} ${r.careerScope}`],
    ['How much does it cost?', 'The course fee of each course in the route is shown on its course page, or the page says to ask a counsellor. Course fee only. GST as applicable and the examination fee are charged separately.'],
  ];
  return <>
    <EducationHeader /><TrackView name="route_view" refId={r.id} />
    <main id="main" className="cx-page"><div className="container cx-wrap pg fr">
      <JsonLd data={[breadcrumbLd([{name: 'School', path: '/school'}, {name: 'Learning routes', path: '/school/routes'}, {name: r.title, path: '/school/routes/' + r.id}]), faqLd(faqs)]} />
      <p className="fr-crumb"><a href="/school/routes">Learning routes</a> / {r.title}</p>
      <span className="pg-eyebrow">Learning route</span>
      <h1>{r.title}</h1>
      <p className="pg-lead">{r.short} {r.learner}</p>
      <div className="pg-actions"><a className="button primary" href="#enquire">Get fees, batch timings and a learning plan</a><a className="button outline" href="/school/path">Not sure? Find my course</a></div>

      <dl className="fr-facts">
        <div><dt>Length</dt><dd>{durationLabel(m.weeks)}</dd></div>
        <div><dt>Start with</dt><dd>{r.startingKnowledge}</dd></div>
        <div><dt>Language</dt><dd>{r.language}</dd></div>
      </dl>

      <section aria-labelledby="fr-cap" className="pg-card fr-cap"><h2 id="fr-cap">What you will be able to do</h2><p>{r.capability}</p><p className="pg-small"><b>Be clear:</b> {r.notThis}</p></section>

      <h2 id="fr-steps">The route, step by step</h2>
      <ol className="fr-steps" aria-labelledby="fr-steps">
        {steps.map(s => { const p = s.content?.projects?.[0]; return (
          <li key={s.course} className={'fr-step ' + s.role}>
            <span className="fr-role">{roleLabel[s.role]}</span>
            <h3><a href={'/school/courses/' + s.course}>{s.c.title}</a></h3>
            <p className="fr-meta">{levelOf(s.course)} · {durationLabel(s.c.weeks)}</p>
            <p>{s.why}</p>
            {p && <p className="fr-proj"><b>Portfolio Project:</b> {p.title}</p>}
            {s.content?.assessmentBlueprint?.practical && <p className="fr-assess"><b>How it is checked:</b> {s.content.assessmentBlueprint.practical}</p>}
          </li>); })}
      </ol>

      <div className="pg-two fr-two">
        <section className="pg-card" aria-labelledby="fr-cert"><h2 id="fr-cert">Certificate</h2>
          <p>ADIVAS issues an institute certificate for each programme when its requirements are met: the course weeks, the graded quizzes and, where recorded, attendance. It is an ADIVAS certificate, not an external or vendor qualification, and anyone can check it with its code.</p>
          <p className="pg-small"><a href="/school/certificates">How certificates and the Skill Passport work →</a></p></section>
        <section className="pg-card" aria-labelledby="fr-career"><h2 id="fr-career">Career support</h2><p>{r.careerScope}</p><p className="pg-small">We prepare you for employment; we do not guarantee employment.</p></section>
      </div>

      <section aria-labelledby="fr-batch"><h2 id="fr-batch">Batches</h2>
        {batches.length ? <ul className="fr-batches">{batches.map(b => <li key={b.code}><b>{b.course_title}</b><span>{modeLabel(b.mode)} · starts {day(b.starts_on)} · {b.seats_left === 0 ? 'full' : b.seats_left + (b.seats_left === 1 ? ' seat' : ' seats') + ' left'}</span></li>)}</ul>
          : <p>No batch for this route is scheduled on the website yet. A counsellor can tell you when the next one starts.</p>}
      </section>

      <section aria-labelledby="fr-faq"><h2 id="fr-faq">Questions</h2>
        <dl className="fr-faq">{faqs.map(([q, a]) => <div key={q}><dt>{q}</dt><dd>{a}</dd></div>)}</dl>
      </section>

      <section id="enquire" aria-label="Ask about this route" className="fr-enquire">
        <LeadForm privacyHref="/school/privacy" org="ADIVAS" site="school" entry={'route:' + r.id} context={'Learning route: ' + r.title} courseId={steps.find(s => s.role === 'start')?.course} courseTitle={undefined} heading={`Ask about ${r.title}`} requestType="fee_request" />
      </section>
      <p className="pg-small">Course outlines are written for 2026 by Tech Adivas engineers and expert review is in progress; a counsellor confirms what the current batch covers. Other routes: {flagshipRoutes.filter(x => x.id !== r.id).slice(0, 4).map((x, i) => <span key={x.id}>{i ? ', ' : ''}<a href={'/school/routes/' + x.id}>{x.title}</a></span>)}.</p>
    </div></main>
    <EducationFooter />
  </>;
}
