'use client';
import {useEffect, useState} from 'react';
import './tcps/tcps.css';

/** Last line of defence for a page that fails while it is drawn. The person gets a clear message, a retry and a way out; the details stay in the server log. */
export default function ErrorPage({error, reset}: {error: Error & {digest?: string}; reset: () => void}) {
  const [offline, setOffline] = useState(false);
  const [tcps, setTcps] = useState(false);   // the TCPS site must not link to the school site; the page tells us which site it is
  useEffect(() => { console.error('Page error', error.digest || ''); setTcps(document.documentElement.dataset.surface === 'tcps'); setOffline(navigator.onLine === false); }, [error]);
  const quote = error.digest ? ` and quote ${error.digest}` : '';
  if (tcps) return (
    <main id="main" className="tc tc-nf">
      <p className="tc-nf-code" aria-hidden="true">!</p>
      <h1>{offline ? 'You appear to be offline.' : 'Something went wrong on our side.'}</h1>
      <p>{offline ? 'Check your internet connection, then try again.' : 'The page could not be shown. Please try again; if it keeps happening, tell the institute' + quote + '.'}</p>
      <div className="tc-actions"><button type="button" className="tc-btn" onClick={() => reset()}>Try again</button><a className="tc-btn tc-btn-line" href="/">Go to the home page</a></div>
    </main>
  );
  return (
    <main id="main" className="nf">
      <p className="nf-code" aria-hidden="true">!</p>
      <h1>{offline ? 'You appear to be offline.' : 'Something went wrong on our side.'}</h1>
      <p className="nf-text">{offline ? 'Check your internet connection, then try again.' : 'The page could not be shown. Your work is safe. Please try again; if it keeps happening, tell the institute' + quote + '.'}</p>
      <ul className="nf-links">
        <li><button type="button" className="nf-primary" onClick={() => reset()}>Try again</button></li>
        <li><a href={tcps ? '/' : '/school'}>Go to the home page</a></li>
      </ul>
      <i className="nf-stripe" aria-hidden="true" />
    </main>
  );
}
