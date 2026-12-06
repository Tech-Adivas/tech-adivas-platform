import type {Metadata} from 'next';
import '@/app/course-enquiry.css';
import {CourseFee} from '@/app/course-fee';
import {EnrolOnline} from '@/app/enrol-online';
import {CourseOffers} from '@/app/course-offers';
import {publicFees} from '@/lib/public-fees';
import {FEE_NOTE} from '@/lib/fee-format';
import {shortSubject} from '@/lib/short-subject';
import {notFound} from 'next/navigation';
import {EducationHeader, EducationFooter} from '@/app/education';
import {LeadForm} from '@/app/lead-form';
import {JsonLd} from '@/app/json-ld';
import {courseFaq} from '@/lib/course-faq';
import {TrackView} from '@/app/track';
import {WhatsAppCta} from '@/app/whatsapp-cta';
import {ArrowRight} from 'lucide-react';
import {breadcrumbLd, courseLd, faqLd, pageMeta, courseSeo, flagshipH1} from '@/lib/seo';
import {CourseSpec} from '@/app/course-spec';
import {courseArt} from '@/app/course-art';
import {categories, categoryOf} from '@/lib/course-categories';
import '@/app/styles/ui.css';
import '@/app/styles/course-premium.css';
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
  const batches = await (async () => { try { const {database} = await import('@tech-adivas-tass/platform-kit/lib/platform'); return ((await database().prepare("SELECT mode,starts_on,code FROM batches WHERE course_id=? AND status IN ('planned','open') AND starts_on>=? ORDER BY starts_on LIMIT 5").bind(course.id, Date.now()).all<any>()).results).map(b => ({mode: String(b.mode), startsOn: Number(b.starts_on), code: String(b.code)})); } catch { return []; } })();
  // The approved fee (if any) is public: it is shown on the page and published as an offer in the course data.
  const fee = (await publicFees())[course.id];
  const instalmentsOn = typeof fee === 'number' && fee > 10_000, faq = courseFaq({title: course.title, weeks: course.weeks, hoursPerWeek: course.hoursPerWeek, fee, nextBatch: batches[0] ?? null, instalments: instalmentsOn});
  const jsonLd = [courseLd({id: course.id, title: course.title, description: course.summary, code: course.id, fee, batches, weeks: course.weeks, hours: course.hours, level: levelLabel(course.level)}), breadcrumbLd([{name: 'ADIVAS', path: '/school'}, {name: 'Courses', path: '/school/courses'}, {name: course.title, path: '/school/courses/' + course.id}]), faqLd(faq)];

  const next = batches[0], weekly = course.weeks > 1 ? Math.max(1, Math.round(course.hoursPerWeek)) : 0;
  const cat = categoryOf(course.id) ?? 'work', catLabel = categories.find(c => c.id === cat)!.label;
  const status = content ? (content.status === 'approved' ? 'Syllabus reviewed' : 'Syllabus in review') : null;
  const instalments = typeof fee === 'number' && fee > 10_000;   // monthly instalments are offered on courses above 10,000; the plan itself is confirmed by a counsellor and no amount is shown
  return <>
    <EducationHeader /><TrackView name="course_view" refId={course.id} />
    <main id="main" className="ui">
      <JsonLd data={jsonLd} />
      <header className="ui-phero ui-phero--split ui-phero--course" data-cat={cat}><div className="ui-phero__in">
        <div>
        <ol className="ui-crumbs" aria-label="Breadcrumb"><li><a href="/school">ADIVAS</a></li><li><a href="/school/courses">Courses</a></li><li aria-current="page">{course.title.split(' - ')[0]}</li></ol>
        <p className="ui-eyebrow"><a href={'/school/courses?category=' + cat}>{catLabel}</a> <span className="ui-chip">{levelLabel(course.level)}</span>{status && <span className={'ui-chip' + (content?.status !== 'approved' ? ' is-draft' : '')}>{status}</span>}</p>
        <h1>{flagshipH1(course.id) ?? course.title}</h1>
        <p className="ui-lede">{content?.oneLineOutcome || course.summary}</p>
        <div className="ui-actions"><EnrolOnline courseId={course.id} /><a className="ui-btn" href="#request">Get fees and batch dates</a><WhatsAppCta kind="course" course={course.title} courseId={course.id} label="Ask on WhatsApp" className="ui-btn ui-btn--ghost" /></div>
        </div>
        <div className="ui-hero-art" aria-hidden="true"><div className="ui-hero-art__card"><span className="ui-hero-art__glow" />{courseArt(course.id, 'ui-hero-art__svg')}</div>
          </div>
      </div></header>
      <section className="ui-statband" aria-label="Course facts"><ul>
        <li><small>Duration</small><b>{durationLabel(course.weeks)}</b></li>
        {weekly > 0 && <li><small>Weekly time</small><b>About {weekly} {weekly === 1 ? 'hour' : 'hours'}</b></li>}
        <li><small>Course fee</small><b><CourseFee amount={fee} /></b>{fee ? <em>{FEE_NOTE}</em> : null}</li>
        {instalments && <li className="ui-statband__pay"><small>Payment</small><b>Monthly instalments</b><em>Plan confirmed by a counsellor</em></li>}
        {next && <li><small>Next batch</small><b>{modeLabel(next.mode)}, {new Date(next.startsOn).toLocaleDateString('en-IN', {timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short'})}</b></li>}
      </ul></section>
      <div className="ui-wrap">
        <div className="ui-grid ui-grid--course"><div>
          {content && <CourseSpec content={content} showSchool={suitsSchool(course)} />}
          <section className="cx-faq" aria-labelledby="cfaq"><h2 id="cfaq">Quick answers</h2>{faq.map(([q, a]) => <details key={q}><summary>{q}</summary><p>{a}</p></details>)}</section>
        </div>
        <aside className="ui-aside ui-aside--course ui-aside-end" aria-label="Enquire about this course">
          <CourseOffers courseId={course.id} fee={fee} />
          <section id="request" className="cx-request course-enquiry" aria-label="Enquire about this course">
            <LeadForm privacyHref="/school/privacy" org="ADIVAS" site="school" feeShown={!!fee} courseId={course.id} courseTitle={course.title} heading="Enquire about this course." twoWay compact />
          </section>
        </aside></div>

        <section className="ui-cta ui-cta--page" aria-labelledby="cta-h"><p><span id="cta-h" className="ui-cta__h">Ready to start {course.title.split(' - ')[0]}?</span><span>A counsellor confirms the fee, the next batch and the entry level. No payment is needed to ask.</span></p>
          <div className="ui-actions"><a className="ui-btn ui-btn--light" href="#request">Get fees and batch dates</a></div></section>

        {!!related.length && <section className="ui-sec" aria-labelledby="related-h">
          <h2 id="related-h">Keep exploring</h2>
          <ul className="ui-courses ui-courses--3 ui-cxgrid">{related.map((r, i) => { const rc = categoryOf(r.id) ?? 'work'; return <li key={r.id}><article className="ui-cx" data-cat={rc}>
            <div className="ui-cx__top"><span className="ui-cx__cat">{categories.find(x => x.id === rc)!.label}</span></div>
            <h3><a href={'/school/courses/' + r.id}>{r.title}</a></h3>
            <div className="ui-cx__foot"><ul className="ui-cx__meta"><li>{levelLabel(r.level)}</li><li>{durationLabel(r.weeks)}</li></ul><span className="ui-cx__go" aria-hidden="true"><ArrowRight size={16} /></span></div>
          </article></li>; })}</ul>
        </section>}
      </div>
    </main>
    <ContentGuard />
    <EducationFooter />
  </>;
}
