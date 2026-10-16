'use client';
import {useEffect, useState} from 'react';
import {ArrowRight, ArrowUpRight, Mail, MapPin, Menu, X} from 'lucide-react';
import {OFFICE_ADDRESS} from '@/lib/site';
import {BrandMark} from './brand';

export function Logo({light = false}: {light?: boolean}) {
  return (
    <a className={'cp-logo' + (light ? ' light' : '')} href="/" aria-label="Tech Adivas home">
      <BrandMark size={44} />
      <span><strong>TECH ADIVAS</strong><small>Software Solutions Pvt Ltd</small></span>
    </a>
  );
}

const nav = [
  {href: '/services', label: 'Services', key: 'services'},
  {href: '/#approach', label: 'Approach', key: 'approach'},
  {href: '/#ai', label: 'AI', key: 'ai'},
  {href: '/readiness', label: 'Readiness', key: 'readiness'},
];

export function Header({active = ''}: {active?: string}) {
  const [open, setOpen] = useState(false), [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 8);
    on(); window.addEventListener('scroll', on, {passive: true});
    return () => window.removeEventListener('scroll', on);
  }, []);
  useEffect(() => { document.body.style.overflow = open ? 'hidden' : ''; return () => { document.body.style.overflow = ''; }; }, [open]);
  return (
    <>
      <a className="skip" href="#main">Skip to content</a>
      <div className="cp-topbar">
        <div className="cp-wrap cp-topbar-in">
          <span><Mail size={13} aria-hidden="true" /> <a href="mailto:contact@techadivas.com">contact@techadivas.com</a></span>
          <span className="cp-topbar-loc"><MapPin size={13} aria-hidden="true" /> Anna Nagar, Madurai, Tamil Nadu</span>
          <a className="cp-topbar-school" href="/school">ADIVAS School of Future Technologies <ArrowUpRight size={13} aria-hidden="true" /></a>
        </div>
      </div>
      <header className={'cp-header' + (scrolled ? ' scrolled' : '')}>
        <div className="cp-wrap cp-header-in">
          <Logo />
          <nav id="main-nav" className={'cp-nav' + (open ? ' open' : '')} aria-label="Main navigation" onClick={() => setOpen(false)}>
            {nav.map(n => <a key={n.key} href={n.href} aria-current={active === n.key ? 'page' : undefined}>{n.label}</a>)}
            <a className="cp-nav-cta" href="/contact">Start a conversation <ArrowRight size={16} aria-hidden="true" /></a>
          </nav>
          <div className="cp-header-tools">
            
            <button className="cp-menu" type="button" aria-label={open ? 'Close navigation' : 'Open navigation'} aria-expanded={open} aria-controls="main-nav" onClick={() => setOpen(!open)}>{open ? <X size={22} /> : <Menu size={22} />}</button>
          </div>
        </div>
      </header>
    </>
  );
}

export function Footer() {
  return (
    <footer className="cp-footer">
      <div className="cp-wrap cp-footer-top">
        <div className="cp-footer-brand">
          <Logo light />
          <p>Follow your vision.</p>
          <span>Engineering better business.<br />Inspiring what comes next.</span>
        </div>
        <div>
          <h2>Company</h2>
          <a href="/services">Software &amp; solutions</a>
          <a href="/#approach">Delivery approach</a>
          <a href="/#ai">Applied AI</a>
          <a href="/readiness">Readiness assessment</a>
          <a href="/privacy">Privacy notice</a>
        </div>
        <div>
          <h2>Contact</h2>
          <a href="mailto:contact@techadivas.com"><Mail size={15} aria-hidden="true" /> contact@techadivas.com</a>
          <span><MapPin size={15} aria-hidden="true" /> <span>{OFFICE_ADDRESS.line1},<br />{OFFICE_ADDRESS.line2},<br />{OFFICE_ADDRESS.line3}</span></span>
          <a href="/contact">Send an enquiry <ArrowRight size={15} aria-hidden="true" /></a>
        </div>
        <div>
          <h2>ADIVAS education</h2>
          <p>Learning programmes in technology for school students, college students and working professionals.</p>
          <a href="/school">Visit ADIVAS School <ArrowUpRight size={15} aria-hidden="true" /></a>
        </div>
      </div>
      <div className="cp-wrap cp-footer-bottom">
        <span>© {new Date().getFullYear()} Tech Adivas Software Solutions Pvt Ltd. All rights reserved.</span>
        <span className="cp-footer-legal"><a href="/privacy">Privacy notice</a><span>Built around people. Designed for possibility.</span></span>
      </div>
    </footer>
  );
}
