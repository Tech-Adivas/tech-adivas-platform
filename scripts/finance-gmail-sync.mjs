#!/usr/bin/env node
// Run from a scheduler with Gmail read-only OAuth credentials and a dedicated DB worker role.
import {Pool} from 'pg';
import {createHash} from 'node:crypto';
import {suggestEmail,gmailMessage} from '../lib/finance-email-parser.mjs';
export async function syncGmail({pool,config,fetcher=fetch}){
 const {mailbox,clientId,clientSecret,refreshToken,senders,query='newer_than:7d',maxPages=10,pageSize=50}=config;
 if(!mailbox||!clientId||!clientSecret||!refreshToken||!senders?.length)throw Error('Set mailbox, OAuth credentials and approved sender addresses.');
 if(!Number.isInteger(maxPages)||maxPages<1||maxPages>100||!Number.isInteger(pageSize)||pageSize<1||pageSize>100)throw Error('Check Gmail batch limits.');
 if(senders.some(s=>!/^[-\w.+]+@[-\w.]+\.[a-z]{2,}$/i.test(s)))throw Error('Use exact approved sender email addresses.');
 const call=async(url,options={})=>{const r=await fetcher(url,{...options,signal:AbortSignal.timeout(20000)});if(!r.ok)throw Error('Gmail request failed (HTTP '+r.status+'); retry the job.');return r.json();};
 const token=await call('https://oauth2.googleapis.com/token',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({client_id:clientId,client_secret:clientSecret,refresh_token:refreshToken,grant_type:'refresh_token'})});
 const headers={Authorization:'Bearer '+token.access_token};
 const profile=await call('https://gmail.googleapis.com/gmail/v1/users/me/profile',{headers});
 if(profile.emailAddress?.toLowerCase()!==mailbox.toLowerCase())throw Error('The authorized Gmail account does not match the configured mailbox.');
 const client=await pool.connect();let count=0;
 try{
  // One worker per mailbox. Stable saved query bounds and page token allow bounded, resumable batches.
  if(!(await client.query('SELECT pg_try_advisory_lock(hashtextextended($1,7105)) AS locked',[mailbox])).rows[0].locked)return {busy:true,inserted:0};
  const saved=(await client.query('SELECT * FROM finance_email_sync WHERE mailbox=$1',[mailbox.toLowerCase()])).rows[0];
  const senderQuery='{'+senders.map(s=>'from:'+s).join(' ')+'}';
  const resume=saved?.page_token&&saved.query.endsWith(senderQuery);
  let q=resume?saved.query:query+' '+senderQuery,pageToken=resume?saved.page_token:null;
  for(let page=0;page<maxPages;page++){
   const url=new URL('https://gmail.googleapis.com/gmail/v1/users/me/messages');url.search=new URLSearchParams({q,maxResults:String(pageSize),...(pageToken?{pageToken}:{})}).toString();
   let list;try{list=await call(url,{headers});}catch(e){if(pageToken){await client.query('UPDATE finance_email_sync SET page_token=NULL WHERE mailbox=$1',[mailbox.toLowerCase()]);}throw e;}
   for(const item of list.messages||[]){
    if((await client.query('SELECT 1 FROM finance_email_candidates WHERE mailbox=$1 AND message_id=$2',[mailbox.toLowerCase(),item.id])).rowCount)continue;
    const m=gmailMessage(await call('https://gmail.googleapis.com/gmail/v1/users/me/messages/'+encodeURIComponent(item.id)+'?format=full',{headers}));
    const address=(m.sender.match(/<([^>]+)>/)?.[1]||m.sender).toLowerCase().trim();if(!senders.some(s=>s.toLowerCase()===address))continue;
    const id=createHash('sha256').update(mailbox.toLowerCase()+'\0'+m.messageId).digest('hex');
    const result=await client.query('INSERT INTO finance_email_candidates(id,mailbox,message_id,sender,subject,received_at,excerpt,suggestion) VALUES($1,$2,$3,$4,$5,$6,$7,$8) ON CONFLICT(mailbox,message_id) DO NOTHING',[id,mailbox.toLowerCase(),m.messageId,m.sender.slice(0,320),m.subject.slice(0,500),m.receivedAt,m.body.slice(0,4000),JSON.stringify(suggestEmail(m))]);count+=result.rowCount;
   }
   pageToken=list.nextPageToken||null;
   await client.query('INSERT INTO finance_email_sync(mailbox,query,page_token) VALUES($1,$2,$3) ON CONFLICT(mailbox) DO UPDATE SET query=excluded.query,page_token=excluded.page_token,synced_at=now()',[mailbox.toLowerCase(),q,pageToken]);
   if(!pageToken)break;
  }
  return {inserted:count,more:!!pageToken};
 }finally{await client.query('SELECT pg_advisory_unlock(hashtextextended($1,7105))',[mailbox]);client.release();}
}
if(process.argv[1]&&import.meta.url===new URL('file://'+process.argv[1]).href){
 const pool=new Pool({max:1});try{const result=await syncGmail({pool,config:{mailbox:process.env.FINANCE_GMAIL_MAILBOX,clientId:process.env.FINANCE_GMAIL_CLIENT_ID,clientSecret:process.env.FINANCE_GMAIL_CLIENT_SECRET,refreshToken:process.env.FINANCE_GMAIL_REFRESH_TOKEN,senders:(process.env.FINANCE_GMAIL_SENDERS||'').split(',').map(s=>s.trim()).filter(Boolean),query:process.env.FINANCE_GMAIL_QUERY||'newer_than:7d',maxPages:Number(process.env.FINANCE_GMAIL_MAX_PAGES||10),pageSize:Number(process.env.FINANCE_GMAIL_PAGE_SIZE||50)}});console.log(JSON.stringify(result));}catch(e){console.error(e.message);process.exitCode=1;}finally{await pool.end();}
}
