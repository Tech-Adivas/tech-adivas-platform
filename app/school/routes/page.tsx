import {EducationHeader, EducationFooter} from '@/app/education';
import {durationLabel} from '@/lib/taxonomy';
import {JsonLd} from '@/app/json-ld';
import {breadcrumbLd, pageMeta} from '@/lib/seo';
import {flagshipRoutes, routeCommitment, routeCourse} from '@/lib/flagship-routes';

export const metadata = pageMeta({title: 'Learning routes: full-stack and applied AI', description: 'Two learning routes that put ADIVAS courses in order: software development, and applied generative AI and AI development.', path: '/school/routes'});

export default function RoutesPage() {
  return <>
    <EducationHeader />
    <main id="main" className="cx-page"><div className="container cx-wrap pg">
      <JsonLd data={breadcrumbLd([{name: 'School', path: '/school'}, {name: 'Learning routes', path: '/school/routes'}])} />
      <span className="pg-eyebrow">Learning routes</span>
      <h1>Choose a route, not just a course.</h1>
      <p className="pg-lead">Each route puts existing ADIVAS programmes in a sensible order for one kind of learner, with the starting knowledge you need, what you will build and how long it takes. Prefer to pick a single course? <a href="/school/courses">See all courses</a>.</p>
      <ul className="fr-grid">
        {flagshipRoutes.map(r => { const m = routeCommitment(r); return (
          <li key={r.id}><a href={'/school/routes/' + r.id}>
            <b>{r.title}</b><span>{r.short}</span>
            <small>{r.steps.filter(s => s.role !== 'option').map(s => routeCourse(s.course)?.title).join(' → ')}</small>
            <em>{durationLabel(m.weeks)}{r.steps.some(s => s.role === 'option') ? ' · options available' : ''}</em>
          </a></li>); })}
      </ul>
      <p className="pg-small">Lengths add up the published length of each required programme. Optional steps are extra. A counsellor confirms batches and the order that suits you.</p>
    </div></main>
    <EducationFooter />
  </>;
}
