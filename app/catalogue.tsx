'use client';
import {useEffect, useState} from 'react';
import {Briefcase, Code2, GraduationCap, Layers, Search, Sparkles, BarChart3, SlidersHorizontal, X, ArrowRight} from 'lucide-react';
import {CourseFee} from './course-fee';
import {FEE_NOTE} from '@/lib/fee-format';
import {EducationHeader, EducationFooter} from './education';
import {courseCode} from './course-code';
import {courseArt} from './course-art';
import {categories, categoryOf, type CategoryId} from '@/lib/course-categories';
import {publicCourses as publicList, aiFirst, filterCourses, normalizeLevel, levelLabel, levels, durationBands, durationLabel, type Filters} from '@/lib/taxonomy';
/** The list in its default order: AI courses first (the priority ones in order), then full-stack and cloud engineering. Sorting by fee, length or level still works on top of it. */
const courses = aiFirst(publicList);
import './styles/ui.css';

const keys = ['query', 'audience', 'level', 'duration', 'category', 'sort'] as const;
const SORTS = [{id: '', label: 'Best match'}, {id: 'fee', label: 'Fee: low to high'}, {id: 'short', label: 'Shortest first'}, {id: 'level', label: 'Easiest first'}] as const;
const audienceOptions = [{id: 'college', label: 'College students and graduates'}, {id: 'professional', label: 'Working professionals'}, {id: 'school', label: 'Young learners (ages 8–17)'}] as const;
type CatFilters = Filters & {audience?: string; sort?: string; category?: string};
const ICON: Record<CategoryId, typeof Code2> = {software: Code2, genai: Sparkles, data: BarChart3, work: Briefcase, young: GraduationCap};
const LEVEL_DOTS: Record<string, number> = {beginner: 1, intermediate: 2, advanced: 3};

/** One radio group in the filter panel: every option shows how many courses it would leave, given the other filters. */
function Facet({label, value, options, onChange}: {label: string; value: string; options: {id: string; label: string; n: number}[]; onChange: (v: string) => void}) {
  return <fieldset className="ui-facet"><legend>{label}</legend>
    <label className={!value ? 'on' : ''}><input type="radio" name={'f-' + label} checked={!value} onChange={() => onChange('')} /><span>All</span></label>
    {options.filter(o => o.n || value === o.id).map(o => <label key={o.id} className={value === o.id ? 'on' : ''}><input type="radio" name={'f-' + label} checked={value === o.id} disabled={!o.n && value !== o.id} onChange={() => onChange(o.id)} /><span>{o.label}</span><em>{o.n}</em></label>)}
  </fieldset>;
}

export function CourseCatalogue({tiers = {}, fees = {}, facts = {}, extra}: {tiers?: Record<string, string[]>; fees?: Record<string, number>; facts?: Record<string, {ship?: string; roles?: string; skills?: string}>; extra?: React.ReactNode}) {
  const [f, setF] = useState<CatFilters>({});
  const [open, setOpen] = useState(false);

  // Filters live in the URL so a filtered view can be shared or bookmarked.
  useEffect(() => {
    const read = () => { const p = new URLSearchParams(location.search), next: CatFilters = {};
      for (const k of keys) { const v = p.get(k); if (v) next[k] = v.slice(0, 80); }
      if (p.get('group') && !next.category) next.category = p.get('group') === 'ai' ? 'genai' : 'software';   // links from before the categories
      if (next.level) next.level = normalizeLevel(next.level);
      if (next.level && !levels.some(l => l.id === next.level)) delete next.level;
      if (next.duration && !durationBands.some(d => d.id === next.duration)) delete next.duration;
      if (next.audience && !audienceOptions.some(a => a.id === next.audience)) delete next.audience;
      if (next.category && !categories.some(c => c.id === next.category)) delete next.category;
      if (next.sort && !SORTS.some(o => o.id === next.sort)) delete next.sort;
      setF(next); };
    read(); window.addEventListener('popstate', read); return () => window.removeEventListener('popstate', read);
  }, []);
  function update(patch: CatFilters) {
    const next = {...f, ...patch};
    setF(next);
    const p = new URLSearchParams();
    for (const k of keys) if (next[k]) p.set(k, next[k]!);
    history.replaceState(null, '', p.size ? '?' + p : location.pathname);
  }
  const pass = (g: CatFilters) => filterCourses(courses, {query: g.query, level: g.level, duration: g.duration}).filter(c => (!g.audience || (tiers[c.id] ?? []).includes(g.audience)) && (!g.category || categoryOf(c.id) === g.category));
  const results = pass(f);
  const levelRank = (id: string) => levels.findIndex(l => l.id === id);
  if (f.sort === 'fee') results.sort((a, b) => (fees[a.id] ?? Infinity) - (fees[b.id] ?? Infinity));
  else if (f.sort === 'short') results.sort((a, b) => a.weeks - b.weeks);
  else if (f.sort === 'level') results.sort((a, b) => levelRank(a.level) - levelRank(b.level) || a.weeks - b.weeks);
  const active = keys.some(k => k !== 'sort' && f[k]);
  const sig = keys.map(k => f[k] || '').join('|');
  const catCount = (id: string) => pass({...f, category: id}).length;
  const chips: {k: keyof CatFilters; label: string}[] = [];
  if (f.query) chips.push({k: 'query', label: `“${f.query}”`});
  const cat = categories.find(c => c.id === f.category), lvl = levels.find(l => l.id === f.level), dur = durationBands.find(d => d.id === f.duration), aud = audienceOptions.find(a => a.id === f.audience);
  if (cat) chips.push({k: 'category', label: cat.label});
  if (lvl) chips.push({k: 'level', label: lvl.label});
  if (dur) chips.push({k: 'duration', label: dur.label});
  if (aud) chips.push({k: 'audience', label: aud.label});
  const wk = courses.map(c => c.weeks).filter(w => w > 0), months = `${durationLabel(Math.min(...wk))} to ${durationLabel(Math.max(...wk))}`;

  return <>
    <EducationHeader />
    <main id="main" className="ui">
      <header className="ui-phero ui-phero--compact"><div className="ui-phero__in">
        <ol className="ui-crumbs" aria-label="Breadcrumb"><li><a href="/school">ADIVAS</a></li><li><a href="/school/learning-paths">Learning Paths</a></li><li aria-current="page">Courses</li></ol>
        <p className="ui-eyebrow">Course catalogue</p>
        <h1>Find the course that fits <span className="ui-grad">where you want to go.</span></h1>
        <p className="ui-lede">{courses.length} courses in {categories.length} learning paths, each ending in a portfolio project. Not sure where to start? <a href="/school/path">Find my course</a> or see the <a href="/school/routes">learning routes</a>. {FEE_NOTE}</p>
        <label className="ui-herosearch sf"><Search size={20} aria-hidden="true" /><span className="sr-only">Search courses</span><input type="search" value={f.query || ''} onChange={e => update({query: e.target.value})} placeholder={'Search Python, Generative AI, Power BI…'} maxLength={80} /></label>
      </div></header>

      <div className="ui-wrap">
        <nav className="ui-cats" aria-label="Learning paths">
          <button type="button" aria-pressed={!f.category} onClick={() => update({category: ''})}><span className="ui-cats__ic" data-cat="all"><Layers size={20} aria-hidden="true" /></span><b>All courses</b><small>{pass({...f, category: ''}).length} courses</small></button>
          {categories.map(c => { const Icon = ICON[c.id], n = catCount(c.id); return <button key={c.id} type="button" data-cat={c.id} aria-pressed={f.category === c.id} onClick={() => update({category: f.category === c.id ? '' : c.id})}><span className="ui-cats__ic" data-cat={c.id}><Icon size={20} aria-hidden="true" /></span><b>{c.label}</b><small>{n} {n === 1 ? 'course' : 'courses'}</small></button>; })}
        </nav>

        <div className="ui-layout">
          <aside className="ui-filters" aria-label="Filter courses">
            <button className="ui-btn ui-btn--ghost ui-btn--sm ui-filters__toggle" aria-expanded={open} aria-controls="cx-filter-panel" onClick={() => setOpen(!open)}><SlidersHorizontal size={18} aria-hidden="true" /> Filters{active ? ' (active)' : ''}</button>
            <div id="cx-filter-panel" className={open ? 'ui-filters__panel open' : 'ui-filters__panel'}>
              <Facet label="Level" value={f.level || ''} onChange={v => update({level: v})} options={levels.map(l => ({id: l.id, label: l.label.replace(' Specialisation', ''), n: pass({...f, level: l.id}).length}))} />
              <Facet label="Duration" value={f.duration || ''} onChange={v => update({duration: v})} options={durationBands.map(d => ({id: d.id, label: d.label, n: pass({...f, duration: d.id}).length}))} />
              <Facet label="Who it is for" value={f.audience || ''} onChange={v => update({audience: v})} options={audienceOptions.map(a => ({id: a.id, label: a.label, n: pass({...f, audience: a.id}).length}))} />
              {active && <button className="ui-btn ui-btn--ghost ui-btn--sm" onClick={() => {setF({}); history.replaceState(null, '', location.pathname);}}>Clear all filters</button>}
            </div>
          </aside>

          <section aria-label="Courses">
            <div className="ui-bar">
              <p role="status" aria-live="polite">{results.length} of {courses.length} courses{f.query && !f.sort ? ' · best match first' : ''}</p>
              <label className="ui-field ui-field--inline"><span>Sort by</span><select value={f.sort || ''} onChange={e => update({sort: e.target.value})}>{SORTS.map(o => <option key={o.id} value={o.id}>{o.label}</option>)}</select></label>
            </div>
            {chips.length > 0 && <ul className="ui-chips" aria-label="Active filters">{chips.map(({k, label}) => <li key={k}><button type="button" onClick={() => update({[k]: ''})} aria-label={'Remove filter ' + label}>{label}<X size={14} aria-hidden="true" /></button></li>)}</ul>}
            <ul className="ui-courses ui-courses--3 ui-cxgrid" key={sig}>
              {results.map((c, i) => { const cid = categoryOf(c.id) ?? 'work', cc = categories.find(x => x.id === cid)!, Icon = ICON[cid], dots = LEVEL_DOTS[c.level] ?? 1;
                return <li key={c.id} style={{['--i' as string]: Math.min(i, 12)}}><article className="ui-cx" data-cat={cid}>
                  <div className="ui-cx__top"><span className="ui-cx__ic" aria-hidden="true"><Icon size={18} /></span><span className="ui-cx__cat">{cc.short}</span><span className="ui-cx__code">{courseCode(c.id)}</span></div>
                  <h2><a href={'/school/courses/' + c.id}>{c.title}</a></h2>
                  <p className="ui-cx__out">{c.summary}</p>
                  {facts[c.id]?.ship && <p className="ui-cx__ship"><b>You ship</b>{facts[c.id]!.ship}</p>}
                  <div className="ui-cx__foot">
                    <ul className="ui-cx__meta" aria-label="Course facts"><li><span className="ui-dots" aria-hidden="true">{[1, 2, 3].map(n => <i key={n} className={n <= dots ? 'on' : ''} />)}</span>{levelLabel(c.level)}</li><li>{durationLabel(c.weeks)}</li></ul>
                    <span className={'ui-cx__fee' + (typeof fees[c.id] === 'number' ? '' : ' is-ask')}><b><CourseFee amount={fees[c.id]} /></b><span className="ui-cx__go" aria-hidden="true"><ArrowRight size={16} /></span></span>
                  </div>
                </article></li>; })}
            </ul>
            {!results.length && <div className="ui-panel" role="status"><h2>No courses match these filters.</h2><p>Try removing a filter, or <a href="/school/contact?interest=Course%20guidance">ask a counsellor</a> to help you choose.</p></div>}
          </section>
        </div>
      </div>
    </main>
    {extra}
    <EducationFooter />
  </>;
}
