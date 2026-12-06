'use client';
import {Fragment, useEffect, useMemo, useRef, useState} from 'react';
import {Building2, CalendarDays, Layers, Pencil, Plus, Search, Trash2, Users, X} from 'lucide-react';
import {TimetablePanel} from './timetable-panel';
import {Gate, Msg, api, fmtDate, fmtDateTime, fromIstInput, toIstInput, useLoad} from '@/app/portal-kit';
import {Chip, Empty, PageHeader, Stat, type Tone} from '@/app/ds';
import {MODE_HINT, MODE_LABEL, ROOM_LABEL, STATUS_LABEL, modeLabel, roomLabel} from '@/lib/batch-labels';
import './batches.css';

type Note = {t: 'ok' | 'err'; m: string} | null;
const STATUSES = ['planned', 'open', 'running', 'completed', 'cancelled'];
const NEXT: Record<string, string[]> = {planned: ['open', 'running', 'cancelled'], open: ['planned', 'running', 'cancelled'], running: ['completed', 'cancelled'], completed: [], cancelled: []};
const statusTone: Record<string, Tone> = {planned: 'neutral', open: 'info', running: 'ok', completed: 'brand', cancelled: 'danger'};
const modeTone: Record<string, Tone> = {offline: 'brand', online: 'info', hybrid: 'warn'};
const closedStatus = (s: string) => s === 'completed' || s === 'cancelled';
const dayInput = (ms: number) => toIstInput(ms).slice(0, 10);

/** A modal panel built on <dialog>: focus stays inside, Escape closes. */
function Dialog({title, onClose, children, wide}: {title: string; onClose: () => void; children: React.ReactNode; wide?: boolean}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { const d = ref.current; if (d && !d.open) d.showModal(); return () => d?.close(); }, []);
  return <dialog ref={ref} className={'bx-dialog' + (wide ? ' wide' : '')} aria-label={title} onCancel={e => { e.preventDefault(); onClose(); }}>
    <div className="bx-dialog-head"><h2>{title}</h2><button type="button" className="bx-icon" onClick={onClose} aria-label="Close"><X size={18} /></button></div>
    <div className="bx-dialog-body">{children}</div>
  </dialog>;
}

function BatchForm({batch, pick, onSave, onCancel, busy}: {batch?: any; pick: any; onSave: (v: any) => void; onCancel: () => void; busy: boolean}) {
  const [mode, setMode] = useState<string>(batch?.mode || 'offline');
  const locked = !!batch && (batch.members > 0 || batch.classes > 0);
  return <form className="bx-form" onSubmit={e => { e.preventDefault(); const f = new FormData(e.currentTarget);
    onSave({code: String(f.get('code')).trim(), courseId: locked ? batch.course_id : f.get('course'), mode, trainerId: f.get('trainer'), capacity: Number(f.get('cap')), startsOn: fromIstInput(String(f.get('start')) + 'T09:00')}); }}>
    <label>Batch code<input name="code" required minLength={2} maxLength={40} placeholder="PY-WKND-01" defaultValue={batch?.code} /></label>
    <label>Course<select name="course" required defaultValue={batch?.course_id} disabled={locked}>{pick.courses.map((c: any) => <option key={c.id} value={c.id}>{c.title}</option>)}</select>
      {locked && <small>The course is fixed once a batch has learners or classes.</small>}</label>
    <fieldset className="bx-span"><legend>Mode</legend><div className="bx-seg">
      {Object.keys(MODE_LABEL).map(m => <label key={m} className={mode === m ? 'on' : ''}><input type="radio" name="mode" value={m} checked={mode === m} onChange={() => setMode(m)} /><strong>{MODE_LABEL[m]}</strong><small>{MODE_HINT[m]}</small></label>)}
    </div></fieldset>
    <label>Trainer<select name="trainer" defaultValue={batch?.trainer_id || ''}><option value="">Assign later</option>{pick.trainers.map((t: any) => <option key={t.id} value={t.id}>{t.name}</option>)}</select></label>
    <label>Capacity<input name="cap" type="number" min={Math.max(1, batch?.members || 0)} max={500} defaultValue={batch?.capacity || 20} required />{batch?.members ? <small>{batch.members} learners already in this batch.</small> : null}</label>
    <label>Starts on<input name="start" type="date" required defaultValue={batch ? dayInput(batch.starts_on) : ''} /></label>
    <div className="bx-actions bx-span"><button type="button" className="sec" onClick={onCancel}>Cancel</button><button disabled={busy}>{batch ? 'Save changes' : 'Create batch'}</button></div>
  </form>;
}

function RoomsDialog({rooms, onClose, call}: {rooms: any[]; onClose: () => void; call: (b: any, ok: string) => Promise<boolean>}) {
  const [edit, setEdit] = useState('');
  const row = (r?: any) => <form key={r?.id || 'new'} className="bx-room-form" onSubmit={async e => { e.preventDefault(); const el = e.currentTarget, f = new FormData(el), body = {name: f.get('name'), kind: f.get('kind'), capacity: Number(f.get('cap'))};
      if (await call(r ? {action: 'update-room', id: r.id, active: true, ...body} : {action: 'create-room', ...body}, r ? 'Room updated.' : 'Room added.')) { setEdit(''); if (!r) el.reset(); } }}>
    <label><span>Name</span><input name="name" required minLength={2} maxLength={60} defaultValue={r?.name} /></label>
    <label><span>Type</span><select name="kind" defaultValue={r?.kind || 'classroom'}>{Object.entries(ROOM_LABEL).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label>
    <label><span>Seats</span><input name="cap" type="number" min={1} max={500} required defaultValue={r?.capacity} /></label>
    <div className="bx-actions">{r && <button type="button" className="sec" onClick={() => setEdit('')}>Cancel</button>}<button>{r ? 'Save' : <><Plus size={15} /> Add room</>}</button></div>
  </form>;
  return <Dialog title="Rooms and labs" onClose={onClose} wide>
    <p className="bx-muted">A room marked "Classroom and lab" hosts both theory and practical classes. A batch can only be booked into a room that seats all its learners.</p>
    <div className="bx-table"><table><thead><tr><th>Room</th><th>Type</th><th>Seats</th><th>Status</th><th><span className="sr-only">Actions</span></th></tr></thead><tbody>
      {rooms.map(r => edit === r.id ? <tr key={r.id}><td colSpan={5}>{row(r)}</td></tr> : <tr key={r.id} className={r.active ? '' : 'off'}><td><strong>{r.name}</strong></td><td>{roomLabel(r.kind)}</td><td>{r.capacity}</td><td>{r.active ? <Chip tone="ok">In use</Chip> : <Chip>Out of use</Chip>}</td>
        <td className="bx-row-actions"><button className="bx-link" onClick={() => setEdit(r.id)}><Pencil size={14} /> Edit</button>
          <button className="bx-link" onClick={() => void call({action: 'update-room', id: r.id, name: r.name, kind: r.kind, capacity: r.capacity, active: !r.active}, r.active ? 'Room taken out of use.' : 'Room back in use.')}>{r.active ? 'Take out of use' : 'Put back in use'}</button>
          <button className="bx-link" onClick={() => { if (confirm(`Delete room ${r.name}? This works only for a room that no class has used.`)) void call({action: 'delete-room', id: r.id}, 'Room deleted.'); }}>Delete</button></td></tr>)}
      {!rooms.length && <tr><td colSpan={5} className="bx-muted">No rooms yet.</td></tr>}
    </tbody></table></div>
    <h3>Add a room or lab</h3>{row()}
  </Dialog>;
}

export default function Batches() {
  const batches = useLoad<any>('/api/ops?op=batches');
  const pick = useLoad<any>('/api/ops?op=pick');
  const rooms = useLoad<any>('/api/ops?op=rooms');
  const hols = useLoad<any>('/api/ops?op=holidays');
  const hc = useLoad<any>('/api/ops?op=holiday-conflicts');
  const [moving, setMoving] = useState('');
  const [sel, setSel] = useState(''), [tab, setTab] = useState<'learners' | 'timetable' | 'classes'>('learners');
  const roster = useLoad<any>(sel ? `/api/ops?op=roster&id=${sel}` : null, [sel]);
  const sessions = useLoad<any>(sel ? `/api/ops?op=sessions&id=${sel}` : null, [sel]);
  const [msg, setMsg] = useState<Note>(null), [busy, setBusy] = useState(false);
  const [form, setForm] = useState<null | 'new' | any>(null), [showRooms, setShowRooms] = useState(false), [del, setDel] = useState<null | {b: any; blockers: string[] | null}>(null);
  const [q, setQ] = useState(''), [fStatus, setFStatus] = useState('active'), [fMode, setFMode] = useState('');

  const call = async (body: unknown, ok: string) => {
    setBusy(true);
    try { await api('/api/ops', body); setMsg({t: 'ok', m: ok}); batches.reload(); rooms.reload(); hols.reload(); hc.reload(); if (sel) { roster.reload(); sessions.reload(); } return true; }
    catch (e) { setMsg({t: 'err', m: (e as Error).message}); batches.reload(); return false; }
    finally { setBusy(false); }
  };
  const all: any[] = batches.data?.batches || [];
  const chosen = all.find(b => b.id === sel);
  const shown = useMemo(() => all.filter(b => (!fMode || b.mode === fMode) && (fStatus === '' || (fStatus === 'active' ? !closedStatus(b.status) : b.status === fStatus))
    && (!q.trim() || `${b.code} ${b.course_title} ${b.trainer_name || ''}`.toLowerCase().includes(q.trim().toLowerCase()))), [all, q, fStatus, fMode]);
  const live = all.filter(b => !closedStatus(b.status)), seats = live.reduce((a, b) => [a[0] + Number(b.members), a[1] + Number(b.capacity)], [0, 0]);
  const activeRooms = (rooms.data?.rooms || []).filter((r: any) => r.active), roomById: Record<string, any> = Object.fromEntries((rooms.data?.rooms || []).map((r: any) => [r.id, r]));
  const askDelete = async (b: any) => { setDel({b, blockers: null}); try { const r = await api(`/api/ops?op=batch-delete-check&id=${b.id}`); setDel({b, blockers: r.blockers}); } catch (e) { setDel(null); setMsg({t: 'err', m: (e as Error).message}); } };
  const open = (id: string) => { setSel(id); setTab('learners'); setTimeout(() => document.getElementById('bx-manage-h')?.scrollIntoView({behavior: 'smooth', block: 'start'}), 50); };

  return (
    <main id="main" className="bx">
      <PageHeader eyebrow="Teaching" title="Batches" subtitle="Plan batches, place learners and build the timetable. A trainer cannot be in two places and a room cannot host two classes at once. Times are India time."
        actions={<><button className="sec" onClick={() => setShowRooms(true)}><Building2 size={16} /> Rooms and labs</button><button onClick={() => setForm('new')} disabled={!pick.data}><Plus size={16} /> New batch</button></>} />
      <Msg m={msg} />
      <Gate state={batches.state} error={batches.error} who="staff">{batches.data && pick.data && <>
        <div className="ds-stats bx-stats">
          <Stat label="Active batches" value={live.length} hint={`${all.length} in total`} icon={Layers} tone="brand" />
          <Stat label="Running now" value={all.filter(b => b.status === 'running').length} icon={CalendarDays} tone="ok" />
          <Stat label="Seats filled" value={`${seats[0]} / ${seats[1]}`} hint={seats[1] ? `${Math.round(seats[0] * 100 / seats[1])}% of active capacity` : 'No active batches'} icon={Users} tone="info" />
          <Stat label="Rooms and labs" value={activeRooms.length} hint="in use" icon={Building2} />
        </div>

        <section className="bx-card">
          <div className="bx-toolbar" role="search">
            <label className="bx-search sf"><Search size={16} aria-hidden="true" /><span className="sr-only">Search batches</span><input type="search" value={q} onChange={e => setQ(e.target.value)} placeholder="Search code, course or trainer" /></label>
            <label><span className="sr-only">Status</span><select value={fStatus} onChange={e => setFStatus(e.target.value)}><option value="active">Active (not closed)</option><option value="">All statuses</option>{STATUSES.map(s => <option key={s} value={s}>{STATUS_LABEL[s]}</option>)}</select></label>
            <label><span className="sr-only">Mode</span><select value={fMode} onChange={e => setFMode(e.target.value)}><option value="">All modes</option>{Object.entries(MODE_LABEL).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label>
            <span className="bx-count" role="status">{shown.length} of {all.length} batches</span>
          </div>
          {shown.length ? <div className="bx-table"><table><thead><tr><th scope="col">Batch</th><th scope="col">Mode</th><th scope="col">Trainer</th><th scope="col">Learners</th><th scope="col">Starts</th><th scope="col">Status</th><th scope="col"><span className="sr-only">Actions</span></th></tr></thead><tbody>
            {shown.map(b => { const pct = Math.min(100, Math.round(b.members * 100 / b.capacity)), closed = closedStatus(b.status);
              return <tr key={b.id} className={sel === b.id ? 'sel' : ''}>
                <td><button className="bx-name" onClick={() => open(b.id)}><strong>{b.code}</strong><small>{b.course_title}</small></button></td>
                <td><Chip tone={modeTone[b.mode]}>{modeLabel(b.mode)}</Chip></td>
                <td>{b.trainer_name || <span className="bx-warn">Not assigned</span>}</td>
                <td><div className="bx-fill" title={`${b.members} of ${b.capacity} seats`}><span>{b.members}/{b.capacity}</span><i aria-hidden="true"><b style={{width: pct + '%'}} /></i></div></td>
                <td>{fmtDate(b.starts_on)}</td>
                <td><label><span className="sr-only">Status of {b.code}</span><select className={'bx-status tone-' + statusTone[b.status]} value={b.status} disabled={closed || busy} onChange={e => { const s = e.target.value; if (closedStatus(s) && !confirm(`Mark ${b.code} as ${STATUS_LABEL[s].toLowerCase()}? A closed batch cannot be reopened or edited.`)) return; void call({action: 'batch-status', batchId: b.id, status: s}, 'Status updated.'); }}>
                  {STATUSES.filter(s => s === b.status || NEXT[b.status].includes(s)).map(s => <option key={s} value={s}>{STATUS_LABEL[s]}</option>)}</select></label></td>
                <td className="bx-row-actions">
                  <button className="bx-link" onClick={() => open(b.id)}>Manage</button>
                  {!closed && <button className="bx-icon" onClick={() => setForm(b)} aria-label={`Edit ${b.code}`} title="Edit"><Pencil size={15} /></button>}
                  {batches.data.canDelete && <button className="bx-icon danger" onClick={() => void askDelete(b)} aria-label={`Delete ${b.code}`} title="Delete"><Trash2 size={15} /></button>}
                </td></tr>; })}
          </tbody></table></div> : <Empty icon={Layers} title={all.length ? 'No batches match these filters' : 'No batches yet'} text={all.length ? 'Change the search or filters.' : 'Create the first batch to start placing learners.'} action={!all.length ? <button onClick={() => setForm('new')}><Plus size={16} /> New batch</button> : undefined} />}
        </section>

        {chosen && <section className="bx-card bx-manage" aria-labelledby="bx-manage-h">
          <div className="bx-manage-head">
            <div><p className="ds-eyebrow">Managing batch</p><h2 id="bx-manage-h">{chosen.code} <span>· {chosen.course_title}</span></h2>
              <p className="bx-meta"><Chip tone={modeTone[chosen.mode]}>{modeLabel(chosen.mode)}</Chip><Chip tone={statusTone[chosen.status]}>{STATUS_LABEL[chosen.status]}</Chip><span>Trainer: {chosen.trainer_name || 'not assigned'}</span><span>{chosen.members} of {chosen.capacity} learners</span><span>Starts {fmtDate(chosen.starts_on)}</span></p></div>
            <div className="bx-actions">{!closedStatus(chosen.status) && <button className="sec" onClick={() => setForm(chosen)}><Pencil size={15} /> Edit batch</button>}<button className="bx-icon" onClick={() => setSel('')} aria-label="Close batch"><X size={18} /></button></div>
          </div>
          <div className="bx-tabs" role="tablist">{([['learners', `Learners (${chosen.members})`], ['timetable', 'Schedule classes'], ['classes', `Classes${sessions.data ? ` (${sessions.data.sessions.length})` : ''}`]] as const).map(([k, l]) =>
            <button key={k} role="tab" aria-selected={tab === k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>{l}</button>)}</div>

          {tab === 'learners' && roster.data && <div role="tabpanel">
            {!closedStatus(chosen.status) && <form className="bx-inline" onSubmit={e => { e.preventDefault(); const f = new FormData(e.currentTarget); void call({action: 'add-member', batchId: sel, studentId: f.get('student')}, 'Learner added. Course access starts from the batch date.'); }}>
              <label className="grow"><span>Add a learner</span><select name="student" required defaultValue=""><option value="" disabled>Choose a learner…</option>{pick.data.learners.filter((l: any) => !roster.data.learners.some((x: any) => x.id === l.id)).map((l: any) => <option key={l.id} value={l.id}>{l.name} ({l.email})</option>)}</select></label>
              <button disabled={busy || chosen.members >= chosen.capacity}><Plus size={15} /> Add learner</button>{chosen.members >= chosen.capacity && <small className="bx-warn">This batch is full. Edit the batch to raise its capacity.</small>}</form>}
            {roster.data.learners.length ? <div className="bx-table"><table><thead><tr><th>Learner</th><th>Joined</th><th><span className="sr-only">Actions</span></th></tr></thead><tbody>
              {roster.data.learners.map((l: any) => <tr key={l.id}><td><strong>{l.name}</strong><small>{l.email}</small></td><td>{l.joined ? fmtDate(l.joined) : '—'}</td><td className="bx-row-actions">
                {!closedStatus(chosen.status) && <label><span className="sr-only">Transfer {l.name}</span><select defaultValue="" onChange={e => { const to = e.target.value; e.target.value = ''; if (to) void call({action: 'transfer', studentId: l.id, fromBatch: sel, toBatch: to}, 'Learner transferred.'); }}><option value="">Transfer to…</option>{all.filter(x => x.course_id === chosen.course_id && x.id !== sel && !closedStatus(x.status)).map(x => <option key={x.id} value={x.id}>{x.code} ({modeLabel(x.mode)})</option>)}</select></label>}
                {!closedStatus(chosen.status) && <button className="bx-link danger" onClick={() => confirm(`Withdraw ${l.name} from ${chosen.code}? Their course access ends.`) && void call({action: 'remove-member', batchId: sel, studentId: l.id}, 'Learner withdrawn.')}>Withdraw</button>}</td></tr>)}
            </tbody></table></div> : <Empty icon={Users} title="No learners yet" text="Add learners above. Each learner can be in one active batch per course." />}
          </div>}

          {tab === 'timetable' && <div role="tabpanel"><TimetablePanel batchId={sel} mode={chosen.mode} rooms={activeRooms} courseWeeks={pick.data?.courses?.find((c: any) => c.id === chosen.course_id)?.weeks} onChanged={() => { sessions.reload(); batches.reload(); }} /></div>}

          {tab === 'classes' && sessions.data && <div role="tabpanel">
            {!closedStatus(chosen.status) && <details className="bx-add"><summary><Plus size={15} /> Schedule a single class</summary>
              <form className="bx-form" onSubmit={e => { e.preventDefault(); const f = new FormData(e.currentTarget), start = fromIstInput(String(f.get('start'))); void call({action: 'schedule', batchId: sel, starts: start, ends: start + Number(f.get('hours')) * 3600_000, topic: f.get('topic'), roomId: f.get('room') || undefined, allowHoliday: f.get('hol') === 'on'}, 'Class scheduled.'); }}>
                <label>Starts (India time)<input name="start" type="datetime-local" required /></label>
                <label>Hours<input name="hours" type="number" min={0.5} step={0.5} defaultValue={2} required /></label>
                {chosen.mode !== 'online' && <RoomSelect mode={chosen.mode} rooms={activeRooms} />}
                <label>Topic<input name="topic" maxLength={200} /></label>
                <label className="bx-check bx-span"><input type="checkbox" name="hol" /> This is a make-up class on a holiday</label>
                <div className="bx-actions bx-span"><button disabled={busy}>Schedule class</button></div></form></details>}
            {sessions.data.sessions.length ? <div className="bx-table"><table><thead><tr><th>When</th><th>Where</th><th>Topic</th><th>Status</th><th><span className="sr-only">Actions</span></th></tr></thead><tbody>
              {sessions.data.sessions.map((s: any) => <Fragment key={s.id}><tr><td>{fmtDateTime(s.starts)} – {fmtDateTime(s.ends).split(', ').pop()}</td><td>{s.room ? `${s.room}${roomById[s.room_id] ? ' · ' + roomLabel(roomById[s.room_id].kind) : ''}` : 'Online'}</td><td>{s.topic || '—'}</td>
                <td><Chip tone={s.status === 'held' ? 'ok' : s.status === 'cancelled' ? 'danger' : 'info'}>{s.status === 'held' ? 'Held' : s.status === 'cancelled' ? 'Cancelled' : 'Scheduled'}</Chip>{s.status === 'cancelled' && s.cancel_reason && <small> {s.cancel_reason}</small>}</td>
                <td className="bx-row-actions">{s.status === 'scheduled' && !closedStatus(chosen.status) && <button className="bx-link" onClick={() => setMoving(moving === s.id ? '' : s.id)}>Reschedule</button>}{s.status === 'scheduled' && <button className="bx-link danger" onClick={() => { const why = window.prompt('Reason for cancelling this class? (at least 5 characters)'); if (why) void call({action: 'cancel-session', sessionId: s.id, reason: why}, 'Class cancelled.'); }}>Cancel</button>}</td></tr>
                {moving === s.id && <tr><td colSpan={5}><form className="bx-form" onSubmit={async e => { e.preventDefault(); const f = new FormData(e.currentTarget), start = fromIstInput(String(f.get('start'))); if (await call({action: 'reschedule', sessionId: s.id, starts: start, ends: start + Number(f.get('hours')) * 3600_000, allowHoliday: f.get('hol') === 'on'}, 'Class moved. Learners and the trainer were notified.')) setMoving(''); }}>
                  <label>New start (India time)<input name="start" type="datetime-local" required defaultValue={toIstInput(Number(s.starts))} /></label>
                  <label>Hours<input name="hours" type="number" min={0.5} step={0.5} defaultValue={Math.round((Number(s.ends) - Number(s.starts)) / 1800_000) / 2} required /></label>
                  <label className="bx-check bx-span"><input type="checkbox" name="hol" /> The new date is a holiday and this is a make-up class</label>
                  <div className="bx-actions bx-span"><button type="button" className="sec" onClick={() => setMoving('')}>Close</button><button disabled={busy}>Move class</button></div></form></td></tr>}</Fragment>)}
            </tbody></table></div> : <Empty icon={CalendarDays} title="No classes yet" text="Build a weekly timetable or schedule a single class." />}
          </div>}
        </section>}

        {hc.data?.classes?.length > 0 && <section className="bx-card" aria-label="Classes on holidays">
          <div className="bx-card-head"><h2>Classes that fall on a holiday</h2><p className="bx-muted">Move or cancel these. Open the batch, go to Classes, and choose Reschedule or Cancel.</p></div>
          <ul className="bx-hols">{hc.data.classes.map((c: any) => <li key={c.id}><span><strong>{c.batch}</strong> {fmtDateTime(c.starts)} ({c.day})</span><button className="bx-link" onClick={() => { const b = all.find(x => x.code === c.batch); if (b) { open(b.id); setTab('classes'); } }}>Open batch</button></li>)}</ul>
        </section>}

        <section className="bx-card">
          <div className="bx-card-head"><h2>Holidays</h2><p className="bx-muted">Classes cannot be scheduled on these days unless marked as make-up classes.</p></div>
          <form className="bx-inline" onSubmit={e => { e.preventDefault(); const el = e.currentTarget, f = new FormData(el); void call({action: 'set-holiday', day: f.get('day'), name: f.get('name')}, 'Holiday saved.').then(ok => ok && el.reset()); }}>
            <label><span>Date</span><input name="day" type="date" required /></label><label className="grow"><span>Name</span><input name="name" placeholder="Pongal" required minLength={2} maxLength={100} /></label><button disabled={busy}><Plus size={15} /> Add holiday</button></form>
          {hols.data && (hols.data.holidays.length ? <ul className="bx-hols">{hols.data.holidays.map((h: any) => <li key={h.day}><span><strong>{fmtDate(Date.parse(h.day + 'T00:00:00+05:30'))}</strong> {h.name}</span><button className="bx-icon" aria-label={`Remove ${h.name}`} onClick={() => void call({action: 'remove-holiday', day: h.day}, 'Holiday removed.')}><X size={15} /></button></li>)}</ul> : <p className="bx-muted">No holidays added.</p>)}
        </section>

        {form && <Dialog title={form === 'new' ? 'New batch' : `Edit ${form.code}`} onClose={() => setForm(null)}>
          <BatchForm batch={form === 'new' ? undefined : form} pick={pick.data} busy={busy} onCancel={() => setForm(null)}
            onSave={async v => { if (await call(form === 'new' ? {action: 'create-batch', ...v} : {action: 'update-batch', batchId: form.id, base: form.version, ...v}, form === 'new' ? 'Batch created.' : 'Batch updated.')) setForm(null); }} /></Dialog>}
        {showRooms && <RoomsDialog rooms={rooms.data?.rooms || []} onClose={() => setShowRooms(false)} call={call} />}
        {del && <Dialog title={`Delete ${del.b.code}?`} onClose={() => setDel(null)}>
          {del.blockers === null ? <p role="status">Checking what this batch holds…</p> : del.blockers.length ? <>
            <p>This batch cannot be deleted because it has {del.blockers.join(', ')}. Deleting it would lose those records.</p>
            <p>To close it instead, set its status to <strong>Cancelled</strong>. Everything stays on record.</p>
            <div className="bx-actions"><button className="sec" onClick={() => setDel(null)}>Keep batch</button>{NEXT[del.b.status]?.includes('cancelled') && <button className="danger" disabled={busy} onClick={async () => { if (await call({action: 'batch-status', batchId: del.b.id, status: 'cancelled'}, `${del.b.code} cancelled.`)) setDel(null); }}>Cancel the batch</button>}</div>
          </> : <>
            <p>{del.b.code} has no learners, attendance or assessments. Deleting it also removes its unheld classes and timetable patterns. This cannot be undone.</p>
            <div className="bx-actions"><button className="sec" onClick={() => setDel(null)}>Keep batch</button><button className="danger" disabled={busy} onClick={async () => { if (await call({action: 'delete-batch', batchId: del.b.id}, `${del.b.code} deleted.`)) { if (sel === del.b.id) setSel(''); setDel(null); } }}><Trash2 size={15} /> Delete batch</button></div>
          </>}
        </Dialog>}
      </>}</Gate>
    </main>
  );
}

/** Room picker for a class: required for a classroom batch; for a hybrid batch "Online" is the first choice. Shared with the timetable panel. */
function RoomSelect({mode, rooms}: {mode: string; rooms: any[]}) {
  return <label>Room or lab<select name="room" required={mode === 'offline'} defaultValue="">
    {mode === 'hybrid' ? <option value="">Online (no room)</option> : <option value="" disabled>Choose a room…</option>}
    {rooms.map((r: any) => <option key={r.id} value={r.id}>{r.name} · {roomLabel(r.kind)} · {r.capacity} seats</option>)}
  </select>{mode === 'hybrid' && <small>Leave as Online for an online class.</small>}</label>;
}
