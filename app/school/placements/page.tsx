import type {Metadata} from 'next';
import {database} from '@/lib/security';
import {publicSummary} from '@/lib/placement';
import {EducationHeader, EducationFooter} from '@/app/education';
import {pageMeta} from '@/lib/seo';

// Rendered on request: a page built without a database must never be served as "unavailable", and listings must change as soon as staff approve them.
export const dynamic = 'force-dynamic';
export const metadata = pageMeta({title: 'Placement assistance', description: 'Placement assistance for ADIVAS learners: job-ready resume, AI mock interviews, a verified Skill Passport and introductions to openings.', path: '/school/placements'});

export default async function PlacementsPage() {
  let s: Awaited<ReturnType<typeof publicSummary>> | null = null;
  try { s = await publicSummary(database()); } catch { s = null; }
  return (
    <><EducationHeader /><main id="main" className="cx-page"><div className="cx-wrap pg">
      <span className="pg-eyebrow">Placement assistance</span>
      <h1>From learning to your first job, with support at every step.</h1>
      <p className="pg-lead">Every enrolled learner gets placement assistance: a job-ready resume, AI-supported mock interviews with human feedback, a verified Skill Passport that shows employers what you can do, and introductions to openings shared with ADIVAS.</p>
      <div className="pg-actions"><a className="button primary" href="/school/contact?interest=Placement%20assistance">Ask about placement assistance</a><a className="button outline" href="/school/courses?subject=employability">See career-skills courses</a></div>

      <h2 id="pj">Your placement journey</h2>
      <ol className="pg-journey" aria-labelledby="pj">
        <li><span>01</span><h3>Job-ready resume</h3><p>Structure, achievements and ATS-friendly formatting, reviewed one to one.</p><a href="/school/courses/resume-building">Resume Building →</a></li>
        <li><span>02</span><h3>Mock interviews</h3><p>AI-supported practice interviews, then feedback from a person on what to improve.</p><a href="/school/courses/ai-mock-interview">AI Mock Interview →</a></li>
        <li><span>03</span><h3>Skill Passport</h3><p>A shareable record of the projects and checkpoints you have passed, with a link employers can verify.</p><a href="/school/how-you-learn">How it works →</a></li>
        <li><span>04</span><h3>Openings and introductions</h3><p>Openings shared with ADIVAS by employers, matched to your skills, with preparation before each interview.</p><a href="/school/contact?interest=Placement%20assistance">Talk to a counsellor →</a></li>
      </ol>
      <p className="pg-small">Placement assistance supports your job search; it is not a guarantee of a job or an internship.</p>

      <h2>Our placement record</h2>
      {s === null ? <p className="pg-callout" role="status">This information is temporarily unavailable.</p> : s.figuresPublished
        ? <section className="pg-card" aria-labelledby="pf"><h2 id="pf">Verified placements to date</h2>
            <p className="pg-big"><strong>{s.total}</strong> placements recorded, verified and confirmed by the learners.</p>
            {!!s.byKind.length && <ul className="pg-chips">{s.byKind.map(k => <li key={k.kind}>{k.kind}: {k.count}</li>)}</ul>}
            <p className="pg-small">Groups with fewer than 3 placements are not shown separately, to protect individuals.</p></section>
        : <p className="pg-callout" role="status"><strong>We have not yet reached the number of verified placements needed to publish figures.</strong> This page will be updated when we do.</p>}

      <h2>What we publish, and what we do not</h2>
      <div className="pg-two">
        <section className="pg-card" aria-labelledby="pub"><h3 id="pub">We publish</h3>
          <ul><li>A figure only when the placements behind it were recorded with evidence, checked by a second member of staff, and confirmed by the learner.</li>
            <li>Employers only after a second member of staff has confirmed the relationship in writing.</li></ul></section>
        <section className="pg-card" aria-labelledby="nev"><h3 id="nev">We never publish</h3>
          <ul><li>Any figure at all until at least {s?.threshold ?? 10} placements have passed those checks.</li>
            <li>Salary figures, percentages, or company claims we cannot document.</li></ul></section>
      </div>

      {s && !!s.employers.length && <section aria-labelledby="pe"><h2 id="pe">Employers that have confirmed a relationship with ADIVAS</h2>
        <ul className="pg-chips">{s.employers.map(e => <li key={e.name}>{e.website ? <a href={e.website} rel="noopener noreferrer">{e.name}</a> : e.name}</li>)}</ul></section>}
    </div></main><EducationFooter /></>
  );
}
