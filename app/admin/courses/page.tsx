'use client';
import {useEffect, useMemo, useState} from 'react';
import {BookOpen, CheckCircle2, Layers, Plus, Search} from 'lucide-react';
import './courses.css';
import '../studio/studio.css';
import {Card, Chip, Empty, PageHeader, Stat} from '@/app/ds';
import {durationLabel} from '@/lib/taxonomy';
import {Skeleton} from '@tech-adivas-tass/platform-kit/ui/skeleton';

async function call(url: string, body?: unknown) {
  const r = await fetch(url, body ? {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(body)} : {cache: 'no-store'});
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(j.error || 'Request failed'), {fields: j.fields as Record<string, string> | undefined});
  return j;
}
type Row = {id: string; title: string; category: string; summary: string; weeks: number; months: string; active: boolean; fee: number | null; site: string; group: string; level: string; catalogue: boolean; learners: number; batches: number; leads: number; published: number};
const money = (n: number | null) => n ? '₹' + n.toLocaleString('en-IN') : 'No fee set';
const expected = (r: Row) => ({title: r.title, category: r.category, summary: r.summary, weeks: r.weeks, active: r.active});

export default function CoursesPage() {
  type Prog = {code: string; slug: string; title: string; tierName: string; duration: string; hours: string; cohort: string; listed: boolean; liveVersion: number | null; openStatus: string | null; fee?: number | null};
  const [data, setData] = useState<{courses: Row[]; programmes?: Prog[]; canWrite: boolean} | null>(null);
  const [msg, setMsg] = useState<{t: 'ok' | 'err'; m: string} | null>(null);
  const [denied, setDenied] = useState(false), [loadErr, setLoadErr] = useState('');
  const [q, setQ] = useState(''), [site, setSite] = useState(''), [state, setState] = useState('');
  const [form, setForm] = useState<{mode: 'create' | 'edit'; row?: Row} | null>(null), [del, setDel] = useState<Row | null>(null);
  const load = () => call('/api/courses?op=list').then(d => { setData(d); setLoadErr(''); }).catch(e => { if (/permission|Sign in/i.test(e.message)) setDenied(true); else setLoadErr(e.message); });
  useEffect(() => { void load(); }, []);
  const run = async (fn: () => Promise<unknown>, ok: string) => { try { await fn(); setMsg({t: 'ok', m: ok}); await load(); return true; } catch (e) { setMsg({t: 'err', m: (e as Error).message}); if (/changed this course/.test((e as Error).message)) { setForm(null); await load(); } return false; } };

  const term = q.trim().toLowerCase();
  const shown = useMemo(() => (data?.courses ?? []).filter(r => (!site || r.site === site) && (!state || (state === 'on') === r.active) && (!term || (r.title + ' ' + r.id + ' ' + r.category).toLowerCase().includes(term))), [data, site, state, term]);
  if (denied) return <main id="main" className="ds-page"><PageHeader title="Catalogue" /><p role="alert">You do not have access to the catalogue. It is for the Academic head and the Super administrator.</p></main>;
  if (loadErr && !data) return <main id="main" className="ds-page"><PageHeader title="Catalogue" /><p role="alert">{loadErr}</p><button className="ds-btn" onClick={() => void load()}>Try again</button></main>;
  if (!data) return <main id="main" className="ds-page"><PageHeader title="Catalogue" /><Skeleton /></main>;
  const w = data.canWrite, all = data.courses, filtered = !!(q || site || state);
  const clear = () => { setQ(''); setSite(''); setState(''); };

  return (
    <main id="main" className="ds-page studio-page">
      <header className="stl-hero"><p className="stl-hero__eyebrow">Teaching</p><h1>Catalogue</h1>
        <p>Courses and programmes in one place. Batches, fees, leads and enrolments refer to the courses here. Programme content is edited in the Content studio. Fees are changed in Fees.</p>
        <div className="stl-hero__act">{w && <button type="button" className="ds-btn primary" onClick={() => { setForm({mode: 'create'}); setDel(null); }}><Plus size={16} aria-hidden="true" /> New course</button>}<a className="ds-btn" href="/admin/studio">Open Content studio</a></div></header>
      <div className="ds-grid cols-4 ds-mb">
        <Stat icon={BookOpen} label="Courses" value={all.length} />
        <Stat icon={Layers} tone="info" label="Programmes" value={(data.programmes ?? []).length} />
        <Stat icon={CheckCircle2} tone="ok" label="Switched on" value={all.filter(c => c.active).length} />
        <Stat icon={Layers} tone="info" label="Registry only" value={all.filter(c => !c.catalogue).length} />
      </div>
      {msg && <p className={'st-msg ' + msg.t} role={msg.t === 'err' ? 'alert' : 'status'}>{msg.m}</p>}
      {loadErr && <p role="alert" className="st-msg err">{loadErr}</p>}
      {w && form && <CourseForm key={form.row?.id ?? 'new'} {...form} onCancel={() => setForm(null)} onSave={async body => {
        try { await call('/api/courses', body); setMsg({t: 'ok', m: form.mode === 'create' ? 'Course created. It is switched off until you switch it on.' : 'Course saved.'}); setForm(null); await load(); return null; }
        catch (e) { const er = e as Error & {fields?: Record<string, string>}; setMsg({t: 'err', m: er.message}); if (/changed this course/.test(er.message)) { setForm(null); await load(); } return er.fields ?? {}; }
      }} />}
      <Card title="All courses" action={<span role="status" className="fee-count">{shown.length} of {all.length} courses</span>}>
        <div className="cr-tools">
          <label className="sf"><Search size={16} aria-hidden="true" /><span className="sr-only">Search courses</span><input type="search" value={q} onChange={e => setQ(e.target.value)} placeholder="Search by course name, id or category" /></label>
          <label><span className="sr-only">Site</span><select value={site} onChange={e => setSite(e.target.value)}><option value="">All sites</option><option>School</option><option>TCPS</option><option>Not shown</option><option>Registry only</option></select></label>
          <label><span className="sr-only">Status</span><select value={state} onChange={e => setState(e.target.value)}><option value="">On and off</option><option value="on">Switched on</option><option value="off">Switched off</option></select></label>
          {filtered && <button type="button" className="ds-btn" onClick={clear}>Clear</button>}
        </div>
        {!all.length ? <Empty icon={BookOpen} title="No courses yet" text={w ? 'Create the first course to begin.' : 'Nothing has been added to the registry.'} />
          : !shown.length ? <Empty icon={Search} title="No course matches" text="Try a different name, id, site or status." action={<button type="button" className="ds-btn" onClick={clear}>Clear filters</button>} />
          : <div className="cr-wrap"><table className="cr-table">
            <thead><tr><th scope="col">Course</th><th scope="col">Site</th><th scope="col">Group and level</th><th scope="col">Length</th><th scope="col">Fee</th><th scope="col">Status</th><th scope="col">In use</th>{w && <th scope="col"><span className="sr-only">Actions</span></th>}</tr></thead>
            <tbody>{shown.map(r => <tr key={r.id}>
              <th scope="row"><span className="cr-title">{r.title}</span><br /><span className="cr-id">{r.id}</span><br /><small>{r.category}</small></th>
              <td><Chip tone={r.site === 'Registry only' ? 'info' : r.site === 'Not shown' ? 'warn' : 'neutral'}>{r.site}</Chip></td>
              <td>{r.group || '—'}{r.level ? <><br /><small>{r.level}</small></> : null}</td>
              <td>{r.months}<br /><small>{r.weeks} weeks</small></td>
              <td>{money(r.fee)}</td>
              <td><Chip tone={r.active ? 'ok' : 'neutral'}>{r.active ? 'On' : 'Off'}</Chip></td>
              <td className="cr-dep"><small>{r.learners} learners<br />{r.batches} batches<br />{r.leads} leads<br />{r.published ? 'Published content' : 'No published content'}</small></td>
              {w && <td><div className="cr-act">
                <button type="button" className="ds-btn" onClick={() => { setForm({mode: 'edit', row: r}); setDel(null); }}>Edit</button>
                <button type="button" className="ds-btn" onClick={() => run(() => call('/api/courses', {op: r.active ? 'deactivate' : 'reactivate', id: r.id, expected: expected(r)}), r.active ? 'Course deactivated.' : 'Course reactivated.')}>{r.active ? 'Deactivate' : 'Reactivate'}</button>
                {!r.catalogue && <button type="button" className="ds-btn" onClick={() => { setDel(r); setForm(null); }}>Delete permanently</button>}
              </div></td>}
            </tr>)}</tbody></table></div>}
        {w && del && <DeletePanel row={del} onCancel={() => setDel(null)} onDelete={async confirm => { if (await run(() => call('/api/courses', {op: 'delete', id: del.id, confirm}), 'Course deleted permanently.')) setDel(null); }} />}
      </Card>
      {!!data.programmes?.length && <Card title="Programmes" action={<a className="ds-btn" href="/admin/studio">Edit in Content studio</a>}>
        <div className="cr-wrap"><table className="cr-table">
          <thead><tr><th scope="col">Programme</th><th scope="col">Length</th><th scope="col">Hours</th><th scope="col">Cohort</th>{data.programmes.some(p => p.fee !== undefined) && <th scope="col">Fee</th>}<th scope="col">Public site</th><th scope="col">Content</th></tr></thead>
          <tbody>{data.programmes.map(p => <tr key={p.code}>
            <th scope="row"><span className="cr-title">{p.title}</span><br /><span className="cr-id">{p.code}</span><br /><small>{p.tierName}</small></th>
            <td>{p.duration}</td><td>{p.hours || '—'}</td><td>{p.cohort ? 'Up to ' + p.cohort : '—'}</td>
            {data.programmes!.some(x => x.fee !== undefined) && <td>{money(p.fee ?? null)}<br /><small>Not shown publicly</small></td>}
            <td><Chip tone={p.listed ? 'ok' : 'neutral'}>{p.listed ? 'Public' : 'Hidden'}</Chip></td>
            <td><small>{p.liveVersion ? 'Studio version ' + p.liveVersion + ' is live' : 'Original content'}{p.openStatus ? <><br />{p.openStatus.replace('_', ' ')} in progress</> : null}</small></td>
          </tr>)}</tbody></table></div>
      </Card>}
    </main>
  );
}

function CourseForm({mode, row, onCancel, onSave}: {mode: 'create' | 'edit'; row?: Row; onCancel: () => void; onSave: (body: Record<string, unknown>) => Promise<Record<string, string> | null>}) {
  const [f, setF] = useState({id: row?.id ?? '', title: row?.title ?? '', category: row?.category ?? '', summary: row?.summary ?? '', weeks: String(row?.weeks ?? ''), active: row?.active ?? false});
  const [errs, setErrs] = useState<Record<string, string>>({}), [busy, setBusy] = useState(false);
  const set = (k: string, v: unknown) => setF(p => ({...p, [k]: v}));
  const weeks = Number(f.weeks), label = Number.isInteger(weeks) && weeks >= 1 && weeks <= 104 ? durationLabel(weeks) : '';
  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); setBusy(true); setErrs({});
    const body = mode === 'create' ? {op: 'create', id: f.id, title: f.title, category: f.category, summary: f.summary, weeks: f.weeks}
      : {op: 'update', id: row!.id, title: f.title, category: f.category, summary: f.summary, weeks: f.weeks, active: f.active, expected: expected(row!)};
    try { setErrs(await onSave(body) ?? {}); } finally { setBusy(false); }
  };
  return <form className="cr-form" onSubmit={submit} noValidate aria-label={mode === 'create' ? 'New course' : 'Edit course'}>
    <label>Course id{mode === 'edit' ? ' (cannot be changed)' : ''}<input value={f.id} disabled={mode === 'edit'} onChange={e => set('id', e.target.value.toLowerCase())} placeholder="data-literacy" maxLength={60} />{errs.id && <span className="err" role="alert">{errs.id}</span>}</label>
    <label>Title<input value={f.title} onChange={e => set('title', e.target.value)} maxLength={120} />{errs.title && <span className="err" role="alert">{errs.title}</span>}</label>
    <label>Category<input value={f.category} onChange={e => set('category', e.target.value)} maxLength={60} />{errs.category && <span className="err" role="alert">{errs.category}</span>}</label>
    <label>Weeks (1 to 104)<input inputMode="numeric" value={f.weeks} onChange={e => set('weeks', e.target.value)} />{label && <small>Shown as {label}</small>}{errs.weeks && <span className="err" role="alert">{errs.weeks}</span>}</label>
    <label className="wide">Summary<textarea rows={3} value={f.summary} onChange={e => set('summary', e.target.value)} maxLength={600} />{errs.summary && <span className="err" role="alert">{errs.summary}</span>}</label>
    {mode === 'edit' && <label className="wide"><span><input type="checkbox" checked={f.active} onChange={e => set('active', e.target.checked)} /> Switched on</span></label>}
    {mode === 'create' && <p className="wide"><small>A new course starts switched off and with no fee. Switch it on when it is ready; propose its fee in Fees.</small></p>}
    <div className="row"><button className="ds-btn primary" disabled={busy}>{mode === 'create' ? 'Create course' : 'Save changes'}</button><button type="button" className="ds-btn" onClick={onCancel}>Cancel</button></div>
  </form>;
}
function DeletePanel({row, onCancel, onDelete}: {row: Row; onCancel: () => void; onDelete: (confirm: string) => Promise<void>}) {
  const [t, setT] = useState('');
  return <div className="cr-danger" role="group" aria-label={'Delete ' + row.title}>
    <p><strong>Delete {row.title} permanently?</strong> This cannot be undone. It is refused while any learner, batch, lead, fee, content version or other record refers to the course; deactivate it instead.</p>
    <label>Type <code>{row.id}</code> to confirm<br /><input value={t} onChange={e => setT(e.target.value)} autoComplete="off" /></label>{' '}
    <button type="button" className="ds-btn primary" disabled={t !== row.id} onClick={() => void onDelete(t)}>Delete permanently</button>{' '}
    <button type="button" className="ds-btn" onClick={onCancel}>Cancel</button>
  </div>;
}
