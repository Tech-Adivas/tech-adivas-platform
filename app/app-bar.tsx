'use client';
import {useUnreadCount} from './notification-state';
import {useEffect, useRef, useState} from 'react';
import {usePathname} from 'next/navigation';
import {Bell, ChevronDown, ChevronLeft, ChevronRight, LogOut, Menu} from 'lucide-react';
import {BrandMark} from './brand';
import {ThemeChoice} from './theme-toggle';
import {homeFor, linksFor, roleLabel, signInHref, workspaceName, type NavLink} from '@/lib/nav';

type Me = {name: string; role: string; roles?: string[]} | null;
const fallback = {learner: 'learner', trainer: 'trainer', parent: 'parent'} as const;

/** Tabs that can always be scrolled: visible arrows, edge fades, mouse-wheel support, and the current tab is brought into view. */
function ScrollTabs({links, label, active}: {links: NavLink[]; label: string; active: (h: string) => boolean}) {
  const box = useRef<HTMLDivElement>(null);
  const [edge, setEdge] = useState({left: false, right: false});
  const measure = () => { const el = box.current; if (!el) return; setEdge({left: el.scrollLeft > 4, right: el.scrollLeft + el.clientWidth < el.scrollWidth - 4}); };
  useEffect(() => {
    const el = box.current; if (!el) return;
    el.querySelector('[aria-current=page]')?.scrollIntoView({inline: 'center', block: 'nearest'});
    measure(); const ro = new ResizeObserver(measure); ro.observe(el); el.addEventListener('scroll', measure, {passive: true});
    const wheel = (e: WheelEvent) => { if (Math.abs(e.deltaY) > Math.abs(e.deltaX) && el.scrollWidth > el.clientWidth) { el.scrollLeft += e.deltaY; e.preventDefault(); } };
    el.addEventListener('wheel', wheel, {passive: false});
    return () => { ro.disconnect(); el.removeEventListener('scroll', measure); el.removeEventListener('wheel', wheel); };
  }, [links.length]);
  const go = (dir: number) => box.current?.scrollBy({left: dir * Math.max(200, (box.current?.clientWidth || 400) * 0.6), behavior: 'smooth'});
  return (
    <div className={'appbar-tabs-wrap' + (edge.left ? ' fade-l' : '') + (edge.right ? ' fade-r' : '')}>
      {edge.left && <button type="button" className="appbar-arrow l" aria-label="Scroll tabs left" onClick={() => go(-1)}><ChevronLeft size={18} aria-hidden="true" /></button>}
      <nav className="appbar-tabs" aria-label={label} ref={box} tabIndex={-1}>
        <ul>{links.map(l => <li key={l.href}><a href={l.href} aria-current={active(l.href) ? 'page' : undefined}>{l.label}</a></li>)}</ul>
      </nav>
      {edge.right && <button type="button" className="appbar-arrow r" aria-label="Scroll tabs right" onClick={() => go(1)}><ChevronRight size={18} aria-hidden="true" /></button>}
    </div>
  );
}

/** The signed-in header for every workspace: logo, workspace name, role-aware tabs, notifications and an account menu. */
export function AppBar({kind, compact = false, onMenu}: {kind?: 'learner' | 'trainer' | 'parent' | 'staff'; compact?: boolean; onMenu?: () => void}) {
  const path = usePathname() || '';
  const [cq, setCq] = useState(false), [videos, setVideos] = useState(false), [me, setMe] = useState<Me | undefined>(undefined), [open, setOpen] = useState(false);
  const unread = useUnreadCount(!!me);
  const menu = useRef<HTMLDivElement>(null);
  const switchRole = async (r: string) => { try { const x = await fetch('/api/auth', {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify({action: 'switch-role', role: r})}); if (x.ok) location.href = homeFor(r); } catch { /* the menu stays open */ } };
  useEffect(() => {
    let live = true;
    // Ask who is signed in first; only a signed-in person gets the notification count and the extra admin link (visitors make no failing requests).
    fetch('/api/portal', {cache: 'no-store'}).then(r => r.json()).then(j => {
      if (!live) return;
      if (!j?.student) { setMe(null); return; }
      setVideos(!!j.features?.moduleVideos);
      setMe({name: j.student.name, role: j.student.role, roles: j.student.roles});
      if (['admin', 'institute_admin', 'super_admin'].includes(j.student.role)) fetch('/api/corporate-queries?op=can', {cache: 'no-store'}).then(r => r.ok ? r.json() : null).then(x => { if (live && x?.allowed) setCq(true); }).catch(() => {});   // shows the link for one account; the server enforces access
    }).catch(() => { if (live) setMe(null); });
    return () => { live = false; };
  }, []);
  useEffect(() => { setOpen(false); }, [path]);
  useEffect(() => {
    const close = (e: MouseEvent) => { if (open && menu.current && !menu.current.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', close); document.addEventListener('keydown', esc);
    return () => { document.removeEventListener('mousedown', close); document.removeEventListener('keydown', esc); };
  }, [open]);

  const role = me ? me.role : (kind && kind !== 'staff' ? fallback[kind] : null);
  const links: NavLink[] = cq && role && ['admin', 'institute_admin', 'super_admin'].includes(role) ? [...linksFor(role, {moduleVideos: videos}), {href: '/admin/corporate-queries', label: 'Corporate queries'}] : linksFor(role, {moduleVideos: videos});
  const active = (h: string) => path === h || (h !== '/admin' && h !== '/trainer' && path.startsWith(h + '/')) || (h === '/trainer' && (path === '/trainer' || path.startsWith('/trainer/batch') || path.startsWith('/trainer/learner')));
  const initials = me ? me.name.split(/\s+/).map(w => w[0]).slice(0, 2).join('').toUpperCase() : '';
  const signOut = async () => { try { await fetch('/api/portal', {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify({action: 'logout'})}); } finally { location.href = '/learn'; } };

  return (
    <header className="appbar">
      <a className="skip" href="#main">Skip to content</a>
      <div className="appbar-top">
        {compact && onMenu && <button type="button" className="appbar-menu-toggle" aria-label="Open the navigation menu" onClick={onMenu}><Menu size={20} aria-hidden="true" /></button>}
        <a className="appbar-brand" href={homeFor(role)} aria-label="ADIVAS home">
          <BrandMark size={36} />
          <span><strong>ADIVAS</strong><small>{workspaceName(role)}</small></span>
        </a>
        <div className="appbar-right">
          <a className="appbar-bell" href="/notifications" aria-label={unread ? `Notifications, ${unread} unread` : 'Notifications'}>
            <Bell size={19} aria-hidden="true" />{unread > 0 && <span className="appbar-badge" aria-hidden="true">{unread > 99 ? '99+' : unread}</span>}
          </a>
          {me ? (
            <div className="appbar-user" ref={menu}>
              <button type="button" className="appbar-userbtn" aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen(!open)}>
                <span className="appbar-avatar" aria-hidden="true">{initials}</span>
                <span className="appbar-who"><strong>{me.name}</strong><small>{roleLabel[me.role] || me.role}</small></span>
                <ChevronDown size={16} aria-hidden="true" />
              </button>
              {open && <div className="appbar-menu" role="menu">
                <div className="appbar-menu-head"><strong>{me.name}</strong><small>{roleLabel[me.role] || me.role} · {workspaceName(role)}</small></div>
                {me.roles && me.roles.length > 1 && <div className="appbar-roles" role="group" aria-label="Act as">
                  <small>Act as</small>
                  {me.roles.map(r => <button key={r} type="button" role="menuitemradio" aria-checked={r === me.role} className={r === me.role ? 'on' : ''} onClick={() => void switchRole(r)}>{roleLabel[r] || r}</button>)}
                </div>}
                <ThemeChoice />
                <a role="menuitem" href="/notifications">Notifications{unread > 0 ? ` (${unread})` : ''}</a>
                <a role="menuitem" href="/school">Public website</a>
                <button type="button" role="menuitem" onClick={signOut}><LogOut size={16} aria-hidden="true" /> Log out</button>
              </div>}
            </div>
          ) : me === null ? <a className="appbar-signin" href={signInHref(path)}>Login</a> : <span className="appbar-skeleton" aria-hidden="true" />}
        </div>
      </div>
      {!compact && links.length > 0 && <ScrollTabs links={links} label={workspaceName(role)} active={active} />}
    </header>
  );
}
