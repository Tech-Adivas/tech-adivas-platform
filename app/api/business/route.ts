import {businessIdentity,database} from '@tech-adivas-tass/platform-kit/lib/security';
import {auditEvent} from '@/lib/lms';
export const dynamic='force-dynamic';
export async function GET(){
 const headers={'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'};
 try{
  if(process.env.APP_SURFACE==='education')return Response.json({error:'Not found.'},{status:404,headers});
  const owner=await businessIdentity();
  if(!owner)return Response.json({error:'Company owner access is required.'},{status:403,headers});
  const enquiries=(await database().prepare("SELECT id,name,email,phone,interest,message,created FROM enquiries WHERE interest LIKE 'Engineering:%' ORDER BY created DESC LIMIT 200").all()).results;
  await auditEvent(owner,'business-enquiries-read','business-inbox');
  return Response.json({enquiries},{headers});
 }catch{return Response.json({error:'The business inbox is temporarily unavailable.'},{status:503,headers})}
}
