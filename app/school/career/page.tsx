import type {Metadata} from 'next';
import {ClipboardList, Compass, Lock, Route, Sparkles, UserRound} from 'lucide-react';
import {EducationFooter, EducationHeader} from '@/app/education';
import {CareerGuidance} from '@/app/career-guidance';
import {total} from '@/lib/career-guidance';
import '@/app/guidance.css';
import {pageMeta} from '@/lib/seo';

export const metadata = pageMeta({title: 'Career guidance', description: 'A free 20-question guide with suggested starting programmes for school students, college students and professionals (Tamil is available for school students).', path: '/school/career'});

export default function Page() {
  return <>
    <EducationHeader />
    <main id="main" className="gd">
      <section className="gd-hero"><div className="gd-wrap">
        <p className="gd-eyebrow">Career guidance</p>
        <h1>Find a sensible place to start.</h1>
        <p className="gd-lede">Answer {total('school')} short questions about what you enjoy, what you want and your situation. You will get suggested programmes to look at first (school students can use Tamil or English). It takes about eight minutes and costs nothing.</p>
      </div></section>

      <section className="gd-sec"><div className="gd-wrap"><CareerGuidance /></div></section>

      <section className="gd-sec alt"><div className="gd-wrap">
        <p className="gd-eyebrow">How it works</p>
        <h2>Three kinds of questions, one clear next step.</h2>
        <div className="gd-grid">
          <div className="gd-box"><span className="gd-ico"><Compass size={22} aria-hidden="true" /></span><h3>What you enjoy</h3><p>Nine statements, one for each area: computer basics, programming, data and AI, accounts, design, hardware and security, cloud, digital business and communication. You say how much each sounds like you.</p></div>
          <div className="gd-box"><span className="gd-ico"><UserRound size={22} aria-hidden="true" /></span><h3>What you want</h3><p>Nine more statements about your goals in the same areas, worded for your stage: school, college or work. Together with the first nine, they show where your interest is strongest.</p></div>
          <div className="gd-box"><span className="gd-ico"><ClipboardList size={22} aria-hidden="true" /></span><h3>Your situation</h3><p>Two questions: how much experience you have with computers, and how many hours a week you could give. They decide the level to start at and whether a programme fits your week.</p></div>
        </div>
        <div className="gd-grid two">
          <div className="gd-box"><span className="gd-ico"><Lock size={22} aria-hidden="true" /></span><h3>Private by design</h3><p>Scoring happens in your browser. We do not store or receive your answers. They are saved on your own device so you can come back, and “Start again” clears them.</p></div>
          <div className="gd-box"><span className="gd-ico"><Route size={22} aria-hidden="true" /></span><h3>A suggestion, not a verdict</h3><p>Interests are a starting point. The result lists programmes from our catalogue at a level that suits your experience. A counsellor can talk it through, confirm fees and batch dates, and help you decide.</p></div>
        </div>
        <p style={{marginTop: 28}}><a className="gd-btn" href="/school/contact?interest=Career%20guidance"><Sparkles size={18} aria-hidden="true" /> Prefer to talk it through? Speak to a counsellor</a></p>
      </div></section>
    </main>
    <EducationFooter />
  </>;
}
