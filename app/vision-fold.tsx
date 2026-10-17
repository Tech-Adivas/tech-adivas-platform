'use client';
import {useId,useMemo,useState} from 'react';
import {foldFaces,foldPath,type FoldFocus} from '@/lib/vision-fold';
import './vision-fold.css';
const FOCUS=[
  {id:'software',n:'01',label:'Software',title:'Give complexity a working form.',text:'Applications, interfaces and integrations shaped around the way your business operates.',detail:'Architecture → Interfaces → Working systems',href:'/services#software'},
  {id:'ai',n:'02',label:'Applied AI',title:'Put intelligence inside the guardrails.',text:'Approved context, evaluated outputs and human review woven into the workflow.',detail:'Trusted context → Evaluation → Human review',href:'/services#ai'},
  {id:'cloud',n:'03',label:'Cloud',title:'Build for the life of the system.',text:'Release, observe and improve, with security and operational ownership designed in.',detail:'Release → Observe → Improve',href:'/services#cloud'},
] as const;
export function VisionFold(){
  const [focus,setFocus]=useState<FoldFocus>('software'),[structure,setStructure]=useState(false),[moving,setMoving]=useState(true);
  const uid=useId().replace(/:/g,''),current=FOCUS.find(f=>f.id===focus)!,faces=useMemo(()=>foldFaces(focus),[focus]);
  return <figure className={'vf'+(structure?' vf-structure':'')+(moving?' vf-moving':'')} aria-label="Software, applied AI and cloud woven into one system: an interactive illustration">
    <div className="vf-heading"><span><i/> Software, AI and cloud, engineered as one system</span></div>
    <div className="vf-stage">
      <svg className="vf-art" viewBox="0 0 588 490" role="img" aria-labelledby={uid+'-title '+uid+'-desc'}>
        <title id={uid+'-title'}>Three folded ribbons form an architectural A</title><desc id={uid+'-desc'}>Ivory software, graphite cloud and a red intelligence ribbon weave into one system. The {current.label.toLowerCase()} perspective is selected. {structure?'The surface mesh is revealed.':'The solid sculpture is shown.'}</desc>
        <defs><radialGradient id={uid+'-halo'}><stop stopColor="#e1d9cb" stopOpacity=".7"/><stop offset="1" stopColor="#fbf9f5" stopOpacity="0"/></radialGradient><radialGradient id={uid+'-shadow'}><stop stopColor="#223341" stopOpacity=".22"/><stop offset="1" stopColor="#223341" stopOpacity="0"/></radialGradient></defs>
        <circle cx="300" cy="245" r="225" fill={'url(#'+uid+'-halo)'}/>
        <g className="vf-drafting" fill="none" stroke="#a3a5a4" strokeWidth=".7"><ellipse cx="300" cy="420" rx="208" ry="46"/><path d="M64 420H524M294 40V456M95 438L487 80M105 80L492 440" strokeDasharray="3 8"/><circle cx="294" cy="235" r="188" strokeDasharray="2 12"/></g>
        <ellipse className="vf-shadow" cx="308" cy="431" rx="190" ry="28" fill={'url(#'+uid+'-shadow)'}/>
        <g className="vf-sculpture">
          <g className="vf-surfaces">{faces.map(f=><polygon key={f.id} points={f.points} fill={f.fill} stroke={f.fill} strokeWidth=".45"/>)}</g>
          <g className="vf-fibres" fill="none" strokeWidth=".65">{[0,1,2].map(b=>[-1,-.66,-.33,0,.33,.66,1].map(v=><path key={`${b}-${v}`} d={foldPath(b,v,focus)} stroke={b===2?'#f49782':b===0?'#7f8986':'#a7b7bf'} opacity={v===-1||v===1?.65:.3}/>))}</g>
          <path className="vf-trace" d={foldPath(2,0,focus)} fill="none" stroke="#ffe0bd" strokeWidth="2" strokeDasharray="4 70"/>
        </g>
        <g className="vf-diagram-labels" fill="#48515b" fontSize="10" fontFamily="monospace"><path d="M158 248H85V217M427 272H507V303M305 283V360H366" fill="none" stroke="#a4aaa9" strokeWidth=".8"/><text x="56" y="204" className={focus==='software'?'on':undefined}>SOFTWARE</text><text x="468" y="320" className={focus==='cloud'?'on':undefined}>CLOUD</text><text x="371" y="365" className={'vf-ai'+(focus==='ai'?' on':'')}>APPLIED AI</text></g>
        <g className="vf-registration" fill="none" stroke="#a2a5a1" strokeWidth="1"><path d="M40 68V48H60M528 48H548V68M40 412V432H60M528 432H548V412"/></g>
      </svg>
      <div className="vf-tools"><button type="button" aria-pressed={structure} onClick={()=>setStructure(!structure)}>{structure?'Show the sculpture':'Reveal the structure'}<span aria-hidden="true">↗</span></button><button className="vf-motion" type="button" onClick={()=>setMoving(!moving)} aria-label={moving?'Pause sculpture motion':'Resume sculpture motion'}>{moving?'Ⅱ':'▷'}</button></div>
    </div>
    <div className="vf-focus" role="group" aria-label="Choose an engineering perspective">{FOCUS.map(f=><button type="button" key={f.id} aria-pressed={focus===f.id} onClick={()=>setFocus(f.id)}><small>{f.n}</small>{f.label}</button>)}</div>
    <figcaption className="vf-caption" aria-live="polite"><div className="vf-caption-number" aria-hidden="true">{current.n}</div><div><h2>{current.title}</h2><p>{current.text}</p><a href={current.href}>Explore {current.label.toLowerCase()} <span aria-hidden="true">↗</span></a></div></figcaption>
    <p className="vf-footnote">{current.detail}<span>Interactive illustration</span></p>
  </figure>;
}
