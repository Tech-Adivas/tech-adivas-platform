import '../styles/for-workspace.css';
import type {Metadata} from 'next';
import {StaffShell} from '../staff-shell';
export const metadata: Metadata = {title: {absolute: 'ADIVAS staff workspace'}, robots: {index: false, follow: false}};
export default function AdminLayout({children}: {children: React.ReactNode}) {
  return <StaffShell>{children}</StaffShell>;
}
