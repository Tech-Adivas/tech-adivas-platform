'use client';
import {useState,useEffect,useRef} from 'react';
import {MarketingNavigation} from './navigation';
import {company} from '@/lib/company';
import {validPhone} from '@/lib/contact-validation';
import {requestJSON} from '@/lib/http-client';
import {ArrowUpRight,ArrowRight,Menu,X,Check,Plus,Code2,Sparkles,Cloud,Monitor,BookOpen,ShieldCheck,Layers3,GraduationCap,MapPin,Mail,Phone} from 'lucide-react';
import {EducationHeader,EducationFooter} from './education';
import {ServiceStudio,LearnerPanel,LearningPaths} from './showcase';
export function Logo(){return <a className="brand" href="/" aria-label="Tech Adivas home"><span className="logo-crop"><img src="/brand/original-logo.png" alt="Tech Adivas · Follow your vision" width="768" height="512"/></span></a>;}
export function Header({active=''}:{active?:string}){return <MarketingNavigation brand={<Logo/>}><a className={active==='services'?'active':''} aria-current={active==='services'?'page':undefined} href="/services">Engineering services</a><a href="/#approach">Our approach</a><a className="nav-cta" href="/contact">Discuss a project <ArrowUpRight size={17}/></a></MarketingNavigation>;}
export function Footer(){return <footer className="footer premium-footer"><div className="wrap footer-top"><div><Logo/><p>Follow your vision.</p><span className="muted">Engineering better business.<br/>Inspiring what comes next.</span></div><div><span className="eyebrow">EXPLORE</span><a href="/services">Software & solutions</a><a href="/#approach">Delivery approach</a><a href="/contact">Project enquiries</a><a href="/privacy">Privacy</a></div><div><span className="eyebrow">START A CONVERSATION</span><a href="mailto:info@techadivas.com">info@techadivas.com <ArrowUpRight size={15}/></a><address>{company.address}</address><a href={company.phoneLink}>{company.phone}</a><a href="/contact">Send an enquiry <ArrowRight size={15}/></a></div></div><div className="wrap footer-bottom"><span>© {new Date().getFullYear()} Tech Adivas Software Solutions Pvt Ltd</span><span>Built around people. Designed for possibility.</span><a href="/school">Visit ADIVAS education ↗</a></div></footer>;}
export function Art({compact=false}:{compact?:boolean}){return <div className={'future-art premium-art '+(compact?'compact':'')}><img src="/brand/ai-intelligence-v3.webp" width="1448" height="1086" alt="AI neural processor connected to software, workflow and learning modules" fetchPriority="high" decoding="async"/></div>;}
const services=[{icon:Code2,title:'Software that fits your business',copy:'Web, mobile and enterprise applications designed around the way your business works.',tags:'Web & mobile · Java · Full Stack'},{icon:Sparkles,title:'AI with a practical purpose',copy:'Identify useful opportunities for AI, simplify workflows and keep people in control.',tags:'AI workflows · Integrations · Automation'},{icon:Cloud,title:'Cloud, built for confidence',copy:'Design, modernise and operate applications with security, reliability and cost awareness.',tags:'AWS · DevOps · Application modernisation'}];
export function ServicesList(){return <div className="service-list">{services.map((s,i)=><a className="service-row" href={'/contact?interest='+encodeURIComponent(s.title)} key={s.title}><span className="service-num">0{i+1}</span><div className="service-text"><h3>{s.title}</h3><p>{s.copy}</p><span>{s.tags}</span></div><s.icon className="service-icon" size={35}/><ArrowUpRight size={25}/></a>)}</div>;}
function CTA({school=false}:{school?:boolean}){return <section className="wrap final-cta"><span className="eyebrow">YOUR NEXT CHAPTER STARTS WITH A CONVERSATION</span><h2>{school?'Your next step':'What do you want'}<br/>{school?<span>can start here.</span>:<>to make <span>possible?</span></>}</h2><a className="button primary" href={'/contact'+(school?'?interest=Course%20enquiry':'')}>{school?'Talk to our learning team':"Let's explore it"}<ArrowUpRight size={20}/></a></section>;}
export function Services(){return <><Header active="services"/><main id="main"><section className="wrap page-hero"><span className="eyebrow">TECH ADIVAS / SOFTWARE & SOLUTIONS</span><h1>Built for business.<br/><span>Ready for what’s next.</span></h1><div className="page-intro"><p>Build a new product. Modernise an existing system. Make an everyday workflow easier.</p><a className="button primary" href="/contact?interest=Software%20project">Discuss your project <ArrowUpRight size={19}/></a></div></section><section className="wrap section top-border"><ServiceStudio/></section><section className="wrap delivery-section"><div><span className="eyebrow">FROM IDEA TO OPERATIONS</span><h2>Built for the<br/>real world.</h2><p>Clear architecture. Maintainable code.<br/>A delivery approach you can follow.</p></div><div className="delivery-grid">{[{i:Layers3,t:'Applications & integrations',p:'Web platforms, mobile experiences, APIs and integrations that connect your business systems.'},{i:Cloud,t:'Modernisation & cloud',p:'Application assessment, migration planning, cloud infrastructure and release automation.'},{i:ShieldCheck,t:'Reliable engineering',p:'Security, performance, testing and observability considered throughout development.'},{i:Sparkles,t:'Practical AI workflows',p:'Explore where AI can reduce manual effort with validation, review and clear boundaries.'}].map(x=><article key={x.t}><x.i size={25}/><h3>{x.t}</h3><p>{x.p}</p></article>)}</div></section><section className="wrap section"><span className="eyebrow">WORK WITH US</span><div className="engagements">{[{t:'A focused project',p:'A defined goal, a clear scope and a delivery plan for your next product or improvement.'},{t:'Ongoing engineering',p:'Development and improvement support for teams that need a dependable technical partner.'},{t:'Architecture & guidance',p:'Experienced input for technical decisions, system design and modernisation planning.'}].map((x,i)=><article key={x.t}><span>0{i+1}</span><h3>{x.t}</h3><p>{x.p}</p></article>)}</div></section><CTA/></main><Footer/></>;}
export {School} from './education';
export function Contact({education=false}:{education?:boolean}) {
  const [status,setStatus]=useState('');
  const [busy,setBusy]=useState(false);
  const [done,setDone]=useState(false);
  const [interest,setInterest]=useState('');
  const [audience,setAudience]=useState('');
  const [goal,setGoal]=useState('');
  const [source,setSource]=useState('');
  const success=useRef<HTMLHeadingElement>(null),submitting=useRef(false);
  useEffect(()=>{if(done)success.current?.focus()},[done]);
  useEffect(()=>{
    const query=new URLSearchParams(location.search);
    setInterest((query.get('interest')||'').slice(0,100));
    setGoal((query.get('goal')||'').slice(0,240));
    const pathway=query.get('audience');
    if(pathway&&['school','college','professional'].includes(pathway))setAudience(pathway);
    const origin=query.get('source');
    if(origin&&['business-challenge','course-finder','course-catalogue','career-guidance'].includes(origin))setSource(origin);
  },[]);
  async function submit(event:React.FormEvent<HTMLFormElement>){
    event.preventDefault();
    if(submitting.current)return;
    const form=event.currentTarget;
    const data=Object.fromEntries(new FormData(form));
    if(!validPhone(String(data.phone||''))){setStatus('Enter a phone number with 7 to 15 digits.');form.querySelector<HTMLInputElement>('[name=phone]')?.focus();return;}
    submitting.current=true;setBusy(true);setStatus('');
    const context=[
      source?'Enquiry path: '+source:'',
      goal?'Starting goal: '+goal:'',
      education&&data.audience?'Learner pathway: '+data.audience:'',
      education&&data.mode?'Preferred teaching mode: '+data.mode:'',
      !education&&data.company?'Company: '+String(data.company).trim():'',
      !education&&data.stage?'Project stage: '+data.stage:''
    ].filter(Boolean).join('\n');
    const message=(context?context+'\n\n':'')+String(data.message||'');
    try{
      const result=await requestJSON('/api/portal',{...data,message,consent:data.consent==='yes',action:'enquiry',education});
      if(!result.ok)throw new Error('We could not save this enquiry. Please try again.');
      setDone(true);
    }catch(error){setStatus(error instanceof Error?error.message:'Please try again.');}
    finally{submitting.current=false;setBusy(false);}
  }
  const agenda=education?['Your current skills, interests and available time','Suitable starting points and required foundations','Teaching mode, eligibility and batch availability']:['The business task and the people it affects','Your current systems, constraints and priorities','A useful starting point, scope and next steps'];
  const interests=Array.from(new Set([...(education?['Course guidance','Career guidance','Course enquiry','Learner access']:['Software product development','Workflow & automation','Application modernisation','AI workflow assessment','Cloud & DevOps','Partnership']),'Something else',...(interest?[interest]:[])]));
  return <>{education?<EducationHeader/>:<Header/>}<main id="main" className={'wrap contact-page '+(education?'education-contact':'engineering-contact')}>
    <div className="contact-copy"><span className="eyebrow">{education?'A GOAL. A CONVERSATION. A LEARNING PLAN.':'YOUR BUSINESS GOAL COMES FIRST'}</span>
      <h1>{education?<>Find a course.<br/><span>Find your next step.</span></>:<>Bring the challenge.<br/><span>Let’s shape the plan.</span></>}</h1>
      <p>{education?'Tell us what you want to learn and where you are starting. The ADIVAS team can help you discuss the options before choosing a programme.':'Tell us what you want to build or improve. Your enquiry helps us understand the business need before discussing fit, scope and a sensible next move.'}</p>
      <div className="conversation-agenda"><strong>{education?'What the learning team can discuss':'What the first conversation can clarify'}</strong><ol>{agenda.map(x=><li key={x}>{x}</li>)}</ol></div>
      <div className="contact-detail"><Phone size={22}/><div><span>{education?'CALL THE LEARNING TEAM':'CALL THE OFFICE'}</span><a href={company.phoneLink}>{company.phone}</a></div></div>
      <div className="contact-detail"><Mail size={22}/><div><span>WRITE TO US</span><a href="mailto:info@techadivas.com">info@techadivas.com</a></div></div>
      <div className="contact-detail"><MapPin size={22}/><div><span>{education?'MEET THE INSTITUTE':'BASED IN'}</span><address>{company.address}</address><a className="text-link directions-link" href={company.map} target="_blank" rel="noopener noreferrer">Get directions <ArrowUpRight size={15}/></a></div></div>
    </div>
    <div className="contact-form-box">{done?<div className="success-panel" role="status"><div className="success-icon"><Check size={32}/></div><h2 ref={success} tabIndex={-1}>{education?'Your learning enquiry is saved.':'Your project enquiry is saved.'}</h2><p>Your message is available for the {education?'ADIVAS learning':'Tech Adivas engineering'} team to review.</p><p className="success-followup">{education?'For current batch availability or a time-sensitive question, call the institute on 79044 90016.':'For a time-sensitive question, you can also write directly to the address below.'}</p><a className="text-link" href={education?'tel:+917904490016':'mailto:info@techadivas.com'}>{education?'Call the learning team':'info@techadivas.com'}<ArrowUpRight size={18}/></a><a className="button primary" href={education?'/school':'/'}>Back to home <ArrowRight size={18}/></a></div>:<form onSubmit={submit} aria-busy={busy}>
      <h2>{education?'Let’s understand your learning goal.':'Tell us what needs to work better.'}</h2><p className="muted">{education?'A few details will help the institute guide the next conversation.':'A short outline is enough to start. You do not need a finished specification.'}</p>
      {goal?<div className="enquiry-context"><span>Your chosen starting point</span><p>{goal}</p></div>:null}
      <label>{education?'Your name / parent or guardian name':'Your name'}<input name="name" autoComplete="name" required maxLength={100} placeholder="How should we address you?"/></label>
      <div className="form-row"><label>Email<input name="email" type="email" autoComplete="email" required maxLength={200} placeholder={education?'you@example.com':'you@company.com'}/></label><label>Phone<input name="phone" type="tel" autoComplete="tel" required maxLength={25} placeholder="Your contact number"/></label></div>
      {education?<div className="form-row"><label>Learner pathway <span className="optional">(optional)</span><select name="audience" value={audience} onChange={e=>setAudience(e.target.value)}><option value="">Choose a starting point</option><option value="school">School student / parent</option><option value="college">College student</option><option value="professional">Working professional</option></select></label><label>Teaching mode <span className="optional">(optional)</span><select name="mode" defaultValue=""><option value="">Discuss with the institute</option><option>Online batch</option><option>Offline batch in Madurai</option></select></label></div>:<div className="form-row"><label>Company <span className="optional">(optional)</span><input name="company" autoComplete="organization" maxLength={120} placeholder="Your company or team"/></label><label>Project stage <span className="optional">(optional)</span><select name="stage" defaultValue=""><option value="">Choose if useful</option><option>Exploring an idea</option><option>Planning a project</option><option>Improving an existing system</option><option>Looking for ongoing support</option></select></label></div>}
      <label>I’m interested in<select name="interest" required value={interest} onChange={e=>setInterest(e.target.value)}><option value="" disabled>Select a direction</option>{interests.map(x=><option key={x}>{x}</option>)}</select></label>
      <label>{education?'What would you like to learn?':'What is the challenge or goal?'}<textarea name="message" rows={4} required maxLength={1300} placeholder={education?'Your current skills, the goal you have in mind and your available time…':'What happens today, what should improve and any important timing or constraints…'}/><span className="field-hint">{education?'You can ask about eligibility, course content or batch timings.':'A few clear sentences will help us prepare a relevant conversation.'}</span></label>
      <label className="honeypot" aria-hidden="true">Website<input name="website" tabIndex={-1} autoComplete="off"/></label>
      <label className="consent"><input type="checkbox" name="consent" value="yes" required/>I agree to be contacted about this enquiry.</label><p className="form-note">Your details are used to respond to this enquiry and are available to {education?'authorised institute staff':'the authorised Tech Adivas team'}. <a href={education?'/school/privacy':'/privacy'}>Read the privacy information</a>.</p>
      {status?<p className="error" role="alert">{status}</p>:null}<button className="button primary" disabled={busy}>{busy?'Saving your enquiry…':education?'Request course guidance':'Start a project conversation'}<ArrowUpRight size={19}/></button>
    </form>}</div>
  </main>{education?<EducationFooter/>:<Footer/>}</>;
}
