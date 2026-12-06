'use client';
import {useEffect, useMemo, useState} from 'react';
import {AlertTriangle, CheckCircle2, ListChecks, Tag} from 'lucide-react';
import {Card, Chip, Empty, PageHeader, Stat} from '@/app/ds';
import '../desk.css';
import {Skeleton} from '@tech-adivas-tass/platform-kit/ui/skeleton';

/* Academic head: which outcomes have questions, automatic tags to confirm, thin weeks in the graded bank, and quizzes that still hold public practice items. */
export default function QuestionCoverage() {
  const [d, setD] = useState<any>(null), [err, setErr] = useState(''), [q, setQ] = useState(''), [only, setOnly] = useState(false);
  useEffect(() => { fetch('/api/question-coverage', {cache: 'no-store'}).then(async r => { const j = await r.json(); if (!r.ok) throw new Error(j.error || 'Could not load coverage.'); setD(j); }).catch(e => setErr(e.message)); }, []);
  const rows = useMemo(() => (d?.rows || []).filter((r: any) => (!q || r.title.toLowerCase().includes(q.toLowerCase())) && (!only || r.missing.length)), [d, q, only]);
  if (err) return <main id="main" className="ds-page"><PageHeader title="Question coverage" /><p role="alert">{err}</p></main>;
  if (!d) return <main id="main" className="ds-page"><PageHeader title="Question coverage" /><Skeleton /></main>;
  return (
    <main id="main" className="ds-page">
      <PageHeader eyebrow="Assessments" title="Question coverage" subtitle={`Whether every learning outcome has questions, which outcome tags still need confirming, and where the graded question bank is thin. A quiz draws ${d.thresholds.weekNeeds} questions, so a week needs at least ${d.thresholds.weekNeeds} approved questions; under ${d.thresholds.lowWeek} is low.`} />
      <div className="ds-grid cols-4 ds-mb">
        <Stat label="Courses" value={d.totals.courses} icon={ListChecks} />
        <Stat label="Outcomes with no practice question" value={d.totals.outcomesUncovered} hint="from the course file's practice questions" icon={AlertTriangle} tone={d.totals.outcomesUncovered ? 'warn' : 'ok'} />
        <Stat label="Outcomes with no approved graded question" value={d.totals.outcomesUncoveredGraded} hint="from the graded question bank; this is what quizzes use" icon={AlertTriangle} tone={d.totals.outcomesUncoveredGraded ? 'warn' : 'ok'} />
        <Stat label="Outcome tags to confirm" value={d.totals.autoTagged} hint="set automatically from week and wording" icon={Tag} tone="info" />
        <Stat label="Quizzes holding practice items" value={d.totals.quizzesWithPractice} hint="cannot be approved or published" icon={CheckCircle2} tone={d.totals.quizzesWithPractice ? 'danger' : 'ok'} />
      </div>
      {d.leaks.length > 0 && <Card title="Quizzes with public practice questions" className="ds-mb">
        <p className="dk-note">These questions are shown with answers on the website. Replace them before the quiz is approved or published.</p>
        <ul className="dk-list">{d.leaks.map((l: any) => <li key={l.id}><b>{l.title}</b><small>{l.course_id} · {l.state} · {l.n} practice question{l.n === 1 ? '' : 's'}</small></li>)}</ul>
      </Card>}
      <Card>
        <div className="dk-filters">
          <label className="sf"><span className="sr-only">Search courses</span><input type="search" placeholder="Search courses" value={q} onChange={e => setQ(e.target.value)} maxLength={80} /></label>
          <label style={{display: 'inline-flex', gap: 8, alignItems: 'center'}}><input type="checkbox" checked={only} onChange={e => setOnly(e.target.checked)} /> Only courses with uncovered outcomes</label>
        </div>
        {rows.length ? <div className="dk-scroll"><table className="dk-table"><thead><tr><th>Course</th><th>Practice questions by level</th><th className="num">Outcomes covered</th><th className="num">Tags to confirm</th><th className="num">Approved graded</th><th>Weeks below {d.thresholds.weekNeeds} approved</th></tr></thead>
          <tbody>{rows.map((r: any) => <tr key={r.id}>
            <td>{r.title}<br /><small><Chip tone={r.status === 'approved' ? 'ok' : 'warn'}>{r.status === 'approved' ? 'Approved' : 'Draft'}</Chip></small></td>
            <td>{r.tiers.map((t: string) => <span key={t} style={{display: 'block'}}>{t}: {r.byTier[t]}</span>)}</td>
            <td className="num">Practice: {r.outcomesCovered} / {r.outcomes}{r.missing.length > 0 && <details><summary>Missing from practice</summary><ul>{r.missing.map((m: any) => <li key={m.id}><small>{m.id}: {m.text}</small></li>)}</ul></details>}<br />Graded bank: {r.outcomesCoveredGraded} / {r.outcomes}{r.missingGraded.length > 0 && <details><summary>Missing from graded bank</summary><ul>{r.missingGraded.map((m: any) => <li key={m.id}><small>{m.id}: {m.text}</small></li>)}</ul></details>}</td>
            <td className="num">{r.autoTagged}</td>
            <td className="num">{r.bankApproved}{r.bankNoOutcome > 0 && <><br /><small>{r.bankNoOutcome} without outcome</small></>}</td>
            <td>{r.bankApproved === 0 ? <small>No approved graded questions yet</small> : r.thinWeeks.length ? <small>{r.thinWeeks.map((w: number) => r.lowWeeks.includes(w) ? `${w} (low, under ${d.thresholds.lowWeek})` : `${w} (thin)`).join(', ')}</small> : <Chip tone="ok">All weeks</Chip>}</td>
          </tr>)}</tbody></table></div> : <Empty title="No courses match" />}
      </Card>
    </main>
  );
}
