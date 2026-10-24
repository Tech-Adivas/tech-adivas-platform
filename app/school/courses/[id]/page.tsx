import type {Metadata} from 'next';
import '@/app/course-enquiry.css';
import {CourseFee} from '@/app/course-fee';
import {CourseOffers} from '@/app/course-offers';
import {publicFees} from '@/lib/public-fees';
import {FEE_NOTE} from '@/lib/fee-format';
import {lineOf} from '@/lib/lines';
import {shortSubject} from '@/lib/short-subject';
import {notFound} from 'next/navigation';
import {EducationHeader, EducationFooter} from '@/app/education';
import {LeadForm} from '@/app/lead-form';
import {JsonLd} from '@/app/json-ld';
import {TrackView} from '@/app/track';
import {WhatsAppCta, StickyWhatsApp} from '@/app/whatsapp-cta';
import {breadcrumbLd, courseLd, pageMeta, courseSeo, flagshipH1} from '@/lib/seo';
import {CourseSummary} from '@/app/course-summary';
import {courseArt} from '@/app/course-art';
import {ContentGuard} from '@/app/content-guard';
import {getContent} from '@/lib/content-store';
import {publicCourseById as courseById, publicCourses as courses, levelLabel, relatedCourses, subjectLabel, durationLabel} from '@/lib/taxonomy';
import {suitsSchool} from '@/lib/path-finder';
import {modeLabel} from '@/lib/batch-labels';

// dynamicParams stays at its default (true): with false, revalidatePath() after a studio publish left the page returning 404 in production.
// Published studio content appears within two minutes without a redeploy; with no database at build time the baseline files are used.
export const revalidate = 120;
export const generateStaticParams = () => courses.map(c => ({id: c.id}));

type Props = {params: Promise<{id: string}>};

export async function generateMetadata({params}: Props): Promise<Metadata> {
  const c = courseById((await params).id);
  return c ? pageMeta({...courseSeo(c, (await publicFees())[c.id]), absoluteTitle: true, path: '/school/courses/' + c.id, image: '/school/courses/' + c.id + '/opengraph-image'}) : {};
}

export default async function CoursePage({params}: Props) {
  const course = courseById((await params).id);
  if (!course) notFound();
  const content = await getContent(course.id);
  const related = relatedCourses(course).slice(0, 2);
  // Open batches, for CourseInstance data. The database may be absent at build time, so any failure just means no instances.
  const batches = await (async () => { try { const {database} = await import('@/lib/platform'); return ((await database().prepare("SELECT mode,starts_on,code FROM batches WHERE course_id=? AND status IN ('planned','open') AND starts_on>=? ORDER BY starts_on LIMIT 5").bind(course.id, Date.now()).all<any>()).results).map(b => ({mode: String(b.mode), startsOn: Number(b.starts_on), code: String(b.code)})); } catch { return []; } })();
  // The approved fee (if any) is public: it is shown on the page and published as an offer in the course data.
  const fee = (await publicFees())[course.id];
  const jsonLd = [courseLd({id: course.id, title: course.title, description: course.summary, code: course.id, fee, batches}), breadcrumbLd([{name: 'ADIVAS', path: '/school'}, {name: 'Courses', path: '/school/courses'}, {name: course.title, path: '/school/courses/' + course.id}])];

  const next = batches[0], weekly = course.weeks > 1 ? Math.max(1, Math.round(course.hoursPerWeek)) : 0;
  return <>
    <EducationHeader /><TrackView name="course_view" refId={course.id} />
    <main id="main" className="cx-page" data-accent={({'ai-data': 'violet', programming: 'blue', 'cloud-devops': 'mint', 'digital-business': 'coral', employability: 'yellow'} as Record<string, string>)[course.subject] ?? 'indigo'}>
      <JsonLd data={jsonLd} />
      <div className="container cx-wrap">
        <nav className="cx-crumbs" aria-label="Breadcrumb"><a href="/school">ADIVAS</a><span aria-hidden="true">/</span><a href="/school/courses">Courses</a><span aria-hidden="true">/</span><span aria-current="page">{course.title.split(' - ')[0]}</span></nav>

        <div className="row g-4 g-xl-5 align-items-start"><div className="col-12 col-lg-8">
        <header className="cx-detail-head" style={{['--line' as string]: lineOf[course.subject].color}}>
          <div>
            <div className="cx-tags"><span className="cx-code">{shortSubject(course.subject)}</span><span className={'cx-level cx-l' + course.level}>{levelLabel(course.level)}</span></div>
            <h1>{flagshipH1(course.id) ?? course.title}</h1>
            <p className="cx-lede">{content?.oneLineOutcome || course.summary}</p>
          </div>
          {courseArt(course.id, 'ca-head')}
        </header>
        <aside className="cx-summary course-facts" aria-label="Course facts"><dl className="row row-cols-1 row-cols-md-3 g-3 m-0">
          <div className="col"><dt>Duration</dt><dd>{durationLabel(course.weeks)}</dd></div>
          {weekly > 0 && <div className="col"><dt>Weekly time</dt><dd>About {weekly} {weekly === 1 ? 'hour' : 'hours'} a week</dd></div>}
          <div className="col"><dt>Course fee</dt><dd><CourseFee amount={fee} />{fee ? <small style={{display: 'block'}}>{FEE_NOTE}</small> : null}</dd></div>
          {next && <div className="col"><dt>Next batch</dt><dd>{modeLabel(next.mode)}, starts {new Date(next.startsOn).toLocaleDateString('en-IN', {timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short', year: 'numeric'})}</dd></div>}
        </dl>
          <CourseOffers courseId={course.id} fee={fee} />
        </aside>

        {content && <CourseSummary content={content} showSchool={suitsSchool(course)} />}

        </div><div className="col-12 col-lg-4"><div className="gz-sticky">
        <p className="cx-wa"><WhatsAppCta kind="course" course={course.title} courseId={course.id} label="Ask about this course on WhatsApp" className="sh-btn" /></p>

        <section id="request" className="cx-request course-enquiry" aria-label="Enquire about this course">
          <LeadForm privacyHref="/school/privacy" org="ADIVAS" site="school" feeShown={!!fee} courseId={course.id} courseTitle={course.title} heading="Enquire about this course." twoWay compact />
        </section>
        </div></div></div>

        {!!related.length && <section className="cx-related" aria-labelledby="related-h">
          <h2 id="related-h">Other courses in {subjectLabel(course.subject)}</h2>
          <ul className="row g-4">{related.map(r => <li key={r.id} className="col-12 col-md-6"><a href={'/school/courses/' + r.id}><strong>{r.title}</strong><span>{levelLabel(r.level)} · {durationLabel(r.weeks)}</span></a></li>)}</ul>
        </section>}
      </div>
    </main>
    <ContentGuard />
    <StickyWhatsApp course={course.title} courseId={course.id} />
    <EducationFooter />
  </>;
}
