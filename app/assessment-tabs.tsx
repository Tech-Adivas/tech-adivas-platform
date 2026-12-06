'use client';
import Link from 'next/link';
import {Archive} from 'lucide-react';
import {useSession} from './session';

/** One "Assessments" area in workflow order. Shown at the top of the three screens that make it up, so staff always see
 *  where they are in Questions → Quizzes → Assign. Older papers stay available, read-mostly, under Archive. */
const steps = [
  {key: 'questions', href: '/admin/questions', label: 'Questions', hint: 'Write, import and review'},
  {key: 'quizzes', href: '/admin/assessments', label: 'Quizzes', hint: 'Build, review and publish'},
  {key: 'assign', href: '/trainer/quizzes', label: 'Assign to batches', hint: 'Schedule published quizzes'},
] as const;

export function AssessmentTabs({current}: {current: (typeof steps)[number]['key'] | 'archive'}) {
  const {who} = useSession();
  const archive = !!who && ['admin', 'institute_admin', 'super_admin', 'trainer'].includes(who.role);
  return (
    <nav className="as-tabs" aria-label="Assessments">
      <ol>
        {steps.map((s, i) => (
          <li key={s.key}><a href={s.href} aria-current={s.key === current ? 'page' : undefined}>
            <span className="as-n" aria-hidden="true">{i + 1}</span><span><b>{s.label}</b><small>{s.hint}</small></span>
          </a></li>))}
      </ol>
      {archive && <Link prefetch={false} className="as-archive" href="/admin?tab=content" aria-current={current === 'archive' ? 'page' : undefined}><Archive size={15} aria-hidden="true" /> Archive</Link>}
    </nav>
  );
}
