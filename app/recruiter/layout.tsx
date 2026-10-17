import '../styles/for-workspace.css';
import type {Metadata} from 'next';
import {WorkspaceShell} from '../staff-shell';
export const metadata: Metadata = {title: {absolute: 'ADIVAS recruiter workspace'}, robots: {index: false, follow: false}};
export default function RecruiterLayout({children}: {children: React.ReactNode}) { return <WorkspaceShell>{children}</WorkspaceShell>; }
