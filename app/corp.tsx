import {ArrowRight, ArrowUpRight} from 'lucide-react';
import {Footer, Header} from './corp-chrome';
import {BrandMark} from './brand';
import {HeroField, PracticeTabs, type Practice} from './signal-client';

/* Corporate website content (Signal design). Facts and services are the company's own; examples are marked as illustrative. */

const email = 'contact@techadivas.com';
const contact = (topic: string) => '/contact?interest=' + encodeURIComponent(topic);

export const practices: (Practice & {lead: string; goal: string})[] = [
  {id: 'ai', name: 'AI & generative AI', title: 'AI that understands your business and acts on it.', text: 'From chat assistants on your own knowledge to agents that complete multi-step work across your systems, introduced where it can be measured, governed and reviewed.',
    services: ['Generative AI & chatbots', 'AI agents', 'Machine learning & prediction', 'AI strategy & consulting', 'Future AI concepts and prototypes'],
    lead: 'We identify where AI changes the numbers, then deliver it with approved data, evaluation and human review, so people stay accountable for decisions.', goal: 'AI working inside your processes, measured against a business outcome.'},
  {id: 'automation', name: 'Intelligent automation', title: 'Remove manual work from documents, processes and repetitive tasks.', text: 'AI reads and checks documents, workflows route approvals, bots handle repetitive screen work and integrations keep data moving, with people in charge of exceptions.',
    services: ['Document processing', 'Workflow & approval automation', 'RPA & bots', 'Integration automation'],
    lead: 'We map the process with your team, automate the repetitive steps and leave the judgement calls with people, with a full audit trail of what was automated.', goal: 'Less manual effort, faster turnaround and fewer errors in the processes that matter.'},
  {id: 'engineering', name: 'Digital engineering', title: 'The software and platforms your transformation runs on.', text: 'Applications, portals and business systems designed around your operating model, with architecture, security and a clear user experience decided up front.',
    services: ['Custom software & apps', 'ERP & CRM', 'UI/UX & product design'],
    lead: 'From a new product to a core business system, we turn requirements into an architecture and a delivery plan your leadership can review, then build it in governed increments.', goal: 'A dependable system your team can run, extend and own.'},
  {id: 'data-cloud', name: 'Data, analytics & cloud', title: 'Data you can trust, on cloud platforms built to last.', text: 'Dashboards and data platforms that turn records into decisions, running on secure, observable and cost-aware cloud infrastructure.',
    services: ['Data & analytics / BI', 'Cloud migration & modernisation', 'DevOps & release automation'],
    lead: 'Assessment, migration planning, infrastructure automation and reporting, with security, performance and observability designed in rather than added later.', goal: 'Reliable data and platforms that scale with the business.'},
  {id: 'security', name: 'Cybersecurity', title: 'Security designed in, not added on.', text: 'Security reviews and secure engineering for your applications, data and AI, so automation never becomes a new risk.',
    services: ['Security reviews & assessments', 'Secure engineering & access control', 'Data protection & compliance support'],
    lead: 'Least-privilege access, encryption, audit trails and secure development practices, planned from the first design review and checked before every release.', goal: 'Systems, data and AI that are protected by design.'},
];

const strip = ['AI agents', 'Generative AI', 'Document processing', 'Workflow automation', 'RPA', 'ERP & CRM', 'Data & BI', 'Cloud & DevOps', 'Cybersecurity'];
const flow = [
  {title: 'Arrives', text: 'By email, upload, scan or form, in whatever format the supplier sends.', tag: 'invoice.pdf received'},
  {title: 'AI reads it', text: 'Fields, line items and amounts are extracted and classified.', tag: '14 fields extracted'},
  {title: 'Checks it', text: 'Matched against the purchase order, rules and approved data before anything moves.', tag: 'PO match ✓ · rules ✓'},
  {title: 'A person decides', text: 'Only exceptions reach a person, with the evidence laid out for a quick decision.', tag: '1 exception to review'},
  {title: 'Systems updated', text: 'ERP and finance records updated, with a full audit trail of what AI did and who approved.', tag: 'posted · logged'},
];
const industries = [
  ['Banking & finance', 'Loan and KYC documents, reconciliations, reporting.'], ['Healthcare', 'Patient records, claims, appointment and lab workflows.'],
  ['Manufacturing', 'Purchase orders, quality reports, inventory and maintenance.'], ['Retail & e-commerce', 'Orders, returns, catalogue updates and customer queries.'],
  ['Education', 'Admissions, attendance, assessments and certificates.'], ['Logistics', 'Shipment documents, tracking updates and invoicing.'],
  ['Government & public sector', 'Applications, approvals and citizen services.'], ['Professional services', 'Contracts, timesheets, proposals and knowledge search.'],
];
const stages = [
  {title: 'Discover', text: 'Establish the business case, stakeholders, constraints and risks before any design begins.', gets: 'Scope and success measures'},
  {title: 'Architect', text: 'Agree the target architecture, security model, delivery plan and estimates in a form your leadership can review.', gets: 'Architecture and delivery plan'},
  {title: 'Build', text: 'Deliver in short iterations with code review, automated testing and a working demonstration at the end of each one.', gets: 'Working software, every iteration'},
  {title: 'Operate', text: 'Release with monitoring and runbooks in place, hand over with documentation and agree the improvement backlog.', gets: 'Runbooks and an improvement roadmap'},
];
const standards = [
  {title: 'Security by design', text: 'Least-privilege access, role-based permissions, encrypted data in transit and at rest, audit trails from the first design review.'},
  {title: 'Quality engineering', text: 'Peer code review, automated tests and repeatable builds, so a release is a routine event.'},
  {title: 'Documentation & handover', text: 'Architecture decisions, runbooks and operating guides, so your team is never dependent on ours.'},
  {title: 'Transparent reporting', text: 'Scope, risks, progress and spend reported on a regular rhythm, with one accountable lead.'},
];
const duties = [
  {title: 'Direction', text: 'The service portfolio, technology choices and engineering standards the company works to.'},
  {title: 'Delivery governance', text: 'Scope, risk, quality and transparent reporting on every engagement.'},
  {title: 'Client partnership', text: 'One accountable leader from the first conversation to handover.'},
  {title: 'Capability', text: 'Growing technology skills in the region through ADIVAS School of Future Technologies.'},
];
const ways = [
  {title: 'Project delivery', text: 'We own an outcome end to end: discovery, architecture, build and operation, with one accountable lead.'},
  {title: 'Dedicated teams', text: 'AI, automation and engineering specialists who work as part of your team, on your priorities.'},
  {title: 'Architecture & advisory', text: 'Independent technical review, AI strategy and modernisation planning to support your own decisions.'},
];

const Arrow = () => <span className="sg-ar"><ArrowRight size={16} aria-hidden="true" /></span>;
const Eyebrow = ({children}: {children: React.ReactNode}) => <span className="sg-eyebrow sg-rv">{children}</span>;

function Close({id}: {id: string}) {
  return (
    <section className="sg-close" aria-labelledby={id}>
      <div className="sg-wrap">
        <Eyebrow>Start a conversation</Eyebrow>
        <h2 id={id} className="sg-rv" style={{marginTop: 26}}>Put AI to work <em>in your business.</em></h2>
        <p className="sg-rv">Tell us the process, the documents or the decision that costs your team the most time. A senior member of our team will respond with a considered view on what AI can automate and how to start.</p>
        <div className="sg-ctas sg-rv"><a className="sg-btn sg-btn-red" href={contact('AI & automation')}>Plan your AI transformation <Arrow /></a><a className="sg-btn sg-btn-ghost" href="/readiness">Take the 5-minute AI readiness check</a></div>
      </div>
    </section>
  );
}

export function CorpHome() {
  return (
    <>
      <Header />
      <main id="main" className="sg">
        <section className="sg-hero cp-hero" aria-labelledby="hero-h">
          <HeroField />
          <div className="sg-wrap sg-hero-grid">
            <div>
              <span className="sg-eyebrow sg-rv" style={{'--d': 0} as React.CSSProperties}>AI · Digital transformation · Automation</span>
              <h1 id="hero-h" className="sg-rv" style={{'--d': 1} as React.CSSProperties}>Transform with AI. <em>Automate what slows you down.</em></h1>
              <p className="sg-lede sg-rv" style={{'--d': 2} as React.CSSProperties}>Tech Adivas transforms how organisations work: we automate documents, workflows and decisions with governed AI, and rebuild the software, data and cloud platforms underneath, securely, so the change lasts.</p>
              <div className="sg-ctas sg-rv" style={{'--d': 3} as React.CSSProperties}><a className="sg-btn sg-btn-red" href={contact('AI & automation')}>Plan your AI transformation <Arrow /></a><a className="sg-btn sg-btn-ghost" href="/readiness">Take the AI readiness check</a></div>
            </div>
            <div className="sg-hero-side">
              <a className="sg-chip sg-rv" style={{'--d': 3} as React.CSSProperties} href="/services#ai"><i /><b>AI agents &amp; generative AI</b><span>01</span></a>
              <a className="sg-chip sg-rv" style={{'--d': 4} as React.CSSProperties} href="/services#automation"><i /><b>Document, workflow &amp; RPA automation</b><span>02</span></a>
              <a className="sg-chip sg-rv" style={{'--d': 5} as React.CSSProperties} href="/services#engineering"><i /><b>Secure software, data &amp; cloud</b><span>03</span></a>
            </div>
          </div>
          <div className="sg-cue" aria-hidden="true">SCROLL</div>
        </section>

        <div className="sg-marquee" aria-hidden="true"><div className="sg-track">{[...strip, ...strip].map((s, i) => <span key={i}>{s}</span>)}</div></div>

        <section className="sg-sec sg-sec-facts" aria-label="Tech Adivas at a glance">
          <div className="sg-wrap">
            <ul className="sg-facts">
              <li className="sg-fact sg-rv"><strong data-count="20">20<sup>YRS</sup></strong><p>Technology leadership in software development and architecture</p></li>
              <li className="sg-fact sg-rv"><strong data-count="5">5</strong><p>Practices: AI, automation, digital engineering, data &amp; cloud, cybersecurity</p></li>
              <li className="sg-fact sg-rv"><strong data-count="4">4</strong><p>Delivery stages, with a governance review at each one</p></li>
              <li className="sg-fact sg-rv"><strong>MDU</strong><p>Our office: Anna Nagar, Madurai, Tamil Nadu</p></li>
            </ul>
          </div>
        </section>

        <section className="sg-sec sg-light" id="services" aria-labelledby="svc-h">
          <div className="sg-wrap">
            <div className="sg-head"><div><Eyebrow>What we do</Eyebrow><h2 id="svc-h" className="sg-rv">AI first. <em>Transformation end to end.</em></h2></div>
              <p className="sg-rv">We start where AI and automation can change the numbers, then modernise the systems and platforms around them, with the objective, the architecture and the risks explicit before anything is built.</p></div>
            <PracticeTabs items={practices.map(({id, name, title, text, services}) => ({id, name, title, text, services}))} />
            <div className="sg-engage">{ways.slice(0, 2).map(w => <div key={w.title} className="sg-rv"><b>{w.title}</b><span>{w.text}</span></div>)}</div>
          </div>
        </section>

        <section className="sg-sec" id="flow" aria-labelledby="flow-h">
          <div className="sg-wrap">
            <div className="sg-head"><div><Eyebrow>How automation works</Eyebrow><h2 id="flow-h" className="sg-rv">From inbox to done, <em>with AI in the loop.</em></h2></div>
              <p className="sg-rv">An illustrative example: a supplier invoice. The same pattern automates claims, applications, service requests and reports. AI does the reading and checking; people stay in charge of exceptions.</p></div>
            <ol className="sg-flow" aria-label="Automation steps"><li className="sg-flow-line" aria-hidden="true"><i /><b /></li>
              {flow.map((f, i) => <li key={f.title} className="sg-step"><span className="dot" aria-hidden="true">{String(i + 1).padStart(2, '0')}</span><h3>{f.title}</h3><p>{f.text}</p><span className="tag">{f.tag}</span></li>)}
            </ol>
            <div className="sg-note sg-rv"><span><strong>Illustrative example.</strong> Every automation is designed with your team around your own process, data and approval rules.</span><a className="sg-btn sg-btn-ghost" href={contact('Intelligent automation')}>Discuss a process to automate</a></div>
          </div>
        </section>

        <section className="sg-sec tight" id="industries" aria-labelledby="ind-h">
          <div className="sg-wrap">
            <div className="sg-head"><div><Eyebrow>Industries</Eyebrow><h2 id="ind-h" className="sg-rv">Every industry. <em>One governed approach.</em></h2></div>
              <p className="sg-rv">We work with organisations in every sector. Wherever there are documents, approvals and repetitive work, the same governed AI and automation approach applies. A few examples of what we can automate:</p></div>
            <ul className="sg-grid4">{industries.map(([t, d], i) => <li key={t} className="sg-card sg-rv"><span className="k">{String(i + 1).padStart(2, '0')}</span><div><h3>{t}</h3><p>{d}</p></div></li>)}</ul>
          </div>
        </section>

        <section className="sg-sec tight" id="approach" aria-labelledby="app-h">
          <div className="sg-wrap">
            <div className="sg-head"><div><Eyebrow>Delivery model</Eyebrow><h2 id="app-h" className="sg-rv">Governed delivery, <em>in four stages.</em></h2></div>
              <p className="sg-rv">Every engagement follows the same structure, so your leadership always knows what has been decided, what is being built and what comes next.</p></div>
            <ol className="sg-stages"><li className="sg-rail" aria-hidden="true"><i /></li>
              {stages.map((s, i) => <li key={s.title} className="sg-stage sg-rv"><span className="n">{String(i + 1).padStart(2, '0')}</span><h3>{s.title}</h3><p>{s.text}</p><div className="gets"><small>YOU RECEIVE</small>{s.gets}</div></li>)}
            </ol>
          </div>
        </section>

        <section className="sg-sec tight" id="ai" aria-labelledby="std-h">
          <div className="sg-wrap">
            <div className="sg-head"><div><Eyebrow>Governed AI &amp; standards</Eyebrow><h2 id="std-h" className="sg-rv">The disciplines <em>behind every release.</em></h2></div>
              <p className="sg-rv">Agreed with you at the start and reported on as the work proceeds. AI included: a model can propose an answer, your system decides what it may know and who owns the next step.</p></div>
            <div className="sg-bento">
              <article className="sg-card big sg-c4 sg-rv"><span className="k">THE DECISION GATE</span><div><h3>Intelligence needs <em>a decision gate.</em></h3><p>Every AI request is checked for access, evidence and review before any answer reaches a person.</p>
                <div className="sg-gate" aria-label="Checks"><span className="ok">Request ✓</span><span className="ok">Access ✓</span><span className="ok">Evidence ✓</span><span>Human review →</span></div></div></article>
              {standards.map((s, i) => <article key={s.title} className="sg-card sg-c2 sg-rv"><span className="k">{String(i + 1).padStart(2, '0')}</span><div><h3>{s.title}</h3><p>{s.text}</p></div></article>)}
            </div>
          </div>
        </section>

        <section className="sg-sec tight" id="leadership" aria-labelledby="lead-h">
          <div className="sg-wrap sg-lead">
            <div className="sg-rv">
              <span className="sg-eyebrow">Leadership</span>
              <p id="lead-h" className="sg-quote">Twenty years of software leadership, <em>accountable for outcomes</em> from the first conversation to handover.</p>
              <div className="sg-who"><b aria-hidden="true">AM</b><div>Achappan Mahalingam<span>Managing Director</span></div></div>
            </div>
            <ul className="sg-duties">{duties.map(d => <li key={d.title} className="sg-duty sg-rv"><strong>{d.title}</strong><p>{d.text}</p></li>)}</ul>
          </div>
        </section>

        <section className="sg-sec tight" aria-label="ADIVAS education">
          <div className="sg-wrap"><div className="sg-school sg-rv"><BrandMark size={52} /><div><strong>ADIVAS School of Future Technologies</strong><span>Technology programmes for school students, college students and working professionals.</span></div><a className="sg-btn sg-btn-ghost" href="/school">Visit ADIVAS School <ArrowUpRight size={16} aria-hidden="true" /></a></div></div>
        </section>

        <Close id="cta-h" />
      </main>
      <Footer />
    </>
  );
}

export function CorpServices() {
  return (
    <>
      <Header active="services" />
      <main id="main" className="sg">
        <section className="sg-page-hero" aria-labelledby="sv-h">
          <div className="sg-wrap">
            <span className="sg-eyebrow">AI · Automation · Digital engineering</span>
            <h1 id="sv-h">Services for <em>AI-led transformation.</em></h1>
            <p className="sg-lede">Five practices that work as one team: AI and automation where they change the numbers, and the software, data, cloud and security underneath that make the change last.</p>
            <div className="sg-ctas"><a className="sg-btn sg-btn-red" href={contact('Technology consultation')}>Request a consultation <Arrow /></a><a className="sg-btn sg-btn-ghost" href="/readiness">AI readiness check</a></div>
            <ul className="sg-jump" aria-label="Jump to a practice">{practices.map(p => <li key={p.id}><a href={'#' + p.id}>{p.name} <ArrowRight size={14} aria-hidden="true" /></a></li>)}</ul>
          </div>
        </section>

        {practices.map((p, i) => (
          <section key={p.id} id={p.id} className={'sg-sec' + (i % 2 === 0 ? ' sg-light' : '')} aria-labelledby={p.id + '-h'}>
            <div className="sg-wrap sg-detail">
              <div>
                <span className="k">{String(i + 1).padStart(2, '0')} · {p.name.toUpperCase()}</span>
                <h2 id={p.id + '-h'} className="sg-rv">{p.title}</h2>
                <p className="lead sg-rv">{p.lead}</p>
              </div>
              <div className="sg-box sg-rv">
                <ul>{p.services.map(s => <li key={s}>{s}</li>)}</ul>
                <p className="goal"><small>THE OUTCOME</small>{p.goal}</p>
                <a className="sg-btn sg-btn-red" href={contact(p.name)}>Discuss {p.name} <Arrow /></a>
              </div>
            </div>
          </section>))}

        <section className="sg-sec" aria-labelledby="work-h">
          <div className="sg-wrap">
            <div className="sg-head"><div><Eyebrow>Engagement models</Eyebrow><h2 id="work-h" className="sg-rv">Three ways <em>to work together.</em></h2></div><p className="sg-rv">Choose the model that fits where your organisation is today. Each one runs on the same four-stage governance.</p></div>
            <ul className="sg-ways">{ways.map((w, i) => <li key={w.title} className="sg-card sg-rv"><span className="k">{String(i + 1).padStart(2, '0')}</span><div><h3>{w.title}</h3><p>{w.text}</p></div></li>)}</ul>
          </div>
        </section>

        <Close id="cta2-h" />
      </main>
      <Footer />
    </>
  );
}

export {email};
