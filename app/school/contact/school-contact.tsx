'use client';
import {useEffect, useState} from 'react';
import {Mail, MapPin, Clock, Phone, MessageCircle} from 'lucide-react';
import {EducationHeader, EducationFooter} from '@/app/education';
import {LeadForm} from '@/app/lead-form';
import {OFFICE_ADDRESS, OPENING_HOURS_TEXT, CONTACT_PHONE, CONTACT_PHONE_LABEL, MAPS_HREF, whatsappHref} from '@/lib/site';
import '@/app/styles/ui.css';
import '@/app/styles/contact-premium.css';

/** The school's contact page: what to expect, ways to reach a counsellor, and the enquiry form. Query strings ?interest= and ?batch= are carried into the enquiry. */
export function SchoolContact() {
  const [interest, setInterest] = useState(''), [batch, setBatch] = useState('');
  useEffect(() => { const q = new URLSearchParams(location.search); const i = q.get('interest'), b = q.get('batch'); if (i) setInterest(i.slice(0, 100)); if (b) setBatch(b.slice(0, 40)); }, []);
  return <><EducationHeader />
    <main id="main" className="ui">
      <header className="ui-phero"><div className="ui-phero__in">
        <ol className="ui-crumbs" aria-label="Breadcrumb"><li><a href="/school">ADIVAS</a></li><li aria-current="page">Contact</li></ol>
        <p className="ui-eyebrow">Speak to a counsellor</p>
        <h1>Find the right starting point.</h1>
        <p className="ui-lede">Tell us what you want to learn and where you are today. A counsellor will help you choose a programme and explain fees, batches and timings.</p>
      </div></header>
      <div className="ui-wrap">
      <div className="ui-grid">
        <div>
          <ul className="ui-contact">
            <li><Phone size={20} aria-hidden="true" /><div><small>Phone</small><a href={`tel:${CONTACT_PHONE}`}>{CONTACT_PHONE_LABEL}</a></div></li>
            <li><MessageCircle size={20} aria-hidden="true" /><div><small>WhatsApp</small><a href={whatsappHref()} target="_blank" rel="noopener noreferrer">Message a counsellor</a></div></li>
            <li><Mail size={20} aria-hidden="true" /><div><small>Email</small><a href="mailto:contact@techadivas.com">contact@techadivas.com</a></div></li>
            <li><MapPin size={20} aria-hidden="true" /><div><small>Office</small><address>{OFFICE_ADDRESS.line1},<br />{OFFICE_ADDRESS.line2},<br />{OFFICE_ADDRESS.line3}</address><a href={MAPS_HREF} target="_blank" rel="noopener noreferrer">Directions</a></div></li>
            <li><Clock size={20} aria-hidden="true" /><div><small>Hours</small><span>{OPENING_HOURS_TEXT.split(' · ').map((l, i) => <span key={l}>{i > 0 && <br/>}{l}</span>)}</span></div></li>
          </ul>
          <section className="ui-next" aria-labelledby="next-h"><h2 id="next-h">What happens next</h2>
            <ol><li><b>Tell us</b><span>Share what you want to learn and where you are today.</span></li>
              <li><b>We call you back</b><span>A counsellor reaches you at the number you give.</span></li>
              <li><b>You get the details</b><span>Fee, batch dates, timings and entry level, with no payment needed to ask.</span></li></ol></section>
        </div>
        <aside className="ui-aside ui-aside--form" aria-label="Enquiry form">
          <LeadForm privacyHref="/school/privacy" org="ADIVAS" site="school" entry="contact-page" heading="Your details" context={[interest && 'Interested in: ' + interest, batch && 'Batch: ' + batch].filter(Boolean).join('\n')} />
        </aside>
      </div>
    </div></main><EducationFooter /></>;
}
