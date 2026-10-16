import {ImageResponse} from 'next/og';

export const dynamic = 'force-dynamic';           // which website this is comes from the environment at run time
export const alt = 'Tech Adivas and ADIVAS School of Future Technologies';
export const size = {width: 1200, height: 630};
export const contentType = 'image/png';

/** The default share card: brand red, a clear name and one line about what the site is. */
export default function Image() {
  const corp = process.env.APP_SURFACE === 'engineering';
  const name = corp ? 'TECH ADIVAS' : 'ADIVAS', sub = corp ? 'SOFTWARE SOLUTIONS PVT LTD' : 'SCHOOL OF FUTURE TECHNOLOGIES';
  const title = corp ? 'Engineering the systems your business depends on.' : 'Technology education built on practice and proof.';
  const line = corp ? 'Enterprise software · Applied AI · Cloud' : 'School students · College students · Working professionals';
  return new ImageResponse(
    <div style={{width: '100%', height: '100%', display: 'flex', background: 'linear-gradient(135deg,#ffffff 0%,#fbf1ec 100%)', fontFamily: 'sans-serif'}}>
      <div style={{width: 18, height: '100%', background: '#da0202', display: 'flex'}} />
      <div style={{display: 'flex', flexDirection: 'column', justifyContent: 'space-between', padding: '64px 72px', flex: 1}}>
        <div style={{display: 'flex', flexDirection: 'column'}}>
          <div style={{display: 'flex', fontSize: 44, fontWeight: 800, letterSpacing: 6, color: '#0c0e13'}}>{name}</div>
          <div style={{display: 'flex', fontSize: 20, letterSpacing: 4, color: '#6a707b', marginTop: 6}}>{sub}</div>
        </div>
        <div style={{display: 'flex', flexDirection: 'column'}}>
          <div style={{display: 'flex', fontSize: 70, fontWeight: 700, lineHeight: 1.08, color: '#0c0e13', maxWidth: 980}}>{title}</div>
          <div style={{display: 'flex', fontSize: 28, color: '#da0202', marginTop: 28, fontWeight: 700}}>{line}</div>
        </div>
        <div style={{display: 'flex', fontSize: 22, color: '#6a707b'}}>Anna Nagar, Madurai, Tamil Nadu, India</div>
      </div>
    </div>, size);
}
