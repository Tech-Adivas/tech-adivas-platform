import {EducationHeader,EducationFooter} from '@/app/education';
import {notFound} from 'next/navigation';
import {loadCourseContent} from '@/lib/course-content-server';
import {pageMeta} from '@/lib/seo';
import '@/app/styles/ui.css';
export const metadata = pageMeta({title: 'Try a sample lesson before you enrol', description: 'Read a sample ADIVAS lesson to see how concepts, worked examples and practice are presented.', path: '/school/sample'});
export default function Page(){
  const lesson=loadCourseContent('generative-ai')?.lessons?.[0];
  if(!lesson) notFound();
  return <><EducationHeader/><main id="main" className="ui"><header className="ui-phero"><div className="ui-phero__in">
      <ol className="ui-crumbs" aria-label="Breadcrumb"><li><a href="/school">ADIVAS</a></li><li aria-current="page">Sample lesson</li></ol>
    <p className="ui-eyebrow">Public sample lesson</p>
    <h1>{lesson.title}</h1>
    <p className="ui-lede">From Generative AI with Python, week {lesson.week}.</p>
    </div></header><div className="ui-wrap ui-read">
    
    <section className="ui-panel"><h2>The idea</h2><p>{lesson.explain}</p></section>
    <section className="ui-panel"><h2>Steps</h2><ol>{lesson.steps.map(x=><li key={x}>{x}</li>)}</ol></section>
    <section className="ui-panel"><h2>In the real world</h2><p>{lesson.realWorld}</p></section>
    <section className="ui-panel"><h2>Worked example</h2><p>{lesson.worked.problem}</p><p>{lesson.worked.solution}</p></section>
    <section className="ui-panel"><h2>Common mistakes</h2><ul>{lesson.mistakes.map(x=><li key={x}>{x}</li>)}</ul></section>
    <section className="ui-note" aria-labelledby="your-turn"><h3 id="your-turn">Your turn</h3><ul>{lesson.practice.map(x=><li key={x}>{x}</li>)}</ul></section>
    <p className="ui-actions"><a className="ui-btn" href="/school/contact?interest=Sample%20lesson">Ask about joining a course ↗</a></p>
  </div></main><EducationFooter/></>;
}
