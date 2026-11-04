'use client';
import {useEffect, useState} from 'react';

/** "Enrol online" on a course page. It appears only when online enrolment is switched on, so a visitor is never sent to a page that is not open. */
export function EnrolOnline({courseId}: {courseId: string}) {
  const [on, setOn] = useState(false);
  useEffect(() => { fetch('/api/enrol?op=status', {cache: 'no-store'}).then(r => r.json()).then(j => setOn(!!j.enabled)).catch(() => {}); }, []);
  if (!on) return null;
  return <a className="ui-btn" href={`/school/enrol/${encodeURIComponent(courseId)}`}>Enrol online</a>;
}
