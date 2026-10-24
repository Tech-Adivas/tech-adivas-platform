'use client';
import {JoinButton} from '@/app/join-button';
import {Award, BookOpen, CalendarClock, CheckCircle2, ClipboardList, Gauge, GraduationCap, Megaphone, PlayCircle, Target} from 'lucide-react';
import {Recommendations} from '../recommendations';
import {Bars, Card, Chip, Empty, NextStep, PageHeader, Ring, Spark, Stat, Stepper} from '@/app/ds';
import {Gate, api, fmtDate, fmtDateTime, useLoad} from '@/app/portal-kit';

/** What is the single most useful thing for this learner to do now? Computed from their own data, in order of urgency. */
function nextStep(d: any, now = Date.now()) {
  const soon = (d.upcomingClasses || []).find((c: any) => c.starts - now < 36 * 3600_000 && c.starts > now - 3600_000);
  if (soon) return {icon: CalendarClock, eyebrow: 'Coming up', title: `${soon.course_title}${soon.topic ? ': ' + soon.topic : ''}`, text: `${fmtDateTime(soon.starts)} · ${soon.room ? 'Room ' + soon.room : soon.mode === 'offline' ? 'Classroom' : 'Online'}`, cta: 'Open the course', href: soon.course_id || d.continue?.courseId ? `/learn/course/${soon.course_id || d.continue.courseId}` : '/learn/home' };
  const quiz = (d.quizzes || [])[0];
  if (quiz) return {icon: Target, eyebrow: 'A quiz is open', title: quiz.title, text: `${quiz.courseTitle}${quiz.closes ? ` · closes ${fmtDate(quiz.closes)}` : ''}`, cta: quiz.open ? 'Resume the quiz' : 'Start the quiz', href: '/learn/quiz'};
  if (d.continue) return {icon: PlayCircle, eyebrow: 'Continue learning', title: d.continue.title, text: `Next up: week ${d.continue.week}`, cta: 'Open the course', href: `/learn/course/${d.continue.courseId}`};
  return null;
}

export default function Dashboard() {
  const {data: d, state, error} = useLoad<any>('/api/learn?op=dashboard');
  const g = useLoad<any>('/api/learn?op=guardians'), res = useLoad<any>('/api/learn?op=results'), notes = useLoad<any>('/api/announcements'), me = useLoad<any>('/api/portal'), lp = useLoad<any>('/api/learn?op=launchpad');
  const first = (me.data?.student?.name || '').split(' ')[0];
  return (
    <main id="main" className="st ds-page">
      <PageHeader eyebrow={new Date().toLocaleDateString('en-IN', {weekday: 'long', day: 'numeric', month: 'long'})} title={first ? `Welcome back, ${first}` : 'Your learning'} subtitle="Your classes, progress and feedback, with the one thing worth doing next at the top." />
      <Gate state={state} error={error}>{d && (() => {
        const step = nextStep(d), weeksDone = d.courses.reduce((a: number, c: any) => a + c.weeksDone, 0), weeks = d.courses.reduce((a: number, c: any) => a + c.weeks, 0);
        const att = (d.attendance || []).filter((a: any) => a.percent !== null), attPct = att.length ? Math.round(att.reduce((x: number, a: any) => x + a.percent, 0) / att.length) : null;
        const quizAvg = res.data?.overall?.quizAverage ?? null;
        const trend = (res.data?.courses || []).flatMap((c: any) => c.quizzes).filter((q: any) => q.latest).sort((a: any, b: any) => a.latest.at - b.latest.at).map((q: any) => q.latest.percent);
        return <div className="ds-stack">
          {!d.courses.length ? <Empty icon={GraduationCap} title="You are not enrolled in a course yet" text="Your institute adds you to a batch, and your courses appear here with a week-by-week path." action={<a className="ds-btn primary" href="/school/courses">Browse the programmes</a>} />
            : step ? <NextStep eyebrow={step.eyebrow} icon={step.icon} title={step.title} text={step.text} cta={step.cta} href={step.href} /> : <NextStep eyebrow="All caught up" icon={CheckCircle2} title="You are up to date. Nice work." text="Nothing is waiting for you right now." cta="See my results" href="/learn/gradebook" />}
          {d.courses.length > 0 && <div className="ds-grid cols-4">
            <Stat icon={GraduationCap} tone="brand" label="Weeks completed" value={<>{weeksDone}<small>/{weeks}</small></>} hint={`${d.courses.length} ${d.courses.length === 1 ? 'course' : 'courses'}`} />
            <Stat icon={CalendarClock} tone={attPct !== null && attPct < 75 ? 'warn' : 'ok'} label="Attendance" value={attPct === null ? '—' : attPct + '%'} hint={attPct === null ? 'No classes recorded yet' : attPct < 75 ? 'Below the 75% target' : 'On track'} />
            <Stat icon={Target} tone="info" label="Open quizzes" value={d.quizzes.length} href="/learn/quiz" />
            <Stat icon={Gauge} tone="info" label="Quiz average" value={quizAvg === null ? '—' : quizAvg + '%'} hint={trend.length > 1 ? <Spark points={trend.slice(-8)} w={90} h={22} /> : 'Best attempts'} href="/learn/gradebook" />
          </div>}
          <div className="ds-grid main-rail">
            <div className="ds-stack">
              {d.courses.map((c: any) => <Card key={c.courseId} title={<a href={`/learn/course/${c.courseId}`} className="ds-link">{c.title}</a>} action={<a className="ds-btn" href={`/learn/course/${c.courseId}`}>Open course</a>}>
                <div className="ds-course">
                  <Ring value={c.percent} size={96} sub="complete" />
                  <div className="ds-course-meta"><p><strong>Week {c.currentWeek}</strong> of {c.weeks} is open · {c.weeksDone} completed</p>{c.videos?.total > 0 && <p>Videos: {c.videos.done} of {c.videos.total} complete</p>}{c.behind >= 2 ? <Chip tone="warn">{c.behind} weeks behind</Chip> : c.weeksDone >= c.weeks ? <Chip tone="ok">Course complete</Chip> : <Chip tone="ok">On schedule</Chip>}</div>
                </div>
                <Stepper steps={c.curriculum.map((w: any) => ({label: `Week ${w.n}`, sub: w.title.length > 46 ? w.title.slice(0, 44) + '…' : w.title, state: w.status === 'completed' ? 'done' : w.status === 'open' && w.n === (c.nextWeek ?? c.currentWeek) ? 'current' : w.status === 'open' ? 'current' : 'todo', href: w.status !== 'upcoming' ? `/learn/course/${c.courseId}` : undefined}))} />
              </Card>)}
            </div>
            <div className="ds-stack">
              <Card title="Coming up">{d.upcomingClasses.length ? <ul className="ds-list">{d.upcomingClasses.map((c: any, i: number) => <li key={i}><div><strong>{c.course_title}</strong><small>{fmtDateTime(c.starts)}{c.topic ? ` · ${c.topic}` : ''}</small></div><Chip>{c.room ? c.room : c.mode === 'offline' ? 'Class' : 'Online'}</Chip><JoinButton c={c} /></li>)}</ul> : <Empty icon={CalendarClock} title="No classes scheduled" text="Your timetable appears here once classes are set." />}</Card>
              <Card title="To do" action={<a className="ds-link" href="/learn/quiz">All</a>}>{d.quizzes.length ? <ul className="ds-list">

                {d.quizzes.map((q: any) => <li key={q.id}><div><a href="/learn/quiz">{q.title}</a><small>{q.courseTitle}{q.closes ? ` · closes ${fmtDate(q.closes)}` : ''}</small></div><Chip tone="info">Quiz</Chip></li>)}</ul> : <Empty icon={CheckCircle2} title="Nothing to do" text="New quizzes show up here." />}</Card>
              {lp.data && <Card title="Career launchpad" action={<a className="ds-link" href="/learn/launchpad">Open</a>}><ul className="ds-list">{lp.data.stages.filter((x: any) => x.id === 'skills' || x.id === 'portfolio' || x.id === 'resume').map((x: any) => <li key={x.id}><div><a href={x.href}>{x.title}</a><small>{x.facts[0]}</small></div><Chip tone={x.status === 'done' ? 'ok' : x.status === 'started' ? 'info' : 'neutral'}>{x.status === 'done' ? 'Done' : x.status === 'started' ? 'In progress' : 'To do'}</Chip></li>)}</ul>{lp.data.next && <p className="lp-fine">Next: <a href={lp.data.next.href}>{lp.data.next.title}</a></p>}</Card>}
              {notes.data?.announcements?.length > 0 && <Card title="Announcements" action={<a className="ds-link" href="/learn/announcements">See all</a>}><ul className="ds-list">{notes.data.announcements.slice(0, 3).map((a: any) => <li key={a.id}><div><strong><Megaphone size={14} aria-hidden="true" /> {a.title}</strong><small>{a.batch ? `${a.batch} · ` : ''}{fmtDate(a.created)} · {a.author}</small><span className="ds-note">{a.body}</span></div></li>)}</ul></Card>}
              {d.certificates.length > 0 && <Card title="Certificates"><ul className="ds-list">{d.certificates.map((c: any) => <li key={c.id}><div><strong><Award size={14} aria-hidden="true" /> {c.course_title}</strong><small>Issued {fmtDate(c.issued_at)}</small></div>{c.revoked_at ? <Chip tone="danger">Revoked</Chip> : <span><a className="ds-link" href={`/learn/certificates?id=${encodeURIComponent(c.id)}`}>View / PDF</a> · <a className="ds-link" href={`/verify/${c.verify_code}`}>Verify</a></span>}</li>)}</ul></Card>}
              {res.data?.courses?.some((c: any) => c.quizzes.length) && <Card title="Quiz results" action={<a className="ds-link" href="/learn/gradebook">All results</a>}><Bars items={res.data.courses.flatMap((c: any) => c.quizzes).filter((q: any) => q.best).slice(0, 5).map((q: any) => ({label: q.title, value: q.best.percent, hint: '%', tone: q.best.passed ? 'ok' : 'warn'}))} max={100} /></Card>}
            </div>
          </div>
          <Recommendations />
          {g.data && g.data.guardians.length > 0 && <Card title="Who can see my progress"><ul className="ds-list">{g.data.guardians.map((x: any) => <li key={x.id}><div><strong>{x.name}</strong><small>{x.relationship}</small></div>{g.data.canWithdraw && <button className="ds-btn" onClick={() => api('/api/learn', {action: 'withdraw-guardian', id: x.id}).then(() => g.reload())}>Stop sharing</button>}</li>)}</ul></Card>}
        </div>;
      })()}</Gate>
    </main>
  );
}
