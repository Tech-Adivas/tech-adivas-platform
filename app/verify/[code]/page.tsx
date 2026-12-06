import {database} from '@tech-adivas-tass/platform-kit/lib/security';
import {verifyCertificate} from '@/lib/learning';
import {EducationHeader, EducationFooter} from '@/app/education';

export const dynamic = 'force-dynamic';

export default async function Verify({params}: {params: Promise<{code: string}>}) {
  const {code} = await params;
  let r: any = {valid: false}, unavailable = false;
  try { r = await verifyCertificate(database(), decodeURIComponent(code)); } catch { unavailable = true; }
  return (
    <><EducationHeader /><main id="main" className="cx-page"><div className="cx-wrap pg">
      <h1>Certificate verification</h1>
      {unavailable ? <p role="alert">Verification is temporarily unavailable. Please try again shortly.</p>
        : r.valid ? <section className="lf lf-done" role="status"><h2>This certificate is valid</h2><p><strong>{r.name}</strong> completed <strong>{r.course}</strong>.</p><p>Issued by {r.issuer} on {new Date(r.issuedAt).toLocaleDateString('en-IN', {timeZone: 'Asia/Kolkata', day: 'numeric', month: 'long', year: 'numeric'})}.</p><p className="cx-note">{r.note}</p></section>
        : r.revoked ? <section className="lf" role="status"><h2>This certificate has been withdrawn</h2><p>The institute has revoked it. Contact ADIVAS if you need to confirm the details.</p></section>
        : <section className="lf" role="status"><h2>No certificate found for this code</h2><p>Check the code and try again. If you still see this message, contact ADIVAS.</p></section>}
      <p><a href="/verify">Check another code</a></p>
    </div></main><EducationFooter /></>
  );
}
