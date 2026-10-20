'use client';
import {StaffFee} from './staff-fee';
import {lineOf} from '@/lib/lines';
import {areaLabel} from '@/lib/home-areas';

/** One concise line for a card: the first sentence of the summary, cut at a word boundary. */
const outcomeLine = (t: string) => { const first = t.split(/(?<=[.!?])\s/)[0]; return first.length <= 120 ? first : first.slice(0, 119).replace(/\s+\S*$/, '') + '…'; };
import {useEffect, useState} from 'react';
import {ArrowUpRight, Search, SlidersHorizontal} from 'lucide-react';
import {EducationHeader, EducationFooter} from './education';
import {courses, durationBands, filterCourses, normalizeLevel, levelLabel, levels, programTypeLabel, programTypes, subjectLabel, subjects, durationLabel, type Filters} from '@/lib/taxonomy';

const keys = ['query', 'audience', 'programType', 'subject', 'level', 'duration'] as const;
const audienceOptions = [{id: 'school', label: 'School students'}, {id: 'college', label: 'College students and graduates'}, {id: 'professional', label: 'Working professionals'}] as const;
type CatFilters = Filters & {audience?: string};

function Select({label, value, onChange, options}: {label: string; value: string; onChange: (v: string) => void; options: readonly {id: string; label: string}[]}) {
  return (
    <label className="cx-field">
      <span>{label}</span>
      <select value={value} onChange={e => onChange(e.target.value)}>
        <option value="">All</option>
        {options.map(o => <option key={o.id} value={o.id}>{o.label}</option>)}
      </select>
    </label>
  );
}

export function CourseCatalogue({tiers = {}}: {tiers?: Record<string, string[]>}) {
  const [f, setF] = useState<CatFilters>({});
  const [open, setOpen] = useState(false);

  // Filters live in the URL so a filtered view can be shared or bookmarked.
  useEffect(() => {
    const read = () => { const p = new URLSearchParams(location.search), next: CatFilters = {};
      for (const k of keys) { const v = p.get(k); if (v) next[k] = v.slice(0, 80); }
      if (next.level) next.level = normalizeLevel(next.level);
      if (next.audience && !audienceOptions.some(a => a.id === next.audience)) delete next.audience;
      setF(next); };
    read(); window.addEventListener('popstate', read); return () => window.removeEventListener('popstate', read);   // Back and Forward restore the filters too
  }, []);
  function update(patch: CatFilters) {
    const next = {...f, ...patch};
    setF(next);
    const p = new URLSearchParams();
    for (const k of keys) if (next[k]) p.set(k, next[k]!);
    history.replaceState(null, '', p.size ? '?' + p : location.pathname);
  }
  // AI programmes first by default (AI & Data Science subject, or an AI title), then the rest in their usual order.
  const aiRank = (c: (typeof courses)[number]) => c.subject === 'ai-data' ? 0 : /\b(ai|artificial intelligence|generative|machine learning|ml|prompt)\b/i.test(c.title) ? 1 : 2;
  const results = filterCourses(courses, f).filter(c => !f.audience || (tiers[c.id] ?? []).includes(f.audience)).map((c, i) => ({c, i})).sort((a, b) => aiRank(a.c) - aiRank(b.c) || a.i - b.i).map(x => x.c);
  const active = keys.some(k => f[k]);

  return <>
    <EducationHeader />
    <main id="main" className="cx-page">
      <div className="cx-wrap">
        <header className="cx-head">
          <span className="cx-eyebrow">Course catalogue</span>
          <h1>Find the programme that fits where you are now.</h1>
          <p>Browse by programme type, subject and level. Fees are shared on request, with current batch dates, by an ADIVAS counsellor.</p>
          <a className="cx-callout" href="/school/ai-pathways"><span className="cx-callout-k">New to AI?</span><span>Compare the AI productivity and AI development pathways</span><ArrowUpRight size={18} aria-hidden="true" /></a>
        </header>

        <div className="cx-layout">
          <aside className="cx-filters" aria-label="Filter programmes">
            <button className="cx-toggle" aria-expanded={open} aria-controls="cx-filter-panel" onClick={() => setOpen(!open)}>
              <SlidersHorizontal size={18} aria-hidden="true" /> Filters{active ? ' (active)' : ''}
            </button>
            <div id="cx-filter-panel" className={open ? 'cx-panel open' : 'cx-panel'}>
              <label className="cx-field cx-search">
                <span>Search</span>
                <div><Search size={18} aria-hidden="true" /><input type="search" value={f.query || ''} onChange={e => update({query: e.target.value})} placeholder="Python, Tally, AutoCAD…" maxLength={80} /></div>
              </label>
              <Select label="Who it is for" value={f.audience || ''} onChange={v => update({audience: v})} options={audienceOptions} />
              <Select label="Programme type" value={f.programType || ''} onChange={v => update({programType: v})} options={programTypes.filter(t => courses.some(c => c.programType === t.id))} />
              <Select label="Subject area" value={f.subject || ''} onChange={v => update({subject: v})} options={subjects.filter(s => courses.some(c => c.subject === s.id))} />
              <Select label="Level" value={f.level || ''} onChange={v => update({level: v})} options={levels} />
              <Select label="Duration" value={f.duration || ''} onChange={v => update({duration: v})} options={durationBands} />
              {active && <button className="cx-clear" onClick={() => {setF({}); history.replaceState(null, '', location.pathname);}}>Clear all filters</button>}
            </div>
          </aside>

          <section aria-label="Programmes">
            <p className="cx-count" role="status" aria-live="polite">{results.length} of {courses.length} programmes · AI programmes shown first</p>
            <ul className="cx-grid">
              {results.map(c => (
                <li key={c.id} className="cx-card" style={{['--line' as string]: lineOf[c.subject].color}}>
                  <div className="cx-tags">
                    <span className="cx-code">{lineOf[c.subject].code}</span>
                    <span className={'cx-level cx-l' + c.level}>{levelLabel(c.level)}</span>
                  </div>
                  <h2><a href={'/school/courses/' + c.id}>{c.title}</a></h2>
                  <p className="cx-outcome">{outcomeLine(c.summary)}</p>
                  <dl className="cx-facts">
                    <div><dt>Duration</dt><dd>{c.weeks <= 1 ? durationLabel(c.weeks) : `${durationLabel(c.weeks)} · ${c.hours} hrs`}</dd></div>
                    <div><dt>Subject</dt><dd>{areaLabel(c.subject)}</dd></div>
                    <StaffFee courseId={c.id} row />
                  </dl>
                  <a className="cx-explore" href={'/school/courses/' + c.id}>Explore course <ArrowUpRight size={16} aria-hidden="true" /></a>
                </li>
              ))}
            </ul>
            {!results.length && <div className="cx-empty" role="status"><h2>No programmes match these filters.</h2><p>Try removing a filter, or <a href="/school/contact?interest=Course%20guidance">ask a counsellor</a> to help you choose.</p></div>}
          </section>
        </div>
      </div>
    </main>
    <EducationFooter />
  </>;
}
