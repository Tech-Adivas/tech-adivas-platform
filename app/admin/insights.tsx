'use client';
import Link from 'next/link';
import {useEffect, useState} from 'react';
import {BookOpenCheck, CalendarCheck, ClipboardCheck, GraduationCap, Layers, Target} from 'lucide-react';
import {Bars, Card, Chip, PageHeader, Spark, Stat} from '@/app/ds';

const LEAD = [['new', 'New'], ['contacted', 'Contacted'], ['qualified', 'Qualified'], ['demo_scheduled', 'Demo scheduled'], ['demo_attended', 'Demo attended'], ['admission_offered', 'Offered'], ['enrolled', 'Enrolled']] as const;

/** Institute summary: the numbers a head of institute checks first. Shown only to people allowed to read analytics. */
export function Insights({title, subtitle, eyebrow}: {title: string; subtitle: string; eyebrow: string}) {
  const [d, setD] = useState<any>(null), [denied, setDenied] = useState(false);
  useEffect(() => { fetch('/api/ops?op=insights', {cache: 'no-store'}).then(async r => r.ok ? setD(await r.json()) : setDenied(true)).catch(() => setDenied(true)); }, []);
  const header = <PageHeader eyebrow={eyebrow} title={title} subtitle={subtitle} />;
  if (denied) return header;
  if (!d) return <>{header}<p role="status">Loading the numbers…</p></>;
  const lead = (s: string) => d.leads.find((x: any) => x.status === s)?.count || 0;
  const q = (s: string) => d.questions.find((x: any) => x.status === s)?.count || 0;
  const pct = (v: number | null) => v === null ? '–' : v + '%';
  return (
    <>
      {header}
      <div className="ds-grid cols-4 ds-mb">
        <Stat icon={GraduationCap} label="Active learners" value={d.learners} />
        <Stat icon={Layers} tone="info" label="Open and running batches" value={d.activeBatches} hint={`${d.enrolments} enrolments`} />
        <Stat icon={CalendarCheck} tone={d.attendance.rate !== null && d.attendance.rate < 75 ? 'warn' : 'ok'} label="Attendance, last 30 days" value={pct(d.attendance.rate)} hint={d.attendance.total ? `${d.attendance.total} marks` : 'no marks yet'} />
        <Stat icon={Target} tone="neutral" label="Quiz average, last 30 days" value={pct(d.quiz.average)} hint={`${d.quiz.attempts} attempts`} />
      </div>
      <div className="ds-grid cols-2 ds-mb">
        <Card title="Learning activity" action={<Chip tone={d.toReview ? 'warn' : 'ok'}>{d.toReview} to review</Chip>}>
          <p className="ds-note">Learning submissions recorded each week over the last eight weeks, including archived historical activity.</p>
          <Spark points={d.weeks} w={420} h={64} />
          <p style={{margin: '12px 0 0'}}><Link prefetch={false} className="ds-link" href="/admin/batches">Open batches →</Link></p>
        </Card>
        <Card title="Enrolments by course">{d.byCourse.length ? <Bars items={d.byCourse} /> : <p className="ds-note">No enrolments yet.</p>}</Card>
      </div>
      {d.funnel && <Card title={`Website to admission, last ${d.funnel.days} days`} className="ds-mb">
        <Bars items={[['Course page views', d.funnel.courseViews], ['Learning-path finder used', d.funnel.pathDone], ['Enquiries', d.funnel.enquiries], ['Counselling and callback requests', d.funnel.counselling], ['Applications', d.funnel.applications], ['Applications approved', d.funnel.approved], ['New enrolments', d.funnel.enrolments]].map(([label, value]) => ({label: label as string, value: value as number, tone: label === 'New enrolments' ? 'ok' as const : 'brand' as const}))} />
        {d.funnel.landings?.length > 0 && <>
          <h3 style={{margin: '16px 0 4px'}}>Where visits come from</h3>
          <Bars items={Object.entries(d.funnel.landings.reduce((a: Record<string, number>, r: any) => ({...a, [r.source]: (a[r.source] || 0) + r.n}), {})).sort((x: any, y: any) => y[1] - x[1]).map(([k, v]: any) => ({label: ({google: 'Google search', bing: 'Bing search', search: 'Other search engines', social: 'Social media', whatsapp: 'WhatsApp', referral: 'Other websites', paid: 'Paid ads', campaign: 'Tagged campaigns', direct: 'Direct or unknown'} as any)[k] || k, value: v as number}))} />
          <h3 style={{margin: '16px 0 4px'}}>Pages visitors start on</h3>
          <Bars items={Object.entries(d.funnel.landings.reduce((a: Record<string, number>, r: any) => ({...a, [r.page]: (a[r.page] || 0) + r.n}), {})).sort((x: any, y: any) => y[1] - x[1]).map(([k, v]: any) => ({label: ({home: 'Home page', courses: 'Course list', course: 'A course page', challenge: 'Skill Challenge', path: 'Learning path finder', career: 'Career guidance', contact: 'Contact', placements: 'Placements', routes: 'Learning routes', audience: 'Audience pages', other: 'Other pages'} as any)[k] || k, value: v as number}))} />
          <p className="ds-note">Each browser session is counted once, on its first page. For the actual Google search words, impressions and rankings use Google Search Console (see docs/adivas/23-SEO-AND-SEARCH-PLAN.md).</p></>}
        {d.funnel.topCourses.length > 0 && <p className="ds-note">Most viewed: {d.funnel.topCourses.map((c: any) => `${c.title} (${c.views})`).join(', ')}.</p>}
        <p className="ds-note">First-party counts only. Page views and path-finder use are anonymous daily totals (no cookies, addresses or devices), skipped when a browser asks not to be tracked. Counts show activity, not whether any design change caused it.</p>
      </Card>}
      <div className="ds-grid cols-2 ds-mb">
        <Card title="Admissions funnel" action={<Link prefetch={false} className="ds-link" href="/admin/leads">Open pipeline →</Link>}>
          <Bars items={LEAD.map(([k, l]) => ({label: l, value: lead(k), tone: k === 'enrolled' ? 'ok' : 'brand'}))} />
        </Card>
        <Card title="Questions" action={<Link prefetch={false} className="ds-link" href="/admin/questions">Open →</Link>}>
          <div style={{display: 'flex', gap: 10, flexWrap: 'wrap', marginBottom: 14}}><Chip tone="neutral">Draft {q('draft')}</Chip><Chip tone="warn">In review {q('under_review')}</Chip><Chip tone="ok">Approved {q('approved') + q('published')}</Chip></div>
          <p className="ds-note"><BookOpenCheck size={14} aria-hidden="true" style={{verticalAlign: '-2px'}} /> Every quiz draws exactly 20 questions. A question needs a different person to approve it before it can be used.</p>
          <p style={{margin: 0}}><ClipboardCheck size={14} aria-hidden="true" style={{verticalAlign: '-2px'}} /> <Link prefetch={false} className="ds-link" href="/admin/questions">Import or write questions</Link></p>
        </Card>
      </div>
    </>
  );
}
