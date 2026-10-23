import QRCode from 'qrcode';
import {EducationHeader, EducationFooter} from '@/app/education';
import {JsonLd} from '@/app/json-ld';
import {breadcrumbLd, pageMeta, siteBase} from '@/lib/seo';
import {TrackView} from '@/app/track';
import {CredentialPreview} from './credential-preview';
import '@/app/careers.css';

export const dynamic = 'force-dynamic';
export const metadata = pageMeta({title: 'Certificates, QR verification and Skill Passport', description: 'How an ADIVAS certificate is checked by QR code against institute records, what the Skill Passport records, and what is only planned.', path: '/school/certificates'});

const SAMPLE_CODE = 'ADV-XXXX-XXXX-XXXX';

/* Describes how the platform behaves today: lib/learning.ts (verifyCertificate), app/verify, lib/certificate-pdf.ts, lib/passport.ts. Update it when those change. */
export default async function CertificatesPage() {
  const qrSvg = await QRCode.toString(`${siteBase()}/verify/${SAMPLE_CODE}`, {type: 'svg', margin: 0, errorCorrectionLevel: 'M'});
  return <>
    <EducationHeader />
    <main id="main" className="cx-page cr">
      <JsonLd data={breadcrumbLd([{name: 'School', path: '/school'}, {name: 'Certificates', path: '/school/certificates'}])} />
      <TrackView name="goal" refId="certificates-view" />
      <section className="cr-hero"><div className="container">
        <p className="cr-eyebrow">Certificates</p>
        <h1>Don&rsquo;t Just Earn a Certificate. Show What You&rsquo;ve Built.</h1>
        <p className="cr-sub">Verifiable Credentials. Demonstrable Skills.</p>
        <p className="cr-lede">Three connected elements: a course certificate you can check, a project record that is planned but not yet issued, and a Skill Passport that shows what you have actually done.</p>
      </div></section>

      <section className="cr-sec" aria-labelledby="cp-h"><div className="container">
        <h2 id="cp-h">Preview the credentials</h2>
        <p>Every card below is a <strong>sample</strong>. It uses no real learner, project or employer.</p>
        <CredentialPreview qrSvg={qrSvg} sampleCode={SAMPLE_CODE} />
      </div></section>

      <section className="cr-sec alt" aria-labelledby="cp-three"><div className="container">
        <h2 id="cp-three">The three elements</h2>
        <div className="row g-3 g-lg-4">
          <div className="col-12 col-lg-4"><article className="cr-card"><h3>A. ADIVAS Digital Course Certificate</h3>
            <p>Each certificate has a unique certificate ID and a QR code. It names the course and the completion date, and its authenticity is confirmed against institute records.</p>
            <p>Verification confirms authenticity. It does not confirm industry recognition: this is an institute certificate, not a degree, and not a government or vendor qualification.</p></article></div>
          <div className="col-12 col-lg-4"><article className="cr-card"><h3>B. Tech Adivas Project Completion Record</h3>
            <p><strong>Planned, not yet issued.</strong> This is a proposed record of a project a learner completed, reviewed by authorised Tech Adivas reviewers. It does not exist today and no learner holds one.</p></article></div>
          <div className="col-12 col-lg-4"><article className="cr-card"><h3>C. Digital Skill Passport</h3>
            <p>Assessed skills, learning checkpoints and practical project evidence, taken from your own course records. You decide whether to share it, with a link you can switch off.</p></article></div>
        </div>
      </div></section>

      <section className="cr-sec" aria-labelledby="cp-qr"><div className="container">
        <h2 id="cp-qr">How QR verification works</h2>
        <ol className="cp-steps">
          <li>The QR code on a certificate opens the public page <code>/verify/&lt;certificate ID&gt;</code> on the ADIVAS website. You can also type the ID on the <a href="/verify">verification page</a>.</li>
          <li>The page looks the ID up in ADIVAS records. If the certificate exists and has not been withdrawn, it shows the learner&rsquo;s name, the course, the issue date and the issuer.</li>
          <li>If the institute has withdrawn the certificate, the page says so. If the ID is unknown, it says no certificate was found.</li>
          <li>Learners under school age are shown by first name and last initial only.</li>
        </ol>
        <p className="cr-note mt-3">Verification confirms that ADIVAS issued the certificate and that it is still current. It does not say anything about industry recognition or about a job.</p>
      </div></section>

      <section className="cr-sec"><div className="container"><div className="cr-support">
        <h2>See what a certificate and a portfolio can show.</h2>
        <p>Certificates and the Skill Passport are available to enrolled learners. Choose a course that builds work you can show.</p>
        <div className="cr-ctas">
          <a className="sh-btn red button primary" href="/school/path" data-ev="goal" data-ref="cred-find-course">Find a Course That Builds Your Portfolio</a>
          <a className="sh-btn button outline" href="#cp-h" data-ev="goal" data-ref="cred-explore">Explore Certificates &amp; Skill Passport</a>
        </div>
      </div></div></section>
      <section className="cr-sec"><div className="container"><p><a href="/school/placements">Career support at ADIVAS</a> · <a href="/school/how-you-learn">How a course runs</a></p></div></section>
    </main>
    <EducationFooter />
  </>;
}
