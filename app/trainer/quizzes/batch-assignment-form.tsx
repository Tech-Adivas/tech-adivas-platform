'use client';
import {useState} from 'react';
export function BatchAssignmentForm({batch,options,busy,run}:{batch:any;options:any[];busy:boolean;run:(body:any,message:string,endpoint?:string)=>Promise<void>}){
 const [selected,setSelected]=useState('');
 return <form onSubmit={e=>{e.preventDefault();const f=new FormData(e.currentTarget);const stamp=(v:FormDataEntryValue|null)=>v?new Date(String(v)).getTime():0;void run({action:'assign-quiz',quizId:selected,batchId:batch.id,opens:stamp(f.get('opens')),closes:stamp(f.get('closes')),afterWeek:Number(f.get('afterWeek')||0)},'Quiz assigned. Learners have been notified.');}} style={{display:'grid',gap:12,maxWidth:650}}>
 <h3>Assign an available assessment</h3><p className="cc-note">Only published assessments not already assigned to this batch appear here.</p>
 <label>Assessment<select required value={selected} onChange={e=>setSelected(e.target.value)}><option value="" disabled>Choose an assessment</option>{options.map(q=><option key={q.id} value={q.id}>{q.title} · Week {q.week} · Quiz</option>)}</select></label>
 {selected&&<><label>Opens (optional)<input name="opens" type="datetime-local"/></label><label>Closes (optional)<input name="closes" type="datetime-local"/></label><label>Only after the learner completes week<select name="afterWeek" defaultValue=""><option value="">Not required</option>{Array.from({length:batch.weeks},(_,i)=><option key={i+1} value={i+1}>Week {i+1}</option>)}</select></label></>}
 <button disabled={busy||!selected}>{busy?'Saving…':`Assign to ${batch.code}`}</button></form>;
}
