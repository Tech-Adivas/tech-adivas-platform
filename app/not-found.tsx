import {isCorporate} from '@/lib/seo';
import {isTcps} from '@/lib/sites';
import './tcps/tcps.css';
import {EducationHeader, EducationFooter} from './education';
import './styles/for-school.css';   // the school 404 page uses the school layout; every rule is scoped to the school site

export async function generateMetadata() {
  return {title: isTcps() ? {absolute: 'Page not found | TCPS'} : 'Page not found', robots: {index: false, follow: false}};
}

/** Shown for any address that does not exist, on all websites. Plain, fast and on-brand; it never depends on a signed-in session. The TCPS site links only to its own pages. */
export default function NotFound() {
  const tcps = isTcps(), corporate = isCorporate();
  const home = corporate || tcps ? '/' : '/school';
  if (tcps) return (
    <main id="main" className="tc tc-nf">
      <p className="tc-nf-code" aria-hidden="true">404</p>
      <h1>This page could not be found.</h1>
      <p>The page you asked for does not exist, or it has moved. Try one of these instead.</p>
      <div className="tc-actions"><a className="tc-btn" href="/">TCPS home</a><a className="tc-btn tc-btn-line" href="/tcps/courses">Browse courses</a><a className="tc-btn tc-btn-line" href="/tcps/contact">Speak to a counsellor</a></div>
    </main>
  );
  const edu = !corporate;   // the school site keeps its header and footer on the 404 page, so a visitor is never stranded
  return (
    <>{edu && <EducationHeader />}
    <main id="main" className={corporate ? 'nf nf-corp' : 'nf nf-edu container'}>
      <p className="nf-code" aria-hidden="true">404</p>
      <h1>{tcps ? 'This page could not be found.' : 'This stop is not on the map.'}</h1>
      <p className="nf-text">The page you asked for does not exist, or it has moved. Try one of these instead.</p>
      <ul className="nf-links">
        <li><a className="nf-primary" href={home}>{tcps ? 'TCPS home' : corporate ? 'Tech Adivas home' : 'ADIVAS school home'}</a></li>
        {tcps ? <><li><a href="/tcps/courses">Browse courses</a></li><li><a href="/tcps/contact">Speak to a counsellor</a></li></>
          : corporate ? <><li><a href="/services">Services</a></li><li><a href="/contact">Contact us</a></li></>
          : <><li><a href="/school/courses">Browse programmes</a></li><li><a href="/school/contact">Speak to a counsellor</a></li><li><a href="/learn">Sign in</a></li></>}
      </ul>
      <i className="nf-stripe" aria-hidden="true" />
    </main>
    {edu && <EducationFooter />}</>
  );
}
