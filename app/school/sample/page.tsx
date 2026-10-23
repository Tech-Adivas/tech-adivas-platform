import {EducationHeader,EducationFooter} from '@/app/education';
import {notFound} from 'next/navigation';
import {loadCourseContent} from '@/lib/course-content-server';
import {pageMeta} from '@/lib/seo';
export const metadata = pageMeta({title: 'Try a sample lesson before you enrol', description: 'Read a sample ADIVAS lesson to see how concepts, worked examples and practice are presented.', path: '/school/sample'});
export default function Page(){
  const lesson=loadCourseContent('generative-ai')?.lessons?.[0];
  if(!lesson) notFound();
  return <><EducationHeader/><main id="main" className="cx-page" data-accent="violet"><div className="container cx-wrap pg">
    <span className="pg-eyebrow">Public sample lesson</span>
    <h1>{lesson.title}</h1>
    <p className="pg-lead">From Generative AI with Python, week {lesson.week}.</p>
    <section className="pg-card"><h2>The idea</h2><p>{lesson.explain}</p></section>
    <section className="pg-card"><h2>Steps</h2><ol>{lesson.steps.map(x=><li key={x}>{x}</li>)}</ol></section>
    <section className="pg-card"><h2>In the real world</h2><p>{lesson.realWorld}</p></section>
    <section className="pg-card"><h2>Worked example</h2><p>{lesson.worked.problem}</p><p>{lesson.worked.solution}</p></section>
    <section className="pg-card"><h2>Common mistakes</h2><ul>{lesson.mistakes.map(x=><li key={x}>{x}</li>)}</ul></section>
    <section className="pg-callout" aria-labelledby="your-turn"><h3 id="your-turn">Your turn</h3><ul>{lesson.practice.map(x=><li key={x}>{x}</li>)}</ul></section>
    <a className="button primary" href="/school/contact?interest=Sample%20lesson">Ask about joining a course ↗</a>
  </div></main><EducationFooter/></>;
}
