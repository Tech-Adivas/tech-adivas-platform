import {LeadForm} from '@/app/lead-form';
import {tcpsMeta} from '@/lib/tcps-seo';
import {CampusPhoto} from '@/app/campus-photo';
import {TCPS_SITE, tcpsCourses} from '@/lib/sites';
import {CONTACT_PHONE_LABEL, MAPS_HREF, OFFICE_ADDRESS, OPENING_HOURS} from '@/lib/site';

export const generateMetadata = () => tcpsMeta({title: 'Contact', description: 'Speak to a counsellor at the TCPS study centre in Anna Nagar, Madurai.', path: '/tcps/contact'});

export default function Page() {
  return (
    <>
      <div className="tc-page-head"><h1>Speak to a counsellor</h1><p className="tc-lede">Send your details and a counsellor will share course fees and batch dates, or call or visit us during opening hours.</p></div>
      <div className="tc-contact">
        <div className="tc-card-plain"><dl className="tc-info">
          <div><dt>Address</dt><dd>{OFFICE_ADDRESS.line1}<br />{OFFICE_ADDRESS.line2}<br />{OFFICE_ADDRESS.line3}<br /><a href={MAPS_HREF} target="_blank" rel="noopener noreferrer">Get directions</a></dd></div>
          <div><dt>Phone</dt><dd><a href={'tel:' + TCPS_SITE.phone}>{CONTACT_PHONE_LABEL}</a></dd></div>
          <div><dt>Opening hours</dt><dd>{OPENING_HOURS.map(h => <span key={h.days}>{h.days}: {h.label}<br /></span>)}Sunday: Closed</dd></div>
        </dl><CampusPhoto id="tcps-entrance" className="tc-contact-photo" /></div>
        <div className="tc-card-plain"><LeadForm privacyHref="/tcps/privacy" org="TCPS Study Centre" site="tcps" courses={tcpsCourses.map(c => ({id: c.id, title: c.title}))} entry="tcps-contact" heading="Send an enquiry" /></div>
      </div>
    </>
  );
}
