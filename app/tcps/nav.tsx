'use client';
import {usePathname} from 'next/navigation';

/** Header links for the TCPS site; the current section is marked for screen readers and styled. */
export function TcpsNav({phone, phoneLabel}: {phone: string; phoneLabel: string}) {
  const path = usePathname() || '/';
  const cur = (href: string) => (path === href || path.startsWith(href + '/') ? 'page' : undefined);
  return (
    <nav className="tc-nav" aria-label="Main">
      <a href="/tcps/courses" aria-current={cur('/tcps/courses')}>Courses</a>
      <a href="/tcps/contact" aria-current={cur('/tcps/contact')}>Contact</a>
      <a className="tc-nav-call" href={'tel:' + phone} aria-label={'Call ' + phoneLabel}>Call</a>
    </nav>
  );
}
