import type {Level, PassportCourse} from '@/lib/passport';

const label: Record<Level, string> = {none: 'Not started', explored: 'Explored', practising: 'Practising', proficient: 'Proficient', proven: 'Proven'};
const how: Record<Level, string> = {
  none: 'No evidence yet.',
  explored: 'Covered in a completed week.',
  practising: 'Work has been submitted.',
  proficient: 'A trainer accepted work for this skill.',
  proven: 'A trainer accepted work, and the course completion certificate was issued.',
};
const rank: Record<Level, number> = {none: 0, explored: 1, practising: 2, proficient: 3, proven: 4};

/** The passport as text and a 4-step meter (not colour-only). Used for both the learner and the public view. */
export function PassportView({courses, verifyBase = '/verify/'}: {courses: PassportCourse[]; verifyBase?: string}) {
  if (!courses.length) return <p>No courses to show yet.</p>;
  return <>{courses.map(c => (
    <section key={c.courseId} aria-labelledby={'pp-' + c.courseId} style={{margin: '0 0 28px'}}>
      <h2 id={'pp-' + c.courseId}>{c.title}</h2>
      {c.certificate && <p><strong>Completion certificate issued</strong> by ADIVAS. <a href={verifyBase + encodeURIComponent(c.certificate.code)}>Verify the certificate</a></p>}
      {!c.skills.length ? <p>The skills for this course are not published yet.</p> : <ul style={{listStyle: 'none', padding: 0, display: 'grid', gap: 12}}>
        {c.skills.map(s => (
          <li key={s.id} style={{border: '1px solid #e4e4e7', borderRadius: 12, padding: '10px 14px'}}>
            <div>{s.text}</div>
            <div style={{display: 'flex', alignItems: 'center', gap: 10, marginTop: 6}}>
              <span role="img" aria-label={`${label[s.level]}: step ${rank[s.level]} of 4`} style={{display: 'inline-flex', gap: 3}}>
                {[1, 2, 3, 4].map(i => <span key={i} aria-hidden="true" style={{width: 22, height: 8, borderRadius: 4, background: i <= rank[s.level] ? 'var(--color-brand, #b91c2c)' : '#e4e4e7'}} />)}
              </span>
              <strong>{label[s.level]}</strong>
            </div>
            <small>{how[s.level]}{s.evidence.workAccepted ? ` ${s.evidence.workAccepted} piece${s.evidence.workAccepted > 1 ? 's' : ''} of work accepted.` : ''}</small>
          </li>
        ))}
      </ul>}
    </section>
  ))}</>;
}

export const passportNotice = 'Levels are worked out from progress and trainer-reviewed work recorded at ADIVAS. They are not an external qualification, a ranking or a promise of a job.';
