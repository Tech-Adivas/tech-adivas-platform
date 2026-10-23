import type {Metadata} from 'next';
import {TCPS_SITE} from '@/lib/sites';
import {orgLd} from '@/lib/tcps-seo';
import {JsonLd} from '@/app/json-ld';
import {CONTACT_PHONE_LABEL, MAPS_HREF, OFFICE_ADDRESS, OPENING_HOURS} from '@/lib/site';
import {TcpsNav} from './nav';
import './tcps.css';

export const metadata: Metadata = {
  title: {default: TCPS_SITE.name, template: '%s · TCPS Anna Nagar'}, description: TCPS_SITE.tagline, applicationName: TCPS_SITE.short,
  openGraph: {siteName: TCPS_SITE.name, locale: 'en_IN', type: 'website', images: [{url: '/opengraph-image', width: 1200, height: 630, alt: TCPS_SITE.name}]},
  twitter: {card: 'summary_large_image', images: ['/opengraph-image']},
};

/** The TCPS site has its own plain frame: no links to the ADIVAS school site. The name is "<centre>, <place>"; the header shows the two parts on two lines. */
export default function Layout({children}: {children: React.ReactNode}) {
  const [centre, ...rest] = TCPS_SITE.name.split(',');
  return (
    <div className="tc">
      <a className="tc-skip" href="#main">Skip to main content</a>
      <header className="tc-bar"><div className="tc-wrap">
        <a className="tc-brand" href="/" aria-label={TCPS_SITE.name + ', home'}>
          <span className="tc-mark" aria-hidden="true">TC</span>
          <span className="tc-brand-text"><strong>{centre.trim()}</strong>{rest.length > 0 && <small>{rest.join(',').trim()}</small>}</span>
        </a>
        <TcpsNav phone={TCPS_SITE.phone} phoneLabel={CONTACT_PHONE_LABEL} />
      </div></header>
      <main id="main" className="tc-main">{children}</main>
      <JsonLd data={orgLd()} />
      <footer className="tc-foot">
        <div className="tc-wrap tc-foot-grid">
          <section aria-labelledby="tc-f-visit"><h2 id="tc-f-visit">Visit us</h2>
            <address><p>{TCPS_SITE.name.split(',')[0].trim()}</p><p>{OFFICE_ADDRESS.line1}</p><p>{OFFICE_ADDRESS.line2}</p><p>{OFFICE_ADDRESS.line3}</p></address>
            <a href={MAPS_HREF} target="_blank" rel="noopener noreferrer">Get directions</a></section>
          <section aria-labelledby="tc-f-call"><h2 id="tc-f-call">Call and hours</h2>
            <p><a href={'tel:' + TCPS_SITE.phone}>{CONTACT_PHONE_LABEL}</a></p>
            <div className="tc-foot-hours">{OPENING_HOURS.map(h => <p key={h.days}>{h.days}: {h.label}</p>)}<p>Sunday: Closed</p></div></section>
          <nav aria-labelledby="tc-f-links"><h2 id="tc-f-links">Explore</h2>
            <ul><li><a href="/tcps/courses">All courses</a></li><li><a href="/tcps/contact">Speak to a counsellor</a></li><li><a href="/tcps/privacy">Privacy notice</a></li></ul></nav>
        </div>
        <div className="tc-foot-base"><div className="tc-wrap">{TCPS_SITE.name}</div></div>
      </footer>
    </div>
  );
}
