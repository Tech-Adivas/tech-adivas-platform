import './auth.css';
import {ShieldCheck, GraduationCap, Users, BriefcaseBusiness} from 'lucide-react';
import {BrandMark} from './brand';

/** Shared layout for every sign-in related screen: a brand panel and a focused card. */
export function AuthShell({children, wide = false}: {children: React.ReactNode; wide?: boolean}) {
  return (
    <div className="au">
      <aside className="au-brand" aria-label="About the ADIVAS workspace">
        <a className="au-logo" href="/school" aria-label="ADIVAS School of Future Technologies, home"><BrandMark size={44} /><span><strong>ADIVAS</strong>{' '}<small>School of Future Technologies</small></span></a>
        <div className="au-pitch">
          <p className="au-eyebrow">The ADIVAS workspace</p>
          <h2>One secure place for learning and the people who run it.</h2>
          <ul>
            <li><GraduationCap size={20} aria-hidden="true" /><div><strong>Learners</strong><span>Courses, quiz assessments and progress.</span></div></li>
            <li><Users size={20} aria-hidden="true" /><div><strong>Trainers and parents</strong><span>Batches, feedback, attendance and a linked child's progress.</span></div></li>
            <li><BriefcaseBusiness size={20} aria-hidden="true" /><div><strong>Institute staff</strong><span>Admissions, academics, certificates and reporting.</span></div></li>
          </ul>
        </div>
        <p className="au-foot"><ShieldCheck size={16} aria-hidden="true" /> Access is by invitation. Records are protected by role-based permissions and an audit trail.<br /><strong>Authorized Study Centre of TCPS IT Education Pvt Ltd</strong></p>
      </aside>
      <main id="main" className="au-main"><div className={'au-card' + (wide ? ' wide' : '')}>{children}</div></main>
    </div>
  );
}
