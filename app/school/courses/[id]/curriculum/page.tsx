import {database, sessionActor} from '@tech-adivas-tass/platform-kit/lib/security';
import {getContent} from '@/lib/content-store';
import {courseById} from '@/lib/taxonomy';   // the FULL list: learners and staff of a course the school site no longer shows must still reach their syllabus (access is checked below)
import {CourseContentView} from '@/app/course-content-view';
import {mayReadCurriculum} from '@/lib/curriculum-access';
import {EducationHeader, EducationFooter} from '@/app/education';
import {LockKeyhole, ArrowRight, BookOpen, CalendarDays, ClipboardCheck} from 'lucide-react';
import './curriculum.css';
import {ContentGuard} from '@/app/content-guard';
import {notFound} from 'next/navigation';
export const dynamic = 'force-dynamic';
export const metadata = {title:'Learner syllabus',robots:{index:false,follow:false}};
export default async function Curriculum({params}:{params:Promise<{id:string}>}) {
 const {id}=await params; const course=courseById(id);if(!course)notFound();
 const actor=await sessionActor();
 const allowed=await mayReadCurriculum(database(),actor,id);
 if(!allowed)return <><EducationHeader/><main id="main" className="curriculum-gate"><div className="cg-wrap"><a className="cg-back" href={'/school/courses/'+id}>← Back to course overview</a><section className="cg-card" aria-labelledby="access-title"><div className="cg-copy"><span className="cg-icon"><LockKeyhole size={26} aria-hidden="true"/></span><span className="cg-eyebrow">YOUR PRIVATE LEARNING WORKSPACE</span><h1 id="access-title">{actor?'Course access required':'Your detailed curriculum is inside.'}</h1><p className="cg-course">{course.title}</p><p>{actor?'This account does not have access to this course. An active course enrolment or authorised teaching assignment is required.':'Login as authorised teaching staff or with an active enrolment to explore the detailed syllabus and weekly learning plan.'}</p><div className="cg-actions"><a className="cg-primary" href={actor?'/school/contact?interest='+encodeURIComponent(course.title):'/learn?next='+encodeURIComponent('/school/courses/'+id+'/curriculum')}>{actor?'Ask about enrolment':'Login to your workspace'}<ArrowRight size={17} aria-hidden="true"/></a><a href={'/school/courses/'+id}>Explore public course details</a></div></div><aside className="cg-inside" aria-label="Inside the learning workspace"><span className="cg-eyebrow">BUILT FOR YOUR LEARNING</span><h2>Everything for the next step.</h2><ul><li><BookOpen aria-hidden="true"/><div><strong>Detailed syllabus</strong><span>Teaching units, explanations and learning resources.</span></div></li><li><CalendarDays aria-hidden="true"/><div><strong>Weekly learning plans</strong><span>Guided activities, practice and deliverables.</span></div></li><li><ClipboardCheck aria-hidden="true"/><div><strong>Assessment guidance</strong><span>Checkpoints and practical evidence requirements.</span></div></li></ul><p>Public sample lessons and the skill trial remain available on the course overview.</p></aside></section></div></main><EducationFooter/></>;

 const content=await getContent(id);if(!content)notFound();return <main id="main" className="cx-page"><div className="container cx-wrap"><a href={'/school/courses/'+id}>← Course overview</a><h1>{course.title}</h1><CourseContentView c={content} weeklyPlan /></div>{actor?.role==='learner'&&<ContentGuard/>}</main>;
}
