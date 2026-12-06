'use client';
import {Spotlight} from './spotlight';
import {ClickTracker, LandingTracker} from './track';
import {OFFICE_ADDRESS, CONTACT_PHONE, CONTACT_PHONE_LABEL, OPENING_HOURS_TEXT} from '@/lib/site';
import {SessionNav} from './session';
import {useState} from 'react';
import {ArrowUpRight,ChevronDown,Menu,X,Phone,MapPin,Clock} from 'lucide-react';
import {WhatsAppCta} from './whatsapp-cta';
import {SearchPalette} from './search-palette';
import {BrandMark} from './brand';
import {ThemeButton} from './theme-toggle';
import './styles/ui.css';
export function EducationLogo(){return <a href="/school" className="ui-logo" aria-label="ADIVAS School of Future Technologies home"><BrandMark size={44} className="education-mark"/><span><strong>ADIVAS</strong><small>School of Future Technologies</small></span></a>;}
export function EducationHeader(){const[open,setOpen]=useState(false);return <><Spotlight/><a className="skip" href="#main">Skip to content</a><header className="ui-hd"><div className="ui-hd__in"><EducationLogo/><nav id="education-nav" className={open?'ui-nav open':'ui-nav'} aria-label="Education navigation" onClick={()=>setOpen(false)}><div className="ui-dd"><a href="/school/learning-paths" aria-haspopup="true">Learn <ChevronDown size={16} aria-hidden="true"/></a><ul className="ui-dd__menu"><li><a href="/school/courses">Courses</a></li><li><a href="/school/programmes">Programmes</a></li></ul></div><a href="/school/path">Find my course</a><a href="/school/how-you-learn">How it works</a><a href="/school/help">Help</a><SessionNav/><a className="nav-cta" href="/school/contact">Contact us <ArrowUpRight size={16}/></a></nav><div className="ui-hd__actions"><SearchPalette/><ThemeButton/><button className="ui-menu" aria-label={open?'Close education navigation':'Open education navigation'} aria-expanded={open} aria-controls="education-nav" onClick={()=>setOpen(!open)}>{open?<X/>:<Menu/>}</button></div></div></header></>;}
const FOOT: {h: string; links: [string, string][]}[] = [
  {h: 'Learn', links: [['/school/courses', 'Courses'], ['/school/programmes', 'Programmes'], ['/school/path', 'Find my course'], ['/school/diagnostic', 'Diagnostic']]},
  {h: 'Explore', links: [['/school/how-you-learn', 'How it works'], ['/school/certificates', 'Certificates'], ['/school/proof', 'Proof of competence'], ['/school/admissions', 'Admissions']]},
  {h: 'Help', links: [['/school/help', 'Help'], ['/school/contact', 'Contact'], ['/learn', 'Login']]},
];
/** The school footer: brand block (logo, one line, address, hours, phone, a WhatsApp button), three link columns and a slim bottom bar. Styles: styles/ui.css. */
export function EducationFooter(){return <><ClickTracker /><LandingTracker /><footer className="ui-ft"><div className="ui-ft__in"><div><EducationLogo/><p className="ui-ft__about">An educational initiative backed by Tech Adivas Software Solutions Pvt Ltd.</p><ul className="ui-ft__contact"><li><MapPin size={16} aria-hidden="true"/><address>{OFFICE_ADDRESS.line1},<br/>{OFFICE_ADDRESS.line2},<br/>{OFFICE_ADDRESS.line3}</address></li><li><Clock size={16} aria-hidden="true"/><span>{OPENING_HOURS_TEXT.split(' · ').map((l, i) => <span key={l}>{i > 0 && <br/>}{l}</span>)}</span></li><li><Phone size={16} aria-hidden="true"/><a href={`tel:${CONTACT_PHONE}`}>{CONTACT_PHONE_LABEL}</a></li></ul><WhatsAppCta kind="counselling" label="Talk to a counsellor" className="ui-btn ui-btn--sm" /></div><nav aria-label="Footer"><div className="ui-ft__cols">{FOOT.map(c=><div key={c.h}><h2 className="ui-ft__h">{c.h}</h2><ul className="ui-ft__nav">{c.links.map(([href,label])=><li key={href}><a href={href}>{label}</a></li>)}</ul></div>)}</div></nav></div><div className="ui-ft__bar"><div><span>© {new Date().getFullYear()} ADIVAS School of Future Technologies</span><a href="/school/privacy">Privacy</a><a href="/terms">Terms</a><strong>Your Future, Made by You</strong></div></div></footer></>;}
