import {ArrowUpRight, Sparkles, Layers, Route, ShieldCheck, BookOpen, FlaskConical, BadgeCheck, MonitorCheck, FileText} from 'lucide-react';
import {EducationHeader, EducationFooter} from './education';
import {QuickContact} from './quick-contact';
import {JsonLd} from './json-ld';
import {courses, levelLabel} from '@/lib/taxonomy';
import {homeAreas} from '@/lib/home-areas';
import {loadCourseContent} from '@/lib/course-content-server';
import {database} from '@/lib/security';
import {openBatches} from '@/lib/ops';
import {modeLabel} from '@/lib/batch-labels';
import {faqLd} from '@/lib/seo';
import {CONTACT_PHONE, CONTACT_PHONE_LABEL, OFFICE_ADDRESS} from '@/lib/site';
import {audiences} from '@/lib/audiences';
import {flagshipRoutes, routeCommitment} from '@/lib/flagship-routes';
import {AskAdivas, TryIt, type TryQ} from './genz-home';
import {goals, homeCourses} from '@/lib/genz-home';

/** Three real school-level practice questions (English and Tamil) from AI, Generative AI and accounting courses, for "Try it in 60 seconds". */
function tryQuestions(): TryQ[] {
  const out: TryQ[] = [];
  for (const id of ['ai-explorers-kids', 'generative-ai', 'tally-prime-gst']) {
    const c = loadCourseContent(id), q = c?.questions.find(q => q.tier === 'school' && q.type === 'mcq' && !q.diagram && !q.scope && q.en.q.length < 160 && typeof q.answer === 'number' && q.en.options && q.ta.options);
    const title = courses.find(x => x.id === id)?.title;
    if (q && title) out.push({course: title.replace(/ \(.*\)/, ''), courseId: id, answer: q.answer as number, en: {q: q.en.q, options: q.en.options!, explain: q.en.explain}, ta: {q: q.ta.q, options: q.ta.options!, explain: q.ta.explain}});
  }
  return out;
}

/** The four stages every course follows. Plain English on purpose (no Tamil here): short, scannable, and no track or connector between the cards. */
const stages = [
  {n: 1, i: BookOpen, t: 'Learn', d: 'Understand the concept.'},
  {n: 2, i: FlaskConical, t: 'Practise', d: 'Apply your skills through guided labs.'},
  {n: 3, i: BadgeCheck, t: 'Checkpoint', d: 'Validate your understanding.'},
  {n: 4, i: MonitorCheck, t: 'Portfolio Project', d: 'Build and demonstrate your work.'},
];

export async function SchoolHome() {
  // Batches open for admission right now (real records only; the section is left out when there are none or the database is unavailable)
  let open: any[] = []; try { open = await openBatches(database(), 2); } catch { open = []; }
  const day = (ms: number) => new Date(Number(ms)).toLocaleDateString('en-IN', {timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short', year: 'numeric'});
  const hc = homeCourses(), tq = tryQuestions();
  const areas = homeAreas();
  const examples = ['ai-explorers-kids', 'data-analytics-power-bi', 'generative-ai', 'tally-prime-gst'].map(id => { const c = loadCourseContent(id), p = c?.projects?.[0], co = courses.find(x => x.id === id); return c && p && co ? {id, course: co.title, level: levelLabel(co.level), title: p.title, problem: p.problem.length > 190 ? p.problem.slice(0, p.problem.lastIndexOf(' ', 188)) + '…' : p.problem} : null; }).filter(Boolean) as {id: string; course: string; level: string; title: string; problem: string}[];
  const faqs: [string, string][] = [
    ['Which course should I choose?', 'Start with your goal: pick one of the six options above, or use the learning-path finder. You see suggestions with reasons straight away, before giving any contact details. A counsellor can then confirm the right starting point.'],
    ['How much do courses cost?', 'Fees depend on the programme and batch. A counsellor shares current fees, batch timings and a suitable learning plan when you ask. Asking does not commit you to anything.'],
    ['Will I get a certificate?', 'Yes, an ADIVAS institute certificate when the course requirements are met. It is not an external or vendor qualification, and anyone can verify it with its code.'],
    ['Do you guarantee a job?', 'No. We prepare you for employment; we do not guarantee employment. College and working learners get a resume builder, AI mock-interview practice, the Skill Passport and openings shared with ADIVAS.'],
    ['Is teaching in Tamil?', 'Courses are taught in English. School-level practice questions, quizzes and explanations can also be switched to Tamil.'],
  ];
  return <>
    <EducationHeader />
    <JsonLd data={faqLd(faqs)} />
    <main id="main" className="sh">
      <section className="rh" aria-labelledby="sh-h1"><div className="rh-in solo"><div className="rh-copy">
        <p className="rh-kicker">ADIVAS School of Future Technologies · Madurai</p>
        <h1 id="sh-h1">Build skills<br /><em>you can show.</em></h1>
        <p className="rh-lede">Practical AI, coding, data, design and accounting programmes for school, college and working learners in Madurai.</p>
        <div className="rh-cta">
          <a className="sh-btn red" href="/school/path" data-ev="cta_finder">Find my learning path <ArrowUpRight size={18} aria-hidden="true" /></a>
          <a className="sh-btn line" href="#try" data-ev="cta_sample">Try a 60-second sample challenge</a>
        </div>
        <aside className="gz-ask sh-hero-contact" aria-label="Talk to ADIVAS">
          <p className="sh-hc-k">Prefer to talk?</p>
          <p>Ask about courses, fees and batch timings. A counsellor replies; nothing is booked until they confirm it with you.</p>
          <QuickContact />
          <a className="sh-hc-link" href="/school/contact?interest=Counselling">Request counselling →</a>
        </aside>
      </div></div></section>

      <section id="goals" className="sh-sec" aria-labelledby="sh-goals"><div className="sh-wrap">
        <p className="sh-eyebrow">Choose your goal</p>
        <h2 id="sh-goals">Who is the learning for?</h2>
        <ul className="sh-goals">{audiences.map(a => <li key={a.id}><a href={'/school/for/' + a.slug} data-ev="goal" data-ref={a.slug}><b>{a.label}</b><span>{a.intro}</span></a></li>)}</ul>
        <div className="sh-ask-row"><p className="sh-sub">Or describe your goal in your own words:</p><AskAdivas goals={goals} courses={hc} /></div>
      </div></section>

      <section id="routes" className="sh-sec sh-alt" aria-labelledby="sh-routes"><div className="sh-wrap">
        <p className="sh-eyebrow">Flagship routes</p>
        <h2 id="sh-routes">Eight routes through our programmes.</h2>
        <p className="sh-sub">Each route puts existing ADIVAS programmes in order for one kind of learner, with the starting knowledge you need and what you will build.</p>
        <ul className="fr-grid">{flagshipRoutes.map(r => { const m = routeCommitment(r); return <li key={r.id}><a href={'/school/routes/' + r.id}><b>{r.title}</b><span>{r.short}</span><em>{m.weeks} weeks · {m.hours} training hours</em></a></li>; })}</ul>
        <p className="sh-subj">Know what you want? Browse by subject: {areas.map((a, i) => <span key={a.id}>{i ? ' · ' : ''}<a href={a.href}>{a.label}</a></span>)} · <a href="/school/courses">all {courses.length} programmes</a></p>
        {open.length > 0 && <div className="sh-open"><h3>Batches starting soon</h3><ul className="sh-open-list">{open.map(b => <li key={b.code}>
          <div><strong><a href={'/school/courses/' + b.course_id}>{b.course_title}</a></strong><span>{modeLabel(b.mode)} · starts {day(b.starts_on)} · {b.seats_left} {Number(b.seats_left) === 1 ? 'seat' : 'seats'} left</span></div>
          <a className="sh-btn red" href={'/school/contact?interest=' + encodeURIComponent(b.course_title) + '&batch=' + encodeURIComponent(b.code)}>Ask about this batch</a></li>)}</ul></div>}
      </div></section>

      {examples.length > 0 && <section className="sh-sec" aria-labelledby="sh-build"><div className="sh-wrap">
        <p className="sh-eyebrow">What learners build</p>
        <h2 id="sh-build">Every course ends in a Portfolio Project.</h2>
        <p className="sh-sub">These are project briefs from the course outlines, so you can see the kind of work you will do. They are not finished student work.</p>
        <ul className="sh-proj">{examples.map(e => <li key={e.id}><span className="sh-proj-k">Project brief · {e.level}</span><b>{e.title}</b><p>{e.problem}</p><a href={'/school/courses/' + e.id}>{e.course} →</a></li>)}</ul>
      </div></section>}

      <section className="sh-sec sh-alt" aria-labelledby="sh-learn"><div className="sh-wrap">
        <p className="sh-eyebrow">How you learn</p>
        <h2 id="sh-learn">Learn, practise, checkpoint, Portfolio Project.</h2>
        <ol className="sh-stages">{stages.map(s => <li key={s.t} className="sh-stage"><span className="sh-stage-n">Stage {s.n}</span><s.i size={28} strokeWidth={1.7} aria-hidden="true" /><h3>{s.t}</h3><p>{s.d}</p></li>)}</ol>
        <p className="sh-sub sh-after">Say how sure you are before you check an answer, so you and your trainer can spot what you think you know but do not.</p>
      </div></section>

      <section className="sh-facts" aria-label="ADIVAS at a glance">
        <ul className="sh-wrap">
          <li><span className="sh-fi" aria-hidden="true"><BookOpen size={20} /></span><strong>{courses.length}</strong><span>programmes in the current catalogue</span></li>
          <li><span className="sh-fi" aria-hidden="true"><Sparkles size={20} /></span><strong>{Object.values(hc).filter(c => c.ai).length}</strong><span>AI programmes, from kids to working professionals</span></li>
          <li><span className="sh-fi" aria-hidden="true"><Layers size={20} /></span><strong>{areas.length}</strong><span>subject areas, from digital basics to cloud</span></li>
          <li><span className="sh-fi" aria-hidden="true"><Route size={20} /></span><strong>{flagshipRoutes.length}</strong><span>flagship learning routes</span></li>
        </ul>
      </section>

      <section className="sh-sec" aria-labelledby="sh-trust2"><div className="sh-wrap">
        <p className="sh-eyebrow">Certificates and career support</p>
        <h2 id="sh-trust2">Clear about what you get.</h2>
        <ul className="sh-why">
          <li><BadgeCheck size={24} strokeWidth={1.7} aria-hidden="true" /><h3>Institute certificate</h3><p>Issued by ADIVAS when the course requirements are met, and verifiable by code. Not an external or vendor qualification.</p><a href="/school/certificates">How certificates work →</a></li>
          <li><FileText size={24} strokeWidth={1.7} aria-hidden="true" /><h3>Career support</h3><p>A resume builder, AI mock-interview practice, the Skill Passport and openings shared with ADIVAS, for college and working learners.</p><a href="/school/placements">Placement assistance →</a></li>
          <li><ShieldCheck size={24} strokeWidth={1.7} aria-hidden="true" /><h3>Honest by design</h3><p>We prepare you for employment; we do not guarantee employment. Our course outlines are drafts under academic review, and every course page says so.</p><a href="/school/how-you-learn">How learning works →</a></li>
        </ul>
      </div></section>

      {tq.length > 0 && <section id="try" className="sh-sec sh-alt" aria-labelledby="sh-try"><div className="sh-wrap">
        <p className="sh-eyebrow">Sample challenge</p>
        <h2 id="sh-try">Try it in <em>60 seconds.</em></h2>
        <p className="sh-sub">Three school-level practice questions from our courses, in English or Tamil. No sign-up. Each question has a 60-second timer you can pause.</p>
        <TryIt questions={tq} />
        <p className="sh-sub sh-after">Want a fuller check at your level? <a href="/school/challenge">Take the Skill Challenge</a>.</p>
      </div></section>}

      <section className="sh-sec" aria-labelledby="sh-visit"><div className="sh-wrap sh-visit">
        <div>
          <p className="sh-eyebrow">Visit us in Madurai</p>
          <h2 id="sh-visit">ADIVAS School of Future Technologies</h2>
          <address>{OFFICE_ADDRESS.line1}<br />{OFFICE_ADDRESS.line2}<br />{OFFICE_ADDRESS.line3}</address>
          <p className="sh-sub">Call or WhatsApp <a href={`tel:${CONTACT_PHONE}`} data-ev="phone_click">{CONTACT_PHONE_LABEL}</a> before you visit so a counsellor is free to meet you.</p>
          <QuickContact />
        </div>
        <div className="sh-faq">
          <h2>Questions</h2>
          <dl className="fr-faq">{faqs.map(([q, a]) => <div key={q}><dt>{q}</dt><dd>{a}</dd></div>)}</dl>
        </div>
      </div></section>

      <section className="sh-sec sh-trust-wrap"><div className="sh-wrap sh-trust">
        <ShieldCheck size={30} strokeWidth={1.7} aria-hidden="true" />
        <div><h2>Find your starting point.</h2><p>See suggested programmes with reasons, what you will build and what to know first. No contact details needed to see them.</p></div>
        <a className="sh-btn red" href="/school/path" data-ev="cta_finder">Find my learning path <ArrowUpRight size={18} aria-hidden="true" /></a>
      </div>
      <p className="sh-wrap sh-assoc"><strong>Authorized Study Centre of TCPS IT Education Pvt Ltd</strong></p></section>
    </main>
    <EducationFooter />
  </>;
}
