import {EducationHeader, EducationFooter} from '@/app/education';
import {pageMeta} from '@/lib/seo';
import '@/app/styles/ui.css';
import {MapPin, CalendarDays, Users, Laptop} from 'lucide-react';
import {Features} from '@/app/page-blocks';
export const metadata = pageMeta({title: 'Saturday Technical Debugging Clinic', description: 'Bring a failing script or a confusing log to Anna Nagar, Madurai. A practising engineer guides you with questions, not answers.', path: '/school/clinic'});

export default function Page() {
  return <><EducationHeader />
    <main id="main" className="ui"><header className="ui-phero"><div className="ui-phero__in">
      <ol className="ui-crumbs" aria-label="Breadcrumb"><li><a href="/school">ADIVAS</a></li><li aria-current="page">Clinic</li></ol>
      <p className="ui-eyebrow">Saturday Technical Debugging Clinic</p>
      <h1>Bring a bug. Leave with a method.</h1>
      <p className="ui-lede">Bring a failing script, a confusing log or a system you cannot explain. A practising engineer guides you with questions, not answers, so you learn how to find the cause yourself.</p>
    </div></header><div className="ui-wrap">
      <Features cols={4} items={[
        {icon: MapPin, t: 'Where', d: 'Anna Nagar, Madurai'},
        {icon: CalendarDays, t: 'When', d: 'Saturdays. A counsellor confirms your time when you ask for a seat.'},
        {icon: Users, t: 'Who it is for', d: 'Learners who completed the diagnostic, and anyone with a real bug to bring.'},
        {icon: Laptop, t: 'What to bring', d: 'A laptop, and the code or logs you are stuck on. Remove passwords and personal data first.'},
      ]} />
      <p className="ui-actions"><a className="ui-btn" href="/school/contact?interest=Saturday%20Technical%20Debugging%20Clinic">Request a seat</a><a className="ui-btn ui-btn--ghost" href="/school/diagnostic">Take the diagnostic first</a></p>
      <p className="ui-hint">Seats are limited so every person gets individual attention.</p>
    </div></main><EducationFooter /></>;
}
