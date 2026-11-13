'use client';
import {CalendarClock} from 'lucide-react';
import {Gate, fmtDateTime, useLoad} from '@/app/portal-kit';
import {Chip, PageHeader, Empty, Stat} from '@/app/ds';
import {CalendarLink} from '@/app/calendar-link';
import {JoinButton} from '@/app/join-button';

const word: Record<string, [string, 'ok' | 'warn' | 'danger' | 'neutral']> = {present: ['Present', 'ok'], late: ['Late', 'warn'], absent: ['Absent', 'danger'], excused: ['Excused', 'neutral']};

/** What the learner can do about it: how many classes they can still miss, or must attend in a row, to be at the minimum. */
const outlook = (b: any, min: number) => {
  const a = b.present + b.late, n = a + b.absent; if (!n) return null;
  if (a * 100 >= min * n) { let k = 0; while (a * 100 >= min * (n + k + 1)) k++; return k ? `You can miss ${k} more class${k === 1 ? '' : 'es'} and stay at ${min}% or above.` : `Attend every coming class to stay at ${min}% or above.`; }
  let x = 0; while ((a + x) * 100 < min * (n + x) && x < 500) x++; return `Attend the next ${x} class${x === 1 ? '' : 'es'} in a row to get back to ${min}%.`;
};
const clock = (ms: number | null) => ms == null ? '—' : new Date(ms).toLocaleTimeString('en-IN', {timeZone: 'Asia/Kolkata', hour: 'numeric', minute: '2-digit'});

/** My attendance: the rate for each batch and every recent class with how it was marked. Marked by the trainer; the institute expects at least 75%. */
export default function MyAttendance() {
  const {data, state, error} = useLoad<any>('/api/learn?op=attendance');
  return (
    <main id="main" className="st ds-page">
      <PageHeader eyebrow="Learning" title="My attendance" subtitle="Your trainer marks attendance for each class. The institute expects at least 75% in every batch." />
      <Gate state={state} error={error}>{data && <>
        {data.summary.some((b: any) => b.percent !== null && b.percent < data.minimum) && <p className="st-msg err" role="status">Your attendance is below {data.minimum}% in {data.summary.filter((b: any) => b.percent !== null && b.percent < data.minimum).map((b: any) => b.code).join(', ')}. Please attend the coming classes, or talk to your trainer if something is in the way.</p>}
        {!data.summary.length ? <Empty icon={CalendarClock} title="No batch yet" text="When you join a batch, your classes and attendance appear here." /> : <div className="ds-stats">{data.summary.map((b: any) => <Stat key={b.batch_id} icon={CalendarClock} tone={b.percent === null ? 'neutral' : b.percent < data.minimum ? 'warn' : 'ok'} label={`${b.course_title} · ${b.code}`} value={b.percent === null ? '—' : b.percent + '%'} hint={b.held ? `${b.present + b.late} of ${b.present + b.late + b.absent} counted classes attended${b.excused ? ` · ${b.excused} excused` : ''}. ${outlook(b, data.minimum) ?? ''}` : 'No classes held yet'} />)}</div>}
        {data.upcoming.length > 0 && <section className="db-hero"><h2>Next classes</h2><ul className="ds-list">{data.upcoming.slice(0, 4).map((c: any) => <li key={c.id}><div><strong>{c.topic || c.course_title}</strong><small>{fmtDateTime(c.starts)} · {c.batch} · {c.room || (c.online ? 'Online' : 'Class')}</small><JoinButton c={c} /></div></li>)}</ul></section>}
        <section className="db-hero"><h2>Recent classes</h2>
          {!data.classes.length ? <p>No classes have been held yet.</p> : <div className="st-wrap"><table><thead><tr><th scope="col">Date</th><th scope="col">Class</th><th scope="col">Batch</th><th scope="col">Marked as</th><th scope="col">Arrived</th><th scope="col">Left</th><th scope="col">Time in class</th></tr></thead><tbody>
            {data.classes.map((c: any) => { const w = c.class_status === 'cancelled' ? ['Class cancelled', 'neutral'] as const : c.mine ? word[c.mine] : (['Not marked yet', 'neutral'] as const); return <tr key={c.id}><td>{fmtDateTime(c.starts)}</td><td>{c.topic || c.course_title}{c.recording_url ? <><br /><a href={c.recording_url} target="_blank" rel="noopener noreferrer">Watch the recording</a></> : null}{c.class_notes ? <details><summary>Class notes</summary><p style={{whiteSpace: 'pre-wrap'}}>{c.class_notes}</p></details> : null}</td><td>{c.batch}</td><td><Chip tone={w[1]}>{w[0]}</Chip></td><td>{clock(c.time_in)}</td><td>{clock(c.time_out)}{c.left_early && <> <Chip tone="warn">Left early</Chip></>}</td><td>{c.minutes == null ? '—' : `${c.minutes} min`}</td></tr>; })}
          </tbody></table></div>}</section>
      </>}</Gate>
      <CalendarLink />
    </main>
  );
}
