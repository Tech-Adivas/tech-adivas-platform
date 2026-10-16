'use client';
import {useParams} from 'next/navigation';
import {Gate, fmtDate, fmtDateTime, useLoad} from '@/app/portal-kit';
import {Card, Chip, PageHeader, Ring} from '@/app/ds';

const T = {
  en: {back: '← My children', sub: 'A read-only summary from the institute. It states facts; please talk to the trainer for anything you want to understand better.', attendance: 'Attendance', progress: 'Course progress', notices: 'Things to know', none: 'Nothing to flag right now.', upcoming: 'Upcoming classes', recent: 'Recent classes', results: 'Assessment results', pending: 'Result will be shown when the institute releases it.', assignments: 'Assignments', feedback: 'Trainer feedback', certs: 'Certificates', holidays: 'Upcoming holidays', weeks: 'weeks', open: 'week open', behind: 'weeks behind', classes: 'classes', cls: (n: number) => `${n} ${n === 1 ? 'class' : 'classes'}`, wk: (c: any) => `week ${c.currentWeek} open`, st: {present: 'Present', late: 'Late', absent: 'Absent', excused: 'Excused'} as Record<string, string>, as: {not_started: 'Not started', awaiting_review: 'Waiting for the trainer', needs_resubmission: 'Needs revision', accepted: 'Accepted', closed: 'Closed'} as Record<string, string>, online: 'Online', due: 'due', overdue: 'overdue', score: 'Score', noClasses: 'No classes recorded yet.'},
};

export default function Child() {
  const {id} = useParams<{id: string}>();
  const {data: d, state, error} = useLoad<any>(`/api/parent?op=child&id=${encodeURIComponent(String(id))}`);
  const t = T.en;
  return (
    <>
      <main id="main" className="ds-page" lang="en">
        <p style={{margin: '0 0 10px'}}><a className="ds-link" href="/parent">{t.back}</a></p>
        <Gate state={state} error={error}>{d && <>
          <PageHeader eyebrow="Family" title={d.child.name} subtitle={t.sub} />
          <Card title={t.notices} action={<Chip tone={d.notices.length ? 'warn' : 'ok'}>{d.notices.length ? d.notices.length : '✓'}</Chip>} className="ds-mb">{d.notices.length ? <ul>{d.notices.map((n: any, i: number) => <li key={i}>{n.en}</li>)}</ul> : <p style={{margin: 0}}>{t.none}</p>}</Card>
          <div className="ds-grid cols-2">
            <Card title={t.attendance}>{d.summary.attendancePercent === null ? <p>{t.noClasses}</p> : <><div style={{display: 'flex', gap: 16, alignItems: 'center'}}><Ring value={d.summary.attendancePercent} size={92} label={d.summary.attendancePercent + '%'} /><small>{t.cls(d.summary.classesHeld)}</small></div></>}</Card>
            <Card title={t.progress}>{d.summary.courses.map((c: any) => <div key={c.id} className="db-prog"><strong>{c.title}</strong><div className="db-bar" role="img" aria-label={`${c.percent}%`}><span style={{width: c.percent + '%'}} /></div><small>{c.weeksDone}/{c.weeks} {t.weeks} · {t.wk(c)}{c.behind >= 2 ? ` · ${c.behind} ${t.behind}` : ''}</small></div>)}</Card>
            <Card title={t.upcoming}>{d.upcomingClasses.length ? <ul>{d.upcomingClasses.map((u: any, i: number) => <li key={i}>{fmtDateTime(u.starts)} · {u.courseTitle}{u.topic ? ` · ${u.topic}` : ''} · {u.room ? u.room : u.mode === 'offline' ? '' : t.online}</li>)}</ul> : <p>—</p>}</Card>
            <Card title={t.recent}>{d.recentClasses.length ? <ul>{d.recentClasses.map((c: any, i: number) => <li key={i}>{fmtDateTime(c.starts)} · {t.st[c.status]}</li>)}</ul> : <p>—</p>}</Card>
            <Card title={t.results}>{d.results.length ? <ul>{d.results.map((r: any, i: number) => <li key={i}>{r.title}: {r.released ? <strong>{r.score}/{r.maxScore} ({r.percent}%)</strong> : <em>{t.pending}</em>}</li>)}</ul> : <p>—</p>}</Card>
            <Card title={t.certs}>{d.certificates.length ? <ul>{d.certificates.map((c: any) => <li key={c.verifyCode}>{c.course} · {fmtDate(c.issuedAt)} · <a href={`/verify/${c.verifyCode}`}>verify</a></li>)}</ul> : <p>—</p>}</Card>
            <Card title={t.holidays}>{d.holidays.length ? <ul>{d.holidays.map((h: any) => <li key={h.day}>{h.day} · {h.name}</li>)}</ul> : <p>—</p>}</Card>
          </div>
        </>}</Gate>
      </main>
    </>
  );
}
