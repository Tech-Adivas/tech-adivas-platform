import {EducationHeader, EducationFooter} from '@/app/education';
import {pageMeta} from '@/lib/seo';
import '@/app/next-hero.css';
export const metadata = pageMeta({title: 'Saturday Technical Debugging Clinic', description: 'Bring a failing script or a confusing log to Anna Nagar, Madurai. A practising engineer guides you with questions, not answers.', path: '/school/clinic'});

export default function Page() {
  return <><EducationHeader />
    <main id="main" className="nx"><div className="nx-wrap nx-sec">
      <p className="nx-kick">Saturday Technical Debugging Clinic</p>
      <h1>Bring a bug. Leave with a method.</h1>
      <p className="nx-lede">Bring a failing script, a confusing log or a system you cannot explain. A practising engineer guides you with questions, not answers, so you learn how to find the cause yourself.</p>
      <ul className="nx-later">
        <li><strong>Where</strong><span>Anna Nagar, Madurai</span></li>
        <li><strong>When</strong><span>Saturdays. A counsellor confirms your time when you ask for a seat.</span></li>
        <li><strong>Who it is for</strong><span>Learners who completed the diagnostic, and anyone with a real bug to bring.</span></li>
        <li><strong>What to bring</strong><span>A laptop, and the code or logs you are stuck on. Remove passwords and personal data first.</span></li>
      </ul>
      <p className="nx-cta"><a className="nx-btn" href="/school/contact?interest=Saturday%20Technical%20Debugging%20Clinic">Request a seat</a><a className="nx-ghost" href="/school/diagnostic">Take the diagnostic first</a></p>
      <p className="nx-note">Seats are limited so every person gets individual attention.</p>
    </div></main><EducationFooter /></>;
}
