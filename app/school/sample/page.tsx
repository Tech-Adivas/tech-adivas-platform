import {EducationHeader,EducationFooter} from '@/app/education';
import {allLessons} from '@/lib/curriculum';
import {pageMeta} from '@/lib/seo';
export const metadata = pageMeta({title: 'Sample lesson', description: 'Read a sample ADIVAS lesson to see how concepts, worked examples and practice are presented.', path: '/school/sample'});
export default function Page(){
  const lesson=allLessons[0];
  return <><EducationHeader/><main id="main" className="cx-page"><div className="cx-wrap pg">
    <span className="pg-eyebrow">Public sample · Computer basics</span>
    <h1>{lesson.title}</h1>
    <p className="pg-lead">{lesson.intro}</p>
    {lesson.sections.map(s=><section className="pg-card" key={s.title}><h2>{s.title}</h2><p>{s.text}</p></section>)}
    <section className="pg-callout" aria-labelledby="your-turn"><h3 id="your-turn">Your turn</h3><p>{lesson.activity}</p></section>
    <a className="button primary" href="/school/contact?interest=Computer%20basics">Ask about joining this course ↗</a>
  </div></main><EducationFooter/></>;
}
