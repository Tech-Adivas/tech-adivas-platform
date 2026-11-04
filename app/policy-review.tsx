'use client';
import {useState} from 'react';

/** Renders the policy text: "## " headings, "### " sub-headings, "- " bullets and plain paragraphs. */
export function PolicyText({body}: {body: string}) {
  return <div className="pol-text">{body.split('\n').map((l, i) => l.startsWith('### ') ? <h4 key={i}>{l.slice(4)}</h4> : l.startsWith('## ') ? <h3 key={i}>{l.slice(3)}</h3> : l.startsWith('- ') ? <li key={i}>{l.slice(2)}</li> : l.trim() ? <p key={i}>{l}</p> : null)}</div>;
}

export const KEY = '100% refund for written cancellation requests received at least 48 hours before the first scheduled training session.';
export const FOLLOWUP = 'Cancellation requests received later are reviewed under the applicable policy and law.';

/** Policy review before paying: the key refund statement, the full policy (readable and downloadable) and an unticked confirmation. */
export function PolicyReview({policy, statement, agree, onAgree, capacity, onCapacity, courseId}: {policy: {version: number; title: string; body: string}; statement: string; agree: boolean; onAgree: (v: boolean) => void; capacity: string; onCapacity: (v: string) => void; courseId: string}) {
  const [open, setOpen] = useState(false);
  return (
    <section className="en-card pol-review" aria-labelledby="pol-h">
      <h2 id="pol-h">5. Enrolment &amp; refund policy <small>(version {policy.version})</small></h2>
      <p className="pol-key"><b>{KEY}</b><br /><span>{FOLLOWUP}</span></p>
      <p className="pol-links"><button type="button" className="en-link" aria-expanded={open} onClick={() => setOpen(!open)}>{open ? 'Hide the full policy' : 'Read the full policy'}</button> · <a href={`/api/policy?op=download&id=${encodeURIComponent(courseId)}`}>Download</a></p>
      {open && <div className="pol-scroll" tabIndex={0} role="region" aria-label="Full policy"><PolicyText body={policy.body} /></div>}
      <label className="en-f">I am paying as<select value={capacity} onChange={e => onCapacity(e.target.value)}><option value="self">The student</option><option value="parent">A parent</option><option value="guardian">A guardian</option><option value="employer">The student&apos;s employer</option></select></label>
      <label className="en-check"><input type="checkbox" required checked={agree} onChange={e => onAgree(e.target.checked)} /><span>{statement}</span></label>
    </section>
  );
}
