'use client';
import './admin/questions/question-bank.css';
import './academic-workspace.css';
import {useEffect,useRef,useState} from 'react';
import {CoursePicker} from './admin/questions/course-picker';
import {AssessmentDashboard} from './assessment-dashboard';
import {PageHeader} from './ds';
import {AssessmentTabs} from './assessment-tabs';
import {Gate,Msg,api,useLoad} from './portal-kit';

export function AcademicWorkspace({mode}:{mode:'assessments'|'gradebook'}){
 const courses=useLoad<any>('/api/academic?op=courses');
 const [course,setCourse]=useState(''),[student,setStudent]=useState(''),[selected,setSelected]=useState(''),[reviewed,setReviewed]=useState(false),[busy,setBusy]=useState(false),[msg,setMsg]=useState<{t:'ok'|'err';m:string}|null>(null);
 const lock=useRef(false),currentCourse=useRef('');
 useEffect(()=>{if(!course&&courses.data?.courses?.[0]){setCourse(courses.data.courses[0].id);currentCourse.current=courses.data.courses[0].id;}},[course,courses.data]);
 const data=useLoad<any>(course?`/api/academic?op=${mode}&course=${encodeURIComponent(course)}&student=${encodeURIComponent(student)}`:null,[course,student,mode]);
 const [source,id]=selected.split('/');
 const preview=useLoad<any>(course&&selected?`/api/academic?op=preview&course=${encodeURIComponent(course)}&source=${encodeURIComponent(source)}&id=${encodeURIComponent(id)}`:null,[selected,course]);
 async function transition(item:any,action:string){if(lock.current)return;lock.current=true;setBusy(true);const requestedCourse=course;try{await api('/api/academic',{courseId:course,source:item.source,id:item.id,action});if(currentCourse.current===requestedCourse){setMsg({t:'ok',m:action==='publish'?(item.delivery==='Batch assignment'?'Published. Assign this assessment to a batch next.':'Published to enrolled learners according to the course week.'):action==='approve'?'Approved. Publication remains a separate action.':'Sent for independent review.'});setReviewed(false);data.reload();}}catch(e){if(currentCourse.current===requestedCourse){setMsg({t:'err',m:(e as Error).message});data.reload();}}finally{lock.current=false;setBusy(false);}}
 function changeCourse(id:string){currentCourse.current=id;setCourse(id);setStudent('');setSelected('');setReviewed(false);setMsg(null);}
 return <main id="main" className={'st qbank-page'+(mode==='assessments'?' ac-centre-page':'')}><PageHeader eyebrow={mode==='assessments'?'Assessments':'Learning and assessment'} title={mode==='assessments'?'Quizzes':'Gradebook'} subtitle={mode==='assessments'?'Build quizzes from approved questions, send them for academic review, then publish them for batches.':'Quiz attempts and released assessment results in one course record.'}/>{mode==='assessments'&&<AssessmentTabs current="quizzes"/>}
 <Gate state={courses.state} error={courses.error} who={courses.data?.learner?'learner':'staff'}>{courses.data&&<>{courses.data.courses.length?<div className={mode==='assessments'?'ac-course-bar':undefined}><CoursePicker courses={courses.data.courses} value={course} onChange={changeCourse}/>{mode==='assessments'&&<div className="ac-course-context"><span>COURSE WORKSPACE</span><strong>{courses.data.courses.find((c:any)=>c.id===course)?.title}</strong><small>{courses.data.courses.find((c:any)=>c.id===course)?.weeks} weekly plans · Academic assessment management</small></div>}</div>:<p>No courses are available for your account.</p>}</>}</Gate>
 <Msg m={msg}/>
 {course&&<Gate state={data.state} error={data.error} who={courses.data?.learner?'learner':'staff'}>{data.data&&(mode==='assessments'?<AssessmentDashboard course={course} data={data.data} selected={selected} onSelect={key=>{setSelected(key);setReviewed(false);}} preview={preview} reviewed={reviewed} onReviewed={setReviewed} busy={busy} onTransition={transition}/>:<>
  {!courses.data?.learner&&data.data.learners.length>0&&<label>Learner<select value={student||data.data.studentId} onChange={e=>setStudent(e.target.value)}>{data.data.learners.map((l:any)=><option key={l.id} value={l.id}>{l.name}</option>)}</select></label>}
  {data.data.attendance&&<p className="academic-flow"><strong>Course attendance: {data.data.attendance.percent===null?'No counted classes':data.data.attendance.percent+'%'}</strong><br/>{data.data.attendance.present} present · {data.data.attendance.late} late · {data.data.attendance.absent} absent · {data.data.attendance.excused} excused. Includes recorded attendance across batches for this course.</p>}
  <p className="cc-note">Each attempt keeps its original marks and scale. Unreleased quiz marks stay hidden from learners. No new overall weighting or pass requirements are applied.</p>
  {data.data.weighted&&<div className="academic-flow"><strong>Course policy weighted score: {data.data.weighted.overall}%</strong><ul>{data.data.weighted.components.map((c:any)=><li key={c.id}>{c.label}: {c.score}% · weight {c.weight}%{!c.complete?' · incomplete':''}</li>)}</ul><small>This uses the same published course policy as certificate eligibility.</small></div>}
  {!data.data.entries.length?<p className="qb-empty">No assessment records for this learner and course yet.</p>:<div className="academic-grade-table"><table><thead><tr><th scope="col">Week</th><th scope="col">Assessment</th><th scope="col">Type</th><th scope="col">Attempt</th><th scope="col">Status</th><th scope="col">Marks</th><th scope="col">Percent</th></tr></thead><tbody>{data.data.entries.map((e:any)=><tr key={e.id}><td>{e.week}</td><td>{e.title}</td><td>{e.source}</td><td>{e.attempt||'—'}</td><td>{e.status}{!courses.data?.learner&&e.status==='Awaiting release'&&<small> · staff only</small>}</td><td>{e.score===null?'—':`${e.score} / ${e.maximum}`}</td><td>{e.percent===null?'—':e.percent+'%'}</td></tr>)}</tbody></table></div>}
 </>)}</Gate>}
 </main>;
}
