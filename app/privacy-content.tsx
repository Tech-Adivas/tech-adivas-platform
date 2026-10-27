import {CONTACT_PHONE, CONTACT_PHONE_LABEL} from '@/lib/site';
import './styles/ui.css';
const UPDATED = '26 October 2026';

/** The learner and parent privacy notice, shared by the public page and the in-portal page so both always say the same thing. It describes what the platform actually does. */
export function PrivacyBody() {
  return (
    <main id="main" className="ui"><header className="ui-phero"><div className="ui-phero__in">
      <ol className="ui-crumbs" aria-label="Breadcrumb"><li><a href="/school">ADIVAS</a></li><li aria-current="page">Privacy</li></ol>
      <p className="ui-eyebrow">ADIVAS / LEARNER PRIVACY</p>
      <h1>Your learning.<br /><span className="ui-grad">Handled with care.</span></h1>
    </div></header><div className="ui-wrap ui-read ui-policy">
      <p>This notice is for learners and parents of ADIVAS School of Future Technologies. Last updated {UPDATED}.</p>

      <section><h2>What the portal records</h2>
        <p>Your account holds your name, email, phone, place, learner category (school, college or professional) and your enrolments. As you learn, it records lesson progress, your quiz attempts and marks, assignments and files you submit, trainer feedback, attendance, certificates and notifications.</p>
        <p>Some features are optional and keep more: conversations with the AI tutor and mock interviews, and the subjects you say you are interested in.</p>
        <p>ADIVAS no longer offers placement, resume-building or skill-passport features, and the employer portal is closed. If you used them before, those records are no longer used or shown on the website, and you can ask us to delete them at any time from your profile page.</p></section>

      <section><h2>The diagnostic sign-up</h2>
        <p>To unlock your starting roadmap after the free diagnostic we ask you to verify your email with a 6-digit code, and for your first and last name, mobile number, whether you are a school student, college student or working professional, your school, college or (optionally) company, and your place. We use these to prepare your roadmap, and a counsellor may contact you about courses. Your answers to the diagnostic questions are used only to prepare the roadmap and are not stored. Your details are saved as an enquiry that counsellors can see, and you can ask us to correct or delete it. Your mobile number is checked for format only; it is not verified. Students under 18 should ask a parent or guardian to fill in the form.</p></section>

      <section><h2>Who can see what</h2>
        <ul>
          <li><strong>You</strong> see your own records, including your marks once they are released.</li>
          <li><strong>Trainers</strong> see the learners and work of the courses they teach. <strong>Counsellors</strong> see the learners assigned to them. <strong>Academic and administrative staff</strong> see what their role needs to run the institute. Every request for records is checked on the server, and changes and sensitive reads are written to an audit log.</li>
          <li><strong>Parents or guardians</strong> see attendance, progress, released results and trainer feedback for a child only after the institute has checked their identity and linked them. They cannot see submitted work.</li>
          <li><strong>Anyone with a certificate&apos;s code.</strong> A certificate can be checked by its code; for school-age learners it shows only a first name and last initial.</li>
        </ul></section>

      <section><h2>AI tutor and mock interview</h2>
        <p>If these features are switched on for your course, what you type, and the course context needed to answer it, is sent to an AI service provider that the institute has chosen, to produce a reply. Do not enter passwords, customer records or other sensitive personal information. Tutor conversations and mock interviews are deleted automatically after 90 days, and you can delete a tutor conversation yourself at any time.</p></section>

      <section><h2>Your choices and rights</h2>
        <ul>
          <li><strong>Download</strong> everything we hold about you, from your profile page.</li>
          <li><strong>Ask us to remove your personal details</strong>, from your profile page. Certificates, fee records, attendance and marks are kept without your name, because the institute must keep them. Staff accounts are closed by an administrator.</li>
          <li><strong>Correct</strong> details, or <strong>withdraw a consent</strong> (for example a parent&apos;s consent reference), by contacting the institute.</li>
        </ul></section>

      <section><h2>Cookies and your browser</h2>
        <p>When you sign in we set one cookie to keep you signed in. It is not used for advertising or tracking, and the site has no analytics or advertising cookies. Your browser remembers a few choices on your own device, such as light or dark appearance, language and an unsent draft.</p>
        <p>We count visits to course pages and use of the learning-path finder as anonymous daily totals, so that we can see which courses people read about. A total is only a number for a day and a course: it holds no cookie, address, device or account, and it is not linked to anything you submit. We do not count your visit if your browser sends Do Not Track or Global Privacy Control.</p></section>

      <section><h2>How long we keep things</h2>
        <p>Your records are kept while your account is active so that you can use your certificates and history. Tutor conversations and mock interviews are deleted after 90 days. Other records are deleted or made anonymous when you ask, unless the institute must keep them.</p></section>

      <section><h2>Questions</h2>
        <p>Use fictional examples in practical work. To ask a question about your information, write to the institute or call us.</p>
        <a href={`tel:${CONTACT_PHONE}`}>Contact ADIVAS: {CONTACT_PHONE_LABEL}</a></section>
    </div></main>
  );
}
