import {ImageResponse} from 'next/og';

export const dynamic = 'force-dynamic';

/** The TCPS site's own icon (served for /icon.png and /apple-icon.png on the TCPS surface by proxy.ts). Plain letters on a neutral tile: no ADIVAS or Tech Adivas logo. */
export function GET() {
  return new ImageResponse(
    <div style={{width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#1f3a5f', color: '#ffffff', fontSize: 78, fontWeight: 800, fontFamily: 'sans-serif'}}>TC</div>,
    {width: 180, height: 180});
}
