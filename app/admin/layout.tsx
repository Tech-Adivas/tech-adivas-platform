import type {Metadata} from 'next';
export const metadata: Metadata = {title: {absolute: 'ADIVAS staff workspace'}, robots: {index: false, follow: false}};
export default function AdminLayout({children}: {children: React.ReactNode}) {
  return <>
    <nav className="st-nav" aria-label="Staff workspace"><a href="/admin">Workspace</a><a href="/admin/leads">Admissions leads</a><a href="/admin/questions">Question bank</a><a href="/admin/fees">Fees</a><a href="/school">Public site</a></nav>
    {children}
  </>;
}
