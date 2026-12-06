'use client';
import Link from 'next/link';
import {Suspense, useEffect, useState} from 'react';
import {useSearchParams} from 'next/navigation';
import {CourseContentView} from '../../../course-content-view';
import {ProgrammeView} from '../programme-tools';
import {ShareBar} from '../share-bar';
import '../studio.css';
import {courseById, levelLabel, programTypeLabel, subjectLabel} from '@/lib/taxonomy';
import {Skeleton} from '@tech-adivas-tass/platform-kit/ui/skeleton';

function Preview() {
  const id = useSearchParams().get('id') || '';
  const [v, setV] = useState<any>(null), [err, setErr] = useState('');
  useEffect(() => {
    if (!id) { setErr('No version chosen. Open a course in the content studio and choose a version to preview.'); return; }
    fetch('/api/studio?op=version&id=' + encodeURIComponent(id), {cache: 'no-store'}).then(async r => { const j = await r.json(); if (!r.ok) throw new Error(j.error); setV(j.version); }).catch(e => setErr(e.message));
  }, [id]);
  if (err) return <main id="main" className="st"><p><Link prefetch={false} className="ds-back" href="/admin/studio">← Back to the content studio</Link></p><h1>Preview</h1><p role="alert">{err}</p></main>;
  if (!v) return <main id="main" className="st"><h1>Preview</h1><Skeleton /></main>;
  const sc = courseById(v.course_id), hours = Math.round((v.body?.modules ?? []).reduce((n: number, m: {hours?: number}) => n + (m.hours || 0), 0) * 10) / 10, weeks = v.body?.weeks?.length ?? 0;
  const meta = sc ? {title: v.course_title, level: levelLabel(sc.level), programType: programTypeLabel(sc.programType), subject: subjectLabel(sc.subject), weeks, hours, hoursPerWeek: weeks ? Math.round(hours / weeks) : 0} : undefined;
  return <main id="main" className="st">
    <p><Link prefetch={false} className="ds-back" href="/admin/studio">← Back to the content studio</Link></p>
    <header className="studio-preview-head"><p className="eyebrow">Content studio · full preview</p><h1>{v.course_title} <span>· Version {v.version}</span></h1>
      <p role="note" className="sp-note"><strong>Preview only.</strong> Version {v.version} is <strong>{String(v.status).replace('_', ' ')}</strong>; learners and visitors see it only after it is published.</p></header>
    {!v.is_programme && <ShareBar id={id} title={v.course_title} version={v.version} />}
    {v.is_programme ? <ProgrammeView c={v.body} /> : <CourseContentView c={v.body} weeklyPlan meta={meta} />}
  </main>;
}
export default function Page() { return <Suspense fallback={<Skeleton />}><Preview /></Suspense>; }
