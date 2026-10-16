import {ArrowRight, ArrowUpRight, BadgeCheck, Check, Cloud, Code2, Compass, FileText, GaugeCircle, Handshake, Layers3, LockKeyhole, ShieldCheck, Sparkles, Users, Workflow} from 'lucide-react';
import {Footer, Header} from './corp-chrome';
import {BrandMark} from './brand';
import {VisionFold} from './vision-fold';
import {AiDecisionGate} from './ai-decision-gate';

const email = 'contact@techadivas.com';

const pillars = [
  {id: 'software', n: '01', icon: Code2, title: 'Enterprise software engineering', text: 'Custom applications, portals and integrations designed around your operating model, with architecture, security and maintainability decided up front.', points: ['Customer, partner and operations portals', 'ERP, CRM and vendor integrations through well-defined APIs', 'Architecture review and application modernisation']},
  {id: 'ai', n: '02', icon: Sparkles, title: 'Applied AI & intelligent automation', text: 'AI introduced where it can be measured, governed and reviewed: document and workflow automation, assistants grounded in your approved knowledge, and decision support with human sign-off.', points: ['Use cases chosen for a measurable business outcome', 'Role-based access to approved data only', 'Evaluation, human review and cost monitoring']},
  {id: 'cloud', n: '03', icon: Cloud, title: 'Cloud, DevOps & modernisation', text: 'Assessment, migration planning and day-two operations for platforms that are dependable, secure and cost-aware.', points: ['Cloud assessment and migration roadmap', 'Infrastructure as code, CI/CD and release governance', 'Observability, resilience and security controls']},
];
const facts = [
  {n: '20', u: 'years', t: 'Technology leadership in software development and architecture'},
  {n: '3', u: 'practices', t: 'Enterprise software, applied AI, cloud and modernisation'},
  {n: '4', u: 'stages', t: 'Discover, architect, build and operate, with governance reviews at each stage'},
  {n: 'Madurai', u: '', t: 'Our office is in Anna Nagar, Tamil Nadu, India'},
];
const stages = [
  {n: '01', title: 'Discover', text: 'Establish the business case, stakeholders, constraints and risks before any design begins.', gets: 'Scope and success measures'},
  {n: '02', title: 'Architect', text: 'Agree the target architecture, security model, delivery plan and estimates in a form your leadership can review.', gets: 'Architecture and delivery plan'},
  {n: '03', title: 'Build', text: 'Deliver in short iterations with code review, automated testing and a working demonstration at the end of each one.', gets: 'Working software, every iteration'},
  {n: '04', title: 'Operate', text: 'Release with monitoring and runbooks in place, hand over with documentation and agree the improvement backlog.', gets: 'Runbooks and an improvement roadmap'},
];
const standards = [
  {icon: LockKeyhole, title: 'Security by design', text: 'Least-privilege access, role-based permissions, encrypted data in transit and at rest, and audit trails planned from the first design review.'},
  {icon: BadgeCheck, title: 'Quality engineering', text: 'Peer code review, automated tests and repeatable builds, so a release is a routine event rather than a risk.'},
  {icon: FileText, title: 'Documentation and handover', text: 'Architecture decisions, runbooks and operating guides are delivered with the system, so your team is never dependent on ours.'},
  {icon: GaugeCircle, title: 'Transparent reporting', text: 'Scope, risks, progress and spend reported on a regular rhythm, with one accountable lead for each engagement.'},
];
const solutions = [
  {title: 'Customer and operations portals', text: 'One secure workspace for requests, status, approvals and day-to-day decisions.'},
  {title: 'Workflow and vendor integrations', text: 'Connect finance, operations and partner systems through documented, monitored interfaces.'},
  {title: 'Reporting and role-based access', text: 'The right information for the right person, with an audit trail behind it.'},
  {title: 'Application modernisation', text: 'Assess, restructure and extend long-running applications without disrupting the business.'},
  {title: 'Cloud migration and release automation', text: 'Repeatable, observable releases and a migration path that manages risk.'},
  {title: 'AI-assisted workflows', text: 'Reduce manual effort in document, service and analysis work, with review built in.'},
];
const mandate = [
  {icon: Compass, title: 'Direction', text: 'The service portfolio, technology choices and engineering standards the company works to.'},
  {icon: ShieldCheck, title: 'Delivery governance', text: 'Scope, risk, quality and transparent reporting on every engagement.'},
  {icon: Handshake, title: 'Client partnership', text: 'One accountable leader from the first conversation to handover.'},
  {icon: Users, title: 'Capability', text: 'Growing technology skills in the region through ADIVAS School of Future Technologies.'},
];

function Eyebrow({children, light = false}: {children: React.ReactNode; light?: boolean}) { return <span className={'cp-eyebrow' + (light ? ' light' : '')}>{children}</span>; }

export function CorpHome() {
  return (
    <>
      <Header />
      <main id="main" className="cp">
        <section className="cp-hero">
          <div className="cp-wrap cp-hero-grid">
            <div className="cp-hero-copy">
              <Eyebrow>Enterprise software · Applied AI · Cloud</Eyebrow>
              <h1>Engineering the systems <em>your business depends on.</em></h1>
              <p>Tech Adivas designs, builds and modernises enterprise software, applies AI where it can be governed, and moves critical workloads to dependable cloud operations.</p>
              <div className="cp-actions">
                <a className="cp-btn" href="/contact?interest=Technology%20consultation">Request a technology consultation <ArrowRight size={18} aria-hidden="true" /></a>
                <a className="cp-btn ghost-dark" href="/readiness">Assess your AI &amp; cloud readiness</a>
              </div>
              <ul className="cp-hero-points" aria-label="How we work">
                <li>Architecture-led delivery</li><li>Governance at every stage</li><li>Security by design</li>
              </ul>
            </div>
            <VisionFold />
          </div>
        </section>

        <section className="cp-facts" aria-label="Tech Adivas at a glance">
          <ul className="cp-wrap cp-facts-in">
            {facts.map(f => <li key={f.t}><strong>{f.n}{f.u && <small>{f.u}</small>}</strong><span>{f.t}</span></li>)}
          </ul>
        </section>

        <section className="cp-section" id="expertise" aria-labelledby="exp-h">
          <div className="cp-wrap">
            <div className="cp-head row"><div><Eyebrow>Capabilities</Eyebrow><h2 id="exp-h">Three practices. <em>One accountable team.</em></h2></div>
              <p>Whether you are building a new platform, modernising a critical system or introducing AI into a workflow, we make the objective, the architecture and the risks explicit before anything is built.</p></div>
            <div className="cp-cards">
              {pillars.map(p => { const Icon = p.icon; return (
                <article key={p.id} className="cp-card" id={'pillar-' + p.id}>
                  <div className="cp-card-top"><span className="cp-num">{p.n}</span><span className="cp-icon"><Icon size={22} aria-hidden="true" /></span></div>
                  <h3>{p.title}</h3><p>{p.text}</p>
                  <ul>{p.points.map(x => <li key={x}><Check size={15} aria-hidden="true" />{x}</li>)}</ul>
                  <a className="cp-link" href={'/services#' + p.id}>Explore the practice <ArrowRight size={15} aria-hidden="true" /></a>
                </article>); })}
            </div>
          </div>
        </section>

        <section className="cp-section dark" id="approach" aria-labelledby="app-h">
          <div className="cp-wrap">
            <div className="cp-head row"><div><Eyebrow light>Delivery model</Eyebrow><h2 id="app-h">Governed delivery, <em>in four stages.</em></h2></div>
              <p>Every engagement follows the same structure, so your leadership always knows what has been decided, what is being built and what comes next.</p></div>
            <ol className="cp-steps">{stages.map(s => <li key={s.n}><span className="cp-step-n">{s.n}</span><h3>{s.title}</h3><p>{s.text}</p><p className="cp-gets"><strong>You receive</strong>{s.gets}</p></li>)}</ol>
          </div>
        </section>

        <section className="cp-section" id="standards" aria-labelledby="std-h">
          <div className="cp-wrap">
            <div className="cp-head row"><div><Eyebrow>Engineering standards</Eyebrow><h2 id="std-h">The disciplines <em>behind every release.</em></h2></div>
              <p>These are the practices we hold ourselves to on every project, agreed with you at the start and reported on as the work proceeds.</p></div>
            <ul className="cp-std">
              {standards.map(s => { const Icon = s.icon; return <li key={s.title}><span className="cp-icon sm"><Icon size={18} aria-hidden="true" /></span><div><strong>{s.title}</strong><span>{s.text}</span></div></li>; })}
            </ul>
          </div>
        </section>

        <AiDecisionGate />

        <section className="cp-section" aria-labelledby="sol-h">
          <div className="cp-wrap">
            <div className="cp-head row"><div><Eyebrow>Solution areas</Eyebrow><h2 id="sol-h">Where this applies <em>in practice.</em></h2></div>
              <p>Representative areas in which we shape and deliver solutions around your goals.</p></div>
            <ul className="cp-tiles">
              {solutions.map(s => <li key={s.title}><Layers3 size={20} aria-hidden="true" /><strong>{s.title}</strong><span>{s.text}</span></li>)}
            </ul>
            <p className="cp-note">Illustrative solution areas, not a list of past clients.</p>
          </div>
        </section>

        <section className="cp-section ivory" id="leadership" aria-labelledby="lead-h">
          <div className="cp-wrap cp-mgmt">
            <div>
              <Eyebrow>Management</Eyebrow>
              <h2 id="lead-h" className="cp-h2">Led by experience, <em>accountable for outcomes.</em></h2>
              <figure className="cp-person">
                <div className="cp-person-head"><div className="cp-avatar" aria-hidden="true">AM</div><figcaption><strong>Achappan Mahalingam</strong><span>Managing Director</span></figcaption></div>
                <blockquote>Achappan brings twenty years of leadership in software development and architecture to the role of Managing Director. He sets the company’s technical and commercial direction, oversees delivery quality and client relationships, and makes sure every engagement is anchored to a clear business outcome.</blockquote>
              </figure>
            </div>
            <div>
              <h3 className="cp-mandate-h">What management is accountable for</h3>
              <ul className="cp-std single">
                {mandate.map(m => { const Icon = m.icon; return <li key={m.title}><span className="cp-icon sm"><Icon size={18} aria-hidden="true" /></span><div><strong>{m.title}</strong><span>{m.text}</span></div></li>; })}
              </ul>
            </div>
          </div>
        </section>

        <section className="cp-ready" aria-labelledby="rd-h">
          <div className="cp-wrap cp-ready-in">
            <div>
              <Eyebrow>Complimentary assessment</Eyebrow>
              <h2 id="rd-h" className="cp-h2">Know where you stand <em>before you invest.</em></h2>
              <p className="cp-lead">Twelve questions on strategy, data, architecture and governance give you a clear readiness view for AI and cloud, with practical next steps. It takes about five minutes and nothing is stored unless you ask us to follow up.</p>
            </div>
            <a className="cp-btn" href="/readiness">Start the readiness assessment <ArrowRight size={18} aria-hidden="true" /></a>
          </div>
        </section>

        <section className="cp-band" aria-label="ADIVAS education">
          <div className="cp-wrap cp-band-in">
            <BrandMark size={52} />
            <div><strong>ADIVAS School of Future Technologies</strong><span>Structured technology programmes for school students, college students and working professionals.</span></div>
            <a className="cp-btn light" href="/school">Visit ADIVAS School <ArrowUpRight size={17} aria-hidden="true" /></a>
          </div>
        </section>

        <section className="cp-cta" aria-labelledby="cta-h">
          <div className="cp-wrap">
            <Eyebrow light>Start a conversation</Eyebrow>
            <h2 id="cta-h">Let us understand the outcome you need.</h2>
            <p>Describe the business challenge. A senior member of our team will respond with a considered view on how to approach it.</p>
            <div className="cp-actions center"><a className="cp-btn" href="/contact?interest=Technology%20consultation">Request a consultation <ArrowRight size={18} aria-hidden="true" /></a><a className="cp-btn ghost-dark" href={`mailto:${email}`}>{email}</a></div>
          </div>
        </section>
      </main>
      <Footer />
    </>
  );
}

const ways = [
  {n: '01', title: 'Project delivery', text: 'A defined objective, agreed scope, milestones and acceptance criteria for a product, platform or improvement.'},
  {n: '02', title: 'Dedicated engineering', text: 'Engineers and architects working as an extension of your team, under a shared plan and reporting rhythm.'},
  {n: '03', title: 'Architecture & advisory', text: 'Independent technical review, system design and modernisation planning to support your own decisions.'},
];
const details = [
  {id: 'software', icon: Code2, eyebrow: 'Enterprise applications', title: 'Enterprise software engineering', text: 'From a new product to a core business system, we turn requirements into an architecture and a delivery plan that your leadership can review, then build it in governed increments.', points: ['Web, mobile and enterprise applications', 'Architecture definition and technical due diligence', 'Application modernisation and re-platforming'], goal: 'A system your teams can rely on, extend and own.', tags: ['Web', 'Mobile', 'Enterprise', 'Architecture']},
  {id: 'integrations', icon: Workflow, eyebrow: 'Platforms and integration', title: 'Platforms & integrations', text: 'Portals, APIs and integrations that connect finance, operations, partners and customers into one reliable flow of information.', points: ['Customer, partner and operations portals', 'ERP, CRM and vendor integrations', 'Role-based access, reporting and audit trails'], goal: 'One connected view of requests, owners and next steps.', tags: ['APIs', 'Integration', 'Portals', 'Reporting']},
  {id: 'ai', icon: Sparkles, eyebrow: 'Applied AI', title: 'Applied AI & automation', text: 'We identify where AI can reduce manual effort, then deliver it with validation, review and clear boundaries so that people remain accountable for decisions.', points: ['Use-case selection tied to a measurable outcome', 'Approved context with access tied to the user’s role', 'Evaluation, human review, and visible performance and cost'], goal: 'AI that earns its place because it can be measured and governed.', tags: ['Automation', 'Assistants', 'Evaluation', 'Governance']},
  {id: 'cloud', icon: Cloud, eyebrow: 'Reliable operations', title: 'Cloud, DevOps & modernisation', text: 'Assessment, migration planning, infrastructure automation and release governance, with security, performance, testing and observability designed in rather than added later.', points: ['Cloud assessment and migration roadmap', 'Infrastructure as code, CI/CD and release governance', 'Security, resilience, testing and observability'], goal: 'Releases that are routine, and operations you can see.', tags: ['Cloud', 'DevOps', 'Security', 'Observability']},
];

export function CorpServices() {
  return (
    <>
      <Header active="services" />
      <main id="main" className="cp">
        <section className="cp-page-hero">
          <div className="cp-wrap cp-page-hero-in">
            <div>
              <Eyebrow>Software &amp; solutions</Eyebrow>
              <h1>Built for the enterprise. <em>Ready for what comes next.</em></h1>
              <p>Build a new platform, modernise a critical system or introduce AI into a workflow, with an architecture and a governance model you can rely on.</p>
              <div className="cp-actions"><a className="cp-btn" href="/contact?interest=Technology%20consultation">Request a consultation <ArrowRight size={18} aria-hidden="true" /></a><a className="cp-btn ghost-dark" href="/readiness">Readiness assessment</a></div>
            </div>
            <ul className="cp-jump" aria-label="Jump to a service">{details.map(d => <li key={d.id}><a href={'#' + d.id}>{d.title}<ArrowRight size={15} aria-hidden="true" /></a></li>)}</ul>
          </div>
        </section>

        {details.map((d, i) => { const Icon = d.icon; return (
          <section key={d.id} id={d.id} className={'cp-section' + (i % 2 ? ' ivory' : '')} aria-labelledby={d.id + '-h'}>
            <div className="cp-wrap cp-detail">
              <div>
                <span className="cp-icon"><Icon size={22} aria-hidden="true" /></span>
                <Eyebrow>{d.eyebrow}</Eyebrow>
                <h2 id={d.id + '-h'} className="cp-h2">{d.title}</h2>
                <p className="cp-lead">{d.text}</p>
                <ul className="cp-chips" aria-label="Focus areas">{d.tags.map(t => <li key={t}>{t}</li>)}</ul>
              </div>
              <div className="cp-detail-card">
                <ul>{d.points.map(p => <li key={p}><Check size={17} aria-hidden="true" />{p}</li>)}</ul>
                <p className="cp-goal"><strong>The outcome</strong>{d.goal}</p>
                <a className="cp-link" href={`/contact?interest=${encodeURIComponent(d.title)}`}>Discuss this <ArrowRight size={15} aria-hidden="true" /></a>
              </div>
            </div>
          </section>); })}

        <section className="cp-section dark" aria-labelledby="work-h">
          <div className="cp-wrap">
            <div className="cp-head row"><div><Eyebrow light>Engagement models</Eyebrow><h2 id="work-h">Three ways <em>to work together.</em></h2></div><p>Choose the model that fits where your organisation is today. Each one runs on the same four-stage governance.</p></div>
            <ol className="cp-steps three">{ways.map(w => <li key={w.n}><span className="cp-step-n">{w.n}</span><h3>{w.title}</h3><p>{w.text}</p></li>)}</ol>
          </div>
        </section>

        <section className="cp-cta" aria-labelledby="cta2-h">
          <div className="cp-wrap">
            <Eyebrow light>Start a conversation</Eyebrow>
            <h2 id="cta2-h">Let us understand the outcome you need.</h2>
            <div className="cp-actions center"><a className="cp-btn" href="/contact?interest=Technology%20consultation">Request a consultation <ArrowRight size={18} aria-hidden="true" /></a></div>
          </div>
        </section>
      </main>
      <Footer />
    </>
  );
}
