import {EducationHeader,EducationFooter} from '@/app/education';
import {allLessons} from '@/lib/curriculum';
export const metadata={title:'ADIVAS · Sample Lesson'};
export default function Page(){const lesson=allLessons[0];return <><EducationHeader/><main id="main" className="wrap lesson-reader sample-lesson"><span className="eyebrow">PUBLIC SAMPLE / COMPUTER BASICS</span><h1>{lesson.title}</h1><p className="lesson-intro">{lesson.intro}</p>{lesson.sections.map(s=><section key={s.title}><h2>{s.title}</h2><p>{s.text}</p></section>)}<div className="activity-box"><h3>Your turn</h3><p>{lesson.activity}</p></div><a className="button primary" href="/school/contact?interest=Computer%20basics">Ask about joining this course ↗</a></main><EducationFooter/></>;}
