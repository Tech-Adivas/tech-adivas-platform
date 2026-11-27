import '../styles/for-corporate.css';
import {Footer, Header} from '../corp-chrome';
import {pageMeta, webPageLd} from '@/lib/seo';
import {JsonLd} from '../json-ld';
import {CONTACT_EMAIL, OFFICE_ADDRESS} from '@/lib/site';

export const metadata = pageMeta({title: 'Terms of service', description: 'The terms for using the Tech Adivas and ADIVAS School websites, sending us enquiries and messages, and using a learner account.', path: '/terms'});

const UPDATED = '27 November 2026';

/** Terms of service for the Tech Adivas websites (techadivas.com and school.techadivas.com). Draft for the owner's review: it describes only what the sites and portal actually do and makes no promise about fees, refunds, recognition or outcomes. */
export default function Page() {
  return <>
    <JsonLd data={webPageLd('Tech Adivas terms of service', '/terms')} />
    <Header />
    <main id="main" className="cp">
      <section className="cp-page-hero"><div className="cp-wrap">
        <span className="cp-eyebrow">Terms of service</span>
        <h1>Plain terms for <em>using our sites.</em></h1>
        <p>These terms cover the Tech Adivas website (techadivas.com), the ADIVAS School website and learner portal (school.techadivas.com), and the enquiries and messages you send us. Last updated {UPDATED}.</p>
      </div></section>
      <section className="cp-section"><div className="cp-wrap cp-prose">
        <nav className="cp-toc" aria-label="On this page">
          <a href="#who">Who we are</a><a href="#use">Using the sites</a><a href="#enquiries">Enquiries and messages</a><a href="#accounts">Learner accounts</a><a href="#courses">Courses and certificates</a><a href="#ai">AI features</a><a href="#content">Our content</a><a href="#liability">Responsibility</a><a href="#privacy">Your details</a><a href="#changes">Changes and contact</a>
        </nav>
        <div className="cp-prose-body">
          <h2 id="who">Who we are</h2>
          <p>Tech Adivas Software Solutions Pvt Ltd, {OFFICE_ADDRESS.line1}, {OFFICE_ADDRESS.line2}, {OFFICE_ADDRESS.line3}. ADIVAS School of Future Technologies is run by Tech Adivas. By using our websites or sending us an enquiry you agree to these terms. If you do not agree, please do not use them.</p>

          <h2 id="use">Using the sites</h2>
          <ul>
            <li>Use the sites only for lawful purposes and in the way they are meant to be used.</li>
            <li>Do not try to break into, overload, scan or copy the sites or the accounts of other people, and do not use automated tools to submit forms or collect pages in bulk.</li>
            <li>Give true details when you contact us. Do not send material that is unlawful, abusive or that belongs to someone else.</li>
          </ul>

          <h2 id="enquiries">Enquiries and messages</h2>
          <p>When you send an enquiry through a form, or a message to our WhatsApp Business number, we use it to reply to you and to follow up on it. Sending an enquiry does not create a contract and does not reserve a place on a course. A place, a fee and a start date apply only once we confirm them to you in writing. Our team may call or message you about your enquiry. You can tell us to stop at any time.</p>

          <h2 id="accounts">Learner accounts</h2>
          <ul>
            <li>An account is for one person. Keep your password private and do not let anyone else use your account. Tell us at once if you think someone has.</li>
            <li>You are responsible for what is done through your account.</li>
            <li>We may suspend or close an account that is used to cheat, to harm other people or the service, or that breaks these terms. We will tell you why where we can.</li>
            <li>You can ask us to remove your personal details from your profile page. How that works is explained in the <a href="https://school.techadivas.com/school/privacy">learner and parent privacy notice</a>.</li>
          </ul>

          <h2 id="courses">Courses and certificates</h2>
          <p>The description, duration and fee of each course are shown on its page or in the written confirmation we send you. A certificate from ADIVAS states that the named learner completed the named ADIVAS course. It is checked by its code on our verification page. A certificate is not a degree, and we do not say that it is recognised by, or equivalent to a qualification from, any university, board or other body unless we state that for a particular course.</p>

          <h2 id="ai">AI features</h2>
          <p>Some courses may offer an AI tutor or mock interview. Answers are produced by an AI service and can be wrong or incomplete, so check them against your course material and your trainer. Do not enter passwords, other people&apos;s personal details or confidential business information. What you type is sent to an AI service provider chosen by the institute, as set out in the privacy notice.</p>

          <h2 id="content">Our content</h2>
          <p>The course material, text, design and logos on our sites belong to Tech Adivas or to the people who allowed us to use them. You may use course material for your own learning. Do not copy, sell, share or publish it without our written permission. Work that you create yourself stays yours.</p>

          <h2 id="liability">Responsibility</h2>
          <p>We work to keep the sites running and accurate, but they are provided as they are, and they may be unavailable from time to time, for example for maintenance. We do not promise any particular job, income or exam result from a course. Nothing in these terms limits any right you have under law, or any responsibility we cannot exclude by law.</p>

          <h2 id="privacy">Your details</h2>
          <p>How we collect and use your details is explained in the <a href="/privacy">privacy notice</a> and, for learners and parents, the <a href="https://school.techadivas.com/school/privacy">learner and parent privacy notice</a>.</p>

          <h2 id="changes">Changes and contact</h2>
          <p>We may update these terms. The date at the top shows when they last changed, and using the sites after a change means you accept the new terms. To ask a question about them, write to <a href={'mailto:' + CONTACT_EMAIL}>{CONTACT_EMAIL}</a>.</p>
        </div>
      </div></section>
    </main>
    <Footer />
  </>;
}
