import '../styles/for-workspace.css';
import type {Metadata} from 'next';
import {WorkspaceShell} from '../staff-shell';
export const metadata: Metadata = {title: {absolute: 'Notifications · ADIVAS'}, robots: {index: false, follow: false}};
export default function NotificationsLayout({children}: {children: React.ReactNode}) {
  return <WorkspaceShell>{children}</WorkspaceShell>;
}
