import {EducationHeader, EducationFooter} from '@/app/education';
import '@/app/styles/ui.css';
import {durationLabel} from '@/lib/taxonomy';
import {JsonLd} from '@/app/json-ld';
import {breadcrumbLd, pageMeta} from '@/lib/seo';
import {flagshipRoutes, routeCommitment, routeCourse} from '@/lib/flagship-routes';

export const metadata = pageMeta({title: 'Learning routes: full-stack and applied AI', description: 'Two learning routes that put ADIVAS courses in order: software development, and applied generative AI and AI development.', path: '/school/routes'});

export default function RoutesPage() {
  return <>
    <EducationHeader />
    <main id="main" className="ui"><header className="ui-phero"><div className="ui-phero__in">
      <ol className="ui-crumbs" aria-label="Breadcrumb"><li><a href="/school">ADIVAS</a></li><li aria-current="page">Learning routes</li></ol>
      <h1>Choose a route, not just a course.</h1>
      <p className="ui-lede">Each route puts existing ADIVAS programmes in a sensible order for one kind of learner, with the starting knowledge you need, what you will build and how long it takes. Prefer to pick a single course? <a href="/school/courses">See all courses</a>.</p>
    </div></header><div className="ui-wrap">
      <JsonLd data={breadcrumbLd([{name: 'School', path: '/school'}, {name: 'Learning routes', path: '/school/routes'}])} />
      
      <ul className="ui-cards">
        {flagshipRoutes.map(r => { const m = routeCommitment(r); return (
          <li key={r.id}><a className="ui-card-link" href={'/school/routes/' + r.id}>
            <b>{r.title}</b><span>{r.short}</span>
            <small>{r.steps.filter(s => s.role !== 'option').map(s => routeCourse(s.course)?.title).join(' → ')}</small>
            <em>{durationLabel(m.weeks)}{r.steps.some(s => s.role === 'option') ? ' · options available' : ''}</em>
          </a></li>); })}
      </ul>
    </div></main>
    <EducationFooter />
  </>;
}
