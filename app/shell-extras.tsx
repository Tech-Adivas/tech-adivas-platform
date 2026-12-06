'use client';
import {Fragment, useEffect, useRef, useState} from 'react';
import Link from 'next/link';
import {Search} from 'lucide-react';
import {breadcrumbsFor, paletteEntries, searchEntries} from '@/lib/nav';

/** Workspace search: jump to any page or common job for this role. Opens with Ctrl/Cmd+K or "/", closes with Escape. */
export function WorkspacePalette({role, corporate, videos, moved = false}: {role: string | null; corporate: boolean; videos: boolean; moved?: boolean}) {
  const ref = useRef<HTMLDialogElement>(null), input = useRef<HTMLInputElement>(null);
  const [q, setQ] = useState(''), [i, setI] = useState(0);
  const results = searchEntries(paletteEntries(role, {corporateQueries: corporate, moduleVideos: videos, crmMoved: moved}), q).slice(0, 9);
  const open = () => { setQ(''); setI(0); ref.current?.showModal(); setTimeout(() => input.current?.focus(), 0); };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const typing = /input|textarea|select/i.test((e.target as HTMLElement)?.tagName || '') || (e.target as HTMLElement)?.isContentEditable;
      if ((e.key === 'k' && (e.metaKey || e.ctrlKey)) || (e.key === '/' && !typing)) { e.preventDefault(); if (!ref.current?.open) open(); }
    };
    window.addEventListener('keydown', onKey); return () => window.removeEventListener('keydown', onKey);
  }, []);   // eslint-disable-line react-hooks/exhaustive-deps
  if (!role) return null;
  return <>
    <button type="button" className="shell-search" onClick={open} aria-label="Search the workspace"><Search size={16} aria-hidden="true" /><span>Search…</span><kbd aria-hidden="true">Ctrl K</kbd></button>
    <dialog ref={ref} className="sp" aria-label="Search the workspace" onClick={e => { if (e.target === ref.current) ref.current?.close(); }}>
      <div className="sp-box">
        <label className="sp-field sf"><Search size={20} aria-hidden="true" /><span className="sr-only">Search pages and shortcuts</span>
          <input ref={input} type="search" value={q} placeholder="Go to a page or start a task…" maxLength={60} autoComplete="off" role="combobox" aria-expanded="true" aria-controls="ws-results" aria-activedescendant={results[i] ? 'ws-r' + i : undefined}
            onChange={e => { setQ(e.target.value); setI(0); }}
            onKeyDown={e => {
              if (e.key === 'ArrowDown') { e.preventDefault(); setI(Math.min(i + 1, results.length - 1)); }
              if (e.key === 'ArrowUp') { e.preventDefault(); setI(Math.max(i - 1, 0)); }
              if (e.key === 'Enter' && results[i]) location.href = results[i].href;
            }} />
        </label>
        <p className="sp-label" role="status" aria-live="polite">{q.trim() ? `${results.length} result${results.length === 1 ? '' : 's'}` : 'Pages and shortcuts'}</p>
        <ul role="listbox" id="ws-results" aria-label="Results">
          {results.map((r, n) => <li key={r.href + r.label} role="option" id={'ws-r' + n} aria-selected={n === i}><a href={r.href} className={n === i ? 'on' : ''}><strong>{r.label}</strong><span>{r.hint}</span></a></li>)}
        </ul>
        {!results.length && <p className="sp-empty">Nothing matches “{q}”. Try a page name such as Leads, Batches or Results.</p>}
      </div>
    </dialog>
  </>;
}

/** "Workspace › Section › Page" above the content. Home pages show none. */
export function Breadcrumbs({role, path, tab, corporate, videos, moved = false}: {role: string | null; path: string; tab: string | null; corporate: boolean; videos: boolean; moved?: boolean}) {
  const crumbs = breadcrumbsFor(role, path, tab, {corporateQueries: corporate, moduleVideos: videos, crmMoved: moved});
  if (!crumbs.length) return null;
  return (
    <nav className="shell-crumbs" aria-label="Breadcrumb">
      <ol>{crumbs.map((c, n) => <li key={n} aria-current={n === crumbs.length - 1 ? 'page' : undefined}>{c.href && n < crumbs.length - 1 ? <Link href={c.href} prefetch={false}>{c.label}</Link> : <span>{c.label}</span>}{n < crumbs.length - 1 && <i aria-hidden="true">›</i>}</li>)}</ol>
    </nav>
  );
}
