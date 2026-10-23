import {EducationHeader, EducationFooter} from '@/app/education';
import {PathFinder} from '@/app/path-finder-client';
import {finderCourses} from '@/lib/finder-data';
import {pageMeta} from '@/lib/seo';

export const revalidate = 120;
export const metadata = pageMeta({title: 'Find my course: three questions', description: 'Answer three questions and see up to three ADIVAS courses that fit, each with one line on what you will build. No sign-in, and nothing is sent anywhere.', path: '/school/path'});

export default async function Page() {
  return <><EducationHeader /><main id="main" className="cx-page" data-accent="indigo"><div className="container cx-wrap">
    <p className="cx-eyebrow">Find my course</p>
    <h1>Three questions. Up to three courses.</h1>
    <p className="cx-lead">No sign-in, and nothing is sent anywhere. Your answers stay in your browser.</p>
    <PathFinder courses={await finderCourses()} />
  </div></main><EducationFooter /></>;
}
