import {EducationHeader, EducationFooter} from '@/app/education';
import {JsonLd} from '@/app/json-ld';
import {breadcrumbLd, faqLd, pageMeta} from '@/lib/seo';

export const metadata = pageMeta({title: 'Certificates & recognition', description: 'What an ADIVAS certificate is, what you must complete to earn one, how anyone can verify it, how the Skill Passport differs, and where our curriculum review stands.', path: '/school/certificates'});

/* Everything on this page describes how the platform behaves today (lib/learning.ts, lib/passport.ts, app/verify). Update it when that changes. */
const faqs: [string, string][] = [
  ['Is the ADIVAS certificate an external qualification?', 'No. It is an institute certificate issued by ADIVAS School of Future Technologies. It is not a university degree, a government qualification or a software vendor certification.'],
  ['How can an employer check my certificate?', 'Each certificate has a code. Anyone can enter it on the ADIVAS verification page, which confirms the learner, the course, the issue date and whether the certificate is still valid.'],
  ['Is the Skill Passport the same as a certificate?', 'No. The Skill Passport records your progress in each skill of a course as you learn. A certificate is issued once, at the end, when the course requirements are met.'],
];

export default function CertificatesPage() {
  return <>
    <EducationHeader />
    <main id="main" className="cx-page"><div className="cx-wrap pg fr">
      <JsonLd data={[breadcrumbLd([{name: 'School', path: '/school'}, {name: 'Certificates & recognition', path: '/school/certificates'}]), faqLd(faqs)]} />
      <span className="pg-eyebrow">Certificates & recognition</span>
      <h1>What your certificate means, and how to prove it.</h1>
      <p className="pg-lead">We would rather you understand exactly what you receive than read a vague promise. Here is what ADIVAS issues, what you must complete, and how anyone can check it.</p>

      <dl className="fr-facts">
        <div><dt>Issuer</dt><dd>ADIVAS School of Future Technologies, Madurai</dd></div>
        <div><dt>Credential</dt><dd>Institute course certificate (PDF), one per programme</dd></div>
        <div><dt>Verification</dt><dd>A unique code, checked on the public verification page</dd></div>
        <div><dt>Recognition</dt><dd>Not externally accredited; not a vendor or government qualification</dd></div>
      </dl>

      <section aria-labelledby="ce-req"><h2 id="ce-req">What you must complete</h2>
        <ul className="fr-ticks">
          <li><b>Course weeks:</b> every week of the course marked complete.</li>
          <li><b>Graded quizzes:</b> every published graded quiz for the course passed. A course must have at least one graded quiz before any certificate can be issued.</li>
          <li><b>Attendance:</b> at least 75% where classes are recorded for your batch.</li>
          <li><b>Portfolio Project:</b> required for courses with a published certification policy. Those policies are under academic review, so certificates for those courses are on hold until the review is complete.</li>
        </ul>
        <p className="pg-small">A trainer or administrator can record an exception for missed weeks or attendance only with a written reason, which is stored with the certificate and logged. Quiz and policy requirements cannot be waived.</p></section>

      <section aria-labelledby="ce-verify" className="pg-card"><h2 id="ce-verify">What the verification page confirms</h2>
        <p>Entering a certificate code shows that the named learner completed the named course, the issue date, and that the certificate has not been revoked. For school learners only the first name and last initial are shown. It does not confirm marks, grades or job readiness.</p></section>

      <div className="pg-two fr-two">
        <section className="pg-card" aria-labelledby="ce-pass"><h2 id="ce-pass">Skill Passport</h2>
          <p>Your Skill Passport records each skill of a course at one of four levels, based on what you actually did:</p>
          <ul className="fr-ticks"><li><b>Explored:</b> you completed the weeks that teach it.</li><li><b>Practising:</b> you submitted work for it.</li><li><b>Proficient:</b> a trainer accepted that work.</li><li><b>Proven:</b> proficient, and you hold the course certificate.</li></ul>
          <p className="pg-small">It is private by default. You can create up to three share links (90 days by default), hide your name, and revoke a link at any time. It is an internal record, not an external credential.</p></section>
        <section className="pg-card" aria-labelledby="ce-status"><h2 id="ce-status">Curriculum review status</h2>
          <p>Every ADIVAS course outline is currently a <b>draft under academic review</b>, and each course page says so. Review does not stop you enrolling or learning: a counsellor confirms what the current batch covers before you join.</p>
          <p className="pg-small">When a course is approved for delivery, its page will show the approval and the date of its next scheduled review.</p></section>
      </div>

      <section aria-labelledby="ce-faq"><h2 id="ce-faq">Questions</h2>
        <dl className="fr-faq">{faqs.map(([q, a]) => <div key={q}><dt>{q}</dt><dd>{a}</dd></div>)}</dl></section>
      <div className="pg-actions"><a className="button primary" href="/school/path">Find my learning path</a><a className="button outline" href="/school/contact?interest=Certificates">Ask a question</a></div>
    </div></main>
    <EducationFooter />
  </>;
}
