'use client';
import {useEffect, useState} from 'react';
import {ArrowRight, ArrowUpRight, Menu, X} from 'lucide-react';
import {OFFICE_ADDRESS} from '@/lib/site';
import {BrandMark} from './brand';
import {SignalEffects} from './signal-client';

/** Corporate website chrome in the Signal design: a floating glass header and a quiet dark footer. */
export function Logo() {
  return (
    <a className="sg-brand" href="/" aria-label="Tech Adivas home">
      <BrandMark size={32} />
      <span>TECH ADIVAS<small>SOFTWARE SOLUTIONS</small></span>
    </a>
  );
}

const nav = [
  {href: '/services', label: 'AI & Automation', key: 'services'},
  {href: '/#flow', label: 'How it works', key: 'flow'},
  {href: '/#approach', label: 'Approach', key: 'approach'},
  {href: '/readiness', label: 'AI Readiness', key: 'readiness'},
];

const Arrow = () => <span className="sg-ar"><ArrowRight size={16} aria-hidden="true" /></span>;

export function Header({active = ''}: {active?: string}) {
  const [open, setOpen] = useState(false);
  useEffect(() => { document.body.style.overflow = open ? 'hidden' : ''; return () => { document.body.style.overflow = ''; }; }, [open]);
  useEffect(() => { const k = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); }; window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k); }, []);
  return (
    <>
      <a className="skip" href="#main">Skip to content</a>
      <SignalEffects />
      <header className="sg-nav">
        <Logo />
        <nav className="sg-links" aria-label="Main navigation">
          {nav.map(n => <a key={n.key} href={n.href} aria-current={active === n.key ? 'page' : undefined}>{n.label}</a>)}
        </nav>
        <a className="sg-btn sg-btn-red" href="/contact">Start a conversation <Arrow /></a>
        <button className="cp-menu" type="button" aria-label={open ? 'Close navigation' : 'Open navigation'} aria-expanded={open} aria-controls="main-nav" onClick={() => setOpen(!open)}>{open ? <X size={20} /> : <Menu size={20} />}</button>
      </header>
      <nav id="main-nav" className={'sg-sheet' + (open ? ' open' : '')} aria-label="Main navigation" aria-hidden={!open} onClick={() => setOpen(false)}>
        {nav.map(n => <a key={n.key} href={n.href} tabIndex={open ? 0 : -1} aria-current={active === n.key ? 'page' : undefined}>{n.label}</a>)}
        <a className="sg-btn sg-btn-red" href="/contact" tabIndex={open ? 0 : -1}>Start a conversation <Arrow /></a>
      </nav>
    </>
  );
}

export function Footer() {
  return (
    <footer className="sg-foot">
      <div className="sg-wrap">
        <div className="sg-foot-cta">
          <h2>Start a conversation</h2>
          <a className="sg-btn sg-btn-red" href="/contact">Send an enquiry <Arrow /></a>
        </div>
        <div className="sg-foot-grid">
          <div className="sg-foot-brand"><Logo /><p>AI, digital transformation and automation. Engineering better business, inspiring what comes next.</p></div>
          <div>
            <h2>Services</h2>
            <a href="/services">AI &amp; automation services</a>
            <a href="/#flow">How automation works</a>
            <a href="/readiness">AI readiness check</a>
          </div>
          <div>
            <h2>Company</h2>
            <a href="/#approach">Delivery approach</a>
            <a href="/privacy">Privacy notice</a>
            <a href="/terms">Terms of service</a>
          </div>
          <div>
            <h2>Contact</h2>
            <a href="mailto:contact@techadivas.com">contact@techadivas.com</a>
            <address className="sg-foot-addr">{OFFICE_ADDRESS.line1},<br />{OFFICE_ADDRESS.line2},<br />{OFFICE_ADDRESS.line3}</address>
          </div>
        </div>
        <div className="sg-legal"><span>© {new Date().getFullYear()} Tech Adivas Software Solutions Pvt Ltd. All rights reserved.</span><a href="/privacy">Privacy notice</a><a href="/terms">Terms of service</a></div>
      </div>
    </footer>
  );
}
