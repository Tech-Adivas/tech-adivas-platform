import {isCorporate} from '@/lib/seo';

export const metadata = {title: 'Page not found', robots: {index: false, follow: false}};

/** Shown for any address that does not exist, on both websites. Plain, fast and on-brand; it never depends on a signed-in session. */
export default function NotFound() {
  const corporate = isCorporate();
  const home = corporate ? '/' : '/school';
  return (
    <main id="main" className={corporate ? 'nf nf-corp' : 'nf'}>
      <p className="nf-code" aria-hidden="true">404</p>
      <h1>This stop is not on the map.</h1>
      <p className="nf-text">The page you asked for does not exist, or it has moved. Try one of these instead.</p>
      <ul className="nf-links">
        <li><a className="nf-primary" href={home}>{corporate ? 'Tech Adivas home' : 'ADIVAS school home'}</a></li>
        {corporate ? <><li><a href="/services">Services</a></li><li><a href="/contact">Contact us</a></li></>
          : <><li><a href="/school/courses">Browse programmes</a></li><li><a href="/school/contact">Speak to a counsellor</a></li><li><a href="/learn">Sign in</a></li></>}
      </ul>
      <i className="nf-stripe" aria-hidden="true" />
    </main>
  );
}
