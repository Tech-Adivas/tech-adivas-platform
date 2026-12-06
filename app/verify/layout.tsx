import '../styles/for-school.css';
import type {Metadata} from 'next';
export const metadata: Metadata = {title: {absolute: 'ADIVAS certificate verification'}, robots: {index: false, follow: false}};
export default function VerifyLayout({children}: {children: React.ReactNode}) { return children; }
