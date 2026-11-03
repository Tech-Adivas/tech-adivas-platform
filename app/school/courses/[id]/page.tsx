import type {Metadata} from 'next';
import {notFound} from 'next/navigation';
import {ArrowUpRight} from 'lucide-react';
import {EducationHeader, EducationFooter} from '@/app/education';
import {LeadForm} from '@/app/lead-form';
import {CourseContentView} from '@/app/course-content-view';
import {loadCourseContent} from '@/lib/course-content-server';
import {courseById, courses, levelLabel, programTypeLabel, relatedCourses, subjectLabel} from '@/lib/taxonomy';

export const dynamicParams = false;
export const generateStaticParams = () => courses.map(c => ({id: c.id}));

type Props = {params: Promise<{id: string}>};

export async function generateMetadata({params}: Props): Promise<Metadata> {
  const c = courseById((await params).id);
  return c ? {title: c.title, description: c.summary} : {};
}

export default async function CoursePage({params}: Props) {
  const course = courseById((await params).id);
  if (!course) notFound();
  const content = loadCourseContent(course.id);
  const related = relatedCourses(course);
  const enquire = '/school/contact?interest=' + encodeURIComponent(course.title);
  const isDiploma = course.programType === 'diploma' || course.programType === 'advanced-diploma';
  const jsonLd = {'@context': 'https://schema.org', '@type': 'Course', name: course.title, description: course.summary, provider: {'@type': 'EducationalOrganization', name: 'ADIVAS School of Future Technologies', address: {'@type': 'PostalAddress', addressLocality: 'Madurai', addressRegion: 'Tamil Nadu', addressCountry: 'IN'}}};

  return <>
    <EducationHeader />
    <main id="main" className="cx-page">
      <script type="application/ld+json" dangerouslySetInnerHTML={{__html: JSON.stringify(jsonLd).replace(/</g, '\\u003c')}} />
      <div className="cx-wrap">
        <nav className="cx-crumbs" aria-label="Breadcrumb"><a href="/school">ADIVAS</a><span aria-hidden="true">/</span><a href="/school/courses">Courses</a><span aria-hidden="true">/</span><span aria-current="page">{course.id.toUpperCase()}</span></nav>

        <header className="cx-detail-head">
          <div>
            <div className="cx-tags"><span>{programTypeLabel(course.programType)}</span><span className={'cx-level cx-l' + course.level}>{levelLabel(course.level)}</span></div>
            <h1>{course.title}</h1>
            <p className="cx-lede">{course.summary}</p>
          </div>
          <aside className="cx-summary" aria-label="Course at a glance">
            <dl>
              <div><dt>Subject</dt><dd>{subjectLabel(course.subject)}</dd></div>
              <div><dt>Duration</dt><dd>{course.weeks} weeks (proposed)</dd></div>
              <div><dt>Training hours</dt><dd>{course.hours} hrs · about {course.hoursPerWeek} hrs a week</dd></div>
              <div><dt>Fee</dt><dd>Shared on request</dd></div>
            </dl>
            <a className="cx-cta" href="#request">Request fee &amp; batch details <ArrowUpRight size={18} aria-hidden="true" /></a>
            <small>Fees, batch dates and timings are confirmed by a counsellor.</small>
          </aside>
        </header>

        <section id="request" className="cx-request" aria-label="Request fee and batch details"><LeadForm courseId={course.id} courseTitle={course.title} /></section>

        <div className="cx-sections">
          <details open className="cx-section"><summary>What you will cover</summary>
            <ul className="cx-topics">{course.topics.map(t => <li key={t}>{t}</li>)}</ul>
            <p className="cx-note">Topic list from the institute's programme record.</p>
          </details>

          {!content && <details className="cx-section"><summary>Prerequisites and who should join</summary>
            <p>Formal prerequisites for this programme have not been published yet. A counsellor can help you decide whether to start here or with a foundation programme in the same subject area.</p>
            <p>Level shown ({levelLabel(course.level)}) is a proposed classification, pending the institute's academic review.</p>
          </details>}

          {!content && <details className="cx-section"><summary>Weekly curriculum</summary>
            <p>The week-by-week syllabus is being prepared and is not yet approved. For planning, this programme is scheduled as {course.weeks} teaching weeks, which is about {course.hoursPerWeek} training hours a week.</p>
          </details>}

          {!content && <details className="cx-section"><summary>How you are assessed</summary>
            <p>Each course week is designed to have a short checkpoint with knowledge questions, a practical task and a written reflection. Papers are reviewed by your trainer before they are released, and checkpoints are bilingual (Tamil and English).</p>
          </details>}

          <details className="cx-section"><summary>Certification</summary>
            <p>Certificate terms for this programme are confirmed by the institute at admission. Any ADIVAS course-completion certificate is an institute certificate; it is not a university degree, an externally accredited qualification or a vendor certification (such as AWS or Microsoft) unless the institute states so in writing.</p>
            {isDiploma && <p>The programme title is as supplied in the institute's list. Please confirm the awarding body and recognition with the institute before enrolling.</p>}
          </details>

          {!content && <details className="cx-section"><summary>Tools and software</summary>
            <p>The software list for each programme is confirmed by your trainer at the start of the batch.</p>
          </details>}
        </div>

        {content && <CourseContentView c={content} />}

        {!!related.length && <section className="cx-related" aria-labelledby="related-h">
          <h2 id="related-h">Other programmes in {subjectLabel(course.subject)}</h2>
          <ul>{related.map(r => <li key={r.id}><a href={'/school/courses/' + r.id}><strong>{r.title}</strong><span>{levelLabel(r.level)} · {r.weeks} weeks</span></a></li>)}</ul>
        </section>}
      </div>
    </main>
    <EducationFooter />
  </>;
}
