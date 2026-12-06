'use client';
import {signInHref} from '@/lib/nav';
import {useCallback,useEffect,useRef,useState} from 'react';
import {PageHeader} from '@/app/ds';
import './notifications.css';
import {notificationStorageKey,publishUnreadCount} from '@/app/notification-state';
import {Skeleton} from '@tech-adivas-tass/platform-kit/ui/skeleton';
async function api(body?:unknown,all=false){const r=await fetch('/api/notifications'+(all?'?scope=all':''),body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),keepalive:true}:{cache:'no-store'});const j=await r.json();if(!r.ok)throw new Error(j.error||'Request failed');return j;}
type Notice={id:string;title:string;body:string;link:string;created:number;read_at:number|null};
type Data={items:Notice[];unread:number;emailAvailable:boolean;emailEnabled:boolean};
const when=(ms:number)=>new Date(ms).toLocaleString('en-IN',{timeZone:'Asia/Kolkata',day:'numeric',month:'short',hour:'numeric',minute:'2-digit'});
export default function Notifications(){
  const [d,setD]=useState<Data|null>(null),[err,setErr]=useState(''),[busy,setBusy]=useState('');
  const [opened,setOpened]=useState<Notice|null>(null),[mode,setMode]=useState<'unread'|'all'>('unread');
  const dialog=useRef<HTMLDialogElement>(null);
  const version=useRef(0);
  useEffect(()=>{if(opened&&!dialog.current?.open)dialog.current?.showModal()},[opened]);
  const load=useCallback(async()=>{const request=++version.current;try{const j=await api(undefined,true);if(request===version.current){setD(j);setErr('')}}catch(e){if(request===version.current)setErr((e as Error).message)}},[]);
  useEffect(()=>{void load();const storage=(e:StorageEvent)=>{if(e.key===notificationStorageKey)void load()};const visible=()=>{if(document.visibilityState==='visible')void load()};const timer=setInterval(load,60000);window.addEventListener('storage',storage);window.addEventListener('focus',load);document.addEventListener('visibilitychange',visible);return()=>{clearInterval(timer);window.removeEventListener('storage',storage);window.removeEventListener('focus',load);document.removeEventListener('visibilitychange',visible)}},[load]);
  async function read(id?:string){if(busy)return false;setBusy(id||'all');setErr('');version.current++;try{const result=await api({action:'read',...(id?{id}:{})});version.current++;setD(old=>old?{...old,items:old.items.map(n=>(!id||n.id===id)&&n.read_at===null?{...n,read_at:Date.now()}:n),unread:result.unread}:old);publishUnreadCount(result.unread);await load();return true;}catch(e){setErr((e as Error).message);return false;}finally{setBusy('')}}
  if(!d)return <main id="main" className="st ds-page"><PageHeader eyebrow="Account" title="Notifications"/>{err?<p role="alert">{/Sign in/i.test(err)?<>Please <a href={signInHref('/notifications')}>sign in</a> to see your notifications.</>:err}</p>:<Skeleton />}</main>;
  const items=mode==='all'?d.items:d.items.filter(n=>n.read_at===null);
  return <main id="main" className="st ds-page">
    <PageHeader eyebrow="Account" title="Notifications" subtitle={d.unread?`${d.unread} unread`:'You are all caught up.'} actions={d.unread>0?<button type="button" className="ds-btn" disabled={!!busy} onClick={()=>void read()}>Mark all as read</button>:undefined}/>
    {err&&<p role="alert">{err}</p>}
    <div className="nt-toggle" role="group" aria-label="Show notifications"><button type="button" className="ds-btn" aria-pressed={mode==='unread'} onClick={()=>setMode('unread')}>Unread</button><button type="button" className="ds-btn" aria-pressed={mode==='all'} onClick={()=>setMode('all')}>All</button></div>
    {!items.length?<div className="st-empty" role="status">{mode==='all'?'No notifications yet.':'No unread notifications.'} New updates about your work, reviews and approvals will appear here.</div>:<><p className="muted">Open an update to read it.{mode==='all'?' Showing your latest 100, read and unread.':d.unread>items.length?` Showing the latest ${items.length} of ${d.unread}.`:''}</p><ul className="nt-list">{items.map(n=>{const isUnread=n.read_at===null;return <li key={n.id} className={isUnread?'unread':'read'}><span className="nt-dot" aria-hidden="true"/><div className="nt-body"><button type="button" className="nt-open" disabled={!!busy} onClick={()=>{setOpened(n);if(isUnread)void read(n.id)}}>{n.title}</button><span className="sr-only">({isUnread?'unread':'read'})</span><small>{when(n.created)}{n.body?` · ${n.body}`:''}</small></div></li>})}</ul></>}
    <dialog ref={dialog} className="nt-detail" aria-labelledby="nt-detail-title" onClose={()=>setOpened(null)}>
      {opened&&<><div className="nt-detail-head"><span>Notification</span><button type="button" className="ds-btn" onClick={()=>dialog.current?.close()} autoFocus>Close</button></div><h2 id="nt-detail-title">{opened.title}</h2><p className="muted">{when(opened.created)}</p><p className="nt-message">{opened.body||'No additional details.'}</p>{err&&<p role="alert">{err}</p>}{opened.link&&<a className="ds-btn primary" href={opened.link}>View related update</a>}</>}
    </dialog>
    <h2>Email alerts</h2>{d.emailAvailable?<label className="chk"><input type="checkbox" checked={d.emailEnabled} disabled={!!busy} onChange={async e=>{setBusy('email');try{await api({action:'email',enabled:e.target.checked});await load()}catch(e){setErr((e as Error).message)}finally{setBusy('')}}}/> Email me a short alert when something needs my attention. The email never includes details; you sign in to read them.</label>:<p>Email alerts are not switched on for this site yet. Notifications appear here.</p>}
  </main>;
}
