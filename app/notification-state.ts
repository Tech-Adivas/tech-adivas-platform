'use client';
import {useEffect,useState} from 'react';
const EVENT='adivas:notifications-updated',STORAGE='adivas-notifications-changed';
/** Server-confirmed counts, with same-page updates and cross-tab invalidation. No notice content is stored. */
export function publishUnreadCount(unread:number){
  window.dispatchEvent(new CustomEvent(EVENT,{detail:unread}));
  try{localStorage.setItem(STORAGE,crypto.randomUUID());}catch{/* count updates still work when storage is disabled */}
}
export function useUnreadCount(enabled=true){
  const [n,setN]=useState(0);
  useEffect(()=>{
    if(!enabled)return;
    let live=true,version=0;
    const load=()=>{const request=++version;void fetch('/api/notifications?op=count',{cache:'no-store'}).then(r=>r.ok?r.json():null).then(j=>{if(live&&request===version&&Number.isSafeInteger(j?.unread)&&j.unread>=0)setN(j.unread)}).catch(()=>{});};
    const changed=(e:Event)=>{const count=(e as CustomEvent).detail;if(Number.isSafeInteger(count)&&count>=0){version++;setN(count)}else load();};
    const storage=(e:StorageEvent)=>{if(e.key===STORAGE)load()};
    const visible=()=>{if(document.visibilityState==='visible')load()};
    load();const timer=setInterval(load,60000);
    window.addEventListener(EVENT,changed);window.addEventListener('storage',storage);window.addEventListener('focus',load);document.addEventListener('visibilitychange',visible);
    return()=>{live=false;clearInterval(timer);window.removeEventListener(EVENT,changed);window.removeEventListener('storage',storage);window.removeEventListener('focus',load);document.removeEventListener('visibilitychange',visible)};
  },[enabled]);
  return enabled?n:0;
}
export const notificationStorageKey=STORAGE;
