'use client';
import {usePathname} from 'next/navigation';
import {WorkspaceShell} from '../staff-shell';

/** Signed-in learner pages get the workspace frame; the sign-in, password and privacy pages stay plain. */
const PLAIN = ['/learn', '/learn/reset'];
export function LearnFrame({children}: {children: React.ReactNode}) {
  const path = (usePathname() || '').replace(/\/+$/, '') || '/';
  return PLAIN.includes(path) ? <>{children}</> : <WorkspaceShell>{children}</WorkspaceShell>;
}
