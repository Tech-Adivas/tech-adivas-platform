'use client';
import {useEffect, useState} from 'react';
import {FOLLOWUP, KEY, PolicyText} from '@/app/policy-review';
import '../enrol/enrol.css';

/** The published Student Enrolment, Fee Payment, Cancellation & Refund Policy. Public, so it can be read before paying. */
export default function PolicyPage() {
  const [d, setD] = useState<any>(undefined);
  useEffect(() => { fetch('/api/policy?op=current', {cache: 'no-store'}).then(r => r.json()).then(j => setD(j.policy)).catch(() => setD(null)); }, []);
  if (d === undefined) return <main id="main" className="en"><p role="status">Loading…</p></main>;
  if (!d) return <main id="main" className="en"><div className="en-card en-center"><h1>Enrolment &amp; refund policy</h1><p className="en-sub">The policy has not been published yet. Please call 7904490016 for our current terms.</p></div></main>;
  return (
    <main id="main" className="en">
      <h1>{d.title}</h1>
      <p className="en-sub">Version {d.version} · reference {String(d.hash).slice(0, 12)} · <a href="/api/policy?op=download">Download</a></p>
      <p className="pol-key"><b>{KEY}</b><br /><span>{FOLLOWUP}</span></p>
      <section className="en-card"><PolicyText body={d.body} /></section>
    </main>
  );
}
