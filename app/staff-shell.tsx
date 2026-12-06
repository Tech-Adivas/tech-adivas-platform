'use client';
import {Suspense, useEffect, useState} from 'react';
import Link from 'next/link';
import {usePathname, useSearchParams} from 'next/navigation';
import {FileText, Bell, BarChart3, User, Award, BookOpen, Briefcase, Calendar, CheckSquare, ClipboardList, Cpu, HelpCircle, Home, Lock, Mail, Megaphone, MessageSquare, ScrollText, Settings, ShieldCheck, Sparkles, Users, Video, Wallet, X, Circle} from 'lucide-react';
import {AppBar} from './app-bar';
import {Breadcrumbs, WorkspacePalette} from './shell-extras';
import {ContentGuard} from './content-guard';
import {workspaceGroups, staffItemActive, workspaceName, signInHref} from '@/lib/nav';

const icons: Record<string, typeof Home> = {file: FileText, home: Home, users: Users, calendar: Calendar, clipboard: ClipboardList, check: CheckSquare, megaphone: Megaphone, help: HelpCircle, book: BookOpen, video: Video, award: Award, shield: ShieldCheck, briefcase: Briefcase, message: MessageSquare, sparkles: Sparkles, wallet: Wallet, lock: Lock, cpu: Cpu, mail: Mail, settings: Settings, scroll: ScrollText, dot: Circle, bell: Bell, chart: BarChart3, user: User};

function Sidebar({role, corporate, videos, moved, open, close}: {role: string | null; corporate: boolean; videos: boolean; moved: boolean; open: boolean; close: () => void}) {
  const path = usePathname() || '', tab = useSearchParams()?.get('tab') ?? null;
  const groups = workspaceGroups(role, {corporateQueries: corporate, moduleVideos: videos, crmMoved: moved});
  useEffect(() => { close(); /* closing after navigation keeps the phone menu out of the way */ }, [path, tab]);   // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <>
      {open && <div className="shell-scrim" onClick={close} aria-hidden="true" />}
      <aside className={'shell-side' + (open ? ' open' : '')} aria-label="Workspace navigation">
        <div className="shell-side-head"><span>{workspaceName(role)}</span><button type="button" className="shell-side-close" aria-label="Close the navigation menu" onClick={close}><X size={18} aria-hidden="true" /></button></div>
        <WorkspacePalette role={role} corporate={corporate} videos={videos} moved={moved} />
        <nav>
          {groups.length === 0 ? <div className="shell-skeleton" aria-hidden="true"><i /><i /><i /><i /></div> : groups.map(g => (
            <div className="shell-group" key={g.label}>
              <p className="shell-group-title">{g.label}</p>
              <ul>{g.items.map(i => { const Icon = icons[i.icon] || Circle, on = staffItemActive(i.href, path, tab); return <li key={i.href}><Link href={i.href} prefetch={false} {...(i.href.startsWith('http') ? {target: '_blank', rel: 'noopener noreferrer'} : {})} aria-current={on ? 'page' : undefined}><Icon size={17} aria-hidden="true" /><span>{i.label}</span></Link></li>; })}</ul>
            </div>))}
        </nav>
      </aside>
    </>
  );
}

/**
 * Inline messages for every staff form. When the browser finds a field invalid (required, too short, out of range, wrong type) the message
 * appears beside that field, marked for assistive technology, instead of a pop-up over it; it clears as the person corrects it.
 * Forms that show their own messages (they set novalidate) are left alone.
 */
function useInlineValidation() {
  useEffect(() => {
    const clearOne = (el: Element) => { el.removeAttribute('aria-invalid'); el.closest('label,div,fieldset')?.querySelectorAll(':scope > .fld-err[data-auto], .fld-err[data-auto]').forEach(n => { if (n.getAttribute('data-for') === (el as HTMLInputElement).name) n.remove(); }); };
    const onInvalid = (e: Event) => {
      const el = e.target as HTMLInputElement;
      if (!el.closest || !el.closest('.shell-main') || el.closest('form[novalidate]')) return;
      e.preventDefault();
      clearOne(el); el.setAttribute('aria-invalid', 'true');
      const note = document.createElement('small'); note.className = 'fld-err'; note.setAttribute('role', 'alert'); note.setAttribute('data-auto', '1'); note.setAttribute('data-for', el.name || ''); note.textContent = el.validationMessage || 'Please check this field.';
      (el.closest('label') ?? el.parentElement)?.appendChild(note);
      const form = el.form; if (form && !form.querySelector('[aria-invalid=true]:focus')) { const first = form.querySelector('[aria-invalid=true]') as HTMLElement | null; if (first === el) el.focus(); }
    };
    const onInput = (e: Event) => { const el = e.target as HTMLInputElement; if (el?.getAttribute?.('aria-invalid') === 'true' && el.checkValidity()) clearOne(el); };
    document.addEventListener('invalid', onInvalid, true); document.addEventListener('input', onInput, true); document.addEventListener('change', onInput, true);
    return () => { document.removeEventListener('invalid', onInvalid, true); document.removeEventListener('input', onInput, true); document.removeEventListener('change', onInput, true); };
  }, []);
}

function Crumbs({role, corporate, videos, moved}: {role: string | null; corporate: boolean; videos: boolean; moved: boolean}) {
  const path = usePathname() || '', tab = useSearchParams()?.get('tab') ?? null;
  return <Breadcrumbs role={role} path={path} tab={tab} corporate={corporate} videos={videos} moved={moved} />;
}

/** The staff workspace frame: a slim top bar and one persistent left navigation that stays on every page, so moving around never loses your place. */
export function WorkspaceShell({children}: {children: React.ReactNode}) {
  useInlineValidation();
  const [signedOut, setSignedOut] = useState(false), [role, setRole] = useState<string | null>(null), [who, setWho] = useState<string | null>(null), [corporate, setCorporate] = useState(false), [videos, setVideos] = useState(false), [moved, setMoved] = useState(false), [open, setOpen] = useState(false);
  // Show the last known role at once so the navigation does not blink from a placeholder to the real list on a reload.
  useEffect(() => { try { const k = JSON.parse(sessionStorage.getItem('ws-shell') || 'null'); if (k?.role) { setRole(k.role); setCorporate(!!k.corporate); setVideos(!!k.videos); setMoved(!!k.moved); } } catch { /* private mode */ } }, []);
  useEffect(() => { if (role) try { sessionStorage.setItem('ws-shell', JSON.stringify({role, corporate, videos, moved})); } catch { /* private mode */ } }, [role, corporate, videos, moved]);
  useEffect(() => {
    let live = true;
    fetch('/api/portal', {cache: 'no-store'}).then(r => r.json()).then(j => {
      if (!live) return;
      // Nobody is signed in (or the session has ended): go to sign-in and come back to this page afterwards, instead of showing an empty frame.
      if (!j?.student) { setSignedOut(true); location.replace(signInHref(location.pathname + location.search)); return; }
      setRole(j.student.role); setWho([j.student.name, j.student.id].filter(Boolean).join(' · ')); setVideos(!!j.features?.moduleVideos); setMoved(!!j.features?.followupMoved);
      if (['admin', 'institute_admin', 'super_admin'].includes(j.student.role)) fetch('/api/corporate-queries?op=can', {cache: 'no-store'}).then(r => r.ok ? r.json() : null).then(x => { if (live && x?.allowed) setCorporate(true); }).catch(() => {});
    }).catch(() => {});
    return () => { live = false; };
  }, []);
  if (signedOut) return <main id="main" className="shell-signin"><p role="status">Taking you to sign in…</p></main>;
  return (
    <div className="shell">
      {role === 'learner' && <ContentGuard />}
      <AppBar kind="staff" compact onMenu={() => setOpen(true)} />
      <div className="shell-body">
        <Suspense fallback={null}><Sidebar role={role} corporate={corporate} videos={videos} moved={moved} open={open} close={() => setOpen(false)} /></Suspense>
        <div className="shell-main"><Suspense fallback={null}><Crumbs role={role} corporate={corporate} videos={videos} moved={moved} /></Suspense>{children}</div>
      </div>
    </div>
  );
}

export const StaffShell = WorkspaceShell;
