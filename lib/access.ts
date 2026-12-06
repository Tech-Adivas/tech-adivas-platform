// Public role names; existing database codes preserve the narrower Staff assignments.
export type AccessRole='admin'|'staff'|'student';
export function accessRole(role:string):AccessRole{return role==='admin'?'admin':role==='learner'?'student':'staff'}
export function roleLabel(role:string){return role==='admin'?'Admin':role==='learner'?'Student':'Staff'}
export function staffDuty(role:string){return role==='trainer'?'Teaching':role==='counsellor'?'Career guidance':''}
export function accountRole(body:Record<string,unknown>):string{
 if(body.accessRole===undefined)return typeof body.role==='string'?body.role.trim():'';
 if(body.accessRole==='admin')return 'admin';
 if(body.accessRole==='student')return 'learner';
 if(body.accessRole==='staff')return body.staffProfile==='teaching'?'trainer':body.staffProfile==='guidance'?'counsellor':'';
 return '';
}
export const accessRules=[
 {role:'Common / public',scope:'No account needed',accounts:'Public course information',weekly:'No access',career:'No access',publish:'Browse courses, sample lessons and contact',prices:'No access'},
 {role:'Student',scope:'Own assigned learning',accounts:'Own profile',weekly:'Submission receipt only',career:'Submission receipt only',publish:'Study lessons and submit own answers',prices:'No access'},
 {role:'Staff',scope:'Assigned courses or students',accounts:'Assigned student identity only',weekly:'Teaching staff: assigned courses only',career:'Guidance staff: assigned students only',publish:'Teaching drafts or private guidance reviews',prices:'No access'},
 {role:'Admin',scope:'Institute',accounts:'Create, edit, disable and reset',weekly:'All institute reports',career:'All institute reports',publish:'Review and publish; manage assignments',prices:'Admin only'},
];
