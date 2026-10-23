'use client';
import {useState} from 'react';

type Tab = 'certificate' | 'record' | 'passport';
const TABS: {id: Tab; label: string}[] = [{id: 'certificate', label: 'Course certificate'}, {id: 'record', label: 'Project completion record'}, {id: 'passport', label: 'Skill Passport'}];

/** An interactive, clearly labelled SAMPLE of the three connected credentials. Nothing here is a real learner, project or employer. Switching a card is counted by the page-wide ClickTracker (data-ev). */
export function CredentialPreview({qrSvg, sampleCode}: {qrSvg: string; sampleCode: string}) {
  const [tab, setTab] = useState<Tab>('certificate');
  return <div>
    <div className="cp-tabs" role="group" aria-label="Choose a sample credential">
      {TABS.map(t => <button key={t.id} type="button" className="cp-tab" aria-pressed={tab === t.id} aria-controls="cp-stage" data-ev="goal" data-ref={'cred-' + t.id} onClick={() => setTab(t.id)}>{t.label}</button>)}
    </div>
    <div id="cp-stage" className="cp-stage" aria-live="polite">
      {tab === 'certificate' && <>
        <span className="cp-stamp">Sample record</span>
        <div className="cp-cert">
          <dl>
            <div><dt>Certificate ID</dt><dd>{sampleCode}</dd></div>
            <div><dt>Learner</dt><dd>Sample learner name</dd></div>
            <div><dt>Course</dt><dd>Sample course name</dd></div>
            <div><dt>Completed</dt><dd>Month and year of completion</dd></div>
            <div><dt>Issued by</dt><dd>ADIVAS School of Future Technologies</dd></div>
          </dl>
          <div className="cp-qr" role="img" aria-label="Sample QR code. It is not linked to a real certificate." dangerouslySetInnerHTML={{__html: qrSvg}} />
        </div>
        <p className="cp-detail">On a real certificate the QR code opens the public verification page for that certificate&rsquo;s own ID. This sample code is not a real certificate and will not verify.</p>
      </>}
      {tab === 'record' && <>
        <span className="cp-stamp plan">Sample record</span> <span className="cp-stamp plan">Planned capability, not yet issued</span>
        <ul className="cp-rows">
          <li><b>Project objective</b><span>Sample objective</span></li>
          <li><b>Learner contribution</b><span>Sample contribution</span></li>
          <li><b>Technologies used</b><span>Sample technologies</span></li>
          <li><b>Deliverables and evidence links</b><span>Sample deliverables</span></li>
          <li><b>Evaluation criteria and reviewer approval</b><span>Sample criteria, reviewer</span></li>
          <li><b>Completion date</b><span>Month and year</span></li>
        </ul>
        <p className="cp-detail">This record is a proposal. ADIVAS does not issue Tech Adivas Project Completion Records today. Nothing on this card exists for any learner.</p>
      </>}
      {tab === 'passport' && <>
        <span className="cp-stamp">Sample record</span>
        <ul className="cp-rows">
          <li><b>Sample skill A</b><span className="cp-lvl">Explored</span></li>
          <li><b>Sample skill B</b><span className="cp-lvl">Practising</span></li>
          <li><b>Sample skill C</b><span className="cp-lvl">Proficient</span></li>
          <li><b>Sample skill D</b><span className="cp-lvl">Proven</span></li>
        </ul>
        <p className="cp-detail">Levels come from the learner&rsquo;s own records: weeks completed, work submitted and work accepted by a trainer. &ldquo;Proven&rdquo; also needs an issued, unrevoked course certificate. The learner chooses whether to share the passport and can stop sharing at any time.</p>
      </>}
    </div>
  </div>;
}
