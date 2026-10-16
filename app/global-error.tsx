'use client';

/** Used only when the root layout itself fails, so it carries its own page shell and styles. */
export default function GlobalError({reset}: {error: Error & {digest?: string}; reset: () => void}) {
  return (
    <html lang="en">
      <body style={{margin: 0, minHeight: '100vh', display: 'grid', placeItems: 'center', background: '#0b0c14', color: '#fff', fontFamily: 'system-ui,Segoe UI,Roboto,Arial,sans-serif', textAlign: 'center', padding: 24}}>
        <main>
          <h1 style={{fontSize: '1.8rem', margin: '0 0 12px'}}>Something went wrong on our side.</h1>
          <p style={{color: '#c9ccdf', margin: '0 0 22px'}}>Please try again in a moment.</p>
          <button onClick={() => reset()} style={{minHeight: 48, padding: '0 24px', borderRadius: 12, border: 0, background: '#ff5a4f', color: '#0d0f1c', fontWeight: 800, fontSize: '1rem', cursor: 'pointer'}}>Try again</button>
        </main>
      </body>
    </html>
  );
}
