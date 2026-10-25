'use client';
import {CourseFee} from './course-fee';
import {FEE_NOTE} from '@/lib/fee-format';
import {lineOf} from '@/lib/lines';
/** Colour of the strip on a course card, per subject (see app/styles/sites/school-canvas.css, data-k). */
const SUBJECT_K: Record<string, string> = {'ai-data': '3', programming: '0', 'cloud-devops': '2', 'digital-business': '1', employability: '4', 'hardware-security': '5', fundamentals: '2'};
import {shortSubject} from '@/lib/short-subject';
import {courseCode} from './course-code';
import {courseArt} from './course-art';

/** One concise line for a card: the first sentence of the summary, cut at a word boundary. */
import {useEffect, useState} from 'react';
import {ArrowUpRight, Search, SlidersHorizontal, X} from 'lucide-react';
import {EducationHeader, EducationFooter} from './education';
import {publicCourses as courses, courseGroups, groupOf, filterCourses, normalizeLevel, levelLabel, levels, programTypeLabel, programTypes, subjectLabel, durationLabel, type Filters} from '@/lib/taxonomy';

const keys = ['query', 'group', 'audience', 'programType', 'subject', 'level', 'duration', 'sort'] as const;
const SORTS = [{id: '', label: 'Best match'}, {id: 'fee', label: 'Fee: low to high'}, {id: 'short', label: 'Shortest first'}, {id: 'level', label: 'Easiest first'}] as const;
const audienceOptions = [{id: 'school', label: 'Young learners (ages 8–17)'}, {id: 'college', label: 'College students and graduates'}, {id: 'professional', label: 'Working professionals'}] as const;
type CatFilters = Filters & {audience?: string; sort?: string};
/** The audience tabs on top of the catalogue, each with a few courses to start with. Every id is a real public course (tests/catalogue-tabs in tests/ask.test.mjs checks). */
const TABS = [
  {id: '', label: 'All programmes', start: [] as string[]},
  {id: 'college', label: 'College students & graduates', start: ['python-full-stack-genai', 'data-analytics-power-bi', 'mern-full-stack', 'generative-ai']},
  {id: 'professional', label: 'Working professionals', start: ['cloud-devops', 'generative-ai', 'rag-quality-evaluation', 'ai-workflow-automation']},
  {id: 'school', label: 'Young learners (ages 8–17)', start: ['ai-explorers-kids', 'ai-creative-coding-teens']},
] as const;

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

export function CourseCatalogue({tiers = {}, fees = {}, facts = {}, extra}: {tiers?: Record<string, string[]>; fees?: Record<string, number>; facts?: Record<string, {ship?: string; roles?: string; skills?: string}>; extra?: React.ReactNode}) {
  const [f, setF] = useState<CatFilters>({});
  const [open, setOpen] = useState(false);

  // Filters live in the URL so a filtered view can be shared or bookmarked.
  useEffect(() => {
    const read = () => { const p = new URLSearchParams(location.search), next: CatFilters = {};
      for (const k of keys) { const v = p.get(k); if (v) next[k] = v.slice(0, 80); }
      if (next.level) next.level = normalizeLevel(next.level);
      if (next.audience && !audienceOptions.some(a => a.id === next.audience)) delete next.audience;
      if (next.sort && !SORTS.some(o => o.id === next.sort)) delete next.sort;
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
  const aiRank = (c: (typeof courses)[number]) => c.subject === 'ai-data' ? 0 : groupOf(c) === 'ai' ? 1 : 2;
  const results = filterCourses(courses, f).filter(c => !f.audience || (tiers[c.id] ?? []).includes(f.audience)).map((c, i) => ({c, i})).sort((a, b) => (f.query ? 0 : aiRank(a.c) - aiRank(b.c)) || a.i - b.i).map(x => x.c);   // a typed search keeps best-match-first order
  const levelRank = (id: string) => levels.findIndex(l => l.id === id);
  if (f.sort === 'fee') results.sort((a, b) => (fees[a.id] ?? Infinity) - (fees[b.id] ?? Infinity));
  else if (f.sort === 'short') results.sort((a, b) => a.weeks - b.weeks);
  else if (f.sort === 'level') results.sort((a, b) => levelRank(a.level) - levelRank(b.level) || a.weeks - b.weeks);
  const active = keys.some(k => k !== 'sort' && f[k]);
  const chips: {k: keyof CatFilters; label: string}[] = [];
  if (f.query) chips.push({k: 'query', label: `“${f.query}”`});
  const aud = audienceOptions.find(a => a.id === f.audience), grp = courseGroups.find(g => g.id === f.group), lvl = levels.find(l => l.id === f.level);
  if (aud) chips.push({k: 'audience', label: aud.label});
  if (grp) chips.push({k: 'group', label: grp.label});
  if (lvl) chips.push({k: 'level', label: lvl.label});
  // Facts for the summary beside the heading: only what the catalogue itself holds.
  const levelsShown = levels.filter(l => courses.some(c => c.level === l.id)).map(l => l.label.replace(' Specialisation', ''));
  const levelsText = levelsShown.length > 2 ? `${levelsShown[0]} to ${levelsShown[levelsShown.length - 1]}` : levelsShown.join(' and ');
  const wk = courses.map(c => c.weeks).filter(w => w > 0), monthsShown = durationLabel(Math.min(...wk)) === durationLabel(Math.max(...wk)) ? durationLabel(Math.min(...wk)) : `${durationLabel(Math.min(...wk)).replace(' months', '').replace(' month', '')} to ${durationLabel(Math.max(...wk))}`;
  const start = (TABS.find(t => t.id === (f.audience || ''))?.start ?? []).map(id => courses.find(c => c.id === id)).filter((c): c is (typeof courses)[number] => !!c);

  return <>
    <EducationHeader />
    <main id="main" className="cx-page" data-accent="indigo">
      <div className="container cx-wrap">
        <div className="row cx-headrow align-items-start">
          <header className="cx-head col-12 col-lg-8">
            <span className="cx-eyebrow">Course catalogue</span>
            <h1>AI and full-stack engineering programmes.</h1>
            <p>Each course shows its level, months and fee. Not sure where to start? <a href="/school/path">Find my course</a>, or see the <a href="/school/routes">learning routes</a>. {FEE_NOTE}</p>
          </header>
          <aside className="col-12 col-lg-4" aria-label="At a glance"><div className="cx-glance">
            <dl>
              <div><dt>Levels</dt><dd>{levelsText}</dd></div>
              <div><dt>Months</dt><dd>{monthsShown}</dd></div>
              <div><dt>Fee</dt><dd>Shown per course</dd></div>
            </dl>
            <a className="sh-btn" href="/school/path">Find my course <ArrowUpRight size={16} aria-hidden="true" /></a>
          </div></aside>
        </div>

        <div className="cx-tabs" role="group" aria-label="Who the learning is for">{TABS.map(t => <button key={t.id || 'all'} type="button" aria-pressed={(f.audience || '') === t.id} onClick={() => update({audience: t.id})}>{t.label}</button>)}</div>
        {!f.query && start.length > 0 && <section className="cx-start" aria-label="Good places to start"><p className="cx-start-k">Good places to start</p>
          <ul>{start.map(c => <li key={c.id}><a href={'/school/courses/' + c.id}><strong>{c.title}</strong><span>{levelLabel(c.level)} · {durationLabel(c.weeks)}{fees[c.id] ? ' · ₹' + fees[c.id].toLocaleString('en-IN') : ''}</span></a></li>)}</ul></section>}

        <div className="cx-layout row g-4">
          <aside className="cx-filters col-12 col-lg-3" aria-label="Filter programmes">
            <button className="cx-toggle" aria-expanded={open} aria-controls="cx-filter-panel" onClick={() => setOpen(!open)}>
              <SlidersHorizontal size={18} aria-hidden="true" /> Filters{active ? ' (active)' : ''}
            </button>
            <div id="cx-filter-panel" className={open ? 'cx-panel open' : 'cx-panel'}>
              <label className="cx-field cx-search">
                <span>Search</span>
                <div className="sf"><Search size={18} aria-hidden="true" /><input type="search" value={f.query || ''} onChange={e => update({query: e.target.value})} placeholder="Python, Generative AI, Power BI…" maxLength={80} /></div>
              </label>
              <Select label="Course group" value={f.group || ''} onChange={v => update({group: v})} options={courseGroups} />
              <Select label="Level" value={f.level || ''} onChange={v => update({level: v})} options={levels} />
              {active && <button className="cx-clear" onClick={() => {setF({}); history.replaceState(null, '', location.pathname);}}>Clear all filters</button>}
            </div>
          </aside>

          <section aria-label="Programmes" className="col-12 col-lg-9">
            <div className="cx-bar">
              <p className="cx-count" role="status" aria-live="polite">{results.length} of {courses.length} programmes{f.query && !f.sort ? ' · best match first' : ''}</p>
              <label className="cx-sort"><span>Sort by</span><select value={f.sort || ''} onChange={e => update({sort: e.target.value})}>{SORTS.map(o => <option key={o.id} value={o.id}>{o.label}</option>)}</select></label>
            </div>
            {chips.length > 0 && <ul className="cx-chips" aria-label="Active filters">{chips.map(({k, label}) => <li key={k}><button type="button" onClick={() => update({[k]: ''})} aria-label={'Remove filter ' + label}>{label}<X size={14} aria-hidden="true" /></button></li>)}</ul>}
            <ul className="cx-grid row row-cols-1 row-cols-md-2 g-4">
              {results.map(c => (
                <li key={c.id} className="col"><article className="cx-card" data-k={SUBJECT_K[c.subject] ?? '5'} style={{['--line' as string]: lineOf[c.subject].color}}>
                  <div className="ca-row">
                    <div className="cx-tags">
                      <span className="cx-id">{courseCode(c.id)} · {durationLabel(c.weeks)}</span>
                      <span className="cx-code">{shortSubject(c.subject)}</span>
                      <span className={'cx-level cx-l' + c.level}>{levelLabel(c.level)}</span>
                    </div>
                  </div>
                  <span className="cx-bg" aria-hidden="true">{courseArt(c.id, 'ca-card')}</span>
                  <h2><a className="cx-link" href={'/school/courses/' + c.id}>{c.title}</a></h2>
                  <p className="cx-outcome">{c.summary}</p>
                  <dl className="cx-facts">
                    <div><dt>Duration</dt><dd>{durationLabel(c.weeks)}</dd></div>
                    <CourseFee amount={fees[c.id]} row />
                  </dl>
                  {(facts[c.id]?.ship || facts[c.id]?.roles || facts[c.id]?.skills) && <ul className="cx-proof">
                    {facts[c.id]?.ship && <li><b>You ship</b><span>{facts[c.id]!.ship}</span></li>}
                    {facts[c.id]?.roles && <li><b>Roles</b><span>{facts[c.id]!.roles}</span></li>}
                    {!facts[c.id]?.roles && facts[c.id]?.skills && <li><b>Skills</b><span>{facts[c.id]!.skills}</span></li>}
                  </ul>}
                </article></li>
              ))}
            </ul>
            {!results.length && <div className="cx-empty" role="status"><h2>No programmes match these filters.</h2><p>Try removing a filter, or <a href="/school/contact?interest=Course%20guidance">ask a counsellor</a> to help you choose.</p></div>}
          </section>
        </div>
      </div>
    </main>
    {extra}
    <EducationFooter />
  </>;
}
