'use client';
import {useEffect,useId,useRef,useState} from 'react';
import {Check,ChevronDown,Search} from 'lucide-react';
type Course={id:string;title:string;weeks:number};
const normalise=(s:string)=>s.toLocaleLowerCase().replace(/[—–&+\/-]/g,' ');
/** Course selection stays unchanged until an option is explicitly chosen. */
export function CoursePicker({courses,value,onChange,label="Select a course"}:{courses:Course[];value:string;onChange:(id:string)=>void;label?:string}){
 const id=useId(),input=useRef<HTMLInputElement>(null),activeOption=useRef<HTMLDivElement>(null);
 const [open,setOpen]=useState(false),[query,setQuery]=useState(''),[active,setActive]=useState(0);
 const selected=courses.find(c=>c.id===value);
 const words=normalise(query).trim().split(/\s+/).filter(Boolean);
 const results=courses.filter(c=>words.every(w=>normalise(c.title+' '+c.id).includes(w)));
 useEffect(()=>{if(open)activeOption.current?.scrollIntoView({block:'nearest'});},[active,open,query]);
 const close=()=>{setOpen(false);setQuery('');setActive(0);};
 const choose=(c:Course)=>{onChange(c.id);close();};
 return <div className="qb-course-picker" onBlur={e=>{if(!e.currentTarget.contains(e.relatedTarget as Node|null))close();}}>
  <label htmlFor={id}>{label}</label>
  <div className={'sf qb-course-input'+(open?' is-open':'')}><Search size={19} aria-hidden="true"/>
   <input ref={input} id={id} role="combobox" aria-label="Search and select a course" aria-autocomplete="list" aria-expanded={open} aria-controls={id+'-options'} aria-activedescendant={open&&results[active]?id+'-option-'+active:undefined} autoComplete="off" placeholder="Search courses by name…" value={open?query:selected?.title||''}
    onFocus={()=>{setOpen(true);setQuery('');setActive(0);}}
    onChange={e=>{setQuery(e.target.value);setActive(0);setOpen(true);}}
    onKeyDown={e=>{
     if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();if(!open){setOpen(true);setQuery('');setActive(e.key==='ArrowUp'?courses.length-1:0);}else setActive(n=>Math.max(0,Math.min(results.length-1,n+(e.key==='ArrowDown'?1:-1))));}
     if(e.key==='Enter'&&open){e.preventDefault();if(results[active])choose(results[active]);}
     if(e.key==='Escape'&&open){e.preventDefault();e.stopPropagation();close();}
    }}/>
   <button type="button" className="qb-course-toggle sec" aria-label={open?'Close course list':'Show courses'} onMouseDown={e=>e.preventDefault()} onClick={()=>{if(open)close();else{input.current?.focus();setOpen(true);setQuery('');setActive(0);}}}><ChevronDown size={18} aria-hidden="true"/></button>
  </div>
  {open&&<div className="qb-course-menu"><div role="listbox" id={id+'-options'} aria-label="Courses">
   {results.map((c,i)=><div key={c.id} id={id+'-option-'+i} ref={i===active?activeOption:undefined} role="option" aria-selected={c.id===value} className={'qb-course-option'+(i===active?' is-active':'')+(c.id===value?' is-selected':'')} onMouseDown={e=>e.preventDefault()} onMouseEnter={()=>setActive(i)} onClick={()=>choose(c)}><span><strong>{c.title}</strong>{c.weeks>0&&<small>{c.weeks} weeks</small>}</span>{c.id===value&&<Check size={18} aria-hidden="true"/>}</div>)}
  </div><p role="status">{results.length?`${results.length} ${results.length===1?'course':'courses'} found · ↑ ↓ to browse · Enter to select`:'No courses match your search. Try a different name.'}</p></div>}
 </div>;
}
