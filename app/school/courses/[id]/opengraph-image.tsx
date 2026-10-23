import {ImageResponse} from 'next/og';
import {publicCourseById as courseById, durationLabel, levelLabel, schoolTypeLabel} from '@/lib/taxonomy';

export const alt = 'ADIVAS programme';
export const size = {width: 1200, height: 630};
export const contentType = 'image/png';

/** A share card for one programme: its name, level and type. No fees, and nothing that is not on the course page. */
export default async function Image({params}: {params: Promise<{id: string}>}) {
  const c = courseById((await params).id);
  const title = c ? c.title : 'ADIVAS programme';
  return new ImageResponse(
    <div style={{width: '100%', height: '100%', display: 'flex', background: 'linear-gradient(135deg,#ffffff 0%,#fbf1ec 100%)', fontFamily: 'sans-serif'}}>
      <div style={{width: 18, height: '100%', background: '#da0202', display: 'flex'}} />
      <div style={{display: 'flex', flexDirection: 'column', justifyContent: 'space-between', padding: '64px 72px', flex: 1}}>
        <div style={{display: 'flex', fontSize: 34, fontWeight: 800, letterSpacing: 5, color: '#0c0e13'}}>ADIVAS · SCHOOL OF FUTURE TECHNOLOGIES</div>
        <div style={{display: 'flex', flexDirection: 'column'}}>
          {c && <div style={{display: 'flex', fontSize: 28, color: '#da0202', fontWeight: 700, marginBottom: 20}}>{schoolTypeLabel(c.programType)} · {levelLabel(c.level)} · {durationLabel(c.weeks)}</div>}
          <div style={{display: 'flex', fontSize: title.length > 48 ? 58 : 70, fontWeight: 700, lineHeight: 1.1, color: '#0c0e13', maxWidth: 1000}}>{title}</div>
        </div>
        <div style={{display: 'flex', fontSize: 24, color: '#6a707b'}}>Advanced AI and full-stack engineering · Madurai</div>
      </div>
    </div>, size);
}
