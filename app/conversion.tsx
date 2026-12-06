'use client';
import {useState} from 'react';
import {ArrowUpRight,ArrowRight,Check,Compass,Workflow,BookOpen} from 'lucide-react';
import {catalogue} from '@/lib/catalogue';
import {businessChallenges,learningAudiences,learningGoals,enquiryLink} from '@/lib/marketing';

export function BusinessBrief(){
  const [selected,setSelected]=useState(0);
  const challenge=businessChallenges[selected];
  return <section className="wrap section business-brief" id="your-challenge">
    <div className="section-heading"><div><span className="eyebrow">START WHERE YOUR BUSINESS IS</span><h2>What needs to<br/><span>work better?</span></h2></div><p>Choose the situation closest to yours. A useful technical conversation starts with the work you want to improve.</p></div>
    <div className="brief-layout"><div className="brief-choices" role="group" aria-label="Choose your business challenge">{businessChallenges.map((x,i)=><button key={x.id} aria-pressed={i===selected} aria-controls="business-brief-detail" onClick={()=>setSelected(i)}><span>0{i+1}</span>{x.label}<ArrowRight size={18}/></button>)}</div>
      <div className="brief-detail" id="business-brief-detail"><span className="eyebrow"><Workflow size={16}/>A POSSIBLE STARTING POINT</span><h3>{challenge.title}</h3><p>{challenge.description}</p><div className="brief-points"><strong>What we would clarify</strong><ul>{challenge.points.map(x=><li key={x}><Check size={17}/>{x}</li>)}</ul></div><div className="brief-prompt"><span>One question to start with</span><p>{challenge.question}</p></div><a className="button primary" href={enquiryLink('engineering',{interest:challenge.interest,goal:challenge.goal,source:'business-challenge'})}>Discuss this challenge <ArrowUpRight size={18}/></a></div>
    </div>
  </section>;
}

export function CourseFinder(){
  const [audience,setAudience]=useState('school');
  const [goal,setGoal]=useState<string>('foundations');
  const selected=learningGoals.find(x=>x.id===goal)!;
  const courses=selected.courseIds.map(id=>catalogue.find(x=>x.id===id)!).filter(Boolean);
  return <section className="wrap section course-finder" id="find-your-path">
    <div className="section-heading"><div><span className="eyebrow">A GOAL BEFORE A COURSE</span><h2>What would you<br/>like to <span>learn next?</span></h2></div><p>You do not need to know every course name. Start with a skill you would like to build.</p></div>
    <div className="finder-surface"><div className="finder-inputs"><fieldset><legend>1. Your starting point</legend><div className="finder-audiences">{learningAudiences.map(x=><label key={x.id} className={audience===x.id?'selected':''}><input type="radio" name="finder-audience" value={x.id} checked={audience===x.id} onChange={()=>setAudience(x.id)}/>{x.label}</label>)}</div></fieldset><fieldset><legend>2. Your learning goal</legend><div className="finder-goals">{learningGoals.map(x=><label key={x.id} className={goal===x.id?'selected':''}><input type="radio" name="finder-goal" value={x.id} checked={goal===x.id} onChange={()=>setGoal(x.id)}/><span>{x.label}</span><ArrowUpRight size={16}/></label>)}</div></fieldset></div>
      <div className="finder-result" id="finder-result"><span className="sr-only" role="status">{selected.label}: {courses.map(c=>c.title).join('; ')}. Discuss suitability with the institute.</span><span className="eyebrow"><Compass size={17}/>EXPLORE THESE STARTING POINTS</span><h3>{selected.label}</h3><p>{selected.description}</p><div className="finder-course-list">{courses.map(c=><a key={c.id} href={'/school/courses?q='+encodeURIComponent(c.title)+'#'+c.id}><BookOpen size={19}/><span><strong>{c.title}</strong><small>{c.duration}</small></span><ArrowRight size={17}/></a>)}</div><p className="finder-note">These are catalogue options to discuss, not an assessment or an admission decision. The institute will confirm prerequisites, suitability and batch availability.</p><a className="button primary" href={enquiryLink('education',{interest:'Course guidance',goal:selected.label,audience,source:'course-finder'})}>Help me choose a course <ArrowUpRight size={18}/></a><a className="text-link" href="/school/courses">Browse all 55 programmes <ArrowRight size={16}/></a></div>
    </div>
  </section>;
}

const businessQuestions=[
  {q:'Can we start with an existing application?',a:'Yes. Share the business problem and a high-level picture of the current system. The next conversation can clarify whether a focused improvement, an integration or a staged modernisation makes sense.'},
  {q:'Do we need a complete specification before contacting you?',a:'A clear problem is enough to begin. Describe who is affected, how the work happens today and what you would like to improve. Scope, priorities and dependencies can then be discussed.'},
  {q:'What should we include in the first enquiry?',a:'Your business goal, the current challenge and any important timing or technical constraints. Keep confidential documents, customer data and passwords out of the enquiry form.'}
];
const educationQuestions=[
  {q:'I am unsure which course to choose. Where do I start?',a:'Tell the learning team about your current skills, your goal and your available time. They can discuss course content, prerequisites and suitable starting points before you decide.'},
  {q:'Can I learn online or attend in Madurai?',a:'The institute offers separate online and offline batches. Contact the learning team to confirm availability, timing and teaching mode for your chosen programme.'},
  {q:'How do career assessments and weekly assessments work?',a:'After the institute creates your account and makes the relevant assignments, you can sign in to complete published assessments. You see a submission receipt; authorised staff review your report privately. Career exploration supports a conversation and does not predict employment.'}
];
export function DecisionQuestions({education=false}:{education?:boolean}){
  return <section className="wrap section decision-questions"><div><span className="eyebrow">BEFORE YOU GET IN TOUCH</span><h2>A few useful<br/><span>answers.</span></h2><a className="text-link" href={education?'/school/contact':'/contact'}>{education?'Ask the learning team':'Ask our engineering team'} <ArrowUpRight size={17}/></a></div><div className="question-list">{(education?educationQuestions:businessQuestions).map(x=><details key={x.q}><summary>{x.q}<span aria-hidden="true">+</span></summary><p>{x.a}</p></details>)}</div></section>;
}
