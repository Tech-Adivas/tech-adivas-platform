import type {Db} from '@tech-adivas-tass/platform-kit/lib/db-types';
import type {Actor} from '@tech-adivas-tass/platform-kit/lib/rbac';
import {financeRole} from './cashflow';
import {financePageSize} from './finance-config';
import {text} from './cashflow-format';
import {Denied} from '@tech-adivas-tass/platform-kit/lib/rbac';
export async function emailReview(db:Db,actor:Actor|null,q=new URLSearchParams()){
 await financeRole(db,actor);const size=financePageSize(q),before=q.get('before');
 const rows=(await db.prepare(`SELECT id,mailbox,message_id,sender,subject,received_at::text,excerpt,suggestion,status,created_at::text FROM finance_email_candidates WHERE status='pending' ${before?'AND (created_at,id)<(?::timestamptz,?)':''} ORDER BY created_at DESC,id DESC LIMIT ?`).bind(...(before?parseCursor(before):[]),size+1).all()).results;
 const more=rows.length>size;rows.splice(size);const last=rows.at(-1);
 const sync=process.env.FINANCE_GMAIL_MAILBOX?await db.prepare('SELECT mailbox,synced_at::text FROM finance_email_sync WHERE mailbox=?').bind(process.env.FINANCE_GMAIL_MAILBOX.toLowerCase()).first():null;
 return {rows,next:more?JSON.stringify([last.created_at,last.id]):null,mailbox:process.env.FINANCE_GMAIL_MAILBOX||null,sync};
}
function parseCursor(value:string){try{const a=JSON.parse(value);if(!Array.isArray(a)||a.length!==2||typeof a[0]!=='string'||!Number.isFinite(Date.parse(a[0]))||typeof a[1]!=='string')throw Error();return a;}catch{throw new Denied(400,'Reload the email list.');}}
export async function emailDismiss(db:Db,actor:Actor|null,b:Record<string,unknown>){
 await financeRole(db,actor,true);const reason=text(b.reason,2000);if(reason.length<8)throw new Denied(400,'Give a reason of at least 8 characters.');
 try{await db.prepare('SELECT finance_email_dismiss(?,?,?)').bind(actor!.id,text(b.id),reason).first();return {saved:true};}catch(e){if(e instanceof Error&&e.message.includes('finance_'))throw new Denied(409,'This email has already been reviewed. Reload the list.');throw e;}
}
