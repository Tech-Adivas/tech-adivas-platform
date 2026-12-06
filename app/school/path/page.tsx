import {EducationHeader, EducationFooter} from '@/app/education';
import '@/app/styles/ui.css';
import {PathFinderUi} from '@/app/path-finder-ui';
import {finderCourses} from '@/lib/finder-data';
import {pageMeta} from '@/lib/seo';

export const revalidate = 120;
export const metadata = pageMeta({title: 'Find my course: three questions', description: 'Answer three questions and see up to three ADIVAS courses that fit, each with one line on what you will build. No sign-in, and nothing is sent anywhere.', path: '/school/path'});

export default async function Page() {
  return <><EducationHeader /><main id="main" className="ui"><header className="ui-phero"><div className="ui-phero__in">
      <ol className="ui-crumbs" aria-label="Breadcrumb"><li><a href="/school">ADIVAS</a></li><li aria-current="page">Find my course</li></ol>
    <h1>Three questions. Up to three courses.</h1>
    <p className="ui-lede">No sign-in, and nothing is sent anywhere. Your answers stay in your browser.</p>
    </div></header><div className="ui-wrap">
    
    <PathFinderUi courses={await finderCourses()} />
  </div></main><EducationFooter /></>;
}
