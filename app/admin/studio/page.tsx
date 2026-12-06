'use client';
import {useEffect, useState} from 'react';
import {courseById,levelLabel,programTypeLabel,subjectLabel} from '@/lib/taxonomy';
import {PageHeader} from '@/app/ds';
import {CourseContentView} from '@/app/course-content-view';
import {CurriculumTools} from './curriculum-tools';
import {TeachingFiles} from './teaching-files';
import {ProgrammeFields, ProgrammeView} from './programme-tools';
import {BrochureManager} from './brochure-manager';
import {categories, categoryOf} from '@/lib/course-categories';
import {Search, LayoutGrid, List as ListIcon, ArrowLeft, ExternalLink, Check, CircleAlert} from 'lucide-react';
import {CourseEditors} from './course-editors';
import './studio.css';
import {Skeleton} from '@tech-adivas-tass/platform-kit/ui/skeleton';

async function api(url: string, body?: unknown) {
  let r: Response;
  try { r = await fetch(url, body ? {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(body)} : {cache: 'no-store'}); }
  catch { throw new Error('Could not reach the server, so nothing was sent. Your changes are still on this screen: check your connection, then try again.'); }
  const j = await r.json().catch(() => ({error: 'The server sent an unexpected reply. Please try again.'}));
  if (!r.ok) throw Object.assign(new Error(j.error || 'Request failed'), {problems: Array.isArray(j.problems) ? j.problems as string[] : []});
  return j;
}
const label: Record<string, string> = {draft: 'Draft', under_review: 'Waiting for review', approved: 'Approved, ready to publish', published: 'Published', scheduled_review: 'Published, review due', archived: 'Archived'};
const hue = (t: string) => [...t].reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 360, 7);
const date = (ms?: number) => (ms ? new Date(ms).toLocaleDateString('en-IN', {day: 'numeric', month: 'short', year: 'numeric'}) : '—');
const srcToText = (s: any[]) => s.map(x => `${x.title} | ${x.url} | ${x.checked}`).join('\n');
const textToSrc = (t: string) => t.split('\n').map(l => l.trim()).filter(Boolean).map(l => { const [title, url, checked] = l.split('|').map(p => p.trim()); return {title, url, checked}; });

const stages: [string, string][] = [['draft', 'Draft'], ['under_review', 'In review'], ['approved', 'Approved'], ['published', 'Published']];
const stageIndex = (st: string) => st === 'scheduled_review' ? 3 : Math.max(0, stages.findIndex(x => x[0] === st));

/** Where a version sits in the workflow: Draft, In review, Approved, Published. */
function Stepper({status}: {status: string}) {
  if (status === 'archived') return <p className="stl-archived">Archived version. It is kept for the record and for rollback.</p>;
  const at = stageIndex(status);
  return <ol className="stl-steps" aria-label="Version progress">{stages.map(([k, l], i) => <li key={k} className={i < at ? 'done' : i === at ? 'now' : ''} aria-current={i === at ? 'step' : undefined}><span aria-hidden="true">{i < at ? <Check size={14} /> : i + 1}</span>{l}</li>)}</ol>;
}

export default function Studio() {
  const [courses, setCourses] = useState<any[] | null>(null), [denied, setDenied] = useState(false);
  const [course, setCourse] = useState<any>(null), [versions, setVersions] = useState<any[]>([]);
  const [open, setOpen] = useState<any>(null);                       // the version being edited
  const [json, setJson] = useState(''), [summary, setSummary] = useState(''), [sources, setSources] = useState(''), [note, setNote] = useState(''), [tried, setTried] = useState(false);
  const [busy, setBusy] = useState(false);
  const [type, setType] = useState(''), [q, setQ] = useState(''), [cat, setCat] = useState(''), [stat, setStat] = useState(''), [sort, setSort] = useState('attention');
  const [vLoad, setVLoad] = useState(false), [view, setViewState] = useState<'list' | 'cards'>('list'), [snap, setSnap] = useState('');
  const [problems, setProblems] = useState<string[]>([]), [checked, setChecked] = useState(false), [msg, setMsg] = useState<{t: 'ok' | 'err'; m: string} | null>(null);

  const loadCourses = () => api('/api/studio?op=courses').then(d => setCourses(d.courses)).catch(e => { if (/permission|Sign in/i.test(e.message)) setDenied(true); else setMsg({t: 'err', m: e.message}); });
  const loadVersions = (c: any) => api('/api/studio?op=versions&id=' + c.id).then(d => setVersions(d.versions)).finally(() => setVLoad(false));
  useEffect(() => { void loadCourses(); try { const v = localStorage.getItem('studio-view'); if (v === 'cards' || v === 'list') setViewState(v); } catch { /* optional */ } }, []);
  const setView = (v: 'list' | 'cards') => { setViewState(v); try { localStorage.setItem('studio-view', v); } catch { /* optional */ } };

  const load = async (id: string) => {
    const {version: v} = await api('/api/studio?op=version&id=' + id);
    setNote(''); setOpen(v); setJson(JSON.stringify(v.body, null, 2)); setSummary(v.change_summary || ''); const srcText = srcToText(v.sources?.length ? v.sources : (Array.isArray(v.body?.sources) ? v.body.sources : [])); setSources(srcText); setSnap(JSON.stringify([JSON.stringify(v.body, null, 2), v.change_summary || '', srcText])); setProblems([]); setChecked(false);
  };
  const run = async (fn: () => Promise<any>, ok: string) => { setBusy(true); try { const r = await fn(); setMsg({t: 'ok', m: ok}); await loadCourses(); if (course) await loadVersions(course); return r; } catch (e) { const pr = (e as any).problems as string[] | undefined; if (pr?.length) { setProblems(pr); setChecked(true); setMsg({t: 'err', m: `The draft cannot be sent for review yet: ${pr.length} thing${pr.length > 1 ? 's' : ''} to fix. They are listed below the buttons.`}); } else setMsg({t: 'err', m: (e as Error).message}); } finally { setBusy(false); } };
  const pick = async (c: any) => { setCourse(c); setOpen(null); setMsg(null); setVersions([]); setVLoad(true); await loadVersions(c); };

  const save = async () => {
    setTried(true);
    if (summary.trim().length < 10) { setMsg({t: 'err', m: 'Describe what changed in step 1 (at least 10 characters) before saving.'}); document.getElementById('stl-summary')?.focus(); return; }
    let body; try { body = JSON.parse(json); } catch { setMsg({t: 'err', m: 'The content is not valid JSON yet. Fix the highlighted syntax problem and save again.'}); return; }
    const r = await run(() => api('/api/studio', {action: 'save', id: open.id, body, changeSummary: summary, sources: textToSrc(sources), expectedUpdated: open.updated}), 'Draft saved.');
    if (r) { setProblems(r.problems || []); setChecked(true); setOpen({...open, updated: r.updated}); setSnap(JSON.stringify([json, summary, sources])); }
    return r;
  };

  const dirty = open?.status === 'draft' && snap !== JSON.stringify([json, summary, sources]);
  const sourceBad = sources.split('\n').some(l => l.trim() && l.split('|').filter(x => x.trim()).length < 3), summaryOk = summary.trim().length >= 10;
  const selectedCourse=course ? courseById(course.id) : undefined;
  const reviewHours=Math.round((open?.body?.modules?.reduce((sum: number,m: {hours?: number})=>sum+(m.hours||0),0) || 0)*10)/10;
  if (denied) return <main id="main" className="st"><PageHeader eyebrow="Teaching" title="Content studio" /><p role="alert">You do not have access to the content studio. It is for trainers (their own courses) and academic staff.</p></main>;
  if (!courses) return <main id="main" className="st"><PageHeader eyebrow="Teaching" title="Content studio" />{msg?.m ? <p role="status">{msg?.m}</p> : <Skeleton />}</main>;

  return (
    <main id="main" className="st studio-page">
      <header className="stl-hero"><p className="stl-hero__eyebrow">Teaching</p><h1>Content studio</h1>
        <p>Edit course and programme content safely. Changes are drafts until a different academic reviewer approves them and an authorised person publishes. Every version is kept, so you can always roll back.</p>
        <ol className="stl-hero__flow" aria-label="How a change goes live"><li>Draft</li><li>Review</li><li>Approve</li><li>Publish</li></ol></header>
      {msg && <p className={'st-msg ' + msg.t} role={msg.t === 'err' ? 'alert' : 'status'}>{msg.m}</p>}

      {!course && (() => { const due = courses.filter(c => c.live_version && c.review_due && c.review_due <= Date.now()); return due.length ? <p className="st-msg err" role="status"><b>{due.length} course{due.length === 1 ? ' is' : 's are'} due for their content review:</b> {due.map(c => c.title).join(', ')}. Open a course, start a draft, and have a different academic reviewer approve it. Use "Flag for review" to mark one as under review.</p> : null; })()}
      {!course && (() => {
        const now = Date.now(), flags = (c: any) => ({review: c.open_status === 'under_review', approved: c.open_status === 'approved', draft: c.open_status === 'draft', live: !!c.live_version, due: !!c.live_version && !!c.review_due && c.review_due <= now, baseline: !c.live_version});
        const catOf = (c: any) => c.kind === 'programme' ? 'programme' : categoryOf(c.id) ?? 'other', catLabel = (id: string) => id === 'programme' ? 'Programme' : categories.find(x => x.id === id)?.short ?? 'Other';
        const count = (k: string) => courses.filter(c => (flags(c) as any)[k]).length;
        const words = q.toLowerCase().split(/\s+/).filter(Boolean);
        const rank = (c: any) => { const f = flags(c); return f.review ? 0 : f.due ? 1 : f.approved ? 2 : f.draft ? 3 : f.live ? 4 : 5; };
        const shown = courses.filter(c => (!type || c.kind === type) && (!cat || catOf(c) === cat) && (!stat || (flags(c) as any)[stat]) && words.every(w => (c.title + ' ' + c.id + ' ' + catLabel(catOf(c))).toLowerCase().includes(w)))
          .sort((a, b) => sort === 'az' ? a.title.localeCompare(b.title) : rank(a) - rank(b) || a.title.localeCompare(b.title));
        const tiles: [string, string][] = [['review', 'Waiting for review'], ['approved', 'Ready to publish'], ['draft', 'Drafts in progress'], ['due', 'Review overdue'], ['live', 'Published']];
        return <>
          <ul className="stl-tiles" aria-label="Quick filters">{tiles.map(([k, l]) => <li key={k}><button type="button" aria-pressed={stat === k} className={count(k) ? '' : 'zero'} onClick={() => setStat(stat === k ? '' : k)}><b>{count(k)}</b><span>{l}</span></button></li>)}</ul>
          <div className="stl-bar" role="search">
            <label className="stl-search sf"><Search size={18} aria-hidden="true" /><span className="sr-only">Search courses and programmes</span><input type="search" value={q} onChange={e => setQ(e.target.value)} placeholder="Search courses and programmes…" /></label>
            <label>Type<select value={type} onChange={e => setType(e.target.value)}><option value="">Courses and programmes</option><option value="course">Courses</option><option value="programme">Programmes</option></select></label>
            <label>Category<select value={cat} onChange={e => setCat(e.target.value)}><option value="">All categories</option>{[...categories.map(x => [x.id, x.short] as [string, string]), ['other', 'Other']].map(([id, l]) => <option key={id} value={id}>{l}</option>)}</select></label>
            <label>Status<select value={stat} onChange={e => setStat(e.target.value)}><option value="">All statuses</option><option value="review">Waiting for review</option><option value="approved">Ready to publish</option><option value="draft">Draft in progress</option><option value="live">Published</option><option value="due">Review overdue</option><option value="baseline">Baseline only (not yet edited)</option></select></label>
            <label>Sort<select value={sort} onChange={e => setSort(e.target.value)}><option value="attention">Needs attention first</option><option value="az">Name A to Z</option></select></label>
            <div className="stl-view" role="group" aria-label="Layout"><button type="button" aria-pressed={view === 'list'} onClick={() => setView('list')}><ListIcon size={16} aria-hidden="true" /> List</button><button type="button" aria-pressed={view === 'cards'} onClick={() => setView('cards')}><LayoutGrid size={16} aria-hidden="true" /> Cards</button></div>
          </div>
          <p className="stl-count" role="status" aria-live="polite">{shown.length} of {courses.length} items{(q || cat || stat || type) && <> · <button type="button" className="stl-clear" onClick={() => { setQ(''); setCat(''); setStat(''); setType(''); }}>Clear filters</button></>}</p>
          {!shown.length ? <p className="st-msg" role="status">No course matches these filters.</p> : view === 'list' ? <div className="stl-listwrap"><table className="stl-list"><thead><tr><th scope="col">Course</th><th scope="col">Category</th><th scope="col">Status</th><th scope="col">Live</th><th scope="col">Review due</th><th scope="col"><span className="sr-only">Action</span></th></tr></thead><tbody>
            {shown.map(c => { const f = flags(c); return <tr key={c.id} data-state={f.review ? 'review' : f.due ? 'due' : f.approved ? 'approved' : f.draft ? 'draft' : f.live ? 'live' : 'baseline'}>
              <th scope="row"><button type="button" className="stl-name" onClick={() => pick(c)}>{c.title}</button><small>{c.weeks} weeks</small></th>
              <td><span className="stl-chip" data-kind={c.kind} style={{'--h': hue(catOf(c))} as any}>{catLabel(catOf(c))}</span></td>
              <td>{c.open_status ? <span className={'stl-badge ' + c.open_status}>{label[c.open_status]}</span> : f.due ? <span className="stl-badge due">Review overdue</span> : f.live ? <span className="stl-badge live">Published</span> : <span className="stl-badge">Not yet edited</span>}{c.open_status && f.due && <span className="stl-badge due">Overdue</span>}</td>
              <td>{c.live_version ? `v${c.live_version}.0` : 'Baseline'}</td><td>{date(c.review_due)}</td>
              <td><button type="button" className="stl-open" onClick={() => pick(c)}>Open<span className="sr-only"> {c.title}{c.open_status ? ' version' : ''}</span></button></td></tr>; })}
          </tbody></table></div> : <ul className="stl-grid">{shown.map(c => { const f = flags(c); return <li key={c.id}><article className="stl-card" data-state={f.review ? 'review' : f.due ? 'due' : f.approved ? 'approved' : f.draft ? 'draft' : f.live ? 'live' : 'baseline'}>
            <p className="stl-cat">{catLabel(catOf(c))}</p>
            <h3>{c.title}</h3>
            <p className="stl-meta">{c.weeks} weeks · {c.live_version ? `Live v${c.live_version}.0` : 'Baseline content'}</p>
            <p className="stl-badges">{c.open_status && <span className={'stl-badge ' + c.open_status}>{label[c.open_status]}</span>}{f.due && <span className="stl-badge due">Review overdue</span>}{!c.open_status && !f.due && f.live && <span className="stl-badge live">Published</span>}{!c.open_status && !f.live && <span className="stl-badge">Not yet edited</span>}</p>
            <p className="stl-meta">Review due: {date(c.review_due)}</p>
            <button className="stl-open" onClick={() => pick(c)}>{c.open_status ? 'Open version' : 'Open'}<span className="sr-only"> {c.title}</span></button>
          </article></li>; })}</ul>}
        </>;
      })()}

      {course && !open && <section aria-label={course.title} className="stl-versions">
        <p><button className="stl-back" onClick={() => { setCourse(null); setVersions([]); }}><ArrowLeft size={16} aria-hidden="true" /> All courses</button></p>
        <header className="stl-course"><div><p className="stl-cat">{course.kind === 'programme' ? 'Programme' : categories.find(x => x.id === categoryOf(course.id))?.short ?? 'Other'}</p><h2>{course.title}</h2>
          <p className="stl-meta">{course.weeks} weeks · {course.live_version ? `Live version ${course.live_version}.0` : 'Using its original baseline content'} · Review due {date(course.review_due)}</p></div>
          {!vLoad && !versions.some(v => ['draft', 'under_review', 'approved'].includes(v.status)) && <button className="stl-primary" disabled={busy} onClick={async () => { const r = await run(() => api('/api/studio', {action: 'start', courseId: course.id}), 'A new draft was started from the current content.'); if (r) await load(r.id); }}>Start a new draft</button>}</header>
        {course.kind === 'programme' && <BrochureManager code={course.id} />}
        {course.kind === 'course' && <CourseEditors courseId={course.id} />}
        {vLoad ? <p role="status" className="stl-count">Loading versions…</p> : !versions.length ? <div className="stl-empty"><h3>No versions yet</h3><p>This course uses its original baseline content. Start a draft to change it; every change is reviewed by a different academic before it goes live.</p></div> : <ol className="stl-timeline" aria-label="Versions">
          {versions.map(v => { const live = ['draft', 'under_review', 'approved'].includes(v.status); return <li key={v.id} data-status={v.status}>
            <div className="stl-tl-head"><b>Version {v.version}</b><span className={'stl-badge ' + v.status}>{label[v.status]}</span><span className="stl-tl-meta">{v.author} · {date(v.updated)}</span></div>
            <p className="stl-tl-sum">{v.change_summary || 'No summary recorded.'}</p>{v.review_note && <p className="stl-tl-note"><b>Reviewer:</b> {v.review_note}</p>}
            <div className="stl-tl-act"><button type="button" className={live ? 'stl-open' : 'stl-ghost'} onClick={() => load(v.id)}>{live ? 'Open' : 'View'}</button>
              {['archived', 'published', 'scheduled_review'].includes(v.status) && !versions.some(x => ['draft', 'under_review', 'approved'].includes(x.status)) && <button type="button" className="stl-ghost" onClick={async () => { const r = await run(() => api('/api/studio', {action: 'start', courseId: course.id, fromVersionId: v.id}), `A new draft was started from version ${v.version}.`); if (r) await load(r.id); }}>Start new draft from this</button>}</div>
          </li>; })}</ol>}
      </section>}

      {course && open && <section aria-label={`Version ${open.version}`}>
        <div className="studio-toolbar"><button className="stl-back" onClick={() => { if (dirty && !confirm('You have unsaved changes. Leave without saving?')) return; setOpen(null); void loadVersions(course); }}><ArrowLeft size={16} aria-hidden="true" /> Versions of {course.title}</button>
          <a className="stl-ext" href={'/admin/studio/preview?id=' + open.id} target="_blank" rel="noopener">Open full preview <ExternalLink size={14} aria-hidden="true" /></a></div>
        <div className="studio-version-heading"><h2>{course.title} <span>· Version {open.version}</span></h2><span className="studio-status" data-status={open.status}>{label[open.status]}</span></div>
        <Stepper status={open.status} />
        {open.review_note && <p role="note"><strong>Reviewer note:</strong> {open.review_note}</p>}
        {open.status === 'draft' ? <div className="stl-editor">
          <div className="stl-main">
          <section className="stl-step" aria-labelledby="stp1"><h3 id="stp1"><span>1</span>Describe the change</h3>
            <label>What changed and why <span>(at least 10 characters)</span>
              <textarea id="stl-summary" aria-invalid={tried && summary.trim().length < 10 ? true : undefined} rows={2} value={summary} onChange={e => setSummary(e.target.value)} placeholder="For example: reworded the week 3 lab and added two sources." maxLength={500} style={{width: '100%'}} /></label>
            <label>Sources checked <span>(optional. One per line: title | https link | date checked as YYYY-MM-DD)</span>
              <textarea rows={3} value={sources} onChange={e => setSources(e.target.value)} placeholder="W3C WCAG 2.2 Quick Reference | https://www.w3.org/WAI/WCAG22/quickref/ | 2026-10-14" style={{width: '100%'}} spellCheck={false} /></label>
            {sourceBad && <p role="alert" className="st-msg err">Each source needs three parts separated by | : the title, an https link and the date you checked it (YYYY-MM-DD).</p>}</section>
          <section className="stl-step" aria-labelledby="stp2"><h3 id="stp2"><span>2</span>{course.kind === 'programme' ? 'Edit the programme' : 'Edit the curriculum'}</h3>
            {course.kind === 'programme' ? <ProgrammeFields json={json} setJson={setJson} /> : <CurriculumTools json={json} setJson={setJson} courseId={course.id} />}
            <details><summary>Advanced: edit the whole course as JSON</summary>
            <label>Course content <span>(structured JSON; the checks tell you what is missing)</span>
              <textarea rows={28} value={json} onChange={e => setJson(e.target.value)} style={{width: '100%', fontFamily: 'ui-monospace, monospace', fontSize: 13}} spellCheck={false} /></label></details></section>
          {course.kind !== 'programme' && <section className="stl-step" aria-labelledby="stp3"><h3 id="stp3"><span>3</span>Teaching files</h3><TeachingFiles courseId={course.id} /></section>}
          <section className="stl-step" aria-labelledby="stp4"><h3 id="stp4"><span>{course.kind === 'programme' ? 3 : 4}</span>Quality checks</h3>
            {problems.length > 0 ? <div role="alert" className="st-problems"><h4>{problems.length} thing{problems.length > 1 ? 's' : ''} to fix before this draft can go for review</h4><ol>{problems.slice(0, 40).map((p, i) => <li key={i}>{p}</li>)}</ol><p>Fix these in the form above (or in the advanced JSON editor), then press <strong>Save draft</strong> to check again.</p></div>
              : <p>{checked ? 'All quality checks pass. You can submit this draft for review.' : 'Press Save draft to run the quality checks.'}</p>}</section>
          </div>
          <aside className="stl-rail" aria-label="Before you submit"><h3>Before you submit</h3><ul>
            <li className={summaryOk ? 'ok' : ''}>{summaryOk ? <Check size={16} aria-hidden="true" /> : <CircleAlert size={16} aria-hidden="true" />}Change summary written</li>
            <li className={!sourceBad ? 'ok' : ''}>{!sourceBad ? <Check size={16} aria-hidden="true" /> : <CircleAlert size={16} aria-hidden="true" />}Sources formatted</li>
            <li className={checked && !problems.length ? 'ok' : ''}>{checked && !problems.length ? <Check size={16} aria-hidden="true" /> : <CircleAlert size={16} aria-hidden="true" />}{checked ? (problems.length ? `${problems.length} quality issue${problems.length > 1 ? 's' : ''}` : 'Quality checks pass') : 'Quality checks not run yet'}</li></ul>
            <p>A different academic reviewer approves it before it goes live.</p></aside>
          <div className="stl-actionbar" role="region" aria-label="Draft actions"><p className={'stl-save' + (dirty ? ' dirty' : '')} role="status">{busy ? 'Working…' : dirty ? 'Unsaved changes' : checked ? (problems.length ? 'Saved · fix the issues listed' : 'Saved · checks pass') : 'No changes yet'}</p>
            <div><button type="button" className="stl-danger" disabled={busy} onClick={() => { if (confirm('Discard this draft?')) void run(() => api('/api/studio', {action: 'archive', id: open.id}), 'Draft discarded.').then(() => setOpen(null)); }}>Discard</button>
              <button type="button" className="stl-ghost" disabled={busy} onClick={save}>Save draft</button>
              <button type="button" className="stl-primary" disabled={busy} onClick={async () => { const saved = await save(); if (!saved || saved.problems?.length) return; const result = await run(() => api('/api/studio', {action: 'submit', id: open.id}), 'Submitted for review.'); if (result) await load(open.id); }}>Submit for review</button></div></div>
        </div> : <>
          <dl className="st-facts studio-facts">
            <div><dt>Status</dt><dd>{label[open.status] || open.status}</dd></div>
            <div><dt>Saved</dt><dd>{date(open.updated)}</dd></div>
            <div><dt>Author</dt><dd>{open.author || 'Not recorded'}</dd></div>
            {open.reviewer && <div><dt>Reviewed by</dt><dd>{open.reviewer} · {date(open.reviewed_at)}</dd></div>}
            {open.published_at && <div><dt>Published</dt><dd>{date(open.published_at)}</dd></div>}
            {open.review_due && <div><dt>Next review</dt><dd>{date(open.review_due)}</dd></div>}
            <div><dt>What changed</dt><dd>{open.change_summary?.trim() ? open.change_summary : 'No summary was recorded for this version.'}</dd></div>
            <div><dt>Sources</dt><dd>{(open.sources || []).length ? <ul>{open.sources.map((s: any, i: number) => <li key={i}><a href={s.url} target="_blank" rel="noopener noreferrer">{s.title}</a> <span>(checked {s.checked})</span></li>)}</ul> : 'None recorded.'}</dd></div>
            <div><dt>Contents</dt><dd>{open.body && course.kind === 'programme' ? `${open.body.modules?.length ?? 0} modules · ${open.body.weeks?.length ?? 0} weekly plans · ${open.body.outcomes?.length ?? 0} outcomes` : open.body ? `${open.body.modules?.length ?? 0} modules · ${open.body.weeks?.length ?? 0} weekly plans · ${open.body.lessons?.length ?? 0} lessons · ${open.body.questions?.length ?? 0} practice questions · ${open.body.projects?.length ?? 0} portfolio project${(open.body.projects?.length ?? 0) === 1 ? '' : 's'}` : '—'}</dd></div>
          </dl>
          {open.body ? <section className="studio-content-review" aria-labelledby="studio-content-heading">
            <div className="studio-content-intro"><h3 id="studio-content-heading">Curriculum and syllabus · Version {open.version}</h3><p>This is the saved content of this exact version. Review the modules, detailed syllabus, weekly teaching plans, lessons and assessments before approving.</p><nav className="studio-review-jumps" aria-label="Review sections"><a href="#glance">Curriculum overview</a><a href="#syllabus">Detailed syllabus</a><a href="#weeks">Weekly plans</a><a href="#lessons">Lessons</a><a href="#assessment">Assessment</a>{open.status === 'under_review' && <a href="#review-heading">Review decision ↓</a>}</nav></div>
            {course.kind === 'programme' ? <ProgrammeView c={open.body} /> : <CourseContentView key={open.id} c={open.body} weeklyPlan meta={selectedCourse ? {title:course.title,level:levelLabel(selectedCourse.level),programType:programTypeLabel(selectedCourse.programType),subject:subjectLabel(selectedCourse.subject),weeks:open.body.weeks.length,hours:reviewHours,hoursPerWeek:Math.round(reviewHours/Math.max(1,open.body.weeks.length)*10)/10} : undefined} />}
          </section> : <p role="alert">The content for this version could not be loaded. Reopen the version before reviewing.</p>}
          {open.status === 'under_review' && <div className="studio-review" aria-labelledby="review-heading" aria-busy={busy}>
            <h3 id="review-heading">Academic review</h3>
            <p id="review-guidance">Approve when the teaching pack is ready, or send it back with specific changes for the author.</p>
            {open.reviewRestriction && <p className="studio-review-notice" id="review-restriction" role="note">{open.reviewRestriction}</p>}
            <label htmlFor="review-note">Reviewer note <span>(optional for approval)</span></label>
            <textarea id="review-note" rows={3} maxLength={1000} value={note} onChange={e => setNote(e.target.value)} disabled={!open.canReview || busy} aria-describedby="review-note-help" />
            <p id="review-note-help" className="studio-field-help">To send back, describe the changes needed in at least 10 characters.</p>
            <div className="studio-review-actions" aria-describedby={open.reviewRestriction ? 'review-restriction' : 'review-guidance'}>
              <button className="studio-approve" disabled={!open.canReview || busy} onClick={() => run(() => api('/api/studio', {action: 'review', id: open.id, approve: true, note}), 'Approved.').then(r => r && load(open.id))}>{busy ? 'Saving…' : 'Approve version'}</button>
              <button className="sec" disabled={!open.canReview || busy || note.trim().length < 10} onClick={() => run(() => api('/api/studio', {action: 'review', id: open.id, approve: false, note}), 'Sent back to the author.').then(r => r && load(open.id))}>Send back for changes</button>
            </div>
          </div>}
          {open.status === 'approved' && <div className="studio-review-actions"><button disabled={!open.canPublish || busy} onClick={() => run(() => api('/api/studio', {action: 'publish', id: open.id}), 'Published. Visitors see it within a couple of minutes.').then(r => r && load(open.id))}>Publish</button>{!open.canPublish && <p>An authorised publisher must publish this approved version.</p>}</div>}
          {['published', 'scheduled_review'].includes(open.status) && <p><button onClick={() => { if (confirm('Withdraw this live version? The course goes back to its original baseline content.')) void run(() => api('/api/studio', {action: 'archive', id: open.id, confirm: true}), 'Withdrawn.').then(() => setOpen(null)); }}>Withdraw this version</button></p>}
        </>}
      </section>}
    </main>
  );
}
