import {notFound} from 'next/navigation';
import {tcpsCourseById, tcpsDuration} from '@/lib/sites';
import {LeadForm} from '@/app/lead-form';
import {JsonLd} from '@/app/json-ld';
import {publicFees} from '@/lib/public-fees';
import {programTypeLabel} from '@/lib/taxonomy';
import {courseLd, faqLd, faqs, tcpsMeta} from '@/lib/tcps-seo';

export async function generateMetadata({params}: {params: Promise<{id: string}>}) {
  const c = tcpsCourseById((await params).id);
  return c ? tcpsMeta({title: `${c.title} in Madurai`, description: c.summary, path: '/tcps/courses/' + c.id}) : {title: 'Course not found', robots: {index: false, follow: false}};
}

export default async function Page({params}: {params: Promise<{id: string}>}) {
  const c = tcpsCourseById((await params).id);
  if (!c) notFound();
  const fee = (await publicFees())[c.id], weeks = tcpsDuration(c.weeks), qa = faqs(c, weeks, fee);
  return (
    <>
      <JsonLd data={[courseLd(c, weeks, fee), faqLd(qa)]} />
      <nav className="tc-crumbs" aria-label="Breadcrumb"><a href="/tcps/courses">All courses</a></nav>
      <div className="tc-course">
        <div className="tc-course-main">
          <h1>{c.title}</h1>
          <p className="tc-card-meta" style={{marginTop: 12}}><span className="tc-chip">{programTypeLabel(c.programType)}</span><span className="tc-chip">{weeks}</span></p>
          <p className="tc-lede">{c.summary}</p>
          <section className="tc-section" aria-labelledby="tc-learn"><h2 id="tc-learn">What you learn</h2>
            <ul className="tc-topics">{c.topics.map(t => <li key={t}>{t}</li>)}</ul></section>
          <section className="tc-section" aria-labelledby="tc-faq"><h2 id="tc-faq">Common questions</h2>
            <dl className="tc-faq">{qa.map(i => <div key={i.q}><dt>{i.q}</dt><dd>{i.a}</dd></div>)}</dl></section>
        </div>
        <aside className="tc-aside" aria-label="Fee and enquiry">
          <div className="tc-fee"><h2>Course fee</h2>
            <p className={fee ? 'tc-fee-amount' : 'tc-fee-amount tc-fee-text'}>{fee ? 'Rs ' + fee.toLocaleString('en-IN') : 'Shared by a counsellor'}</p>
            <div className="tc-fee-row"><span>Duration</span><span>{weeks}</span></div>
            <p className="tc-fee-note">Course fee only; GST as applicable and the examination fee are charged separately.</p></div>
          <LeadForm privacyHref="/tcps/privacy" org="TCPS Study Centre" site="tcps" feeShown={!!fee} courseId={c.id} courseTitle={c.title} entry="tcps-course-page" heading="Ask about fees and batches" />
        </aside>
      </div>
    </>
  );
}
