'use client';
import {useState} from 'react';
import {AI_TRACES,decisionGate} from '@/lib/ai-decision-gate';
import './ai-decision-gate.css';
export function AiDecisionGate(){
  const [trace,setTrace]=useState<(typeof AI_TRACES)[number]>(AI_TRACES[0]),[ran,setRan]=useState(false);
  const decision=decisionGate(trace.access,trace.evidence);
  return <section className="cp-section dg" id="ai" aria-labelledby="ai-h"><div className="cp-wrap">
    <div className="dg-heading"><div><span className="cp-eyebrow">Applied AI</span><h2 id="ai-h" className="cp-h2">Intelligence needs<br/><em>a decision gate.</em></h2></div><p>A model can propose an answer. Your system should decide what it may know, what it can support and who owns the next step.</p></div>
    <div className="dg-grid">
      <div className={'dg-machine dg-'+(ran?decision.tone:'idle')}>
        <div className="dg-machine-head"><span>The decision gate</span><small>ILLUSTRATIVE SYSTEM</small></div>
        <div className="dg-sculpture" role="img" aria-label="Approved evidence passes through access and quality gates before a human review">
          <div className="dg-orbit" aria-hidden="true"/>
          <div className="dg-paper dg-paper-back" aria-hidden="true"/><div className="dg-paper dg-paper-mid" aria-hidden="true"/>
          <div className="dg-paper"><span>APPROVED CONTEXT</span><b>Evidence,<br/>before output.</b><i/><i/><i/><small>Reference · Service guide</small></div>
          <div className="dg-gate" aria-hidden="true"><span>{ran?(decision.tone==='blocked'?'×':decision.tone==='review'?'!':'✓'):'↘'}</span></div>
          <div className="dg-ground" aria-hidden="true"/>
        </div>
        <ol className="dg-rail" aria-label="Request checkpoints">{['Request','Access','Evidence','Review'].map((s,i)=><li key={s}><small>0{i+1}</small><strong>{s}</strong><span>{ran?decision.stages[i]:'Awaiting trace'}</span></li>)}</ol>
        <p className="dg-machine-note">A defined task → approved context → checked output → human ownership</p>
      </div>
      <div className="dg-console"><span className="dg-kicker">Follow one request</span><h3>See where the system draws the line.</h3><p className="dg-intro">Choose a prepared example, then trace the checks. The result changes with the evidence and access available.</p>
        <div className="dg-scenarios" role="group" aria-label="Choose an AI request example">{AI_TRACES.map(t=><button type="button" key={t.id} aria-pressed={trace.id===t.id} onClick={()=>{setTrace(t);setRan(false)}}>{t.label}</button>)}</div>
        <div className="dg-request"><small>THE REQUEST</small><p>“{trace.request}”</p><div><span>Access: {trace.access?'permitted':'restricted'}</span><span>Evidence: {trace.evidence?'available':'missing'}</span></div></div>
        <button type="button" className="dg-run" onClick={()=>setRan(true)}>Trace this request <span aria-hidden="true">→</span></button>
        <div className={'dg-result '+(ran?'dg-result-'+decision.tone:'')} role="status" aria-live="polite"><span>{ran?'CHECK RESULT':'BEFORE ANY ACTION'}</span><h4>{ran?decision.title:'Make the reasoning visible.'}</h4><p>{ran?decision.detail:'Trace a sample request to see which checkpoints it passes, where it stops and why.'}</p></div>
        <p className="dg-disclosure">Prepared demonstration. No model is called, no records are accessed and no business action is taken.</p>
      </div>
    </div>
    <div className="dg-bottom"><p><strong>Accountability is part of the architecture.</strong><span>Role-based access, source grounding, evaluation, human review and observable operations.</span></p><a className="cp-link" href="/contact?interest=AI%20%26%20automation">Discuss your AI workflow <span aria-hidden="true">↗</span></a></div>
  </div></section>;
}
