import '../styles/for-corporate.css';
import {Footer, Header} from '../corp-chrome';
import {pageMeta,webPageLd} from '@/lib/seo';
import {JsonLd} from '../json-ld';
import {CONTACT_EMAIL, OFFICE_ADDRESS} from '@/lib/site';

export const metadata = pageMeta({title: 'Privacy notice', description: 'What Tech Adivas collects when you contact us or use the readiness assessment, why, who can see it, how long it is kept and how to ask for changes.', path: '/privacy'});

const UPDATED = '27 November 2026';

/** Privacy notice for the Tech Adivas website. It describes only what this site actually does: two forms, no accounts, no analytics or advertising cookies. */
export default function Page() {
  return <>
    <JsonLd data={webPageLd('Tech Adivas privacy notice','/privacy')}/>
    <Header />
    <main id="main" className="cp">
      <section className="cp-page-hero"><div className="cp-wrap">
        <span className="cp-eyebrow">Privacy notice</span>
        <h1>Your details, <em>handled with care.</em></h1>
        <p>This notice explains what Tech Adivas Software Solutions Pvt Ltd collects through this website, why, who can see it and how you can ask us to correct or delete it. Last updated {UPDATED}.</p>
      </div></section>
      <section className="cp-section"><div className="cp-wrap cp-prose">
        <nav className="cp-toc" aria-label="On this page">
          <a href="#who">Who we are</a><a href="#collect">What we collect</a><a href="#use">Why we use it</a><a href="#share">Who can see it</a><a href="#school">School site and CRM</a><a href="#whatsapp">WhatsApp</a><a href="#cookies">Cookies</a><a href="#keep">How long we keep it</a><a href="#rights">Your choices and rights</a><a href="#other">Other notices</a>
        </nav>
        <div className="cp-prose-body">
          <h2 id="who">Who we are</h2>
          <p>Tech Adivas Software Solutions Pvt Ltd, {OFFICE_ADDRESS.line1}, {OFFICE_ADDRESS.line2}, {OFFICE_ADDRESS.line3}. We decide why and how the details in this notice are used. You can reach us at <a href={'mailto:' + CONTACT_EMAIL}>{CONTACT_EMAIL}</a>.</p>

          <h2 id="collect">What we collect</h2>
          <p>This website has no accounts, no sign-in for visitors and no tracking tools. We collect details only when you choose to send them. (The school portal at school.techadivas.com does have learner accounts; see below.)</p>
          <ul>
            <li><strong>Contact form.</strong> Your name, email address, phone number, the topic you pick and the message you write.</li>
            <li><strong>Readiness assessment.</strong> Your answers are worked out in your browser and are not sent to us. If you choose to ask us to follow up, we receive your name, email address, phone number, the summary of your answers that you submit and any message you add.</li>
            <li><strong>WhatsApp messages.</strong> If you message our WhatsApp Business number: your phone number, profile name and message (see WhatsApp below).</li>
            <li><strong>Technical records.</strong> Our website does not store your network address. The cloud provider that hosts the site keeps ordinary server logs, which can include your network address and the pages requested, for security and to keep the service running.</li>
          </ul>

          <h2 id="use">Why we use it</h2>
          <ul>
            <li>To read your message and reply to you, by email or phone.</li>
            <li>To send you an email confirming that we received it.</li>
            <li>To follow up on a readiness assessment you asked us to follow up.</li>
          </ul>
          <p>We use your details because you gave them to us for this purpose, and you agree to this when you tick the box on the form. We do not use them for marketing mailings unless you ask for them, and we do not sell them.</p>

          <h2 id="share">Who can see it</h2>
          <ul>
            <li>Members of the Tech Adivas team who handle enquiries, through our contact mailbox and our internal records.</li>
            <li>Service providers who help us run the website, under our instructions: Google Cloud, which hosts the website and its database in India, our email delivery service, which sends the notification to our team and the confirmation to you, and Meta, if you message us on WhatsApp.</li>
            <li>Anyone else only where the law requires us to disclose it.</li>
          </ul>

          <h2 id="school">Our school site and CRM</h2>
          <p>Tech Adivas also runs ADIVAS School of Future Technologies at <a href="https://school.techadivas.com">school.techadivas.com</a>. Learners and parents who use the school portal are covered by the <a href="https://school.techadivas.com/school/privacy">learner and parent privacy notice</a>.</p>
          <p>Enquiries that arrive through our websites, and conversations we have with you afterwards, are kept in our customer relationship system (CRM). It records your name, contact details, what you asked about, the notes our team writes, follow-up dates and the stage of your enquiry. Only Tech Adivas staff who handle enquiries can open it: they sign in with a password, and administrators also use an authenticator code. Their actions are recorded in an audit log. The CRM and its database run on Google Cloud in India.</p>

          <h2 id="whatsapp">WhatsApp</h2>
          <p>If you send a message to our WhatsApp Business number, the message passes through Meta, which runs WhatsApp, and reaches our team through WhatsApp Business Cloud. We receive your phone number, your WhatsApp profile name and the text of your message (shortened if it is very long). For pictures, voice notes, documents and locations we record only that one was received; we do not download or keep the file itself. We store the message in the CRM as part of your enquiry and use it to reply to you. Meta handles messages under its own terms and privacy policy. You can ask us to delete your messages at any time (see below).</p>

          <h2 id="cookies">Cookies</h2>
          <p>This website does not set cookies for visitors and does not use analytics or advertising cookies.</p>

          <h2 id="keep">How long we keep it</h2>
          <p>We keep an enquiry for as long as we need it to respond to you and to follow up on the conversation. You can ask us to delete it sooner at any time (see below). We delete it when you ask, unless the law requires us to keep it.</p>

          <h2 id="rights">Your choices and rights</h2>
          <p>You can ask us to:</p>
          <ul>
            <li>tell you what details of yours we hold, and why;</li>
            <li>correct details that are wrong;</li>
            <li>delete your details, or stop using them;</li>
            <li>withdraw the agreement you gave when you sent the form.</li>
          </ul>
          <p>Write to <a href={'mailto:' + CONTACT_EMAIL}>{CONTACT_EMAIL}</a> from the email address you used, and say what you would like. We will reply and act on it within a reasonable time. If you are not satisfied with our reply, you may complain to the authority named in the Digital Personal Data Protection Act, 2023, as it applies to you.</p>

          <h2 id="other">Other notices</h2>
          <p>This website is for businesses and is not directed at children. If we change how we use your details, we will update this page and its date.</p>
        </div>
      </div></section>
    </main>
    <Footer />
  </>;
}
