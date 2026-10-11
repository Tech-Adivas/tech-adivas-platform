'use client';
import {useEffect, useRef, useState} from 'react';
import {Menu, X} from 'lucide-react';

const preferenceKey='adivas:text-size';
function applyPreference(){
  try { document.documentElement.classList.toggle('large-text',localStorage.getItem(preferenceKey)==='large'); window.dispatchEvent(new Event('adivas:text-size')); } catch { /* Browser storage can be unavailable. */ }
}
export function TextPreferences(){
  useEffect(()=>{applyPreference();window.addEventListener('storage',applyPreference);return()=>window.removeEventListener('storage',applyPreference)},[]);
  return null;
}
export function TextSizeToggle(){
  const [large,setLarge]=useState(false);
  useEffect(()=>{const sync=()=>setLarge(document.documentElement.classList.contains('large-text'));sync();window.addEventListener('adivas:text-size',sync);window.addEventListener('storage',sync);return()=>{window.removeEventListener('adivas:text-size',sync);window.removeEventListener('storage',sync)}},[]);
  function toggle(){const next=!large;document.documentElement.classList.toggle('large-text',next);setLarge(next);try{localStorage.setItem(preferenceKey,next?'large':'standard')}catch{}window.dispatchEvent(new Event('adivas:text-size'))}
  return <button className="text-toggle" type="button" onClick={toggle} aria-pressed={large} aria-label={large?'Use standard text size':'Increase text size'}>Aa</button>;
}
export function MarketingNavigation({brand,children,education=false}:{brand:React.ReactNode;children:React.ReactNode;education?:boolean}){
  const [open,setOpen]=useState(false),header=useRef<HTMLElement>(null),toggle=useRef<HTMLButtonElement>(null);
  const id=education?'education-nav':'main-nav';
  useEffect(()=>{
    const measure=()=>{if(header.current)header.current.style.setProperty('--navigation-header-height',Math.ceil(header.current.getBoundingClientRect().height)+'px')};
    measure();const observer=typeof ResizeObserver==='undefined'?null:new ResizeObserver(measure);if(header.current)observer?.observe(header.current);
    const outside=(e:PointerEvent)=>{if(!header.current?.contains(e.target as Node))setOpen(false)};
    const escape=(e:KeyboardEvent)=>{if(e.key==='Escape'&&header.current?.contains(document.activeElement)){setOpen(false);toggle.current?.focus()}};
    const desktop=matchMedia('(min-width:1101px)'),resize=()=>{if(desktop.matches)setOpen(false)};
    document.addEventListener('pointerdown',outside);document.addEventListener('keydown',escape);desktop.addEventListener('change',resize);
    return()=>{observer?.disconnect();document.removeEventListener('pointerdown',outside);document.removeEventListener('keydown',escape);desktop.removeEventListener('change',resize)};
  },[]);
  return <><a className="skip" href="#main">Skip to content</a><header ref={header} className={'header marketing-header'+(education?' education-header':'')} onBlur={e=>{if(e.relatedTarget&&!e.currentTarget.contains(e.relatedTarget))setOpen(false)}}><div className="nav-shell">{brand}<nav id={id} className={open?'nav open':'nav'} aria-label={education?'Education navigation':'Main navigation'} onClick={e=>{if((e.target as HTMLElement).closest('a'))setOpen(false)}}>{children}</nav><TextSizeToggle/><button ref={toggle} type="button" className="menu-button" aria-label={open?'Close navigation':'Open navigation'} aria-expanded={open} aria-controls={id} onClick={()=>setOpen(v=>!v)}>{open?<X/>:<Menu/>}</button></div></header></>;
}
