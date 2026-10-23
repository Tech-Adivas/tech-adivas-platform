import {TCPS_SITE} from '@/lib/sites';
import {tcpsMeta} from '@/lib/tcps-seo';

export const generateMetadata = () => tcpsMeta({title: 'Privacy notice', description: 'How the TCPS study centre handles enquiry information.', path: '/tcps/privacy'});

/**
 * NEEDS OWNER AND LEGAL REVIEW BEFORE LAUNCH: the operator's legal name, the grievance contact and the retention period must be confirmed by the owner and checked
 * against data-protection law. The text below states only what the code does today (lib/leads.ts, app/api/leads/route.ts, lib/enquiry.ts, lib/outbox):
 *  - the enquiry form stores name, mobile, optional email, message, preferred contact method and time, the course, a consent time, the page path and the entry point (utm tags, referring host);
 *  - the rate limit for the form is keyed by a hash, no IP address is stored in the lead; no email-verification step is used on this site;
 *  - staff see leads in the admissions workspace (counsellors see leads assigned to them, administrators see all), an email goes to the institute inbox, and a confirmation email to the visitor if an email was given;
 *  - nothing deletes a lead automatically: it is kept until staff remove it on request. (Update this paragraph if an automatic retention period is added.)
 */
export default function Page() {
  return (
    <div className="tc-prose">
      <h1>Privacy notice</h1>
      <h2>What we collect</h2>
      <p>When you send the enquiry form we keep: your name, mobile number, your email address if you give one, your message if you write one, how and when you prefer to be contacted, the course you asked about, the time you agreed to be contacted, the page you sent the form from, and how you reached the site (for example a campaign tag or the website you came from).</p>
      <h2>Why</h2>
      <p>Only so that a counsellor can reply to your request, for example to share fees and batch details. We do not use it for anything else.</p>
      <h2>Who sees it</h2>
      <p>Authorised staff of the centre see your enquiry in their admissions workspace, and a copy is emailed to the centre&apos;s enquiry inbox. If you give an email address, we send you one confirmation email. The information is stored in a database hosted with a cloud provider.</p>
      <h2>How long we keep it</h2>
      <p>An enquiry is kept until it is removed on request. We do not delete enquiries automatically.</p>
      <h2>Under 18</h2>
      <p>If you are under 18, please ask a parent or guardian to send the form.</p>
      <h2>Asking for a change or removal</h2>
      <p>To correct or remove your enquiry, call <a href={'tel:' + TCPS_SITE.phone}>{TCPS_SITE.phone}</a> or visit us at {TCPS_SITE.address}, and give the name and mobile number you used.</p>
    </div>
  );
}
