import {TCPS_SITE, tcpsCourses, tcpsDuration} from '@/lib/sites';
import {programTypeLabel} from '@/lib/taxonomy';
import {tcpsMeta} from '@/lib/tcps-seo';
import {OFFICE_ADDRESS, OPENING_HOURS_TEXT} from '@/lib/site';

export const generateMetadata = () => tcpsMeta({title: 'Diploma and Computer Courses in Madurai | TCPS Anna Nagar', description: TCPS_SITE.tagline, path: '/', absolute: true});

export default function Page() {
  const featured = tcpsCourses.slice(0, 6);
  return (
    <>
<section className="tc-hero" aria-labelledby="tc-h1"><div className="tc-hero-grid"><div>
        <h1 id="tc-h1">{TCPS_SITE.name}</h1>
        <p className="tc-lede">{TCPS_SITE.tagline}</p>
        <form className="tc-hero-search" role="search" noValidate action="/tcps/courses" method="get"><label htmlFor="tc-hq">Search courses, e.g. Tally, Python, Photoshop</label><div className="tc-search-box sf"><svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><circle cx="11" cy="11" r="7" fill="none" stroke="currentColor" strokeWidth="2" /><path d="m20 20-4-4" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></svg><input id="tc-hq" name="q" type="search" maxLength={80} required /><span className="tc-search-hint" aria-hidden="true">Tally, Python, Photoshop…</span><button className="tc-btn" type="submit">Search</button></div></form>
        <div className="tc-actions"><a className="tc-btn" href="/tcps/courses">See all {tcpsCourses.length} courses</a><a className="tc-btn tc-btn-line" href="/tcps/contact">Speak to a counsellor</a></div></div></div>
        <ul className="tc-facts">
          <li><b>Address</b><span>{OFFICE_ADDRESS.line1}, {OFFICE_ADDRESS.line2}</span></li>
          <li><b>Hours</b><span>{OPENING_HOURS_TEXT}</span></li>
        </ul>
      </section>
      <section className="tc-section" aria-labelledby="tc-pop">
        <div className="tc-sechead"><h2 id="tc-pop">Popular courses</h2><a href="/tcps/courses">View all courses</a></div>
        <ul className="tc-grid">{featured.map(c => <li key={c.id}><a className="tc-card" href={'/tcps/courses/' + c.id}><h3>{c.title}</h3><span className="tc-card-meta"><span className="tc-chip">{programTypeLabel(c.programType)}</span><span className="tc-chip">{tcpsDuration(c.weeks)}</span></span><span className="tc-card-go" aria-hidden="true">→</span></a></li>)}</ul>
      </section>
    </>
  );
}
