import {ArrowUpRight, Sparkles, Compass, Languages, Layers, Route, ShieldCheck, Target, Users, BookOpen, FlaskConical, BadgeCheck, MonitorCheck, FileText, MessagesSquare} from 'lucide-react';
import {EducationHeader, EducationFooter} from './education';
import {RouteHero} from './route-hero';
import {FutureLabLazy} from './future-lab-lazy';
import {courses} from '@/lib/taxonomy';
import {homeAreas} from '@/lib/home-areas';
import {heroCourses} from '@/lib/route-hero';
import {loadCourseContent} from '@/lib/course-content-server';
import {database} from '@/lib/security';
import {openBatches} from '@/lib/ops';
import {modeLabel} from '@/lib/batch-labels';
import {AskAdivas, SkillMap, TryIt, type TryQ} from './genz-home';
import {goals, homeCourses, mapAI, mapOther} from '@/lib/genz-home';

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
  const areas = homeAreas(), byId = heroCourses(id => { const c = loadCourseContent(id), pr = c?.projects?.[0]; if (!c || !pr) return null; const cut = (t: string, n: number) => (t.length > n ? t.slice(0, t.lastIndexOf(' ', n - 1)).replace(/[,;:.]$/, '') + '…' : t); return {title: pr.title.replace(/:.*$/, ''), problem: cut(pr.problem, 150), fit: Object.fromEntries((c.audiences ?? []).map(a => [a.tier, a.fit]))}; });
  return <>
    <EducationHeader />
    <main id="main" className="sh">
      <RouteHero areas={areas} courses={byId} headline={<>Learn AI.<br /><em>Build your future.</em></>}
        lede="Tell us what you want to become. We map the skills, the courses and the first project you will build, from AI for kids to AI for working professionals."
        ask={<AskAdivas goals={goals} courses={hc} />} />

      {open.length > 0 && <section className="sh-sec sh-open" aria-labelledby="sh-open-h"><div className="sh-wrap">
        <p className="sh-eyebrow">Admissions open</p><h2 id="sh-open-h">Batches starting soon</h2>
        <ul className="sh-open-list">{open.map(b => <li key={b.code}>
          <div><strong><a href={'/school/courses/' + b.course_id}>{b.course_title}</a></strong><span>{modeLabel(b.mode)} · starts {day(b.starts_on)} · {b.seats_left} {Number(b.seats_left) === 1 ? 'seat' : 'seats'} left</span></div>
          <a className="sh-btn red" href={'/school/contact?interest=' + encodeURIComponent(b.course_title) + '&batch=' + encodeURIComponent(b.code)}>Enquire about this batch</a></li>)}</ul>
        <p className="sh-open-all"><a href="/school/courses">Or browse all {courses.length} programmes →</a></p>
      </div></section>}

      <section className="sh-facts" aria-label="ADIVAS at a glance">
        <ul className="sh-wrap">
          <li><span className="sh-fi" aria-hidden="true"><BookOpen size={20} /></span><strong>{courses.length}</strong><span>programmes with weekly labs and a portfolio project</span></li>
          <li><span className="sh-fi" aria-hidden="true"><Sparkles size={20} /></span><strong>{Object.values(hc).filter(c => c.ai).length}</strong><span>AI programmes, from kids to working professionals</span></li>
          <li><span className="sh-fi" aria-hidden="true"><Layers size={20} /></span><strong>{areas.length}</strong><span>subject areas, from digital basics to cloud</span></li>
          <li><span className="sh-fi" aria-hidden="true"><Users size={20} /></span><strong>3</strong><span>levels: School, College and Professional</span></li>
        </ul>
      </section>

      <section className="sh-sec" aria-labelledby="sh-learn">
        <div className="sh-wrap">
          <p className="sh-eyebrow">How you learn</p>
          <h2 id="sh-learn">Four stages in every course.</h2>
          <ol className="sh-stages">
            {stages.map(s => <li key={s.t} className="sh-stage"><span className="sh-stage-n">Stage {s.n}</span><s.i size={28} strokeWidth={1.7} aria-hidden="true" /><h3>{s.t}</h3><p>{s.d}</p></li>)}
          </ol>
        </div>
      </section>

      <section id="skill-map" className="sh-sec sh-alt" aria-labelledby="sh-map">
        <div className="sh-wrap">
          <p className="sh-eyebrow">Explore skills</p>
          <h2 id="sh-map">Your skill map, <em>AI at the centre.</em></h2>
          <p className="sh-sub">Every course is a stop on the map. Pick one to see what you will learn. AI routes glow red.</p>
          <SkillMap ai={mapAI} other={mapOther} courses={hc} />
        </div>
      </section>

      {tq.length > 0 && <section id="try" className="sh-sec" aria-labelledby="sh-try">
        <div className="sh-wrap">
          <p className="sh-eyebrow">Try a question</p>
          <h2 id="sh-try">Try it in <em>60 seconds.</em></h2>
          <p className="sh-sub">Real school-level practice questions from our courses, in English or Tamil. No sign-up.</p>
          <TryIt questions={tq} />
        </div>
      </section>}

      <section id="lab" className="sh-sec sh-alt" aria-labelledby="sh-lab">
        <div className="sh-wrap">
          <p className="sh-eyebrow">ADIVAS Future Lab</p>
          <h2 id="sh-lab">One idea. Many futures.</h2>
          <p className="sh-sub">Bring an idea. Leave with your first creation. Explore how design, code, data and AI work together in one connected, interactive scenario.</p>
          <FutureLabLazy />
        </div>
      </section>

      <section className="sh-sec" aria-labelledby="sh-subjects">
        <div className="sh-wrap">
          <p className="sh-eyebrow">Explore by subject</p>
          <h2 id="sh-subjects">What would you like to build?</h2>
          <ul className="sh-subjects">
            {areas.map(a => <li key={a.id}><a href={a.href}><b>{a.label}</b><span>You will build {a.builds}.</span><small>{a.courses} programme{a.courses === 1 ? '' : 's'} <ArrowUpRight size={14} aria-hidden="true" /></small></a></li>)}
          </ul>
        </div>
      </section>

      <section id="pathway" className="sh-sec sh-alt" aria-labelledby="sh-start">
        <div className="sh-wrap">
          <p className="sh-eyebrow">Where to start</p>
          <h2 id="sh-start">Three ways to find the right programme.</h2>
          <p className="sh-sub">Each one is free and private, and takes a few minutes.</p>
          <div className="sh-routes">
            <a href="/school/path"><Route size={26} strokeWidth={1.7} aria-hidden="true" /><h3>Discover your learning path</h3><p>Tell us your level, interests and how long you want to study. You get suggestions with the reasons, what you will build and what to know first.</p><span>Find my path <ArrowUpRight size={16} aria-hidden="true" /></span></a>
            <a href="/school/challenge"><Target size={26} strokeWidth={1.7} aria-hidden="true" /><h3>Skill Challenge</h3><p>Fifteen practical questions at your level, including diagram questions. You see how you did and get an explained learning roadmap.</p><span>Try the challenge <ArrowUpRight size={16} aria-hidden="true" /></span></a>
            <a href="/school/contact?interest=Course%20guidance"><Users size={26} strokeWidth={1.7} aria-hidden="true" /><h3>Speak to a counsellor</h3><p>Prefer to talk it through? A counsellor will help you choose and explain fees, batches and timings.</p><span>Request a call <ArrowUpRight size={16} aria-hidden="true" /></span></a>
          </div>
        </div>
      </section>

      <section className="sh-sec" aria-labelledby="sh-why">
        <div className="sh-wrap">
          <p className="sh-eyebrow">How learning works here</p>
          <h2 id="sh-why">Practice and evidence, not just lectures.</h2>
          <ul className="sh-why">
            <li><Layers size={24} strokeWidth={1.7} aria-hidden="true" /><h3>One skill, three levels</h3><p>Practice questions are written for School, College and Professional learners, so the same idea fits your starting point.</p></li>
            <li><Languages size={24} strokeWidth={1.7} aria-hidden="true" /><h3>Learn in English or Tamil</h3><p>Courses are taught in English. School-level practice questions, quizzes and explanations can also be switched to Tamil at any time.</p></li>
            <li><Target size={24} strokeWidth={1.7} aria-hidden="true" /><h3>Confidence, not just scores</h3><p>Say how sure you are before you check, and spot what you think you know but do not.</p></li>
          </ul>
        </div>
      </section>

      <section className="sh-sec sh-alt" aria-labelledby="sh-place">
        <div className="sh-wrap">
          <p className="sh-eyebrow">Placement assistance</p>
          <h2 id="sh-place">From learning to your first job.</h2>
          <ul className="sh-why">
            <li><FileText size={24} strokeWidth={1.7} aria-hidden="true" /><h3>Job-ready resume</h3><p>An ATS-friendly resume built around your projects, reviewed one to one.</p></li>
            <li><MessagesSquare size={24} strokeWidth={1.7} aria-hidden="true" /><h3>Mock interviews</h3><p>AI-supported practice interviews, then feedback from a person.</p></li>
            <li><BadgeCheck size={24} strokeWidth={1.7} aria-hidden="true" /><h3>Skill Passport and openings</h3><p>A verified record employers can check, and introductions to openings shared with ADIVAS.</p></li>
          </ul>
          <p style={{marginTop: 24}}><a className="sh-btn red" href="/school/placements">See placement assistance <ArrowUpRight size={16} aria-hidden="true" /></a></p>
        </div>
      </section>
      <section className="sh-sec sh-trust-wrap">
        <div className="sh-wrap sh-trust">
          <ShieldCheck size={30} strokeWidth={1.7} aria-hidden="true" />
          <div>
            <h2>Honest by design.</h2>
            <p>We do not promise jobs or placement. Our curriculum is a draft under academic review, and we say so on every course page. Your assessment feedback comes from a trainer, and you can always ask a counsellor before you decide.</p>
          </div>
          <a className="sh-btn red" href="/school/contact?interest=Course%20enquiry">Speak to our team <ArrowUpRight size={18} aria-hidden="true" /></a>
        </div>
        <p className="sh-wrap sh-assoc"><strong>Authorized Study Centre of TCPS IT Education Pvt Ltd</strong></p>
      </section>
    </main>
    <EducationFooter />
  </>;
}
