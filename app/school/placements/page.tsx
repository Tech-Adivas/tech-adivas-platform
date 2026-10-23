import {EducationHeader, EducationFooter} from '@/app/education';
import {database} from '@/lib/security';
import {publicSummary} from '@/lib/placement';
import {JsonLd} from '@/app/json-ld';
import {breadcrumbLd, pageMeta} from '@/lib/seo';
import {CAREER_SUPPORT, careerSupportItems} from '@/lib/career-support';
import {WhatsAppCta} from '@/app/whatsapp-cta';
import {TrackView} from '@/app/track';
import {BenefitCards, type Benefit} from './benefit-cards';
import {CareerArt} from './career-art';
import '@/app/careers.css';

// Rendered on request: employers and any published figures appear only after staff approve them. With no records, or no database, those blocks are left out.
export const dynamic = 'force-dynamic';
export const metadata = pageMeta({title: 'Careers: portfolio, interviews and resume support', description: 'Career preparation at ADIVAS: portfolio projects, a Skill Passport, mock interviews and resume reviews. Placement assistance, not guaranteed employment.', path: '/school/placements'});

const WORDS: Record<number, string> = {1: 'one', 2: 'two', 3: 'three', 4: 'four', 5: 'five', 6: 'six'};
const word = (n: number) => WORDS[n] ?? String(n);

/* Owner copy (docs/adivas/38-CAREERS-AND-CERTIFICATES-BRIEF.md). Every figure comes from lib/career-support.ts. */
const benefits: Benefit[] = [
  {id: 'portfolio', icon: 'portfolio', title: 'Build a Portfolio You Can Demonstrate',
    body: 'Develop practical projects, document your work and receive structured feedback. Showcase what you can build, not just which certificates you hold.'},
  {id: 'passport', icon: 'passport', title: 'Demonstrate Your Skills with a Skill Passport',
    body: 'Track assessed skills, completed learning checkpoints and trainer-reviewed projects through your ADIVAS Skill Passport.'},
  {id: 'interview', icon: 'interview', title: 'Practise Interviews with AI and Trainers',
    body: `Use AI-powered mock interviews to improve your communication, technical knowledge and interview confidence. Eligible learners may access up to ${word(CAREER_SUPPORT.aiPracticePerDay)} AI practice sessions per day, alongside trainer-led interview preparation, subject to actual platform capabilities and programme terms.`},
  {id: 'resume', icon: 'resume', title: 'Prepare a Professional Resume',
    body: `Create an ATS-friendly resume showcasing relevant skills, technical projects and practical achievements. Eligible learners can receive up to ${word(CAREER_SUPPORT.resumeReviews)} structured resume reviews, subject to programme terms.`},
  {id: 'jobs', icon: 'jobs', title: 'Discover Relevant Job Opportunities',
    body: 'Explore suitable opportunities shared with ADIVAS by employers. Where genuine employer relationships and confirmed vacancies exist, eligible learners may receive referral or interview-introduction assistance.'},
];

export default async function CareersPage() {
  let s: Awaited<ReturnType<typeof publicSummary>> | null = null;
  try { s = await publicSummary(database()); } catch { s = null; }
  return <>
    <EducationHeader />
    <main id="main" className="cx-page cr" data-accent="coral">
      <JsonLd data={breadcrumbLd([{name: 'School', path: '/school'}, {name: 'Careers', path: '/school/placements'}])} />
      <TrackView name="goal" refId="careers-view" />
      <section className="cr-hero cr-hero-x"><div className="container"><div className="row g-4 g-lg-5 align-items-center">
        <div className="col-12 col-lg-7 cr-hero-copy">
          <p className="cr-eyebrow">Careers</p>
          <h1>Build Skills. Prove Your Work. Prepare for Your Next Career Opportunity.</h1>
          <p className="cr-sub">Engineering-Backed Career Readiness at ADIVAS.</p>
          <p className="cr-lede">At ADIVAS School of Future Technologies, learning goes beyond completing a course. Backed by Tech Adivas Software Solutions Pvt Ltd, our career-focused programmes combine practical projects, assessed skills, portfolio development and structured interview preparation to help learners approach employment opportunities with greater confidence.</p>
          <div className="cr-ctas cr-ctas-hero">
            <a className="sh-btn red button primary" href="/school/courses" data-ev="goal" data-ref="career-courses">Explore Career-Ready Courses</a>
            <WhatsAppCta kind="counselling" label="Speak to a Career Counsellor" className="sh-btn button outline" />
          </div>
        </div>
        <div className="col-12 col-lg-5"><CareerArt /></div>
      </div></div></section>

      <section className="cr-sec" aria-labelledby="cr-benefits"><div className="container">
        <h2 id="cr-benefits">What career preparation includes</h2>
        <BenefitCards items={benefits} />
      </div></section>

      <section className="cr-sec"><div className="container"><div className="cr-support">
        <h2>Your Career Preparation Doesn&rsquo;t End with Your Course.</h2>
        <p>Eligible learners can receive career-readiness assistance during training and for up to {word(CAREER_SUPPORT.periodMonths)} months after course completion, according to the applicable programme terms and available support services.</p>
        <ol className="cr-track" aria-label="Support timeline">
          <li><i className="cr-seg" aria-hidden="true" /><b className="cr-node" aria-hidden="true">1</b><span className="cr-step">During your course</span></li>
          <li><i className="cr-seg" aria-hidden="true" /><b className="cr-node" aria-hidden="true">2</b><span className="cr-step">Course complete</span></li>
          <li className="is-span"><b className="cr-node" aria-hidden="true">3</b><span className="cr-step">Up to {CAREER_SUPPORT.periodMonths} months after</span></li>
        </ol>
        <ul className="cr-chips2" aria-label="Career support includes">{careerSupportItems.map(i => <li key={i.title}>{i.title}</li>)}</ul>
        <div className="cr-ctas">
          <a className="sh-btn red button primary" href="/school/courses" data-ev="goal" data-ref="career-courses">Explore Career-Ready Courses</a>
          <WhatsAppCta kind="counselling" label="Speak to a Career Counsellor" className="sh-btn button outline" />
        </div>
      </div></div></section>

      {s?.figuresPublished && <section className="cr-sec" aria-labelledby="cr-record"><div className="container"><h2 id="cr-record">Placements recorded</h2>
        <p><strong>{s.total}</strong> placements recorded by staff and confirmed by the learners. Groups with fewer than 3 are not shown, to protect individuals.</p></div></section>}
      {s && s.employers.length > 0 && <section className="cr-sec" aria-labelledby="cr-emp"><div className="container"><h2 id="cr-emp">Employers confirmed in writing</h2>
        <ul className="cr-chips">{s.employers.map(e => <li key={e.name}>{e.website ? <a href={e.website} rel="noopener noreferrer">{e.name}</a> : e.name}</li>)}</ul></div></section>}

      <section className="cr-sec"><div className="container">
        <p className="cr-note"><strong>Please note.</strong> ADIVAS provides career preparation and placement assistance, not guaranteed employment. Interviews, referrals, internships, salaries and job offers depend on eligibility, employer requirements and opportunity availability.</p>
        <p className="mt-3"><a href="/school/certificates">How certificates and the Skill Passport work</a></p>
      </div></section>
    </main>
    <EducationFooter />
  </>;
}
