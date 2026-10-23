import {EducationHeader, EducationFooter} from '@/app/education';
import {database} from '@/lib/security';
import {publicSummary} from '@/lib/placement';
import {JsonLd} from '@/app/json-ld';
import {breadcrumbLd, pageMeta} from '@/lib/seo';
import {CAREER_SUPPORT, careerSupportItems} from '@/lib/career-support';

// Rendered on request: the employer list and any published figures change as soon as staff approve them. With no records, or no database, those blocks are simply left out.
export const dynamic = 'force-dynamic';
export const metadata = pageMeta({title: 'Certificates and careers', description: 'What an ADIVAS certificate is, what you must complete to earn one, how anyone can verify it, and the career support enrolled learners get. No job guarantee.', path: '/school/certificates'});

/* Describes how the platform behaves today (lib/learning.ts, lib/passport.ts, lib/career-support.ts, app/verify). Update it when that changes. */
export default async function CertificatesPage() {
  let s: Awaited<ReturnType<typeof publicSummary>> | null = null;
  try { s = await publicSummary(database()); } catch { s = null; }
  return <>
    <EducationHeader />
    <main id="main" className="cx-page"><div className="container cx-wrap pg fr">
      <JsonLd data={breadcrumbLd([{name: 'School', path: '/school'}, {name: 'Certificates and careers', path: '/school/certificates'}])} />
      <span className="pg-eyebrow">Certificates and careers</span>
      <h1>What you receive, and how to prove it.</h1>
      <p className="pg-lead">An ADIVAS institute certificate, and career support while you study. We prepare you for employment; we do not guarantee employment.</p>

      <section aria-labelledby="ce-cert"><h2 id="ce-cert">The certificate</h2>
        <dl className="fr-facts">
          <div><dt>Issuer</dt><dd>ADIVAS School of Future Technologies, Madurai</dd></div>
          <div><dt>Recognition</dt><dd>An institute certificate. Not a degree, and not a government or vendor qualification.</dd></div>
          <div><dt>Check it</dt><dd>Anyone can enter its code on the public verification page.</dd></div>
        </dl>
        <ul className="fr-ticks">
          <li><b>Course weeks:</b> every week marked complete.</li>
          <li><b>Graded quizzes:</b> every published graded quiz passed.</li>
          <li><b>Attendance:</b> at least 75% where classes are recorded for your batch.</li>
        </ul>
      </section>

      <section aria-labelledby="ce-career"><h2 id="ce-career">Career support</h2>
        <p>{CAREER_SUPPORT.eligibility} {CAREER_SUPPORT.period}</p>
        <ul className="fr-ticks">{careerSupportItems.map(i => <li key={i.title}><b>{i.title}:</b> {i.text}</li>)}</ul>
      </section>

      {s?.figuresPublished && <section aria-labelledby="ce-record"><h2 id="ce-record">Placements recorded</h2>
        <p><strong>{s.total}</strong> placements recorded, verified by staff and confirmed by the learners. Groups with fewer than 3 are not shown, to protect individuals.</p></section>}
      {s && s.employers.length > 0 && <section aria-labelledby="ce-emp"><h2 id="ce-emp">Employers confirmed in writing</h2>
        <ul className="pg-chips">{s.employers.map(e => <li key={e.name}>{e.website ? <a href={e.website} rel="noopener noreferrer">{e.name}</a> : e.name}</li>)}</ul></section>}

      <div className="pg-actions"><a className="button primary" href="/school/path">Find my course</a><a className="button outline" href="/school/contact?interest=Certificates">Ask a question</a></div>
    </div></main>
    <EducationFooter />
  </>;
}
