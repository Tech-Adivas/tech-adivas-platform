import '../styles/for-workspace.css';
import type {Metadata} from 'next';
import {StaffShell} from '../staff-shell';
export const metadata: Metadata = {title: {absolute: 'ADIVAS trainer workspace'}, robots: {index: false, follow: false}};
export default function TrainerLayout({children}: {children: React.ReactNode}) { return <StaffShell>{children}</StaffShell>; }
