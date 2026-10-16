import type {Metadata} from 'next';
import {Award, BookOpenCheck, CalendarCheck, ClipboardCheck, Eye, FlaskConical, Gauge, MessageSquareText, Users} from 'lucide-react';
import {EducationFooter, EducationHeader} from '@/app/education';
import '@/app/guidance.css';
import {pageMeta} from '@/lib/seo';
import {JsonLd} from '@/app/json-ld';
import {faqLd} from '@/lib/seo';

export const metadata = pageMeta({title: 'How you learn', description: 'The ADIVAS learning journey: a weekly rhythm of lessons, guided practice and quiz assessments, trainer feedback, visible progress and a verifiable certificate.', path: '/school/how-you-learn'});

const steps = [
  {t: 'Talk to a counsellor', p: 'Choose a programme that suits your starting point. A counsellor confirms fees, batch dates, timings and entry requirements with you before you decide.'},
  {t: 'Join a batch', p: 'You are placed in a batch with a trainer and a class schedule. Your learner account opens your course space, timetable and notifications.'},
  {t: 'Learn week by week', p: 'Each week opens on schedule. Lessons and the weekly plan become visible as the week begins, so you always know what to do now and what is next.'},
  {t: 'Practise and get feedback', p: 'Practise with guided activities, then take syllabus-aligned quizzes with multiple question types. Results appear according to the institute’s release policy. School-level practice questions are available in Tamil and English.'},
  {t: 'See your progress', p: 'Your dashboard shows weeks completed, attendance, upcoming assessments and trainer feedback. Your Skill Passport shows each skill from explored to proven, based on your own work.'},
  {t: 'Finish with a certificate', p: 'When a programme is completed, a certificate is issued with a public verification page, so anyone you share it with can check it is genuine.'},
];
const week = [
  {b: 'Learn', p: 'Read the week’s lessons and theory. Each topic is written for the programme, and opens when its week begins.'},
  {b: 'Do', p: 'Work through the guided lab. This is where the idea becomes something you have actually built or configured.'},
  {b: 'Apply', p: 'Complete homework and the week’s deliverable. This is the evidence that goes into your Skill Passport.'},
  {b: 'Check', p: 'Take the checkpoint. Your trainer decides when results are released, so feedback arrives with context.'},
  {b: 'Review', p: 'Read trainer feedback, fix what needs fixing and mark the week complete before the next one opens.'},
];
const faq: [string, string][] = [
  ['What if I miss a class or fall behind?', 'Your dashboard shows how many weeks you are behind, and your trainer can see it too. Tell your trainer early, and ask the counsellor about catching up with a later session.'],
  ['Who sees my work and results?', 'You do, and your trainer. Practice and review notes are for you. If a parent or guardian is linked to your account, they can see your attendance, course progress, released results and trainer feedback, but not the work you submitted. You can stop sharing at any time.'],
  ['Are results shown straight away?', 'That depends on the assessment. A trainer chooses whether results appear immediately, after the assessment closes, or when they release them.'],
  ['Can I practise in Tamil?', 'School students (Classes 6–12) can switch practice questions, options and explanations between Tamil and English at any time. College and professional practice is in English.'],
  ['Do you promise a job?', 'No. We do not promise jobs, salaries or placement. Our curriculum is a draft under academic review, which we say on each course page. What we offer is structured practice, honest feedback and evidence of what you can do.'],
  ['Which programme should I start with?', 'Try the career guidance questionnaire for suggested starting points, or speak to a counsellor. Both are free.'],
];

export default function Page() {
  return <>
    <JsonLd data={faqLd(faq)} />
    <EducationHeader />
    <main id="main" className="gd">
      <section className="gd-hero"><div className="gd-wrap">
        <p className="gd-eyebrow">How you learn</p>
        <h1>Practice, feedback and proof of progress.</h1>
        <p className="gd-lede">Every programme runs on the same weekly rhythm: learn the idea, try it in a lab, apply it in your own work, check yourself and get a trainer’s feedback. You always know where you stand.</p>
        <p style={{marginTop: 24, display: 'flex', gap: 12, flexWrap: 'wrap'}}><a className="gd-btn" href="/school/courses">Explore programmes</a><a className="gd-btn alt" href="/school/career">Take the career guidance</a></p>
      </div></section>

      <section className="gd-sec"><div className="gd-wrap">
        <p className="gd-eyebrow">The journey</p>
        <h2>From first conversation to certificate.</h2>
        <ol className="hl-steps">{steps.map(s => <li key={s.t}><h3>{s.t}</h3><p>{s.p}</p></li>)}</ol>
      </div></section>

      <section className="gd-sec alt"><div className="gd-wrap">
        <p className="gd-eyebrow">A week at a glance</p>
        <h2>One rhythm, every week.</h2>
        <div className="hl-week">{week.map(w => <div key={w.b}><b>{w.b}</b><p>{w.p}</p></div>)}</div>
      </div></section>

      <section className="gd-sec"><div className="gd-wrap">
        <p className="gd-eyebrow">What supports you</p>
        <h2>Real feedback, visible progress.</h2>
        <div className="gd-grid four">
          <div className="gd-box"><span className="gd-ico"><ClipboardCheck size={22} aria-hidden="true" /></span><h3>Quiz assessments</h3><p>Academic staff review and approve quizzes before trainers assign them to batches. Learners see their results once released.</p></div>
          <div className="gd-box"><span className="gd-ico"><BookOpenCheck size={22} aria-hidden="true" /></span><h3>Practice and checkpoints</h3><p>Questions are drawn from a larger bank, so each attempt is different. Daily practice can be repeated as often as you like.</p></div>
          <div className="gd-box"><span className="gd-ico"><Gauge size={22} aria-hidden="true" /></span><h3>Skill Passport</h3><p>Skills move from explored, practising and proficient to proven as your submitted and accepted work builds up.</p></div>
          <div className="gd-box"><span className="gd-ico"><Award size={22} aria-hidden="true" /></span><h3>Verifiable certificate</h3><p>Certificates carry a code that anyone can check on a public verification page.</p></div>
          <div className="gd-box"><span className="gd-ico"><CalendarCheck size={22} aria-hidden="true" /></span><h3>Attendance and schedule</h3><p>Your timetable, next class and attendance are in one dashboard.</p></div>
          <div className="gd-box"><span className="gd-ico"><FlaskConical size={22} aria-hidden="true" /></span><h3>Hands-on labs</h3><p>Each week includes a lab so you build something before you are tested on it.</p></div>
          <div className="gd-box"><span className="gd-ico"><Users size={22} aria-hidden="true" /></span><h3>Family in the loop</h3><p>With consent, a parent or guardian can follow progress, and you can stop sharing any time.</p></div>
          <div className="gd-box"><span className="gd-ico"><Eye size={22} aria-hidden="true" /></span><h3>Honest by design</h3><p>No promises of jobs or placement. Draft curriculum is labelled as draft.</p></div>
        </div>
      </div></section>

      <section className="gd-sec alt"><div className="gd-wrap hl-faq">
        <p className="gd-eyebrow">Questions</p>
        <h2>Things learners ask.</h2>
        <div style={{marginTop: 24}}>{faq.map(([q, a]) => <details key={q}><summary>{q}</summary><p>{a}</p></details>)}</div>
      </div></section>

      <section className="gd-sec"><div className="gd-wrap">
        <div className="gd-cta"><div><h2><MessageSquareText size={26} aria-hidden="true" style={{verticalAlign: '-4px', marginRight: 8}} />Ready to see what fits you?</h2><p>A counsellor will help you choose a programme and explain fees, batch dates and timings.</p></div>
          <a className="gd-btn" href="/school/contact?interest=Course%20enquiry">Speak to ADIVAS</a></div>
      </div></section>
    </main>
    <EducationFooter />
  </>;
}
