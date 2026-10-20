import type {Metadata} from 'next';
import '@/app/course-enquiry.css';
import {StaffFee} from '@/app/staff-fee';
import {lineOf} from '@/lib/lines';
import {notFound} from 'next/navigation';
import {EducationHeader, EducationFooter} from '@/app/education';
import {LeadForm} from '@/app/lead-form';
import {JsonLd} from '@/app/json-ld';
import {TrackView} from '@/app/track';
import {breadcrumbLd, pageMeta} from '@/lib/seo';
import {CourseOverview} from '@/app/course-overview';
import {publicCourseOverview} from '@/lib/public-course-overview';
import {getContent} from '@/lib/content-store';
import {courseById, courses, levelLabel, programTypeLabel, relatedCourses, subjectLabel, durationLabel} from '@/lib/taxonomy';
import {CourseFacts} from '@/app/course-facts';
import {CONTACT_PHONE, CONTACT_PHONE_LABEL} from '@/lib/site';

// dynamicParams stays at its default (true): with false, revalidatePath() after a studio publish left the page returning 404 in production.
// Published studio content appears within two minutes without a redeploy; with no database at build time the baseline files are used.
export const revalidate = 120;
export const generateStaticParams = () => courses.map(c => ({id: c.id}));

type Props = {params: Promise<{id: string}>};

export async function generateMetadata({params}: Props): Promise<Metadata> {
  const c = courseById((await params).id);
  return c ? pageMeta({title: c.title, description: c.summary.slice(0, 158), path: '/school/courses/' + c.id, image: '/school/courses/' + c.id + '/opengraph-image'}) : {};
}

export default async function CoursePage({params}: Props) {
  const course = courseById((await params).id);
  if (!course) notFound();
  const content = await getContent(course.id);
  const related = relatedCourses(course);
  const enquire = '/school/contact?interest=' + encodeURIComponent(course.title);
  const isDiploma = course.programType === 'diploma' || course.programType === 'advanced-diploma';
  const jsonLd = {'@context': 'https://schema.org', '@type': 'Course', name: course.title, description: course.summary, provider: {'@type': 'EducationalOrganization', name: 'ADIVAS School of Future Technologies', address: {'@type': 'PostalAddress', addressLocality: 'Madurai', addressRegion: 'Tamil Nadu', addressCountry: 'IN'}}};

  return <>
    <EducationHeader /><TrackView name="course_view" refId={course.id} />
    <main id="main" className="cx-page">
      <script type="application/ld+json" dangerouslySetInnerHTML={{__html: JSON.stringify(jsonLd).replace(/</g, '\\u003c')}} />
      <JsonLd data={breadcrumbLd([{name: 'ADIVAS', path: '/school'}, {name: 'Courses', path: '/school/courses'}, {name: course.title, path: '/school/courses/' + course.id}])} />
      <div className="cx-wrap">
        <nav className="cx-crumbs" aria-label="Breadcrumb"><a href="/school">ADIVAS</a><span aria-hidden="true">/</span><a href="/school/courses">Courses</a><span aria-hidden="true">/</span><span aria-current="page">{course.title.split(' - ')[0]}</span></nav>

        <header className="cx-detail-head" style={{['--line' as string]: lineOf[course.subject].color}}>
          <div>
            <div className="cx-tags"><span className="cx-code">{lineOf[course.subject].code}</span>{programTypeLabel(course.programType) !== levelLabel(course.level) && <span>{programTypeLabel(course.programType)}</span>}<span className={'cx-level cx-l' + course.level}>{levelLabel(course.level)}</span></div>
            <h1>{course.title}</h1>
            <p className="cx-lede">{course.summary}</p>
            <p className="cx-head-cta"><a className="btn" href="#request">Talk to a counsellor</a>{content && publicCourseOverview(content).trial.length > 0 && <a className="btn sec" href="#trial">Try a sample question</a>}{content && <a className="btn sec" href="#glance">Explore the course</a>}</p>
          </div>

        </header>
          <aside className="cx-summary course-facts" aria-label="Programme at a glance"><h2 className="co-glance-title">Programme at a glance</h2>
            <dl>
              <div><dt>Subject</dt><dd>{subjectLabel(course.subject)}</dd></div>
              <div><dt>Duration</dt><dd>{durationLabel(course.weeks)} (proposed)</dd></div>
              <div><dt>Training hours</dt><dd>{course.hours} hrs · about {course.hoursPerWeek} hrs a week</dd></div>
              <div><dt>Fee</dt><dd><StaffFee courseId={course.id} fallback="Shared on request" /></dd></div>
            </dl>
            <small>Fees, batch dates and timings are confirmed by a counsellor. Use the form to ask.</small>
          </aside>

        {course.id === 'office-office-skills-word-excel-powerpoint' && <section className="cx-related" aria-labelledby="office-bridge"><h2 id="office-bridge">New to computers? Start with a beginner bridge.</h2><p>Practise using a keyboard and mouse, organising files, browsing safely and sending email before starting Word, Excel and PowerPoint. A trainer checks your starting skills and recommends the support you need. Bridge time and any additional fees are confirmed separately; the core programme remains eight weeks and 48 training hours.</p></section>}
        {content && <CourseOverview courseId={course.id} {...publicCourseOverview(content)} />}
        {content && <CourseFacts courseId={course.id} title={course.title} content={content} />}


        <section id="request" className="cx-request course-enquiry" aria-label="Request fee and batch details">
          <aside className="ce-intro"><span className="ce-kicker">COURSE GUIDANCE</span><h2>A clear next step.<br/>A course that fits.</h2><p>Talk through your goals with an ADIVAS counsellor before you decide.</p><div className="ce-course"><small>Your selected programme</small><h3>{course.title}</h3><span>{levelLabel(course.level)} · {durationLabel(course.weeks)} · {course.hours} training hours</span></div><ol className="ce-steps"><li><span>01</span><div><strong>Find your starting point</strong><p>Discuss your experience and learning goals.</p></div></li><li><span>02</span><div><strong>Plan your learning</strong><p>Ask about available batches and timings.</p></div></li><li><span>03</span><div><strong>Get the complete picture</strong><p>Confirm fees and what the programme includes.</p></div></li></ol><a className="ce-call" href={`tel:${CONTACT_PHONE}`}>Prefer a conversation? Call {CONTACT_PHONE_LABEL} ↗</a></aside>
          <LeadForm courseId={course.id} courseTitle={course.title} heading="Let’s plan your learning" compact />
        </section>

        {!!related.length && <section className="cx-related" aria-labelledby="related-h">
          <h2 id="related-h">Other programmes in {subjectLabel(course.subject)}</h2>
          <ul>{related.map(r => <li key={r.id}><a href={'/school/courses/' + r.id}><strong>{r.title}</strong><span>{levelLabel(r.level)} · {durationLabel(r.weeks)}</span></a></li>)}</ul>
        </section>}
      </div>
    </main>
    <EducationFooter />
  </>;
}
