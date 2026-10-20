import {notFound} from 'next/navigation';
import {EducationHeader, EducationFooter} from '@/app/education';
import {JsonLd} from '@/app/json-ld';
import {LeadForm} from '@/app/lead-form';
import {breadcrumbLd, faqLd, pageMeta} from '@/lib/seo';
import {audienceBySlug, audiences} from '@/lib/audiences';
import {routeCommitment, routeCourse, routesFor} from '@/lib/flagship-routes';

export function generateStaticParams() { return audiences.map(a => ({slug: a.slug})); }
export function generateMetadata({params}: {params: Promise<{slug: string}>}) {
  return params.then(({slug}) => { const a = audienceBySlug(slug); return a ? pageMeta({title: a.title, description: a.intro, path: '/school/for/' + a.slug}) : {}; });
}

export default async function AudiencePage({params}: {params: Promise<{slug: string}>}) {
  const {slug} = await params, a = audienceBySlug(slug);
  if (!a) notFound();
  const routes = routesFor(a.id);
  return <>
    <EducationHeader />
    <main id="main" className="cx-page"><div className="cx-wrap pg fr">
      <JsonLd data={[breadcrumbLd([{name: 'School', path: '/school'}, {name: a.label, path: '/school/for/' + a.slug}]), faqLd(a.faqs.map(f => [f.q, f.a]))]} />
      <p className="fr-crumb"><a href="/school#goals">Choose your goal</a> / {a.label}</p>
      <span className="pg-eyebrow">{a.label}</span>
      <h1>{a.title}</h1>
      <p className="pg-lead">{a.intro}</p>
      <div className="pg-actions"><a className="button primary" href={'/school/path?stage=' + a.tier}>Find my learning path</a><a className="button outline" href="#enquire">Request counselling</a></div>

      <dl className="fr-facts">
        <div><dt>Where to start</dt><dd>{a.startingPoint}</dd></div>
        <div><dt>What you show at the end</dt><dd>{a.evidence}</dd></div>
      </dl>

      <section aria-labelledby="au-out"><h2 id="au-out">What you can expect to achieve</h2>
        <ul className="fr-ticks">{a.outcomes.map(o => <li key={o}>{o}</li>)}</ul></section>

      <section aria-labelledby="au-routes"><h2 id="au-routes">Suggested routes</h2>
        <ul className="fr-grid">{routes.map(r => { const m = routeCommitment(r); return (
          <li key={r.id}><a href={'/school/routes/' + r.id}><b>{r.title}</b><span>{r.short}</span>
            <small>Start: {routeCourse(r.steps.find(s => s.role === 'start')!.course)?.title}. {r.startingKnowledge}</small>
            <em>{m.weeks} weeks · {m.hours} training hours</em></a></li>); })}</ul>
        <p className="pg-small">Know the course you want? <a href="/school/courses">Browse all programmes</a>.</p></section>

      <section aria-labelledby="au-q" className="pg-card"><h2 id="au-q">What a counsellor will ask you</h2>
        <p>These questions help us suggest a sensible starting point. You do not need to prepare anything.</p>
        <ul className="fr-ticks">{a.counselling.map(q => <li key={q}>{q}</li>)}</ul></section>

      <section aria-labelledby="au-faq"><h2 id="au-faq">Questions</h2>
        <dl className="fr-faq">{a.faqs.map(f => <div key={f.q}><dt>{f.q}</dt><dd>{f.a}</dd></div>)}</dl></section>

      <section id="enquire" aria-label="Request counselling" className="fr-enquire">
        <p className="pg-small">{a.contact}</p>
        <LeadForm entry={'goal:' + a.slug} context={'Goal: ' + a.label} heading="Request counselling" requestType="counselling" />
      </section>
    </div></main>
    <EducationFooter />
  </>;
}
