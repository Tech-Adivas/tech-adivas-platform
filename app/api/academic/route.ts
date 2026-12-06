import {getContent} from '@/lib/content-store';
import {evaluatePolicy} from '@/lib/certification';
import {database,sessionActor} from '@tech-adivas-tass/platform-kit/lib/security';
import {academicCourses,readGradebook} from '@/lib/gradebook';
import {assessmentCentre,assessmentTransition,assessmentPreview} from '@/lib/assessment-centre';
import {fail,json,readJson} from '../_http';
export const dynamic='force-dynamic';
const text=(x:unknown)=>typeof x==='string'?x.trim().slice(0,150):'';
export async function GET(request:Request){try{
 if(process.env.APP_SURFACE==='engineering')return json({error:'Not found.'},404);
 const db=database(),actor=await sessionActor(),p=new URL(request.url).searchParams;
 if(p.get('op')==='courses')return json({courses:await academicCourses(db,actor),learner:actor?.role==='learner'});
 if(p.get('op')==='gradebook'){const course=text(p.get('course')),book=await readGradebook(db,actor,course,text(p.get('student'))),content=await getContent(course,db);const policy=content?.certification;return json({...book,weighted:policy&&book.studentId?await evaluatePolicy(db,book.studentId,course,policy):null});}
 if(p.get('op')==='preview')return json(await assessmentPreview(db,actor,text(p.get('course')),text(p.get('source')),text(p.get('id'))));
 if(p.get('op')==='assessments')return json(await assessmentCentre(db,actor,text(p.get('course'))));
 return json({error:'Unknown operation.'},400);
 }catch(e){return fail(e);}}
export async function POST(request:Request){try{
 if(process.env.APP_SURFACE==='engineering')return json({error:'Not found.'},404);
 const b=await readJson(request,4096);return json(await assessmentTransition(database(),await sessionActor(),text(b.courseId),text(b.source),text(b.id),text(b.action)));
 }catch(e){return fail(e);}}
