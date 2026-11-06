'use client';
import {useParams} from 'next/navigation';
import {Gate} from '@/app/portal-kit';
import {useLoad} from '@/app/portal-kit';
import {InteractiveUnit} from '@/app/interactive-unit';

export default function UnitPage() {
  const {course, unit} = useParams<{course: string; unit: string}>();
  const {data, state, error} = useLoad<any>(`/api/learn?op=unit&course=${encodeURIComponent(String(course))}&unit=${encodeURIComponent(String(unit))}`);
  return (
    <main id="main" className="st ds-page iu-page">
      <Gate state={state} error={error}>{data && <>
        <p><a className="ds-back" href={`/learn/course/${encodeURIComponent(String(course))}`}>← Back to the course</a></p>
        <InteractiveUnit courseId={String(course)} data={data} />
      </>}</Gate>
    </main>
  );
}
