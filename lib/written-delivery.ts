import {notify} from './notifications';
import type {Db} from './db-types';
import {Denied,audit,requirePermission,type Actor} from './rbac';

async function context(db:Db,actor:Actor|null,assignmentId:string,batchId:string){
 await requirePermission(db,actor,'assignments.manage');
 const a=await db.prepare('SELECT id,course_id,state,delivery_mode FROM assignments WHERE id=?').bind(assignmentId).first<any>();
 const b=await db.prepare('SELECT id,course_id,trainer_id,status FROM batches WHERE id=?').bind(batchId).first<any>();
 if(!a||!b)throw new Denied(404,'Assessment or batch not found.');
 if(actor!.role==='trainer'&&b.trainer_id!==actor!.id)throw new Denied(403,'You can assign assessments only to batches you teach.');
 if(a.course_id!==b.course_id)throw new Denied(400,'Assessment and batch must belong to the same course.');
 return {a,b};
}
export async function assignWritten(db:Db,actor:Actor|null,assignmentId:string,batchId:string){
 const {a,b}=await context(db,actor,assignmentId,batchId);
 if(a.state!=='published'||a.delivery_mode!=='batch')throw new Denied(409,'Publish a batch-delivered assessment before assigning it.');
 if(!['planned','open','running'].includes(b.status))throw new Denied(409,'This batch is not active.');
 const id=crypto.randomUUID();
 try{await db.prepare('INSERT INTO assignment_batches(id,assignment_id,batch_id,assigned_by,created) VALUES(?,?,?,?,?)').bind(id,a.id,b.id,actor!.id,Date.now()).run();}
 catch(e:any){if(e?.code==='23505'||/duplicate key|one_active_written_delivery/i.test(String(e.message)))throw new Denied(409,'This assessment is already assigned to this batch.');throw e;}
 const members=(await db.prepare("SELECT student_id FROM batch_members WHERE batch_id=? AND status='active'").bind(b.id).all<{student_id:string}>()).results.map(m=>m.student_id);
 await notify(db,members,{kind:'assignment.assigned',title:'A new written or practical assessment is assigned',link:'/learn/assignments',dedupeKey:'written-delivery:'+id});
 await audit(db,actor!,'written-assessment-assign',id);return {id};
}
export async function cancelWritten(db:Db,actor:Actor|null,id:string){
 const d=await db.prepare('SELECT * FROM assignment_batches WHERE id=?').bind(id).first<any>();
 if(!d)throw new Denied(404,'Assignment not found.');await context(db,actor,d.assignment_id,d.batch_id);
 if(d.status!=='active')throw new Denied(409,'This assignment is already cancelled.');
 await db.prepare("UPDATE assignment_batches SET status='cancelled' WHERE id=? AND status='active'").bind(id).run();
 await audit(db,actor!,'written-assessment-cancel',id);return {ok:true};
}
