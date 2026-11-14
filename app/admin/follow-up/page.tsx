'use client';
import {useCallback, useEffect, useMemo, useState} from 'react';
import {Search} from 'lucide-react';
import {Chip, PageHeader} from '@/app/ds';
import {Skeleton} from '@/app/skeleton';
import './follow-up.css';

/* Enquiry Follow-up Control Centre: School admissions and Tech Adivas business opportunities in one place, so no enquiry goes quiet. No fee is shown here. */
type Track = 'school' | 'business';
type Flags = {overdue: boolean; today: boolean; week: boolean; noNext: boolean; stale: boolean; unassigned: boolean; neverContacted: boolean; reply: boolean};
type Enq = {id: string; track: Track; name: string; organisation: string; phone: string; email: string; source: string; sourceDetail: string; interest: string; requirement: string; stage: string; ownerId: string | null; ownerName: string | null; coOwnerIds: string[];
  handoffNote: string; nextAction: string; nextActionDue: number | null; lastContactAt: number | null; demoAt: number | null; demoMode: string; demoStatus: string; qualified: boolean; qualifiedReasons: string[]; outcome: string; outcomeReason: string; legacy: boolean; created: number; updated: number; flags: Flags};
type StageDef = {id: string; label: string; kind: 'open' | 'won' | 'lost' | 'hold'};
type Staff = {id: string; name: string; role: string};

async function call(url: string, body?: unknown) {
  const r = await fetch(url, body ? {method: 'POST', headers: {'Content-Type': 'application/json', 'x-show-reason': '1'}, body: JSON.stringify(body)} : {cache: 'no-store'});
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error || 'Something went wrong. Please try again.');
  return j;
}
const SOURCE: Record<string, string> = {whatsapp: 'WhatsApp', call: 'Phone call', website: 'Website', walk_in: 'Walk-in', referral: 'Referral', event: 'Event', social: 'Social media', legacy: 'Legacy record', other: 'Other'};
const KIND: Record<string, string> = {call: 'Call', whatsapp: 'WhatsApp', email: 'Email', visit: 'Visit', demo: 'Demo', meeting: 'Meeting', other: 'Other'};
const LOST: Record<string, string> = {timing: 'Timing not right', chose_other: 'Chose another provider', no_response: 'No response', not_eligible: 'Not eligible', out_of_scope: 'Outside what we offer', budget_not_available: 'Budget not available', other: 'Other (say why)'};
const QUAL: Record<string, string> = {clear_need: 'Clear need', right_timing: 'Right timing', decision_maker_reached: 'Decision-maker reached', eligible: 'Eligible', budget_discussed: 'Budget discussed', demo_attended: 'Demo or visit attended'};
const DEMO: Record<string, string> = {'': 'Not booked', booked: 'Booked', attended: 'Attended', no_show: 'No-show', cancelled: 'Cancelled'};
const VIEWS: [string, string, boolean?][] = [['reply', 'Needs reply', true], ['today', 'Today and overdue', true], ['overdue', 'Overdue', true], ['week', 'Due this week'], ['no_next', 'No next step', true], ['stale', 'Stale'], ['unassigned', 'Unassigned'], ['handoff', 'Handoffs'], ['demos', 'Bookings'], ['qualified', 'Qualified'], ['all', 'All open'], ['closed', 'Closed']];
const when = (ms: number | null) => (ms === null ? '' : new Date(ms).toLocaleString('en-IN', {timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit'}));
const dayOnly = (ms: number) => new Date(ms).toLocaleDateString('en-IN', {timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short', year: 'numeric'});
const local = (ms: number) => { const d = new Date(ms), p = (n: number) => String(n).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`; };
const inHours = (h: number) => local(Date.now() + h * 3_600_000);
const ms = (v: string) => (v ? new Date(v).getTime() : null);   // the browser's own time zone, then sent as a number
const Unknown = ({what = 'Not known yet'}: {what?: string}) => <span className="fc-unk">{what}</span>;
const ago = (t: number | null) => { if (t === null) return 'never'; const d = Math.floor((Date.now() - t) / 86_400_000); return d <= 0 ? 'today' : d === 1 ? 'yesterday' : `${d} days ago`; };

function Msg({m}: {m: {t: 'ok' | 'err'; m: string} | null}) { return m ? <p className={'fc-msg ' + m.t} role={m.t === 'err' ? 'alert' : 'status'}>{m.m}</p> : null; }

export default function FollowUpCentre() {
  const [track, setTrack] = useState<Track>('school'), [tab, setTab] = useState<'work' | 'pipeline' | 'dashboard' | 'review' | 'decisions' | 'import'>('work'), [view, setView] = useState('today');
  const [q, setQ] = useState(''), [owner, setOwner] = useState(''), [data, setData] = useState<any>(null), [err, setErr] = useState(''), [open, setOpen] = useState<string | null>(null), [adding, setAdding] = useState(false), [staff, setStaff] = useState<Staff[]>([]);
  const load = useCallback(async () => {
    try { setErr(''); setData(await call(`/api/followup?op=list&track=${track}&view=${tab === 'pipeline' ? 'all' : view}&q=${encodeURIComponent(q)}&owner=${encodeURIComponent(owner)}`)); } catch (e) { setErr((e as Error).message); }
  }, [track, view, tab, q, owner]);
  useEffect(() => { const t = setTimeout(() => void load(), q ? 250 : 0); return () => clearTimeout(t); }, [load, q]);
  useEffect(() => { call('/api/followup?op=staff').then(j => setStaff(j.staff)).catch(() => {}); }, []);
  const counts = data?.counts ?? {};
  const switchTrack = (t: Track) => { setTrack(t); setView('reply'); setOwner(''); setData(null); };
  return (
    <div className="fc">
      <div className="fc-top">
        <p className="fc-sub" style={{margin: 0}}><b style={{color: 'var(--color-ink)'}}>Enquiry Follow-up Control Centre</b> · Tech Adivas and Adivas School · private, staff only</p>
        <div className="fc-seg" role="group" aria-label="Workspace">
          <button type="button" aria-pressed={track === 'school'} onClick={() => switchTrack('school')}>School admissions</button>
          <button type="button" aria-pressed={track === 'business'} onClick={() => switchTrack('business')}>Business opportunities</button>
        </div>
      </div>
      <PageHeader eyebrow={track === 'school' ? 'Adivas School' : 'Tech Adivas'} title={track === 'school' ? 'Admissions follow-ups' : 'Business opportunity follow-ups'}
        subtitle={track === 'school' ? 'Every learner or parent enquiry has an owner, a next action and a date. Anything without one shows up here first.' : 'Every client enquiry has an owner, a next action and a date, from first message to a won or lost outcome.'}
        actions={data?.canWrite ? <button type="button" className="fc-btn primary" onClick={() => setAdding(a => !a)} aria-expanded={adding}>{adding ? 'Close' : '+ New enquiry'}</button> : undefined} />
      {adding && data?.canWrite && <QuickAdd track={track} staff={staff} canAssign={data.canAdmin} onDone={() => { setAdding(false); void load(); }} />}
      <div className="fc-tabs" role="tablist" aria-label="Sections">
        {([['work', 'Follow-ups'], ['pipeline', 'Pipeline'], ['dashboard', 'Dashboard'], ['review', 'Weekly review'], ['decisions', 'Decision log'], ['import', 'Import']] as const).map(([k, l]) => <button key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)}>{l}</button>)}
      </div>
      {err && <p className="fc-msg err" role="alert">{err}</p>}
      {(tab === 'work' || tab === 'pipeline') && <>
        {tab === 'work' && <div className="fc-views" role="group" aria-label="Views">{VIEWS.map(([k, l, hot]) => <button key={k} type="button" aria-pressed={view === k} className={hot && counts[k] > 0 ? 'is-hot' : ''} onClick={() => setView(k)}>{l}<b>{counts[k] ?? 0}</b></button>)}</div>}
        <div className="fc-bar">
          <label className="sf" style={{flex: '1 1 260px'}}><Search size={16} aria-hidden="true" /><span className="sr-only">Search enquiries</span><input type="search" placeholder="Search name, phone, organisation or requirement" value={q} onChange={e => setQ(e.target.value)} /></label>
          <label className="sr-only" htmlFor="fc-o">Owner</label>
          <select id="fc-o" value={owner} onChange={e => setOwner(e.target.value)} style={{width: 'auto'}}><option value="">All owners</option><option value="none">Unassigned</option>{staff.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}</select>
        </div>
        {!data ? <Skeleton kind="list" rows={5} /> : tab === 'work' ? <List data={data} onOpen={setOpen} track={track} /> : <Board data={data} onOpen={setOpen} />}
      </>}
      {tab === 'dashboard' && <Dashboard track={track} />}
      {tab === 'review' && <Review track={track} onOpen={setOpen} />}
      {tab === 'decisions' && <Decisions track={track} />}
      {tab === 'import' && <Import track={track} canAdmin={!!data?.canAdmin} onDone={() => void load()} />}
      {open && <Drawer id={open} staff={staff} me={data?.me} canWrite={!!data?.canWrite} canAdmin={!!data?.canAdmin} onClose={() => { setOpen(null); void load(); }} />}
    </div>
  );
}

function QuickAdd({track, staff, canAssign, onDone}: {track: Track; staff: Staff[]; canAssign: boolean; onDone: () => void}) {
  const [f, setF] = useState({name: '', organisation: '', phone: '', email: '', source: 'whatsapp', interest: '', requirement: '', ownerId: '', nextAction: '', nextActionDue: ''}), [msg, setMsg] = useState<any>(null), [busy, setBusy] = useState(false), [dup, setDup] = useState(false);
  const set = (k: string) => (e: any) => setF(p => ({...p, [k]: e.target.value}));
  const submit = async (e: React.FormEvent, allowDuplicate = false) => {
    e.preventDefault(); setBusy(true); setMsg(null);
    try { await call('/api/followup', {action: 'create', track, ...f, nextActionDue: ms(f.nextActionDue), allowDuplicate}); onDone(); } catch (x) { const m = (x as Error).message; setMsg({t: 'err', m}); setDup(/already uses/.test(m)); } finally { setBusy(false); }
  };
  return (
    <form className="fc-form" onSubmit={submit} style={{padding: 16, border: '1px solid var(--color-line)', borderRadius: 16}}>
      <label>Name<input value={f.name} onChange={set('name')} required minLength={2} placeholder={track === 'school' ? 'Learner or parent' : 'Contact person'} /></label>
      {track === 'business' && <label>Organisation<input value={f.organisation} onChange={set('organisation')} placeholder="Not known yet" /></label>}
      <label>Phone<input value={f.phone} onChange={set('phone')} inputMode="tel" placeholder="Not known yet" /></label>
      <label>Email<input type="email" value={f.email} onChange={set('email')} placeholder="Not known yet" /></label>
      <label>Source<select value={f.source} onChange={set('source')}>{Object.entries(SOURCE).filter(([k]) => k !== 'legacy').map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
      <label>{track === 'school' ? 'Course of interest' : 'Service of interest'}<input value={f.interest} onChange={set('interest')} placeholder="Not known yet" /></label>
      {canAssign && <label>Owner<select value={f.ownerId} onChange={set('ownerId')}><option value="">Me</option>{staff.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}</select></label>}
      <label>First action<input value={f.nextAction} onChange={set('nextAction')} placeholder="Make first contact" /></label>
      <label>Due<input type="datetime-local" value={f.nextActionDue} onChange={set('nextActionDue')} placeholder={inHours(4)} /></label>
      <label className="wide">{track === 'school' ? 'Learner requirement' : 'Client requirement'}<textarea value={f.requirement} onChange={set('requirement')} placeholder="What do they need, and by when? Leave blank if not known yet." /></label>
      <div className="wide" style={{display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap'}}>
        <button className="fc-btn primary" disabled={busy}>{busy ? 'Saving…' : 'Save enquiry'}</button>
        {dup && <button type="button" className="fc-btn" onClick={e => void submit(e as any, true)}>Save as a second record anyway</button>}
        <small className="fc-sub">Only a name is needed. If no time is set, the first action is due in 4 hours.</small>
      </div>
      <div className="wide"><Msg m={msg} /></div>
    </form>
  );
}

function FlagChips({e}: {e: Enq}) {
  return <div className="fc-tags">
    {e.flags.reply && <Chip tone="info">Customer replied on WhatsApp</Chip>}{e.flags.overdue && <Chip tone="danger">Overdue</Chip>}{e.flags.noNext && !e.outcome && <Chip tone="warn">No next step</Chip>}{e.flags.stale && !e.flags.overdue && <Chip tone="warn">Stale</Chip>}
    {e.flags.unassigned && <Chip tone="warn">Unassigned</Chip>}{e.qualified && <Chip tone="ok">Qualified</Chip>}{e.demoStatus === 'booked' && <Chip tone="info">Booked {e.demoAt ? when(e.demoAt) : ''}</Chip>}{e.legacy && <Chip>Legacy</Chip>}
  </div>;
}
function List({data, onOpen, track}: {data: any; onOpen: (id: string) => void; track: Track}) {
  const stage = (id: string) => data.stages.find((s: StageDef) => s.id === id)?.label ?? id;
  if (!data.enquiries.length) return <div className="fc-empty">Nothing in this view. {data.view === 'reply' ? 'No customer is waiting for a reply.' : data.view === 'today' ? 'No follow-ups are due today or overdue.' : ''}</div>;
  return <div className="fc-list">{data.enquiries.map((e: Enq) => (
    <button key={e.id} type="button" className={'fc-row' + (e.flags.overdue ? ' is-late' : e.flags.today ? ' is-today' : '')} onClick={() => onOpen(e.id)}>
      <div><h3>{e.name}{e.organisation && <small> · {e.organisation}</small>}</h3><small>{e.interest || <Unknown />} · {SOURCE[e.source] ?? e.source} · {e.phone || <Unknown what="No phone yet" />}</small><FlagChips e={e} /></div>
      <div className="fc-next"><span className={'fc-due' + (e.flags.overdue ? ' late' : '')}>{e.nextActionDue ? when(e.nextActionDue) : <Unknown what="No date set" />}</span><span>{e.nextAction || <Unknown what="No next action" />}</span><small className="fc-sub">Last contact {ago(e.lastContactAt)}</small></div>
      <div style={{textAlign: 'right', display: 'grid', gap: 4, justifyItems: 'end'}}><Chip tone={e.outcome === 'won' ? 'ok' : e.outcome === 'lost' ? 'danger' : 'brand'}>{stage(e.stage)}</Chip><small className="fc-sub">{e.ownerName ?? 'No owner'}{e.coOwnerIds.length ? ` +${e.coOwnerIds.length}` : ''}</small></div>
    </button>))}{data.truncated && <p className="fc-sub">Showing the first 500. Narrow the search to see the rest.</p>}</div>;
}
function Board({data, onOpen}: {data: any; onOpen: (id: string) => void}) {
  const open: Enq[] = data.enquiries;
  return <div className="fc-board">{(data.stages as StageDef[]).filter(s => s.kind === 'open').map(s => {
    const items = open.filter(e => e.stage === s.id);
    return <div className="fc-col" key={s.id}><h3>{s.label}<span>{items.length}</span></h3>
      {items.map(e => <button key={e.id} type="button" className={'fc-card' + (e.flags.overdue ? ' is-late' : '')} onClick={() => onOpen(e.id)}><b>{e.name}</b><small className="fc-sub">{e.organisation || e.interest || 'Requirement not known yet'}</small><small className={'fc-due' + (e.flags.overdue ? ' late' : '')}>{e.nextActionDue ? when(e.nextActionDue) : 'No next step'}</small></button>)}
      {!items.length && <small className="fc-sub" style={{padding: 6}}>Empty</small>}</div>;
  })}</div>;
}

function Drawer({id, staff, me, canWrite, canAdmin, onClose}: {id: string; staff: Staff[]; me: string; canWrite: boolean; canAdmin: boolean; onClose: () => void}) {
  const [d, setD] = useState<any>(null), [msg, setMsg] = useState<any>(null), [busy, setBusy] = useState(false);
  const reload = useCallback(() => call('/api/followup?op=one&id=' + encodeURIComponent(id)).then(setD).catch(e => setMsg({t: 'err', m: e.message})), [id]);
  useEffect(() => { void reload(); }, [reload]);
  useEffect(() => { const h = (e: KeyboardEvent) => e.key === 'Escape' && onClose(); window.addEventListener('keydown', h); return () => window.removeEventListener('keydown', h); }, [onClose]);
  const act = async (body: any, ok = 'Saved.') => { setBusy(true); setMsg(null); try { await call('/api/followup', body); setMsg({t: 'ok', m: ok}); await reload(); return true; } catch (e) { setMsg({t: 'err', m: (e as Error).message}); return false; } finally { setBusy(false); } };
  if (!d) return <div className="fc-over" onClick={onClose}><div className="fc-drawer" onClick={e => e.stopPropagation()}>{msg ? <Msg m={msg} /> : <Skeleton kind="list" rows={5} />}</div></div>;
  const e: Enq = d.enquiry, mayEdit = canWrite && (!e.outcome || canAdmin), isOwner = e.ownerId === me, stages: StageDef[] = d.stages;
  return (
    <div className="fc-over" onClick={onClose}>
      <aside className="fc-drawer" role="dialog" aria-modal="true" aria-label={'Enquiry: ' + e.name} onClick={ev => ev.stopPropagation()}>
        <div style={{display: 'flex', justifyContent: 'space-between', gap: 12}}>
          <div><h2>{e.name}</h2><p className="fc-sub" style={{margin: 0}}>{[e.organisation || (e.track === 'business' ? 'Organisation not known yet' : ''), SOURCE[e.source] ?? e.source, e.legacy ? 'legacy record' : ''].filter(Boolean).join(' · ')}</p><FlagChips e={e} /></div>
          <button type="button" className="fc-btn small" onClick={onClose} aria-label="Close">Close</button>
        </div>
        <Msg m={msg} />
        <Details e={e} disabled={!mayEdit || busy} onSave={p => act({action: 'update', id: e.id, patch: p})} />
        <Stage e={e} stages={stages} disabled={!canWrite || busy} canAdmin={canAdmin} onMove={b => act({action: 'stage', id: e.id, ...b}, 'Stage updated.')} />
        <Steps e={e} followups={d.followups} staff={staff} disabled={!canWrite || !!e.outcome || busy} onAct={act} />
        <Booking e={e} track={e.track} disabled={!mayEdit || busy} onSave={p => act({action: 'update', id: e.id, patch: p})} />
        <Ownership e={e} staff={staff} canHand={canWrite && (isOwner || canAdmin)} onAct={act} />
        <Notes notes={d.notes} disabled={!canWrite || busy} onAdd={(note, contacted) => act({action: 'note', id: e.id, note, contacted}, 'Note added.')} />
      </aside>
    </div>
  );
}
function Details({e, disabled, onSave}: {e: Enq; disabled: boolean; onSave: (p: any) => Promise<boolean>}) {
  const [f, setF] = useState({name: e.name, organisation: e.organisation, phone: e.phone, email: e.email, source: e.source, interest: e.interest, requirement: e.requirement});
  const set = (k: string) => (ev: any) => setF(p => ({...p, [k]: ev.target.value}));
  return <section><h3>{e.track === 'school' ? 'Learner and requirement' : 'Client and requirement'}</h3>
    <form className="fc-form" onSubmit={ev => { ev.preventDefault(); void onSave(f); }}>
      <label>Name<input value={f.name} onChange={set('name')} disabled={disabled} /></label>
      {e.track === 'business' && <label>Organisation<input value={f.organisation} onChange={set('organisation')} disabled={disabled} placeholder="Not known yet" /></label>}
      <label>Phone<input value={f.phone} onChange={set('phone')} disabled={disabled} placeholder="Not known yet" /></label>
      <label>Email<input value={f.email} onChange={set('email')} disabled={disabled} placeholder="Not known yet" /></label>
      <label>Source<select value={f.source} onChange={set('source')} disabled={disabled}>{Object.entries(SOURCE).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
      <label>{e.track === 'school' ? 'Course of interest' : 'Service of interest'}<input value={f.interest} onChange={set('interest')} disabled={disabled} placeholder="Not known yet" /></label>
      <label className="wide">Requirement<textarea value={f.requirement} onChange={set('requirement')} disabled={disabled} placeholder="Not known yet. Add what they need and by when." /></label>
      {!disabled && <div className="wide"><button className="fc-btn">Save details</button></div>}
    </form></section>;
}
function Stage({e, stages, disabled, canAdmin, onMove}: {e: Enq; stages: StageDef[]; disabled: boolean; canAdmin: boolean; onMove: (b: any) => Promise<boolean>}) {
  const [to, setTo] = useState(e.stage), [reason, setReason] = useState(''), [detail, setDetail] = useState(''), [na, setNa] = useState(''), [due, setDue] = useState(e.nextActionDue ? local(e.nextActionDue) : inHours(24));
  const def = stages.find(s => s.id === to), cur = stages.find(s => s.id === e.stage), reopening = cur && cur.kind !== 'open' && def?.kind === 'open';
  return <section><h3>Stage</h3>
    <form className="fc-form" onSubmit={ev => { ev.preventDefault(); void onMove({stage: to, reason: def?.kind === 'lost' || reopening ? (def?.kind === 'lost' ? reason : detail) : undefined, detail: def?.kind === 'lost' || def?.kind === 'hold' ? detail : undefined, nextAction: na, nextActionDue: def?.kind === 'open' ? ms(due) : undefined}); }}>
      <label>Move to<select value={to} onChange={ev => setTo(ev.target.value)} disabled={disabled}>{stages.map(s => <option key={s.id} value={s.id} disabled={s.kind === 'won' && !canAdmin}>{s.label}{s.kind === 'won' && !canAdmin ? ' (administrator)' : ''}</option>)}</select></label>
      {def?.kind === 'lost' && <label>Why was it lost?<select value={reason} onChange={ev => setReason(ev.target.value)} required><option value="">Choose a reason</option>{Object.entries(LOST).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>}
      {(def?.kind === 'lost' || def?.kind === 'hold' || reopening) && <label className="wide">{def?.kind === 'hold' ? 'Why on hold, and when to look again' : reopening ? 'Reason for re-opening' : 'Detail (needed for Other)'}<input value={detail} onChange={ev => setDetail(ev.target.value)} /></label>}
      {def?.kind === 'open' && <><label>Next action<input value={na} onChange={ev => setNa(ev.target.value)} placeholder={e.nextAction || 'What happens next'} /></label><label>Due<input type="datetime-local" value={due} onChange={ev => setDue(ev.target.value)} /></label></>}
      {!disabled && to !== e.stage && <div className="wide"><button className="fc-btn primary">Update stage</button></div>}
    </form></section>;
}
function Steps({e, followups, staff, disabled, onAct}: {e: Enq; followups: any[]; staff: Staff[]; disabled: boolean; onAct: (b: any, ok?: string) => Promise<boolean>}) {
  const [add, setAdd] = useState({kind: 'call', due: inHours(24), note: '', assigneeId: ''}), [doneId, setDoneId] = useState<string | null>(null), [result, setResult] = useState(''), [next, setNext] = useState({due: '', note: '', kind: 'call'});
  const now = Date.now();
  return <section><h3>Next steps and scheduled follow-ups</h3>
    {followups.length === 0 && <p className="fc-sub">No follow-ups yet.</p>}
    {followups.map(f => <div key={f.id} className={'fc-fu' + (f.doneAt ? ' done' : f.due < now ? ' late' : '')}>
      <div><b>{KIND[f.kind] ?? f.kind}</b> · <span className={'fc-due' + (!f.doneAt && f.due < now ? ' late' : '')}>{when(f.due)}</span>{f.assignee && <small className="fc-sub"> · {f.assignee}</small>}<br /><small>{f.note || 'No note'}{f.doneAt ? ` · done ${when(f.doneAt)}: ${f.result}` : ''}</small></div>
      {!f.doneAt && !disabled && <div style={{display: 'flex', gap: 6}}><button type="button" className="fc-btn small" onClick={() => { setDoneId(doneId === f.id ? null : f.id); setResult(''); }}>Done</button>
        <button type="button" className="fc-btn small" onClick={() => void onAct({action: 'snooze', followupId: f.id, due: Date.now() + 86_400_000}, 'Moved to tomorrow.')}>+1 day</button></div>}
      {doneId === f.id && <form className="fc-form" style={{gridColumn: '1/-1'}} onSubmit={async ev => { ev.preventDefault(); if (await onAct({action: 'done', followupId: f.id, result, next: next.due ? {kind: next.kind, due: ms(next.due), note: next.note} : undefined}, 'Follow-up done.')) setDoneId(null); }}>
        <label className="wide">What happened?<input value={result} onChange={ev => setResult(ev.target.value)} required minLength={3} placeholder="For example: spoke to parent, wants a demo on Saturday" /></label>
        <label>Next follow-up<input type="datetime-local" value={next.due} onChange={ev => setNext(p => ({...p, due: ev.target.value}))} /></label><label>How<select value={next.kind} onChange={ev => setNext(p => ({...p, kind: ev.target.value}))}>{Object.entries(KIND).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
        <label className="wide">Plan<input value={next.note} onChange={ev => setNext(p => ({...p, note: ev.target.value}))} placeholder="Optional" /></label>
        <div className="wide"><button className="fc-btn primary">Save</button> <small className="fc-sub">Without a next follow-up this enquiry will show as "No next step".</small></div></form>}
    </div>)}
    {!disabled && <form className="fc-form" onSubmit={async ev => { ev.preventDefault(); if (await onAct({action: 'schedule', id: e.id, kind: add.kind, due: ms(add.due), note: add.note, assigneeId: add.assigneeId || undefined}, 'Follow-up scheduled.')) setAdd(p => ({...p, note: ''})); }}>
      <label>Schedule<select value={add.kind} onChange={ev => setAdd(p => ({...p, kind: ev.target.value}))}>{Object.entries(KIND).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
      <label>When<input type="datetime-local" value={add.due} onChange={ev => setAdd(p => ({...p, due: ev.target.value}))} required /></label>
      <label>For<select value={add.assigneeId} onChange={ev => setAdd(p => ({...p, assigneeId: ev.target.value}))}><option value="">Owner</option>{staff.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}</select></label>
      <label className="wide">Plan<input value={add.note} onChange={ev => setAdd(p => ({...p, note: ev.target.value}))} placeholder="What will you do?" /></label>
      <div className="wide"><button className="fc-btn">Add follow-up</button></div></form>}
  </section>;
}
function Booking({e, track, disabled, onSave}: {e: Enq; track: Track; disabled: boolean; onSave: (p: any) => Promise<boolean>}) {
  const [status, setStatus] = useState(e.demoStatus), [at, setAt] = useState(e.demoAt ? local(e.demoAt) : ''), [mode, setMode] = useState(e.demoMode), [qual, setQual] = useState(e.qualified), [reasons, setReasons] = useState<string[]>(e.qualifiedReasons);
  const word = track === 'school' ? 'Demo or visit' : 'Discovery call or demo';
  return <section><h3>Booking and qualification</h3>
    <form className="fc-form" onSubmit={ev => { ev.preventDefault(); void onSave({demoStatus: status, demoAt: ms(at), demoMode: mode, qualified: qual, qualifiedReasons: reasons}); }}>
      <label>{word}<select value={status} onChange={ev => setStatus(ev.target.value)} disabled={disabled}>{Object.entries(DEMO).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
      <label>Date and time<input type="datetime-local" value={at} onChange={ev => setAt(ev.target.value)} disabled={disabled} /></label>
      <label>Mode<input value={mode} onChange={ev => setMode(ev.target.value)} disabled={disabled} placeholder="Online, centre visit, client site…" /></label>
      <label style={{gridTemplateColumns: 'auto 1fr', alignItems: 'center'}}><input type="checkbox" checked={qual} onChange={ev => setQual(ev.target.checked)} disabled={disabled} style={{width: 20, minHeight: 20}} />Qualified lead</label>
      {qual && <fieldset className="wide" style={{border: '1px solid var(--color-line)', borderRadius: 12, padding: 10}}><legend>Why is it qualified?</legend><div style={{display: 'flex', gap: 14, flexWrap: 'wrap'}}>{Object.entries(QUAL).map(([k, v]) => <label key={k} style={{display: 'flex', gap: 6, alignItems: 'center'}}><input type="checkbox" style={{width: 18, minHeight: 18}} checked={reasons.includes(k)} disabled={disabled} onChange={ev => setReasons(r => ev.target.checked ? [...r, k] : r.filter(x => x !== k))} />{v}</label>)}</div></fieldset>}
      {!disabled && <div className="wide"><button className="fc-btn">Save booking and qualification</button></div>}
    </form></section>;
}
function Ownership({e, staff, canHand, onAct}: {e: Enq; staff: Staff[]; canHand: boolean; onAct: (b: any, ok?: string) => Promise<boolean>}) {
  const [to, setTo] = useState(''), [note, setNote] = useState(''), [co, setCo] = useState<string[]>(e.coOwnerIds);
  return <section><h3>Ownership and counsellor handoff</h3>
    <p style={{margin: 0}}>Owner: <b>{e.ownerName ?? 'Unassigned'}</b>{e.handoffNote && <><br /><small className="fc-sub">Last handoff note: {e.handoffNote}</small></>}</p>
    {canHand && <>
      <form className="fc-form" onSubmit={async ev => { ev.preventDefault(); if (await onAct({action: 'handoff', id: e.id, toId: to, note}, 'Handed over. The new owner has been told.')) { setTo(''); setNote(''); } }}>
        <label>Hand over to<select value={to} onChange={ev => setTo(ev.target.value)} required><option value="">Choose a person</option>{staff.filter(s => s.id !== e.ownerId).map(s => <option key={s.id} value={s.id}>{s.name}</option>)}</select></label>
        <label className="wide">Handoff note<textarea value={note} onChange={ev => setNote(ev.target.value)} required minLength={10} placeholder="What was discussed, and what should the next person do first?" /></label>
        <div className="wide"><button className="fc-btn">Hand over</button></div></form>
      <form className="fc-form" onSubmit={ev => { ev.preventDefault(); void onAct({action: 'share', id: e.id, ids: co}, 'Shared ownership updated.'); }}>
        <fieldset className="wide" style={{border: '1px solid var(--color-line)', borderRadius: 12, padding: 10}}><legend>Share with (can see and work on this enquiry)</legend><div style={{display: 'flex', gap: 14, flexWrap: 'wrap'}}>{staff.filter(s => s.id !== e.ownerId).map(s => <label key={s.id} style={{display: 'flex', gap: 6, alignItems: 'center'}}><input type="checkbox" style={{width: 18, minHeight: 18}} checked={co.includes(s.id)} onChange={ev => setCo(c => ev.target.checked ? [...c, s.id] : c.filter(x => x !== s.id))} />{s.name}</label>)}</div></fieldset>
        <div className="wide"><button className="fc-btn">Save sharing</button></div></form></>}
  </section>;
}
function Notes({notes, disabled, onAdd}: {notes: any[]; disabled: boolean; onAdd: (n: string, contacted: boolean) => Promise<boolean>}) {
  const [t, setT] = useState(''), [c, setC] = useState(true);
  return <section><h3>Notes</h3>
    {!disabled && <form className="fc-form" onSubmit={async ev => { ev.preventDefault(); if (await onAdd(t, c)) setT(''); }}>
      <label className="wide">Add a note<textarea value={t} onChange={ev => setT(ev.target.value)} required minLength={3} placeholder="What was said or agreed?" /></label>
      <label style={{display: 'flex', gap: 8, alignItems: 'center'}}><input type="checkbox" checked={c} onChange={ev => setC(ev.target.checked)} style={{width: 18, minHeight: 18}} />This was a contact with them</label>
      <div><button className="fc-btn">Add note</button></div></form>}
    <ul className="fc-timeline">{notes.map(n => <li key={n.id}>{n.note}<small>{n.by ?? 'System'} · {when(n.created)} · {n.kind}</small></li>)}{!notes.length && <li className="fc-sub">No notes yet.</li>}</ul></section>;
}

function useFetch<T>(url: string) {
  const [d, setD] = useState<T | null>(null), [err, setErr] = useState('');
  const reload = useCallback(() => { setD(null); call(url).then(setD).catch(e => setErr(e.message)); }, [url]);
  useEffect(() => { reload(); }, [reload]);
  return {d, err, reload};
}
const pct = (n: number | null) => (n === null ? 'Not enough data' : n + '%');
function Dashboard({track}: {track: Track}) {
  const {d, err} = useFetch<any>('/api/followup?op=dashboard&track=' + track);
  if (err) return <p className="fc-msg err" role="alert">{err}</p>;
  if (!d) return <Skeleton kind="list" rows={5} />;
  const h = d.headline, max = (list: {count: number}[]) => Math.max(1, ...list.map(x => x.count));
  const K = ({label, value, hot}: {label: string; value: any; hot?: boolean}) => <div className={'fc-kpi' + (hot && value > 0 ? ' hot' : '') + (String(value).length > 6 ? ' txt' : '')}><b>{value}</b><span>{label}</span></div>;
  return <div style={{display: 'grid', gap: 18}}>
    <div className="fc-kpis"><K label="Open enquiries" value={h.open} /><K label="Overdue" value={h.overdue} hot /><K label="Due today" value={h.dueToday} /><K label="No next step" value={h.noNext} hot /><K label="Stale" value={h.stale} hot /><K label="Not yet contacted" value={h.neverContacted} hot /><K label="Unassigned" value={h.unassigned} hot /><K label="Qualified" value={h.qualified} /></div>
    <div className="fc-kpis"><K label="New this week" value={`${d.inflow.thisWeek} (last week ${d.inflow.lastWeek})`} /><K label={track === 'school' ? 'Admitted' : 'Won'} value={d.outcomes.won} /><K label="Lost" value={d.outcomes.lost} /><K label="Win rate (decided only)" value={pct(d.outcomes.winRate)} /><K label="Bookings attended" value={pct(d.bookings.attendRate)} /><K label="Follow-ups done on time (30 days)" value={pct(d.followups.onTimeRate)} /></div>
    <div className="fc-two">
      <section className="fc-panel"><h3 style={{margin: 0}}>Pipeline by stage</h3><div className="fc-bars">{d.stages.map((s: any) => <div className="fc-bar-r" key={s.id}><span>{s.label}</span><span><i style={{width: (100 * s.count / max(d.stages)) + '%'}} /></span><b>{s.count}</b></div>)}</div></section>
      <section className="fc-panel"><h3 style={{margin: 0}}>Where enquiries came from (30 days)</h3>{d.sources.length ? <div className="fc-bars">{d.sources.map((s: any) => <div className="fc-bar-r" key={s.source}><span>{SOURCE[s.source] ?? s.source}</span><span><i style={{width: (100 * s.count / max(d.sources)) + '%'}} /></span><b>{s.count}</b></div>)}</div> : <p className="fc-sub">No enquiries in the last 30 days.</p>}</section>
      <section className="fc-panel"><h3 style={{margin: 0}}>Workload by owner</h3><table className="fc-table"><thead><tr><th>Owner</th><th>Open</th><th>Overdue</th><th>No next</th></tr></thead><tbody>{d.owners.map((o: any) => <tr key={o.ownerId ?? 'none'}><td>{o.name}</td><td>{o.open}</td><td style={{color: o.overdue ? 'var(--color-danger)' : undefined, fontWeight: 700}}>{o.overdue}</td><td>{o.noNext}</td></tr>)}{!d.owners.length && <tr><td colSpan={4} className="fc-sub">No open enquiries.</td></tr>}</tbody></table></section>
      <section className="fc-panel"><h3 style={{margin: 0}}>Why enquiries were lost</h3>{d.lostReasons.length ? <div className="fc-bars">{d.lostReasons.map((s: any) => <div className="fc-bar-r" key={s.reason}><span>{LOST[s.reason] ?? s.reason}</span><span><i style={{width: (100 * s.count / max(d.lostReasons)) + '%'}} /></span><b>{s.count}</b></div>)}</div> : <p className="fc-sub">None lost yet.</p>}</section>
    </div>
    <p className="fc-note">Gaps in the data: {d.unknowns.phone} open {d.unknowns.phone === 1 ? 'enquiry has' : 'enquiries have'} no phone, {d.unknowns.email} no email, {d.unknowns.interest} no {track === 'school' ? 'course' : 'service'} of interest and {d.unknowns.requirement} no requirement note yet. These are shown as "Not known yet" rather than guessed.</p>
  </div>;
}
function Review({track, onOpen}: {track: Track; onOpen: (id: string) => void}) {
  const {d, err} = useFetch<any>('/api/followup?op=review&track=' + track);
  if (err) return <p className="fc-msg err" role="alert">{err}</p>;
  if (!d) return <Skeleton kind="list" rows={5} />;
  const S = d.summary, Block = ({title, items, empty}: {title: string; items: any[]; empty: string}) => <section className="fc-panel"><h3 style={{margin: 0}}>{title} ({items.length})</h3>{items.length ? <ul className="fc-timeline">{items.map(i => <li key={i.id}><button type="button" className="fc-btn small" style={{float: 'right'}} onClick={() => onOpen(i.id)}>Open</button><b>{i.name}</b>{i.organisation && ` · ${i.organisation}`}<small>{i.ownerName ?? 'No owner'} · {i.nextAction || 'No next action'} {i.nextActionDue ? '· due ' + when(i.nextActionDue) : ''}</small></li>)}</ul> : <p className="fc-sub">{empty}</p>}</section>;
  return <div style={{display: 'grid', gap: 18}}>
    <p className="fc-note"><b>Week of {dayOnly(d.from)} to {dayOnly(d.to)}.</b> {S.inflow.thisWeek} new enquiries (last week {S.inflow.lastWeek}); {S.headline.open} open; {S.headline.overdue} overdue; {S.headline.qualified} qualified; follow-ups done on time: {pct(S.followups.onTimeRate)}. <button type="button" className="fc-btn small" onClick={() => window.print()}>Print this review</button></p>
    <div className="fc-two"><Block title="Overdue" items={d.overdue} empty="Nothing overdue. Well done." /><Block title="Stale (no recent contact)" items={d.stale} empty="Nothing stale." /><Block title="No next step" items={d.noNext} empty="Every open enquiry has a next step." />
      <section className="fc-panel"><h3 style={{margin: 0}}>Closed this week ({d.closed.length})</h3>{d.closed.length ? <ul className="fc-timeline">{d.closed.map((c: any) => <li key={c.id}><b>{c.name}</b> · {c.outcome === 'won' ? (track === 'school' ? 'Admitted' : 'Won') : c.outcome === 'lost' ? 'Lost: ' + (LOST[c.reason] ?? c.reason) : 'On hold'}<small>{when(c.at)}</small></li>)}</ul> : <p className="fc-sub">None closed this week.</p>}</section></div>
    <section className="fc-panel"><h3 style={{margin: 0}}>Decisions this week ({d.decisions.length})</h3>{d.decisions.length ? <ul className="fc-timeline">{d.decisions.map((x: any) => <li key={x.id}><b>{x.title}</b>: {x.decision}<small>{x.by ?? 'Unknown'} · {dayOnly(x.decidedOn)}</small></li>)}</ul> : <p className="fc-sub">No decisions were recorded this week. Record any change of rule or priority in the Decision log.</p>}</section>
  </div>;
}
function Decisions({track}: {track: Track}) {
  const {d, err, reload} = useFetch<any>('/api/followup?op=decisions&track=' + track);
  const [f, setF] = useState({title: '', decision: '', reason: '', scope: 'both', decidedOn: ''}), [msg, setMsg] = useState<any>(null);
  if (err) return <p className="fc-msg err" role="alert">{err}</p>;
  if (!d) return <Skeleton kind="list" rows={5} />;
  return <div style={{display: 'grid', gap: 16}}>
    {d.canAdd ? <form className="fc-form" style={{padding: 16, border: '1px solid var(--color-line)', borderRadius: 16}} onSubmit={async ev => { ev.preventDefault(); setMsg(null); try { await call('/api/followup', {action: 'decision', track: f.scope === 'both' ? 'both' : track, title: f.title, decision: f.decision, reason: f.reason, decidedOn: ms(f.decidedOn)}); setF({title: '', decision: '', reason: '', scope: 'both', decidedOn: ''}); reload(); } catch (x) { setMsg({t: 'err', m: (x as Error).message}); } }}>
      <label>Title<input value={f.title} onChange={ev => setF(p => ({...p, title: ev.target.value}))} required minLength={4} placeholder="For example: Stale after 5 days" /></label>
      <label>Applies to<select value={f.scope} onChange={ev => setF(p => ({...p, scope: ev.target.value}))}><option value="both">Both workspaces</option><option value="track">{track === 'school' ? 'School only' : 'Business only'}</option></select></label>
      <label>Decided on<input type="date" value={f.decidedOn} onChange={ev => setF(p => ({...p, decidedOn: ev.target.value}))} /></label>
      <label className="wide">Decision<textarea value={f.decision} onChange={ev => setF(p => ({...p, decision: ev.target.value}))} required minLength={10} /></label>
      <label className="wide">Reason<textarea value={f.reason} onChange={ev => setF(p => ({...p, reason: ev.target.value}))} placeholder="Why was this decided? (optional)" /></label>
      <div className="wide"><button className="fc-btn primary">Record decision</button> <small className="fc-sub">Decisions cannot be edited. A later decision replaces an earlier one.</small></div><div className="wide"><Msg m={msg} /></div></form>
      : <p className="fc-note">Only administrators record decisions. Everyone with access can read them.</p>}
    <ul className="fc-timeline">{d.decisions.map((x: any) => <li key={x.id}><b>{x.title}</b> <Chip>{x.track === 'both' ? 'Both' : x.track === 'school' ? 'School' : 'Business'}</Chip><br />{x.decision}{x.reason && <><br /><small>Why: {x.reason}</small></>}<small>{x.by ?? 'Unknown'} · {dayOnly(x.decidedOn)}</small></li>)}{!d.decisions.length && <li className="fc-sub">No decisions recorded yet.</li>}</ul>
  </div>;
}

/** Small CSV reader: quotes, commas and line breaks inside quotes. Spreadsheets should be saved as CSV first (File, Save as, CSV). */
function parseCsv(text: string): string[][] {
  const rows: string[][] = []; let row: string[] = [], cell = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += c; }
    else if (c === '"') q = true; else if (c === ',') { row.push(cell); cell = ''; } else if (c === '\n' || c === '\r') { if (c === '\r' && text[i + 1] === '\n') i++; row.push(cell); cell = ''; if (row.some(x => x.trim())) rows.push(row); row = []; } else cell += c;
  }
  row.push(cell); if (row.some(x => x.trim())) rows.push(row);
  return rows;
}
const FIELDS: [string, string, RegExp][] = [['name', 'Name (required)', /name|contact|student|learner|client/i], ['organisation', 'Organisation', /org|company|college|school|firm/i], ['phone', 'Phone', /phone|mobile|whats|contact no|cell/i], ['email', 'Email', /mail/i], ['source', 'Source', /source|channel|via|from/i],
  ['interest', 'Course or service', /course|service|interest|programme|program/i], ['requirement', 'Requirement or notes', /require|note|remark|comment|need/i], ['stage', 'Stage or status', /stage|status/i], ['owner_email', 'Owner email', /owner|assigned|counsel/i], ['next_action', 'Next action', /next action|action/i], ['next_action_due', 'Next action date', /due|next.*date|follow.?up date/i], ['last_contact', 'Last contact date', /last/i]];
function Import({track, canAdmin, onDone}: {track: Track; canAdmin: boolean; onDone: () => void}) {
  const [file, setFile] = useState(''), [grid, setGrid] = useState<string[][]>([]), [map, setMap] = useState<Record<string, string>>({}), [prev, setPrev] = useState<any>(null), [msg, setMsg] = useState<any>(null), [busy, setBusy] = useState(false);
  const head = grid[0] ?? [];
  const rows = useMemo(() => grid.slice(1).map(r => Object.fromEntries(head.map((h, i) => [h, r[i] ?? '']))), [grid, head]);
  if (!canAdmin) return <p className="fc-note">Only administrators import records. Ask an administrator to bring in your old spreadsheet.</p>;
  const onFile = async (f: File | undefined) => {
    if (!f) return; setMsg(null); setPrev(null);
    if (!/\.csv$/i.test(f.name)) { setMsg({t: 'err', m: 'Please save the spreadsheet as CSV first (in Excel or Sheets: File, Save as, CSV) and choose that file.'}); return; }
    const g = parseCsv(await f.text()); setFile(f.name); setGrid(g);
    const m: Record<string, string> = {}; for (const [k, , re] of FIELDS) { const h = g[0]?.find(x => re.test(x) && !Object.values(m).includes(x)); if (h) m[k] = h; } setMap(m);
  };
  const run = async (commit: boolean) => { setBusy(true); setMsg(null); try { const r = await call('/api/followup', {action: 'import', track, filename: file, rows, mapping: map, commit}); setPrev(r); if (commit) { setMsg({t: 'ok', m: `Imported ${r.ready} record${r.ready === 1 ? '' : 's'}. ${r.skipped.length} skipped.`}); onDone(); } } catch (e) { setMsg({t: 'err', m: (e as Error).message}); } finally { setBusy(false); } };
  return <div style={{display: 'grid', gap: 16}}>
    <p className="fc-note">Bring in an existing spreadsheet of <b>{track === 'school' ? 'school admissions' : 'business'}</b> enquiries. Records are marked "Legacy", checked row by row, and anything with a problem is listed instead of being dropped silently. Up to 1,000 rows at a time. Nothing is saved until you press Import.</p>
    <label style={{display: 'grid', gap: 6, fontWeight: 600}}>Choose a CSV file<input type="file" accept=".csv,text/csv" onChange={e => void onFile(e.target.files?.[0])} /></label>
    {grid.length > 1 && <form className="fc-form" onSubmit={e => { e.preventDefault(); void run(false); }}>
      {FIELDS.map(([k, label]) => <label key={k}>{label}<select value={map[k] ?? ''} onChange={e => setMap(p => ({...p, [k]: e.target.value}))}><option value="">Not in my file</option>{head.map(h => <option key={h} value={h}>{h}</option>)}</select></label>)}
      <div className="wide"><button className="fc-btn" disabled={busy || !map.name}>{busy ? 'Checking…' : `Check ${rows.length} rows`}</button></div></form>}
    <Msg m={msg} />
    {prev && <div style={{display: 'grid', gap: 10}}>
      <p><b>{prev.ready}</b> of {prev.total} rows are ready{prev.committed ? ' and were imported' : ''}. <b>{prev.skipped.length}</b> will be skipped.</p>
      {prev.sample.length > 0 && <table className="fc-table"><thead><tr><th>Row</th><th>Name</th><th>Phone</th><th>Source</th><th>Stage</th><th>Owner</th></tr></thead><tbody>{prev.sample.map((s: any) => <tr key={s.row}><td>{s.row}</td><td>{s.name}</td><td>{s.phone || <Unknown />}</td><td>{SOURCE[s.source] ?? s.source}</td><td>{s.stage}</td><td>{s.ownerKnown ? 'Matched' : <Unknown what="Unassigned" />}</td></tr>)}</tbody></table>}
      {prev.skipped.length > 0 && <details open><summary>Rows that will not be imported</summary><ul className="fc-timeline">{prev.skipped.slice(0, 100).map((s: any) => <li key={s.row}>Row {s.row}{s.name ? ` (${s.name})` : ''}: {s.reason}</li>)}</ul></details>}
      {!prev.committed && prev.ready > 0 && <div><button type="button" className="fc-btn primary" disabled={busy} onClick={() => void run(true)}>Import {prev.ready} records</button></div>}
    </div>}
    <WhatsAppStatus />
    {track === 'school' && <section className="fc-note"><b>Website leads.</b> Copy leads from the public enquiry form into this centre (each lead is copied once).<br /><LeadCopy onDone={onDone} /></section>}
  </div>;
}
function LeadCopy({onDone}: {onDone: () => void}) {
  const [m, setM] = useState<any>(null), [b, setB] = useState(false);
  return <><button type="button" className="fc-btn small" disabled={b} onClick={async () => { setB(true); try { const r = await call('/api/followup', {action: 'import-leads'}); setM({t: 'ok', m: r.added ? `Copied ${r.added} lead${r.added === 1 ? '' : 's'}.` : 'Nothing new to copy.'}); onDone(); } catch (e) { setM({t: 'err', m: (e as Error).message}); } finally { setB(false); } }}>Copy website leads</button><Msg m={m} /></>;
}

function WhatsAppStatus() {
  const {d, err} = useFetch<any>('/api/followup?op=wa-status');
  if (err) return null;
  if (!d) return null;
  const ok = d.configured;
  if (!d.enabled) return <section className="fc-note"><b>Automatic WhatsApp capture: switched off.</b> No WhatsApp messages are received or stored. Enquiries are added by hand or by import.</section>;
  return <section className="fc-note"><b>Automatic WhatsApp capture: {ok ? 'on' : 'not set up yet'}.</b> {ok
    ? <>Messages sent to the business number create or update an enquiry here ({[d.school && 'School', d.business && 'Business'].filter(Boolean).join(' and ')}). The enquiry shows "Customer replied on WhatsApp" until someone answers.</>
    : <>It starts when the WhatsApp Business app secret, the verify token and the phone number are configured on the server{!d.secret ? ' (app secret missing)' : ''}{!d.verifyToken ? ' (verify token missing)' : ''}. Callback address to give Meta: <code>{typeof window === 'undefined' ? '' : window.location.origin}{d.webhook}</code></>}</section>;
}
