'use client';
import Link from 'next/link';
import {Suspense, useEffect, useState} from 'react';
import {useSearchParams} from 'next/navigation';
import {CourseContentView} from '../../../course-content-view';

function Preview() {
  const id = useSearchParams().get('id') || '';
  const [v, setV] = useState<any>(null), [err, setErr] = useState('');
  useEffect(() => {
    if (!id) { setErr('No version chosen. Open a course in the content studio and choose a version to preview.'); return; }
    fetch('/api/studio?op=version&id=' + encodeURIComponent(id), {cache: 'no-store'}).then(async r => { const j = await r.json(); if (!r.ok) throw new Error(j.error); setV(j.version); }).catch(e => setErr(e.message));
  }, [id]);
  if (err) return <main id="main" className="st"><p><Link prefetch={false} className="ds-back" href="/admin/studio">← Back to the content studio</Link></p><h1>Preview</h1><p role="alert">{err}</p></main>;
  if (!v) return <main id="main" className="st"><h1>Preview</h1><p role="status">Loading…</p></main>;
  return <main id="main" className="st">
    <p><Link prefetch={false} className="ds-back" href="/admin/studio">← Back to the content studio</Link></p>
    <p role="note"><strong>Preview only.</strong> Version {v.version} is <strong>{String(v.status).replace('_', ' ')}</strong>. Learners and visitors see it only after it is published.</p>
    <CourseContentView c={v.body} weeklyPlan />
  </main>;
}
export default function Page() { return <Suspense fallback={<p role="status">Loading…</p>}><Preview /></Suspense>; }
