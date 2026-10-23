'use client';
import {useEffect, useRef, useState} from 'react';
import {Search} from 'lucide-react';
import {publicCourses as courses, filterCourses, levelLabel, durationLabel} from '@/lib/taxonomy';

/** Quick course search. Opens with "/" or Ctrl/Cmd+K, closes with Escape. Uses a native <dialog> for focus handling. */
export function SearchPalette() {
  const ref = useRef<HTMLDialogElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const [q, setQ] = useState('');
  const [i, setI] = useState(0);
  const results = q.trim() ? filterCourses(courses, {query: q}).slice(0, 7) : courses.filter(c => ['ai-productivity', 'generative-ai', 'python-full-stack-genai', 'mern-full-stack', 'cloud-devops', 'data-analytics-power-bi'].includes(c.id));

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const typing = /input|textarea|select/i.test((e.target as HTMLElement)?.tagName || '');
      if ((e.key === 'k' && (e.metaKey || e.ctrlKey)) || (e.key === '/' && !typing)) { e.preventDefault(); ref.current?.showModal(); setTimeout(() => input.current?.focus(), 0); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const go = (id: string) => { location.href = '/school/courses/' + id; };
  return <>
    <button className="sp-open" aria-label="Search courses" onClick={() => { ref.current?.showModal(); setTimeout(() => input.current?.focus(), 0); }}>
      <Search size={18} aria-hidden="true" /><span>Search</span><kbd aria-hidden="true">/</kbd>
    </button>
    <dialog ref={ref} className="sp" aria-label="Search courses" onClick={e => { if (e.target === ref.current) ref.current?.close(); }}>
      <div className="sp-box">
        <label className="sp-field sf"><Search size={20} aria-hidden="true" /><span className="sr-only">Search courses</span>
          <input ref={input} type="search" role="combobox" aria-expanded={results.length > 0} aria-controls="sp-list" aria-autocomplete="list" aria-activedescendant={results[i] ? 'sp-opt-' + results[i].id : undefined} value={q} placeholder="Search AI, Python, React, cloud…" maxLength={80} autoComplete="off"
            onChange={e => { setQ(e.target.value); setI(0); }}
            onKeyDown={e => {
              if (e.key === 'ArrowDown') { e.preventDefault(); setI(Math.min(i + 1, results.length - 1)); }
              if (e.key === 'ArrowUp') { e.preventDefault(); setI(Math.max(i - 1, 0)); }
              if (e.key === 'Enter' && results[i]) go(results[i].id);
              if (e.key === 'Escape') { e.preventDefault(); ref.current?.close(); }   // one press closes it (a search field would first clear its text)
            }} />
        </label>
        <p className="sp-label">{q.trim() ? `${results.length} result${results.length === 1 ? '' : 's'}` : 'Popular starting points'}</p>
        <ul id="sp-list" role="listbox" aria-label="Courses">
          {results.map((c, n) => <li key={c.id} id={'sp-opt-' + c.id} role="option" aria-selected={n === i}><a tabIndex={-1} href={'/school/courses/' + c.id} className={n === i ? 'on' : ''}><strong>{c.title}</strong><span>{levelLabel(c.level)} · {durationLabel(c.weeks)}</span></a></li>)}
        </ul>
        {!results.length && <p className="sp-empty">No match. <a href="/school/courses">Browse all programmes</a> or <a href="/school/contact?interest=Course%20guidance">ask a counsellor</a>.</p>}
      </div>
    </dialog>
  </>;
}
