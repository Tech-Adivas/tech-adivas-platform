'use client';
import {useEffect, useState} from 'react';

/** The sticky "On this page" bar: highlights the section being read. */
export function SectionNav({items}: {items: [string, string][]}) {
  const [on, setOn] = useState(items[0]?.[0] ?? '');
  useEffect(() => {
    const els = items.map(([id]) => document.getElementById(id)).filter((e): e is HTMLElement => !!e);
    if (!els.length || typeof IntersectionObserver === 'undefined') return;
    const io = new IntersectionObserver(es => { const v = es.filter(e => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0]; if (v) setOn(v.target.id); }, {rootMargin: '-25% 0px -60% 0px'});
    els.forEach(e => io.observe(e));
    return () => io.disconnect();
  }, [items]);
  return <ul className="ui-tabs" aria-label="On this page">{items.map(([id, label]) => <li key={id}><a href={'#' + id} aria-current={on === id ? 'true' : undefined}>{label}</a></li>)}</ul>;
}
