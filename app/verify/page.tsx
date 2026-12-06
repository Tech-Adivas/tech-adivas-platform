'use client';
import {EducationHeader, EducationFooter} from '../education';

export default function VerifyForm() {
  return (<><EducationHeader /><main id="main" className="cx-page"><div className="cx-wrap pg">
    <h1>Verify an ADIVAS certificate</h1><p>Enter the verification code printed on the certificate.</p>
    <form onSubmit={e => { e.preventDefault(); const code = String(new FormData(e.currentTarget).get('code')).trim().toUpperCase(); location.href = '/verify/' + encodeURIComponent(code); }} className="lf"><label>Verification code<input name="code" placeholder="ADV-XXXX-XXXX-XXXX" required maxLength={30} /></label><button>Check</button></form>
  </div></main><EducationFooter /></>);
}
