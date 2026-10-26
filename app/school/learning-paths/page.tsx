import {EducationHeader, EducationFooter} from '@/app/education';
import {pageMeta} from '@/lib/seo';
import {listedProgrammes as programmes, tierNames, hoursLabel} from '@/lib/programmes';
import {publicCourses} from '@/lib/taxonomy';
import '@/app/next-hero.css';
export const metadata = pageMeta({title: 'Learning Paths: courses and programmes in Madurai', description: 'ADIVAS learning paths in Madurai: open courses in AI, data, software and cloud, and planned programmes in four pathways, each ending in work you present and defend.', absoluteTitle: true, path: '/school/learning-paths'});

export default function Page() {
  return <><EducationHeader />
    <main id="main" className="nx"><div className="nx-wrap nx-sec">
      <p className="nx-kick">Learning Paths</p>
      <h1>Pick a path. Build real work.</h1>
      <p className="nx-lede">A course teaches one subject. A programme joins several into a pathway that ends in a capstone you present and defend. Not sure where to start? <a href="/school/diagnostic">Take the free diagnostic</a>.</p>
      <section className="nx-proof" aria-labelledby="lp-courses">
        <h2 id="lp-courses">Courses: open now</h2>
        <p>{publicCourses.length} courses, each ending in a portfolio project. <a href="/school/courses">See all courses</a> or <a href="/school/path">find the right one for you</a>.</p>
      </section>
      <section aria-labelledby="lp-programmes" style={{marginTop: "2.5rem"}}>
        <h2 id="lp-programmes">Programmes: four pathways, {programmes.length} programmes</h2>
        <p>These programmes are planned. Take the diagnostic and a counsellor will tell you when each intake opens.</p>
        {tierNames.map(([tier, name]) => <div key={tier} className="nx-proof" role="group" aria-label={name}>
          <h3>{name}</h3>
          <ul className="nx-later">{programmes.filter(p => p.tier === tier).map(p => <li key={p.code}>
            <small className="nx-status">Planned · {p.code}</small>
            <strong><a href={'/school/programmes/' + p.slug}>{p.title}</a></strong>
            <span>{p.duration} · {hoursLabel(p.hours).split(':')[0]}</span>
          </li>)}</ul>
        </div>)}
      </section>
    </div></main><EducationFooter /></>;
}
