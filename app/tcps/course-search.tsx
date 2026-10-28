'use client';
import {useEffect, useMemo, useState} from 'react';

export type TcpsCard = {id: string; title: string; type: string; typeLabel: string; duration: string};

/** The TCPS course list with a search box and type filter. The query lives in the URL (?q=) so a search can be shared; the header search on the home page lands here. */
export function TcpsCourseSearch({courses}: {courses: TcpsCard[]}) {
  const [q, setQ] = useState('');
  const [type, setType] = useState('');
  useEffect(() => { const p = new URLSearchParams(location.search); setQ((p.get('q') || '').slice(0, 80)); }, []);
  const types = useMemo(() => [...new Map(courses.map(c => [c.type, c.typeLabel])).entries()], [courses]);
  const words = q.toLowerCase().split(/\s+/).filter(Boolean);
  const shown = courses.filter(c => (!type || c.type === type) && words.every(w => (c.title + ' ' + c.typeLabel).toLowerCase().includes(w)));
  function change(v: string) { setQ(v); history.replaceState(null, '', v ? '?q=' + encodeURIComponent(v) : location.pathname); }
  return <>
    <form className="tc-search" role="search" noValidate onSubmit={e => e.preventDefault()}>
      <label htmlFor="tc-q">Search courses, e.g. Tally, Python, Photoshop</label>
      <div className="tc-search-box sf"><svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><circle cx="11" cy="11" r="7" fill="none" stroke="currentColor" strokeWidth="2" /><path d="m20 20-4-4" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></svg>
        <input id="tc-q" type="search" value={q} maxLength={80} required onChange={e => change(e.target.value)} /><span className="tc-search-hint" aria-hidden="true">Tally, Python, Photoshop…</span>{q && <button type="button" className="tc-search-clear" aria-label="Clear search" onClick={() => { change(''); document.getElementById('tc-q')?.focus(); }}>×</button>}</div>
      <div className="tc-types" role="group" aria-label="Course type">
        <button type="button" aria-pressed={!type} onClick={() => setType('')}>All</button>
        {types.map(([id, label]) => <button key={id} type="button" aria-pressed={type === id} onClick={() => setType(id)}>{label}</button>)}
      </div>
    </form>
    <p className="tc-count" role="status" aria-live="polite">{shown.length} of {courses.length} courses</p>
    <ul className="tc-grid">{shown.map(c => <li key={c.id}><a className="tc-card" href={'/tcps/courses/' + c.id}><h2 className="tc-h3">{c.title}</h2><span className="tc-card-meta"><span className="tc-chip">{c.typeLabel}</span><span className="tc-chip">{c.duration}</span></span><span className="tc-card-go" aria-hidden="true">→</span></a></li>)}</ul>
    {!shown.length && <div className="tc-empty" role="status"><h2>No courses match.</h2><p>Try a shorter word, or <a href="/tcps/contact">speak to a counsellor</a>.</p></div>}
  </>;
}
