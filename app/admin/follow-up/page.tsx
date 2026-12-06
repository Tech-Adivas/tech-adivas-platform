'use client';
import {useCallback, useEffect, useMemo, useState} from 'react';
import {Search, ListChecks, Columns3, ChartColumn, CalendarRange, ScrollText, Copy, Upload, SlidersHorizontal, Phone, MessageCircle, Mail, X, Clock, Inbox, Flame, AlertTriangle, Reply} from 'lucide-react';
import {readTable} from '@/lib/spreadsheet';
import {Chip, PageHeader} from '@/app/ds';
import {Skeleton} from '@tech-adivas-tass/platform-kit/ui/skeleton';
import './follow-up.css';

/* Enquiry Follow-up Control Centre: School admissions and Tech Adivas business opportunities in one place, so no enquiry goes quiet. No fee is shown here. */
type Track = 'school' | 'business';
type Flags = {overdue: boolean; today: boolean; week: boolean; noNext: boolean; stale: boolean; unassigned: boolean; neverContacted: boolean; reply: boolean; slaLate: boolean};
type Enq = {id: string; track: Track; name: string; organisation: string; phone: string; email: string; source: string; sourceDetail: string; interest: string; requirement: string; stage: string; ownerId: string | null; ownerName: string | null; coOwnerIds: string[];
  handoffNote: string; nextAction: string; nextActionDue: number | null; lastContactAt: number | null; demoAt: number | null; demoMode: string; demoStatus: string; qualified: boolean; qualifiedReasons: string[]; outcome: string; outcomeReason: string; legacy: boolean; created: number; updated: number; flags: Flags; priority: 'hot' | 'warm' | 'normal'; tags: string[]; custom: Record<string, string>; guardianName: string; city: string; noContact: boolean; consentAt: number | null; leadId: string | null};
type StageDef = {id: string; label: string; kind: 'open' | 'won' | 'lost' | 'hold'};
type Staff = {id: string; name: string; role: string};

async function call(url: string, body?: unknown) {
  const r = await fetch(url, body ? {method: 'POST', headers: {'Content-Type': 'application/json', 'x-show-reason': '1'}, body: JSON.stringify(body)} : {cache: 'no-store'});
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error || 'Something went wrong. Please try again.');
  return j;
}
const PRIMARY = ['sla', 'reply', 'today', 'no_next', 'all'];
const PRIORITY: Record<string, string> = {hot: 'Hot', warm: 'Warm', normal: 'Normal'};
const SOURCE: Record<string, string> = {whatsapp: 'WhatsApp', call: 'Phone call', website: 'Website', walk_in: 'Walk-in', referral: 'Referral', event: 'Event', social: 'Social media', legacy: 'Legacy record', other: 'Other'};
const KIND: Record<string, string> = {call: 'Call', whatsapp: 'WhatsApp', email: 'Email', visit: 'Visit', demo: 'Demo', meeting: 'Meeting', other: 'Other'};
const LOST: Record<string, string> = {timing: 'Timing not right', chose_other: 'Chose another provider', no_response: 'No response', not_eligible: 'Not eligible', out_of_scope: 'Outside what we offer', budget_not_available: 'Budget not available', other: 'Other (say why)'};
const QUAL: Record<string, string> = {clear_need: 'Clear need', right_timing: 'Right timing', decision_maker_reached: 'Decision-maker reached', eligible: 'Eligible', budget_discussed: 'Budget discussed', demo_attended: 'Demo or visit attended'};
const DEMO: Record<string, string> = {'': 'Not booked', booked: 'Booked', attended: 'Attended', no_show: 'No-show', cancelled: 'Cancelled'};
const VIEWS: [string, string, boolean?][] = [['sla', 'Reply overdue', true], ['reply', 'Needs reply', true], ['today', 'Today and overdue', true], ['overdue', 'Overdue', true], ['week', 'Due this week'], ['no_next', 'No next step', true], ['stale', 'Stale'], ['unassigned', 'Unassigned'], ['handoff', 'Handoffs'], ['demos', 'Bookings'], ['qualified', 'Qualified'], ['all', 'All open'], ['closed', 'Closed']];
const when = (ms: number | null) => (ms === null ? '' : new Date(ms).toLocaleString('en-IN', {timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit'}));
const dayOnly = (ms: number) => new Date(ms).toLocaleDateString('en-IN', {timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short', year: 'numeric'});
const local = (ms: number) => { const d = new Date(ms), p = (n: number) => String(n).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`; };
const inHours = (h: number) => local(Date.now() + h * 3_600_000);
const ms = (v: string) => (v ? new Date(v).getTime() : null);   // the browser's own time zone, then sent as a number
const initials = (n: string) => (n.trim().split(/\s+/).slice(0, 2).map(w => w[0] ?? '').join('') || '?').toUpperCase();
const hue = (n: string) => { let h = 0; for (const c of n) h = (h * 31 + c.charCodeAt(0)) % 360; return h; };
function Avatar({name, size = ''}: {name: string; size?: '' | 'sm' | 'lg'}) { return <span className={'fc-avatar ' + size} style={{['--h' as any]: hue(name)}} aria-hidden="true">{initials(name)}</span>; }
/** "overdue by 2 h", "in 3 h", "tomorrow" in plain words, next to the exact time. */
function rel(t: number | null): string {
  if (t === null) return '';
  const d = t - Date.now(), a = Math.abs(d), m = Math.round(a / 60000), h = Math.round(a / 3_600_000), days = Math.round(a / 86_400_000);
  const span = m < 60 ? `${Math.max(m, 1)} min` : h < 36 ? `${h} h` : `${days} day${days === 1 ? '' : 's'}`;
  return d < 0 ? `overdue by ${span}` : `in ${span}`;
}
const Unknown = ({what = 'Not known yet'}: {what?: string}) => <span className="fc-unk">{what}</span>;
const ago = (t: number | null) => { if (t === null) return 'never'; const d = Math.floor((Date.now() - t) / 86_400_000); return d <= 0 ? 'today' : d === 1 ? 'yesterday' : `${d} days ago`; };

const TAB_ICON = { work: ListChecks, pipeline: Columns3, dashboard: ChartColumn, review: CalendarRange, decisions: ScrollText, duplicates: Copy, import: Upload, settings: SlidersHorizontal } as const;
function Msg({m}: {m: {t: 'ok' | 'err'; m: string} | null}) { return m ? <p className={'fc-msg ' + m.t} role={m.t === 'err' ? 'alert' : 'status'}>{m.m}</p> : null; }

export default function FollowUpCentre() {
  const [track, setTrack] = useState<Track>('school'), [tab, setTab] = useState<'work' | 'pipeline' | 'dashboard' | 'review' | 'decisions' | 'duplicates' | 'import' | 'settings'>('work'), [view, setView] = useState('reply');
  const [q, setQ] = useState(''), [owner, setOwner] = useState(''), [tag, setTag] = useState(''), [pri, setPri] = useState(''), [data, setData] = useState<any>(null), [err, setErr] = useState(''), [open, setOpen] = useState<string | null>(null), [adding, setAdding] = useState(false), [staff, setStaff] = useState<Staff[]>([]), [sel, setSel] = useState<Set<string>>(new Set());
  const load = useCallback(async () => {
    try { setErr(''); setData(await call(`/api/followup?op=list&track=${track}&view=${tab === 'pipeline' ? 'all' : view}&q=${encodeURIComponent(q)}&owner=${encodeURIComponent(owner)}&tag=${encodeURIComponent(tag)}&priority=${pri}`)); setSel(new Set()); } catch (e) { setErr((e as Error).message); }
  }, [track, view, tab, q, owner, tag, pri]);
  useEffect(() => { const t = setTimeout(() => void load(), q ? 250 : 0); return () => clearTimeout(t); }, [load, q]);
  useEffect(() => { call('/api/followup?op=staff').then(j => setStaff(j.staff)).catch(() => {}); }, []);
  const counts = data?.counts ?? {};
  const switchTrack = (t: Track) => { setTrack(t); setView('reply'); setOwner(''); setTag(''); setPri(''); setData(null); };
  const applyView = (f: Record<string, string>) => { if (f.track === 'school' || f.track === 'business') setTrack(f.track); setView(f.view || 'today'); setQ(f.q || ''); setOwner(f.owner || ''); setTag(f.tag || ''); setPri(f.priority || ''); setTab('work'); };
  const toggle = (id: string) => setSel(p => { const n = new Set(p); n.has(id) ? n.delete(id) : n.add(id); return n; });
  return (
    <div className="fc">
      <div className="fc-top">
        <p className="fc-sub" style={{margin: 0}}><b style={{color: 'var(--color-ink)'}}>Enquiry CRM and Follow-up Control Centre</b> · Tech Adivas and Adivas School · private, staff only</p>
        <div className="fc-seg" role="group" aria-label="Workspace">
          <button type="button" aria-pressed={track === 'school'} onClick={() => switchTrack('school')}>School admissions</button>
          <button type="button" aria-pressed={track === 'business'} onClick={() => switchTrack('business')}>Business opportunities</button>
        </div>
      </div>
      {data?.movedTo && <section className="fc-moved" role="status"><div><b>The Follow-up centre has moved to the CRM.</b><span>This copy is read-only and kept for 30 days as a fallback. New enquiries, follow-ups, notes and reminders are handled in the CRM.</span></div><a className="fc-btn primary" href={data.movedTo} target="_blank" rel="noopener noreferrer">Open the CRM</a></section>}
      <PageHeader eyebrow={track === 'school' ? 'Adivas School' : 'Tech Adivas'} title={track === 'school' ? 'Admissions follow-ups' : 'Business opportunity follow-ups'}
        subtitle={track === 'school' ? 'Every learner or parent enquiry, from the website form, WhatsApp-typed notes or a spreadsheet, has an owner, a next action and a date.' : 'Every client enquiry has an owner, a next action and a date, from first message to a won or lost outcome.'}
        actions={data?.canWrite ? <button type="button" className="fc-btn primary" onClick={() => setAdding(a => !a)} aria-expanded={adding}>{adding ? 'Close' : '+ New enquiry'}</button> : undefined} />
      {adding && data?.canWrite && <QuickAdd track={track} staff={staff} canAssign={data.canAdmin} onDone={() => { setAdding(false); void load(); }} />}
      {data && (tab === 'work' || tab === 'pipeline') && <section className="fc-strip" aria-label="What needs attention">
        {([['sla', 'Reply overdue', Flame, true], ['reply', 'Customer replied', Reply, true], ['today', 'Due today or overdue', Clock, false], ['no_next', 'No next step', AlertTriangle, true], ['all', 'Open enquiries', Inbox, false]] as const).map(([k, l, Ic, hot]) => <button key={k} type="button" className={'fc-stat' + (hot && counts[k] > 0 ? ' hot' : '')} aria-pressed={tab === 'work' && view === k} onClick={() => { setTab('work'); setView(k); }}><i aria-hidden="true"><Ic size={20} /></i><b>{counts[k] ?? 0}</b><span>{l}</span></button>)}
      </section>}
      <div className="fc-tabs" role="tablist" aria-label="Sections">
        {([['work', 'Follow-ups'], ['pipeline', 'Pipeline'], ['dashboard', 'Dashboard'], ['review', 'Weekly review'], ['decisions', 'Decision log'], ['duplicates', 'Duplicates'], ['import', 'Import'], ['settings', 'Fields']] as const).map(([k, l]) => { const Ic = TAB_ICON[k]; return <button key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)}><Ic size={16} aria-hidden="true" />{l}</button>; })}
      </div>
      {err && <p className="fc-msg err" role="alert">{err}</p>}
      {(tab === 'work' || tab === 'pipeline') && <>
        {tab === 'work' && <div className="fc-views" role="group" aria-label="Views">
          {VIEWS.filter(([k]) => PRIMARY.includes(k)).map(([k, l, hot]) => <button key={k} type="button" aria-pressed={view === k} className={hot && counts[k] > 0 ? 'is-hot' : ''} onClick={() => setView(k)}>{l}<b>{counts[k] ?? 0}</b></button>)}
          <details className="fc-more"><summary>{PRIMARY.includes(view) ? 'More views' : VIEWS.find(([k]) => k === view)?.[1]}<SlidersHorizontal size={14} aria-hidden="true" /></summary><div>{VIEWS.filter(([k]) => !PRIMARY.includes(k)).map(([k, l]) => <button key={k} type="button" aria-pressed={view === k} onClick={e => { setView(k); (e.currentTarget.closest('details') as HTMLDetailsElement).open = false; }}>{l}<b>{counts[k] ?? 0}</b></button>)}</div></details>
        </div>}
        <div className="fc-bar">
          <label className="sf" style={{flex: '1 1 260px'}}><Search size={16} aria-hidden="true" /><span className="sr-only">Search enquiries</span><input type="search" placeholder="Search name, phone, organisation, tag or requirement" value={q} onChange={e => setQ(e.target.value)} /></label>
          <label className="sr-only" htmlFor="fc-o">Owner</label>
          <select id="fc-o" value={owner} onChange={e => setOwner(e.target.value)} style={{width: 'auto'}}><option value="">All owners</option><option value="none">Unassigned</option>{staff.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}</select>
          <label className="sr-only" htmlFor="fc-p">Priority</label>
          <select id="fc-p" value={pri} onChange={e => setPri(e.target.value)} style={{width: 'auto'}}><option value="">Any priority</option>{Object.entries(PRIORITY).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
          {(data?.allTags?.length > 0 || tag) && <><label className="sr-only" htmlFor="fc-t">Tag</label><select id="fc-t" value={tag} onChange={e => setTag(e.target.value)} style={{width: 'auto'}}><option value="">Any tag</option>{(data?.allTags ?? []).map((t: string) => <option key={t} value={t}>{t}</option>)}</select></>}
        </div>
        <SavedViews current={{track, view, q, owner, tag, priority: pri}} onApply={applyView} />
        {sel.size > 0 && data && <BulkBar ids={[...sel]} staff={staff} canAdmin={data.canAdmin} canWrite={data.canWrite} stages={data.stages} onDone={() => void load()} onClear={() => setSel(new Set())} />}
        {!data ? <Skeleton kind="list" rows={5} /> : tab === 'work' ? <List data={data} onOpen={setOpen} track={track} sel={sel} toggle={toggle} setAll={ids => setSel(new Set(ids))} /> : <Board data={data} onOpen={setOpen} />}
      </>}
      {tab === 'dashboard' && <Dashboard track={track} />}
      {tab === 'review' && <Review track={track} onOpen={setOpen} />}
      {tab === 'decisions' && <Decisions track={track} />}
      {tab === 'duplicates' && <Duplicates track={track} />}
      {tab === 'import' && <Import track={track} staff={staff} canAdmin={!!data?.canAdmin} onDone={() => void load()} />}
      {tab === 'settings' && <Fields canAdmin={!!data?.canAdmin} />}
      {open && <Drawer id={open} staff={staff} me={data?.me} canWrite={!!data?.canWrite} canAdmin={!!data?.canAdmin} onClose={() => { setOpen(null); void load(); }} />}
    </div>
  );
}

function QuickAdd({track, staff, canAssign, onDone}: {track: Track; staff: Staff[]; canAssign: boolean; onDone: () => void}) {
  const [f, setF] = useState({name: '', organisation: '', phone: '', email: '', source: 'whatsapp', interest: '', requirement: '', ownerId: '', nextAction: '', nextActionDue: '', priority: 'normal', tags: '', guardianName: '', city: ''}), [custom, setCustom] = useState<Record<string, string>>({}), [fields, setFields] = useState<any[]>([]);
  const [msg, setMsg] = useState<any>(null), [busy, setBusy] = useState(false), [dup, setDup] = useState(false);
  useEffect(() => { call('/api/followup?op=fields').then(j => setFields(j.fields.filter((x: any) => x.track === 'both' || x.track === track))).catch(() => {}); }, [track]);
  const set = (k: string) => (e: any) => setF(p => ({...p, [k]: e.target.value}));
  const submit = async (e: React.FormEvent, allowDuplicate = false) => {
    e.preventDefault(); setBusy(true); setMsg(null);
    try { await call('/api/followup', {action: 'create', track, ...f, tags: f.tags, custom, nextActionDue: ms(f.nextActionDue), allowDuplicate}); onDone(); } catch (x) { const m = (x as Error).message; setMsg({t: 'err', m}); setDup(/already uses/.test(m)); } finally { setBusy(false); }
  };
  return (
    <form className="fc-form" onSubmit={submit} style={{padding: 16, border: '1px solid var(--color-line)', borderRadius: 16}}>
      <label>Name<input value={f.name} onChange={set('name')} required minLength={2} placeholder={track === 'school' ? 'Learner or parent' : 'Contact person'} /></label>
      {track === 'business' && <label>Organisation<input value={f.organisation} onChange={set('organisation')} placeholder="Not known yet" /></label>}
      <label>Phone<input value={f.phone} onChange={set('phone')} inputMode="tel" placeholder="Not known yet" /></label>
      <label>Email<input type="email" value={f.email} onChange={set('email')} placeholder="Not known yet" /></label>
      <label>Source<select value={f.source} onChange={set('source')}>{Object.entries(SOURCE).filter(([k]) => k !== 'legacy').map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
      <label>{track === 'school' ? 'Course of interest' : 'Service of interest'}<input value={f.interest} onChange={set('interest')} placeholder="Not known yet" /></label>
      {track === 'school' && <><label>Parent or guardian<input value={f.guardianName} onChange={set('guardianName')} placeholder="Not known yet" /></label><label>City<input value={f.city} onChange={set('city')} placeholder="Not known yet" /></label></>}
      <label>Priority<select value={f.priority} onChange={set('priority')}>{Object.entries(PRIORITY).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
      <label>Tags<input value={f.tags} onChange={set('tags')} placeholder="Comma separated, optional" /></label>
      {canAssign && <label>Owner<select value={f.ownerId} onChange={set('ownerId')}><option value="">Me</option>{staff.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}</select></label>}
      <label>First action<input value={f.nextAction} onChange={set('nextAction')} placeholder="Make first contact" /></label>
      <label>Due<input type="datetime-local" value={f.nextActionDue} onChange={set('nextActionDue')} placeholder={inHours(4)} /></label>
      {fields.map(fd => <FieldInput key={fd.key} fd={fd} value={custom[fd.key] ?? ''} onChange={v => setCustom(p => ({...p, [fd.key]: v}))} />)}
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
function FieldInput({fd, value, onChange, disabled}: {fd: any; value: string; onChange: (v: string) => void; disabled?: boolean}) {
  return <label>{fd.label}{fd.required ? ' *' : ''}{fd.kind === 'choice'
    ? <select value={value} onChange={e => onChange(e.target.value)} disabled={disabled}><option value="">Not known yet</option>{fd.options.map((o: string) => <option key={o} value={o}>{o}</option>)}</select>
    : <input type={fd.kind === 'number' ? 'number' : fd.kind === 'date' ? 'date' : 'text'} value={value} onChange={e => onChange(e.target.value)} disabled={disabled} placeholder="Not known yet" />}</label>;
}

function FlagChips({e}: {e: Enq}) {
  return <div className="fc-tags">
    {e.priority !== 'normal' && <Chip tone={e.priority === 'hot' ? 'danger' : 'warn'}>{PRIORITY[e.priority]}</Chip>}
    {e.flags.reply && <Chip tone="info">Customer replied</Chip>}{e.flags.slaLate && <Chip tone="danger">Reply overdue</Chip>}{e.flags.overdue && <Chip tone="danger">Overdue</Chip>}{e.flags.noNext && !e.outcome && <Chip tone="warn">No next step</Chip>}{e.flags.stale && !e.flags.overdue && <Chip tone="warn">Stale</Chip>}
    {e.flags.unassigned && <Chip tone="warn">Unassigned</Chip>}{e.qualified && <Chip tone="ok">Qualified</Chip>}{e.demoStatus === 'booked' && <Chip tone="info">Booked {e.demoAt ? when(e.demoAt) : ''}</Chip>}{e.legacy && <Chip>Legacy</Chip>}{e.noContact && <Chip tone="danger">Do not contact</Chip>}
    {e.tags.map(t => <Chip key={t}>{t}</Chip>)}
  </div>;
}

function List({data, onOpen, track, sel, toggle, setAll}: {data: any; onOpen: (id: string) => void; track: Track; sel: Set<string>; toggle: (id: string) => void; setAll: (ids: string[]) => void}) {
  const stage = (id: string) => data.stages.find((s: StageDef) => s.id === id)?.label ?? id;
  if (!data.enquiries.length) return <div className="fc-empty"><Inbox size={30} aria-hidden="true" /><b>Nothing here</b><span>{data.view === 'sla' ? 'Every new enquiry has had a first reply in time.' : data.view === 'reply' ? 'No customer is waiting for a reply.' : data.view === 'today' ? 'No follow-ups are due today or overdue.' : data.view === 'no_next' ? 'Every open enquiry has a next step.' : 'No enquiries match these filters.'}</span></div>;
  const ids: string[] = data.enquiries.map((e: Enq) => e.id);
  return <div className="fc-list">
    {data.canWrite && <label className="fc-selall"><input type="checkbox" checked={ids.length > 0 && ids.every(i => sel.has(i))} onChange={ev => setAll(ev.target.checked ? ids.slice(0, 100) : [])} />Select all shown{ids.length > 100 ? ' (first 100)' : ''}</label>}
    {data.enquiries.map((e: Enq) => (
    <div key={e.id} className="fc-rowwrap">
      {data.canWrite && <label className="fc-check"><input type="checkbox" checked={sel.has(e.id)} onChange={() => toggle(e.id)} /><span className="sr-only">Select {e.name}</span></label>}
      <button type="button" className={'fc-row' + (e.flags.overdue || e.flags.slaLate ? ' is-late' : e.flags.today ? ' is-today' : '')} onClick={() => onOpen(e.id)}>
        <Avatar name={e.name} />
        <div><h3>{e.name}{e.organisation && <small> · {e.organisation}</small>}</h3>
          <div className="fc-meta"><span>{e.interest || <Unknown what="Interest not known" />}</span><span>{SOURCE[e.source] ?? e.source}</span><span>{e.phone || <Unknown what="No phone yet" />}</span></div><FlagChips e={e} /></div>
        <div className="fc-next"><span className={'fc-due' + (e.flags.overdue ? ' late' : '')}>{e.nextActionDue ? <>{when(e.nextActionDue)} <small className={e.flags.overdue ? 'fc-due late' : ''}>· {rel(e.nextActionDue)}</small></> : <Unknown what="No date set" />}</span><span>{e.nextAction || <Unknown what="No next action" />}</span><small>Last contact {ago(e.lastContactAt)}</small></div>
        <div className="fc-end"><Chip tone={e.outcome === 'won' ? 'ok' : e.outcome === 'lost' ? 'danger' : 'brand'}>{stage(e.stage)}</Chip>{e.ownerName ? <span className="fc-who"><Avatar name={e.ownerName} size="sm" />{e.ownerName}{e.coOwnerIds.length ? ` +${e.coOwnerIds.length}` : ''}</span> : <span className="fc-who"><Unknown what="No owner" /></span>}</div>
      </button>
    </div>))}{data.truncated && <p className="fc-sub">Showing the first 500. Narrow the search to see the rest.</p>}</div>;
}

function Board({data, onOpen}: {data: any; onOpen: (id: string) => void}) {
  const open: Enq[] = data.enquiries;
  return <div className="fc-board">{(data.stages as StageDef[]).filter(s => s.kind === 'open').map(s => {
    const items = open.filter(e => e.stage === s.id);
    return <div className="fc-col" key={s.id}><h3>{s.label}<span>{items.length}</span></h3>
      {items.map(e => <button key={e.id} type="button" className={'fc-card' + (e.flags.overdue ? ' is-late' : '')} onClick={() => onOpen(e.id)}>
        <span className="fc-who"><Avatar name={e.name} size="sm" /><b>{e.name}</b></span>
        <small className="fc-sub">{e.organisation || e.interest || 'Requirement not known yet'}</small>
        <small className={'fc-due' + (e.flags.overdue ? ' late' : '')}><Clock size={13} aria-hidden="true" />{e.nextActionDue ? rel(e.nextActionDue) : 'No next step'}</small>
        {e.priority !== 'normal' && <span><Chip tone={e.priority === 'hot' ? 'danger' : 'warn'}>{PRIORITY[e.priority]}</Chip></span>}</button>)}
      {!items.length && <small className="fc-sub" style={{padding: 8}}>Nothing at this stage</small>}</div>;
  })}</div>;
}

function Drawer({id, staff, me, canWrite, canAdmin, onClose}: {id: string; staff: Staff[]; me: string; canWrite: boolean; canAdmin: boolean; onClose: () => void}) {
  const [d, setD] = useState<any>(null), [msg, setMsg] = useState<any>(null), [busy, setBusy] = useState(false);
  const reload = useCallback(() => call('/api/followup?op=one&id=' + encodeURIComponent(id)).then(setD).catch(e => setMsg({t: 'err', m: e.message})), [id]);
  useEffect(() => { void reload(); }, [reload]);
  useEffect(() => { const h = (e: KeyboardEvent) => e.key === 'Escape' && onClose(); window.addEventListener('keydown', h); return () => window.removeEventListener('keydown', h); }, [onClose]);
  const act = async (body: any, ok = 'Saved.') => { setBusy(true); setMsg(null); try { await call('/api/followup', body); setMsg({t: 'ok', m: ok}); await reload(); return true; } catch (e) { setMsg({t: 'err', m: (e as Error).message}); return false; } finally { setBusy(false); } };
  if (!d) return <div className="fc-over" onClick={onClose}><div className="fc-drawer" onClick={e => e.stopPropagation()} style={{padding: 22}}>{msg ? <Msg m={msg} /> : <Skeleton kind="list" rows={5} />}</div></div>;
  const e: Enq = d.enquiry, mayEdit = canWrite && (!e.outcome || canAdmin), isOwner = e.ownerId === me, stages: StageDef[] = d.stages, cur = stages.find(x => x.id === e.stage);
  const digits = e.phone.replace(/\D/g, ''), wa = digits.length === 10 ? '91' + digits : digits, blocked = e.noContact;
  return (
    <div className="fc-over" onClick={onClose}>
      <aside className="fc-drawer" role="dialog" aria-modal="true" aria-label={'Enquiry: ' + e.name} onClick={ev => ev.stopPropagation()}>
        <header className="fc-dhead">
          <div className="fc-dtop"><Avatar name={e.name} size="lg" />
            <div style={{minWidth: 0}}><h2>{e.name}</h2><p>{[e.organisation || (e.track === 'business' ? 'Organisation not known yet' : ''), SOURCE[e.source] ?? e.source, e.legacy ? 'legacy record' : ''].filter(Boolean).join(' · ')}</p></div>
            <button type="button" className="fc-iconbtn fc-x" onClick={onClose} aria-label="Close"><X size={16} aria-hidden="true" />Close</button></div>
          <div style={{display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center'}}><Chip tone={e.outcome === 'won' ? 'ok' : e.outcome === 'lost' ? 'danger' : 'brand'}>{cur?.label ?? e.stage}</Chip><FlagChips e={e} /></div>
          <div className="fc-actions" aria-label="Contact">
            <a className="fc-iconbtn" href={e.phone && !blocked ? 'tel:+91' + digits.slice(-10) : undefined} aria-disabled={!e.phone || blocked}><Phone size={16} aria-hidden="true" />Call</a>
            <a className="fc-iconbtn" href={e.phone && !blocked ? 'https://wa.me/' + wa : undefined} target="_blank" rel="noopener noreferrer" aria-disabled={!e.phone || blocked}><MessageCircle size={16} aria-hidden="true" />WhatsApp</a>
            <a className="fc-iconbtn" href={e.email && !blocked ? 'mailto:' + e.email : undefined} aria-disabled={!e.email || blocked}><Mail size={16} aria-hidden="true" />Email</a>
          </div>
          <Msg m={msg} />
        </header>
        <dl className="fc-facts">
          <div><dt>Phone</dt><dd>{e.phone || <Unknown />}</dd></div><div><dt>Email</dt><dd>{e.email || <Unknown />}</dd></div>
          <div><dt>Owner</dt><dd>{e.ownerName ?? <Unknown what="Unassigned" />}</dd></div>
          <div><dt>Next action</dt><dd>{e.nextActionDue ? <>{e.nextAction || 'Follow up'}<br /><small className={e.flags.overdue ? 'fc-due late' : 'fc-sub'}>{when(e.nextActionDue)} · {rel(e.nextActionDue)}</small></> : <Unknown what="None set" />}</dd></div>
          <div><dt>Last contact</dt><dd>{ago(e.lastContactAt)}</dd></div><div><dt>{e.track === 'school' ? 'Course' : 'Service'}</dt><dd>{e.interest || <Unknown />}</dd></div>
        </dl>
        <div className="fc-dbody">
          <Stage e={e} stages={stages} disabled={!canWrite || busy} canAdmin={canAdmin} onMove={b => act({action: 'stage', id: e.id, ...b}, 'Stage updated.')} />
          <Steps e={e} followups={d.followups} staff={staff} disabled={!canWrite || !!e.outcome || busy} onAct={act} />
          {e.track === 'school' && d.leadCourse && canWrite && !e.outcome && !d.applications.some((a: any) => ['submitted', 'approved'].includes(a.status)) && <StartApplication e={e} course={d.leadCourse} disabled={busy} onStarted={async () => { await act({action: 'stage', id: e.id, stage: 'applied', nextAction: 'Wait for the application decision', nextActionDue: Date.now() + 3 * 86_400_000}, 'Application created. It now waits for an administrator on the Applications page.'); }} />}
          {d.applications.length > 0 && <details className="fc-sec" open><summary>Admission applications</summary><ul className="fc-timeline plain">{d.applications.map((a: any) => <li key={a.id}><b>{a.title}</b>: {a.status}<small>{dayOnly(a.created)}. Decided on the <a href="/admin/admissions">Applications</a> page.</small></li>)}</ul></details>}
          <Notes notes={d.timeline} disabled={!canWrite || busy} onAdd={(note, contacted) => act({action: 'note', id: e.id, note, contacted}, 'Note added.')} />
          <Details e={e} disabled={!mayEdit || busy} onSave={p => act({action: 'update', id: e.id, patch: p})} />
          {d.fields.length > 0 && <CustomFields e={e} fields={d.fields} disabled={!mayEdit || busy} onSave={p => act({action: 'update', id: e.id, patch: {custom: p}})} />}
          <Booking e={e} track={e.track} disabled={!mayEdit || busy} onSave={p => act({action: 'update', id: e.id, patch: p})} />
          <Ownership e={e} staff={staff} canHand={canWrite && (isOwner || canAdmin)} onAct={act} />
        </div>
      </aside>
    </div>
  );
}

function Details({e, disabled, onSave}: {e: Enq; disabled: boolean; onSave: (p: any) => Promise<boolean>}) {
  const [f, setF] = useState({name: e.name, organisation: e.organisation, phone: e.phone, email: e.email, source: e.source, interest: e.interest, requirement: e.requirement, priority: e.priority, tags: e.tags.join(', '), guardianName: e.guardianName, city: e.city, noContact: e.noContact});
  const set = (k: string) => (ev: any) => setF(p => ({...p, [k]: ev.target.value}));
  return <details className="fc-sec"><summary>{e.track === 'school' ? 'Learner and requirement' : 'Client and requirement'}</summary>
    <form className="fc-form" onSubmit={ev => { ev.preventDefault(); void onSave({...f, tags: f.tags.split(',')}); }}>
      <label>Name<input value={f.name} onChange={set('name')} disabled={disabled} /></label>
      {e.track === 'business' && <label>Organisation<input value={f.organisation} onChange={set('organisation')} disabled={disabled} placeholder="Not known yet" /></label>}
      <label>Phone<input value={f.phone} onChange={set('phone')} disabled={disabled} placeholder="Not known yet" /></label>
      <label>Email<input value={f.email} onChange={set('email')} disabled={disabled} placeholder="Not known yet" /></label>
      <label>Source<select value={f.source} onChange={set('source')} disabled={disabled}>{Object.entries(SOURCE).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
      <label>{e.track === 'school' ? 'Course of interest' : 'Service of interest'}<input value={f.interest} onChange={set('interest')} disabled={disabled} placeholder="Not known yet" /></label>
      {e.track === 'school' && <><label>Parent or guardian<input value={f.guardianName} onChange={set('guardianName')} disabled={disabled} placeholder="Not known yet" /></label><label>City<input value={f.city} onChange={set('city')} disabled={disabled} placeholder="Not known yet" /></label></>}
      <label>Priority<select value={f.priority} onChange={set('priority')} disabled={disabled}>{Object.entries(PRIORITY).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
      <label>Tags<input value={f.tags} onChange={set('tags')} disabled={disabled} placeholder="Comma separated" /></label>
      <label className="wide">Requirement<textarea value={f.requirement} onChange={set('requirement')} disabled={disabled} placeholder="Not known yet. Add what they need and by when." /></label>
      <label className="wide" style={{display: 'flex', gap: 8, alignItems: 'center'}}><input type="checkbox" style={{width: 18, minHeight: 18}} checked={f.noContact} onChange={ev => setF(p => ({...p, noContact: ev.target.checked}))} disabled={disabled} />Do not contact this person (they asked not to be called or messaged){e.consentAt ? <small className="fc-sub"> · consent recorded {dayOnly(e.consentAt)}</small> : <small className="fc-sub"> · consent not recorded</small>}</label>
      {!disabled && <div className="wide"><button className="fc-btn">Save details</button></div>}
    </form></details>;
}
function CustomFields({e, fields, disabled, onSave}: {e: Enq; fields: any[]; disabled: boolean; onSave: (p: Record<string, string>) => Promise<boolean>}) {
  const [v, setV] = useState<Record<string, string>>(() => Object.fromEntries(fields.map(f => [f.key, e.custom[f.key] ?? ''])));
  return <details className="fc-sec"><summary>More details</summary><form className="fc-form" onSubmit={ev => { ev.preventDefault(); void onSave(v); }}>
    {fields.map(f => <FieldInput key={f.key} fd={f} value={v[f.key] ?? ''} onChange={x => setV(p => ({...p, [f.key]: x}))} disabled={disabled} />)}
    {!disabled && <div className="wide"><button className="fc-btn">Save</button></div>}</form></details>;
}

function Stage({e, stages, disabled, canAdmin, onMove}: {e: Enq; stages: StageDef[]; disabled: boolean; canAdmin: boolean; onMove: (b: any) => Promise<boolean>}) {
  const [to, setTo] = useState(e.stage), [reason, setReason] = useState(''), [detail, setDetail] = useState(''), [na, setNa] = useState(''), [due, setDue] = useState(e.nextActionDue ? local(e.nextActionDue) : inHours(24));
  const def = stages.find(s => s.id === to), cur = stages.find(s => s.id === e.stage), reopening = cur && cur.kind !== 'open' && def?.kind === 'open';
  return <details className="fc-sec" open><summary>Stage</summary>
    <form className="fc-form" onSubmit={ev => { ev.preventDefault(); void onMove({stage: to, reason: def?.kind === 'lost' || reopening ? (def?.kind === 'lost' ? reason : detail) : undefined, detail: def?.kind === 'lost' || def?.kind === 'hold' ? detail : undefined, nextAction: na, nextActionDue: def?.kind === 'open' ? ms(due) : undefined}); }}>
      <label>Move to<select value={to} onChange={ev => setTo(ev.target.value)} disabled={disabled}>{stages.map(s => <option key={s.id} value={s.id} disabled={s.kind === 'won' && !canAdmin}>{s.label}{s.kind === 'won' && !canAdmin ? ' (administrator)' : ''}</option>)}</select></label>
      {def?.kind === 'lost' && <label>Why was it lost?<select value={reason} onChange={ev => setReason(ev.target.value)} required><option value="">Choose a reason</option>{Object.entries(LOST).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>}
      {(def?.kind === 'lost' || def?.kind === 'hold' || reopening) && <label className="wide">{def?.kind === 'hold' ? 'Why on hold, and when to look again' : reopening ? 'Reason for re-opening' : 'Detail (needed for Other)'}<input value={detail} onChange={ev => setDetail(ev.target.value)} /></label>}
      {def?.kind === 'open' && <><label>Next action<input value={na} onChange={ev => setNa(ev.target.value)} placeholder={e.nextAction || 'What happens next'} /></label><label>Due<input type="datetime-local" value={due} onChange={ev => setDue(ev.target.value)} /></label></>}
      {!disabled && to !== e.stage && <div className="wide"><button className="fc-btn primary">Update stage</button></div>}
    </form></details>;
}
function Steps({e, followups, staff, disabled, onAct}: {e: Enq; followups: any[]; staff: Staff[]; disabled: boolean; onAct: (b: any, ok?: string) => Promise<boolean>}) {
  const [add, setAdd] = useState({kind: 'call', due: inHours(24), note: '', assigneeId: ''}), [doneId, setDoneId] = useState<string | null>(null), [result, setResult] = useState(''), [next, setNext] = useState({due: '', note: '', kind: 'call'});
  const now = Date.now();
  return <details className="fc-sec" open><summary>Next steps and scheduled follow-ups</summary>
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
  </details>;
}
function Booking({e, track, disabled, onSave}: {e: Enq; track: Track; disabled: boolean; onSave: (p: any) => Promise<boolean>}) {
  const [status, setStatus] = useState(e.demoStatus), [at, setAt] = useState(e.demoAt ? local(e.demoAt) : ''), [mode, setMode] = useState(e.demoMode), [qual, setQual] = useState(e.qualified), [reasons, setReasons] = useState<string[]>(e.qualifiedReasons);
  const word = track === 'school' ? 'Demo or visit' : 'Discovery call or demo';
  return <details className="fc-sec"><summary>Booking and qualification</summary>
    <form className="fc-form" onSubmit={ev => { ev.preventDefault(); void onSave({demoStatus: status, demoAt: ms(at), demoMode: mode, qualified: qual, qualifiedReasons: reasons}); }}>
      <label>{word}<select value={status} onChange={ev => setStatus(ev.target.value)} disabled={disabled}>{Object.entries(DEMO).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
      <label>Date and time<input type="datetime-local" value={at} onChange={ev => setAt(ev.target.value)} disabled={disabled} /></label>
      <label>Mode<input value={mode} onChange={ev => setMode(ev.target.value)} disabled={disabled} placeholder="Online, centre visit, client site…" /></label>
      <label style={{gridTemplateColumns: 'auto 1fr', alignItems: 'center'}}><input type="checkbox" checked={qual} onChange={ev => setQual(ev.target.checked)} disabled={disabled} style={{width: 20, minHeight: 20}} />Qualified lead</label>
      {qual && <fieldset className="wide" style={{border: '1px solid var(--color-line)', borderRadius: 12, padding: 10}}><legend>Why is it qualified?</legend><div style={{display: 'flex', gap: 14, flexWrap: 'wrap'}}>{Object.entries(QUAL).map(([k, v]) => <label key={k} style={{display: 'flex', gap: 6, alignItems: 'center'}}><input type="checkbox" style={{width: 18, minHeight: 18}} checked={reasons.includes(k)} disabled={disabled} onChange={ev => setReasons(r => ev.target.checked ? [...r, k] : r.filter(x => x !== k))} />{v}</label>)}</div></fieldset>}
      {!disabled && <div className="wide"><button className="fc-btn">Save booking and qualification</button></div>}
    </form></details>;
}
function Ownership({e, staff, canHand, onAct}: {e: Enq; staff: Staff[]; canHand: boolean; onAct: (b: any, ok?: string) => Promise<boolean>}) {
  const [to, setTo] = useState(''), [note, setNote] = useState(''), [co, setCo] = useState<string[]>(e.coOwnerIds);
  return <details className="fc-sec"><summary>Ownership and counsellor handoff</summary>
    <p style={{margin: 0}}>Owner: <b>{e.ownerName ?? 'Unassigned'}</b>{e.handoffNote && <><br /><small className="fc-sub">Last handoff note: {e.handoffNote}</small></>}</p>
    {canHand && <>
      <form className="fc-form" onSubmit={async ev => { ev.preventDefault(); if (await onAct({action: 'handoff', id: e.id, toId: to, note}, 'Handed over. The new owner has been told.')) { setTo(''); setNote(''); } }}>
        <label>Hand over to<select value={to} onChange={ev => setTo(ev.target.value)} required><option value="">Choose a person</option>{staff.filter(s => s.id !== e.ownerId).map(s => <option key={s.id} value={s.id}>{s.name}</option>)}</select></label>
        <label className="wide">Handoff note<textarea value={note} onChange={ev => setNote(ev.target.value)} required minLength={10} placeholder="What was discussed, and what should the next person do first?" /></label>
        <div className="wide"><button className="fc-btn">Hand over</button></div></form>
      <form className="fc-form" onSubmit={ev => { ev.preventDefault(); void onAct({action: 'share', id: e.id, ids: co}, 'Shared ownership updated.'); }}>
        <fieldset className="wide" style={{border: '1px solid var(--color-line)', borderRadius: 12, padding: 10}}><legend>Share with (can see and work on this enquiry)</legend><div style={{display: 'flex', gap: 14, flexWrap: 'wrap'}}>{staff.filter(s => s.id !== e.ownerId).map(s => <label key={s.id} style={{display: 'flex', gap: 6, alignItems: 'center'}}><input type="checkbox" style={{width: 18, minHeight: 18}} checked={co.includes(s.id)} onChange={ev => setCo(c => ev.target.checked ? [...c, s.id] : c.filter(x => x !== s.id))} />{s.name}</label>)}</div></fieldset>
        <div className="wide"><button className="fc-btn">Save sharing</button></div></form></>}
  </details>;
}
function Notes({notes, disabled, onAdd}: {notes: any[]; disabled: boolean; onAdd: (n: string, contacted: boolean) => Promise<boolean>}) {
  const [t, setT] = useState(''), [c, setC] = useState(true);
  const LABEL: Record<string, string> = {note: 'Note', contact: 'Contact', stage: 'Stage', handoff: 'Handoff', whatsapp: 'WhatsApp', form: 'Website form', merge: 'Merge', import: 'Import', followup_done: 'Follow-up done', application: 'Application', created: 'Created'};
  return <details className="fc-sec" open><summary>Timeline and notes</summary>
    {!disabled && <form className="fc-form" onSubmit={async ev => { ev.preventDefault(); if (await onAdd(t, c)) setT(''); }}>
      <label className="wide">Add a note<textarea value={t} onChange={ev => setT(ev.target.value)} required minLength={3} placeholder="What was said or agreed?" /></label>
      <label style={{display: 'flex', gap: 8, alignItems: 'center'}}><input type="checkbox" checked={c} onChange={ev => setC(ev.target.checked)} style={{width: 18, minHeight: 18}} />This was a contact with them</label>
      <div><button className="fc-btn">Add note</button></div></form>}
    <ul className="fc-timeline">{notes.map((n, i) => <li key={i + '-' + n.at}>{n.text}<small>{LABEL[n.type] ?? n.type} · {n.by ?? 'System'} · {when(n.at)}</small></li>)}{!notes.length && <li className="fc-sub">Nothing yet.</li>}</ul></details>;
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
  const S = d.summary, Block = ({title, items, empty}: {title: string; items: any[]; empty: string}) => <section className="fc-panel"><h3 style={{margin: 0}}>{title} ({items.length})</h3>{items.length ? <ul className="fc-timeline plain">{items.map(i => <li key={i.id}><button type="button" className="fc-btn small" style={{float: 'right'}} onClick={() => onOpen(i.id)}>Open</button><b>{i.name}</b>{i.organisation && ` · ${i.organisation}`}<small>{i.ownerName ?? 'No owner'} · {i.nextAction || 'No next action'} {i.nextActionDue ? '· due ' + when(i.nextActionDue) : ''}</small></li>)}</ul> : <p className="fc-sub">{empty}</p>}</section>;
  return <div style={{display: 'grid', gap: 18}}>
    <p className="fc-note"><b>Week of {dayOnly(d.from)} to {dayOnly(d.to)}.</b> {S.inflow.thisWeek} new enquiries (last week {S.inflow.lastWeek}); {S.headline.open} open; {S.headline.overdue} overdue; {S.headline.qualified} qualified; follow-ups done on time: {pct(S.followups.onTimeRate)}. <button type="button" className="fc-btn small" onClick={() => window.print()}>Print this review</button></p>
    <div className="fc-two"><Block title="Overdue" items={d.overdue} empty="Nothing overdue. Well done." /><Block title="Stale (no recent contact)" items={d.stale} empty="Nothing stale." /><Block title="No next step" items={d.noNext} empty="Every open enquiry has a next step." />
      <section className="fc-panel"><h3 style={{margin: 0}}>Closed this week ({d.closed.length})</h3>{d.closed.length ? <ul className="fc-timeline plain">{d.closed.map((c: any) => <li key={c.id}><b>{c.name}</b> · {c.outcome === 'won' ? (track === 'school' ? 'Admitted' : 'Won') : c.outcome === 'lost' ? 'Lost: ' + (LOST[c.reason] ?? c.reason) : 'On hold'}<small>{when(c.at)}</small></li>)}</ul> : <p className="fc-sub">None closed this week.</p>}</section></div>
    <section className="fc-panel"><h3 style={{margin: 0}}>Decisions this week ({d.decisions.length})</h3>{d.decisions.length ? <ul className="fc-timeline plain">{d.decisions.map((x: any) => <li key={x.id}><b>{x.title}</b>: {x.decision}<small>{x.by ?? 'Unknown'} · {dayOnly(x.decidedOn)}</small></li>)}</ul> : <p className="fc-sub">No decisions were recorded this week. Record any change of rule or priority in the Decision log.</p>}</section>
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
    <ul className="fc-timeline plain">{d.decisions.map((x: any) => <li key={x.id}><b>{x.title}</b> <Chip>{x.track === 'both' ? 'Both' : x.track === 'school' ? 'School' : 'Business'}</Chip><br />{x.decision}{x.reason && <><br /><small>Why: {x.reason}</small></>}<small>{x.by ?? 'Unknown'} · {dayOnly(x.decidedOn)}</small></li>)}{!d.decisions.length && <li className="fc-sub">No decisions recorded yet.</li>}</ul>
  </div>;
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

function SavedViews({current, onApply}: {current: Record<string, string>; onApply: (f: Record<string, string>) => void}) {
  const {d, reload} = useFetch<any>('/api/followup?op=views');
  const [name, setName] = useState(''), [shared, setShared] = useState(false), [open, setOpen] = useState(false), [msg, setMsg] = useState<any>(null), [pick, setPick] = useState('');
  const chosen = d?.views.find((v: any) => v.id === pick);
  return <div className="fc-bar" style={{gap: 8}}>
    <label className="sr-only" htmlFor="fc-sv">Saved views</label>
    <select id="fc-sv" value={pick} style={{width: 'auto'}} onChange={e => { setPick(e.target.value); const v = d?.views.find((x: any) => x.id === e.target.value); if (v) onApply(v.filters); }}><option value="">Saved views{d?.views.length ? ` (${d.views.length})` : ''}</option>{(d?.views ?? []).map((v: any) => <option key={v.id} value={v.id}>{v.name}{v.shared && !v.mine ? ' (team)' : ''}</option>)}</select>
    {chosen?.mine && <button type="button" className="fc-btn small" onClick={async () => { try { await call('/api/followup', {action: 'view-delete', id: chosen.id}); setPick(''); reload(); } catch (e) { setMsg({t: 'err', m: (e as Error).message}); } }}>Delete this view</button>}
    <button type="button" className="fc-btn small" aria-expanded={open} onClick={() => setOpen(o => !o)}>Save current filters as a view</button>
    {open && <form className="fc-bar" onSubmit={async e => { e.preventDefault(); try { await call('/api/followup', {action: 'view-save', name, filters: current, shared}); setName(''); setOpen(false); reload(); } catch (x) { setMsg({t: 'err', m: (x as Error).message}); } }}>
      <input value={name} onChange={e => setName(e.target.value)} placeholder="Name this view" required minLength={2} style={{width: 220}} aria-label="View name" /><label style={{display: 'flex', gap: 6, alignItems: 'center', fontWeight: 600}}><input type="checkbox" style={{width: 18, minHeight: 18}} checked={shared} onChange={e => setShared(e.target.checked)} />Share with the team (administrators)</label><button className="fc-btn small primary">Save view</button></form>}
    <Msg m={msg} />
  </div>;
}

function BulkBar({ids, staff, canAdmin, canWrite, stages, onDone, onClear}: {ids: string[]; staff: Staff[]; canAdmin: boolean; canWrite: boolean; stages: StageDef[]; onDone: () => void; onClear: () => void}) {
  const [action, setAction] = useState('tag'), [v, setV] = useState<Record<string, string>>({kind: 'call', priority: 'warm', due: inHours(24)}), [msg, setMsg] = useState<any>(null), [busy, setBusy] = useState(false), [failed, setFailed] = useState<any[]>([]);
  const set = (k: string) => (e: any) => setV(p => ({...p, [k]: e.target.value}));
  const stage = stages.find(s => s.id === v.stage);
  if (!canWrite) return null;
  return <form className="fc-bulk" onSubmit={async e => {
    e.preventDefault(); setBusy(true); setMsg(null); setFailed([]);
    try { const r = await call('/api/followup', {action: 'bulk', ids, op: action, due: action === 'schedule' ? ms(v.due) : undefined, nextActionDue: action === 'stage' && stage?.kind === 'open' ? ms(v.nextDue) : undefined, ownerId: v.ownerId, stage: v.stage, tag: v.tag, kind: v.kind, note: v.note, priority: v.priority, reason: v.reason, detail: v.detail, nextAction: v.nextAction});
      setMsg({t: r.failed.length ? 'err' : 'ok', m: `${r.done} updated${r.failed.length ? `, ${r.failed.length} could not be changed` : ''}.`}); setFailed(r.failed); if (r.done) onDone(); } catch (x) { setMsg({t: 'err', m: (x as Error).message}); } finally { setBusy(false); }
  }}>
    <b>{ids.length} selected</b>
    <label className="sr-only" htmlFor="fc-ba">Bulk action</label>
    <select id="fc-ba" value={action} onChange={e => setAction(e.target.value)} style={{width: 'auto'}}><option value="tag">Add a tag</option><option value="untag">Remove a tag</option><option value="priority">Change priority</option><option value="schedule">Schedule a follow-up</option><option value="stage">Move to a stage</option>{canAdmin && <option value="owner">Assign an owner</option>}</select>
    {(action === 'tag' || action === 'untag') && <input value={v.tag ?? ''} onChange={set('tag')} placeholder="tag" required aria-label="Tag" style={{width: 160}} />}
    {action === 'priority' && <select value={v.priority} onChange={set('priority')} style={{width: 'auto'}} aria-label="Priority">{Object.entries(PRIORITY).map(([k, x]) => <option key={k} value={k}>{x}</option>)}</select>}
    {action === 'schedule' && <><select value={v.kind} onChange={set('kind')} style={{width: 'auto'}} aria-label="How">{Object.entries(KIND).map(([k, x]) => <option key={k} value={k}>{x}</option>)}</select><input type="datetime-local" value={v.due} onChange={set('due')} required aria-label="When" style={{width: 'auto'}} /><input value={v.note ?? ''} onChange={set('note')} placeholder="Plan (optional)" aria-label="Plan" style={{width: 180}} /></>}
    {action === 'stage' && <><select value={v.stage ?? ''} onChange={set('stage')} required aria-label="Stage" style={{width: 'auto'}}><option value="">Choose a stage</option>{stages.filter(s => s.kind !== 'won' || canAdmin).map(s => <option key={s.id} value={s.id}>{s.label}</option>)}</select>
      {stage?.kind === 'open' && <input type="datetime-local" value={v.nextDue ?? inHours(24)} onChange={set('nextDue')} aria-label="Next action date" style={{width: 'auto'}} />}
      {stage?.kind === 'lost' && <select value={v.reason ?? ''} onChange={set('reason')} required aria-label="Reason" style={{width: 'auto'}}><option value="">Why lost?</option>{Object.entries(LOST).map(([k, x]) => <option key={k} value={k}>{x}</option>)}</select>}
      {stage?.kind === 'hold' && <input value={v.detail ?? ''} onChange={set('detail')} placeholder="Why on hold" required aria-label="Why on hold" />}</>}
    {action === 'owner' && <select value={v.ownerId ?? ''} onChange={set('ownerId')} required aria-label="Owner" style={{width: 'auto'}}><option value="">Choose a person</option>{staff.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}</select>}
    <button className="fc-btn small primary" disabled={busy}>{busy ? 'Applying…' : 'Apply'}</button><button type="button" className="fc-btn small" onClick={onClear}>Clear selection</button>
    <Msg m={msg} />{failed.length > 0 && <ul className="fc-timeline plain" style={{flexBasis: '100%'}}>{failed.slice(0, 10).map(f => <li key={f.id}><b>{f.name || 'Unknown'}</b>: {f.reason}</li>)}</ul>}
  </form>;
}

function Duplicates({track}: {track: Track}) {
  const {d, err, reload} = useFetch<any>('/api/followup?op=duplicates&track=' + track);
  const [msg, setMsg] = useState<any>(null);
  if (err) return <p className="fc-msg err" role="alert">{err}</p>;
  if (!d) return <Skeleton kind="list" rows={4} />;
  return <div style={{display: 'grid', gap: 12}}>
    <p className="fc-note">Records that share a phone number or email. Merging keeps one record and moves the other's notes, follow-ups, tags and messages into it. The merged-away record disappears from view. {d.canMerge ? '' : 'Only administrators can merge.'}</p>
    <Msg m={msg} />
    {!d.groups.length && <div className="fc-empty">No duplicates found.</div>}
    {d.groups.map((g: any) => <section key={g.by + g.value} className="fc-panel"><h3>Same {g.by}: {g.value}</h3>
      <ul className="fc-timeline plain">{g.records.map((r: any) => <li key={r.id}><b>{r.name}</b> · {r.stage}{r.outcome ? ` (${r.outcome})` : ''} · {r.owner ?? 'No owner'} · added {dayOnly(r.created)}
        {d.canMerge && g.records.filter((x: any) => x.id !== r.id).map((o: any) => <button key={o.id} type="button" className="fc-btn small" style={{marginLeft: 8}} onClick={async () => { setMsg(null); try { await call('/api/followup', {action: 'merge', keepId: r.id, dropId: o.id}); setMsg({t: 'ok', m: `Merged ${o.name} into ${r.name}.`}); reload(); } catch (e) { setMsg({t: 'err', m: (e as Error).message}); } }}>Keep this, merge {o.name} into it</button>)}</li>)}</ul></section>)}
  </div>;
}

function Fields({canAdmin}: {canAdmin: boolean}) {
  const {d, err, reload} = useFetch<any>('/api/followup?op=fields&all=1');
  const [f, setF] = useState({label: '', kind: 'text', options: '', track: 'both', required: false}), [msg, setMsg] = useState<any>(null);
  if (err) return <p className="fc-msg err" role="alert">{err}</p>;
  if (!d) return <Skeleton kind="list" rows={3} />;
  return <div style={{display: 'grid', gap: 14}}>
    <p className="fc-note">Add your own fields (for example batch preference, college, referred by). They appear in the quick-add form and on each enquiry, and can be filled by import. Up to 40 fields.</p>
    {canAdmin ? <form className="fc-form" style={{padding: 16, border: '1px solid var(--color-line)', borderRadius: 16}} onSubmit={async e => { e.preventDefault(); setMsg(null); try { await call('/api/followup', {action: 'field-save', ...f}); setF({label: '', kind: 'text', options: '', track: 'both', required: false}); reload(); } catch (x) { setMsg({t: 'err', m: (x as Error).message}); } }}>
      <label>Field name<input value={f.label} onChange={e => setF(p => ({...p, label: e.target.value}))} required minLength={2} placeholder="For example: Batch preference" /></label>
      <label>Type<select value={f.kind} onChange={e => setF(p => ({...p, kind: e.target.value}))}><option value="text">Text</option><option value="number">Number</option><option value="date">Date</option><option value="choice">Choice from a list</option></select></label>
      {f.kind === 'choice' && <label>Options (comma separated)<input value={f.options} onChange={e => setF(p => ({...p, options: e.target.value}))} required placeholder="Morning, Evening, Weekend" /></label>}
      <label>Used in<select value={f.track} onChange={e => setF(p => ({...p, track: e.target.value}))}><option value="both">Both workspaces</option><option value="school">School only</option><option value="business">Business only</option></select></label>
      <label style={{display: 'flex', gap: 8, alignItems: 'center'}}><input type="checkbox" style={{width: 18, minHeight: 18}} checked={f.required} onChange={e => setF(p => ({...p, required: e.target.checked}))} />Required when adding by hand</label>
      <div className="wide"><button className="fc-btn primary">Add field</button></div><div className="wide"><Msg m={msg} /></div></form> : <p className="fc-note">Only administrators add fields.</p>}
    <table className="fc-table"><thead><tr><th>Field</th><th>Type</th><th>Used in</th><th>Status</th><th /></tr></thead><tbody>
      {d.fields.map((x: any) => <tr key={x.id}><td>{x.label}{x.required ? ' *' : ''}<br /><small className="fc-sub">{x.key}</small></td><td>{x.kind}{x.options.length ? `: ${x.options.join(', ')}` : ''}</td><td>{x.track === 'both' ? 'Both' : x.track}</td><td>{x.active ? 'In use' : 'Retired'}</td>
        <td>{canAdmin && <button type="button" className="fc-btn small" onClick={async () => { try { await call('/api/followup', {action: 'field-save', id: x.id, label: x.label, options: x.options, track: x.track, required: x.required, active: !x.active}); reload(); } catch (e) { setMsg({t: 'err', m: (e as Error).message}); } }}>{x.active ? 'Retire' : 'Restore'}</button>}</td></tr>)}
      {!d.fields.length && <tr><td colSpan={5} className="fc-sub">No custom fields yet.</td></tr>}</tbody></table>
  </div>;
}

const AUTO: [string, RegExp][] = [['name', /name|contact|student|learner|client/i], ['organisation', /org|company|college|school|firm/i], ['phone', /phone|mobile|whats|cell|contact no/i], ['email', /mail/i], ['source', /source|channel|via|lead source/i], ['interest', /course|service|interest|programme|program/i],
  ['requirement', /require|note|remark|comment|need|description/i], ['stage', /stage|status/i], ['owner_email', /owner|assigned|counsel/i], ['next_action', /next action|action/i], ['next_action_due', /due|next.*date|follow.?up date/i], ['last_contact', /last.*(contact|call)/i],
  ['tags', /tag|label/i], ['guardian_name', /parent|guardian|father|mother/i], ['city', /city|town|place|location/i], ['priority', /priority|rating/i], ['consent_given', /consent/i], ['no_contact', /do not|dnd|dnc/i]];
function Import({track, staff, canAdmin, onDone}: {track: Track; staff: Staff[]; canAdmin: boolean; onDone: () => void}) {
  const hist = useFetch<any>('/api/followup?op=imports&track=' + track), fld = useFetch<any>('/api/followup?op=fields');
  const [file, setFile] = useState(''), [grid, setGrid] = useState<string[][]>([]), [map, setMap] = useState<Record<string, string>>({}), [mode, setMode] = useState('add'), [dupKey, setDupKey] = useState('either'), [prev, setPrev] = useState<any>(null), [msg, setMsg] = useState<any>(null), [busy, setBusy] = useState(false);
  const [dflt, setDflt] = useState({source: 'other', stage: 'new', tags: '', consent: 'unknown', priority: 'normal'}), [ownerMode, setOwnerMode] = useState('none'), [ownerId, setOwnerId] = useState(''), [firstFollowup, setFirst] = useState(true), [notify, setNotify] = useState(false), [saveName, setSaveName] = useState('');
  const head = grid[0] ?? [], customFields: any[] = (fld.d?.fields ?? []).filter((x: any) => x.track === 'both' || x.track === track);
  const rows = useMemo(() => grid.slice(1).map(r => Object.fromEntries(head.map((h, i) => [h, r[i] ?? '']))), [grid, head]);
  if (!canAdmin) return <p className="fc-note">Only administrators import records. Ask an administrator to bring in your old spreadsheet.</p>;
  const fields: [string, string][] = [...(hist.d?.fields ?? []), ...customFields.map((c: any) => ['custom:' + c.key, c.label])];
  const body = (commit: boolean) => ({action: 'import', track, filename: file, rows, mapping: map, mode, dupKey, defaults: {...dflt, tags: dflt.tags.split(',')}, ownerMode, ownerId, firstFollowup, notify, saveTemplate: commit ? saveName : '', commit});
  const onFile = async (f: File | undefined) => {
    if (!f) return; setMsg(null); setPrev(null);
    try {
      const g = await readTable(f); if (g.length < 2) throw new Error('The file has no data rows.');
      setFile(f.name); setGrid(g); const m: Record<string, string> = {}, used = new Set<string>();
      for (const [k, re] of AUTO) { const h = g[0].find(x => re.test(x) && !used.has(x)); if (h) { m[k] = h; used.add(h); } }
      for (const c of customFields) { const h = g[0].find(x => x.toLowerCase() === c.label.toLowerCase() && !used.has(x)); if (h) { m['custom:' + c.key] = h; used.add(h); } }
      setMap(m);
    } catch (e) { setMsg({t: 'err', m: (e as Error).message}); }
  };
  const run = async (commit: boolean) => { setBusy(true); setMsg(null); try { const r = await call('/api/followup', body(commit)); setPrev(r); if (commit) { setMsg({t: 'ok', m: `Imported: ${r.willAdd} added, ${r.willUpdate} updated, ${r.skipped.length} skipped.`}); onDone(); hist.reload(); } } catch (e) { setMsg({t: 'err', m: (e as Error).message}); } finally { setBusy(false); } };
  const download = (skipped: any[], name: string) => { const csv = ['Row,Name,Reason', ...skipped.map(s => [s.row, JSON.stringify(s.name ?? ''), JSON.stringify(s.reason)].join(','))].join('\n'); const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], {type: 'text/csv'})); a.download = name; a.click(); };
  const templates: any[] = hist.d?.templates ?? [];
  return <div style={{display: 'grid', gap: 16}}>
    <p className="fc-note">Bring in a spreadsheet of <b>{track === 'school' ? 'school admissions' : 'business'}</b> enquiries (CSV, Excel .xlsx or a vCard .vcf contacts file, up to 2,000 rows). Each row needs a <b>name</b> and a <b>phone or an email</b>. Everything else is optional. Nothing is saved until you press Import, and an import can be undone for 7 days.</p>
    <label style={{display: 'grid', gap: 6, fontWeight: 600}}>1. Choose a file<input type="file" accept=".csv,.xlsx,.vcf,text/csv" onChange={e => void onFile(e.target.files?.[0])} /></label>
    {templates.length > 0 && grid.length > 1 && <label style={{display: 'grid', gap: 6, fontWeight: 600}}>Use a saved mapping<select defaultValue="" onChange={e => { const t = templates.find(x => x.id === e.target.value); if (t) { setMap(Object.fromEntries(Object.entries(t.mapping as Record<string, string>).filter(([, h]) => head.includes(h)))); if (t.defaults) setDflt(p => ({...p, ...t.defaults, tags: Array.isArray(t.defaults.tags) ? t.defaults.tags.join(',') : p.tags})); } }}><option value="">Choose…</option>{templates.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}</select></label>}
    {grid.length > 1 && <form className="fc-form" onSubmit={e => { e.preventDefault(); void run(false); }}>
      <h3 className="wide" style={{margin: 0}}>2. What to do with the rows</h3>
      <label>If a person already exists<select value={mode} onChange={e => setMode(e.target.value)}><option value="add">Add new people only (skip existing)</option><option value="update">Update existing people only</option><option value="both">Add new and update existing</option></select></label>
      <label>Match existing people by<select value={dupKey} onChange={e => setDupKey(e.target.value)}><option value="either">Phone or email</option><option value="phone">Phone only</option><option value="email">Email only</option></select></label>
      <h3 className="wide" style={{margin: 0}}>3. Match your columns ({grid.length - 1} rows)</h3>
      {fields.map(([k, label]) => <label key={k}>{label}{k === 'name' ? ' *' : ''}<select value={map[k] ?? ''} onChange={e => setMap(p => ({...p, [k]: e.target.value}))}><option value="">Not in my file</option>{head.map(h => <option key={h} value={h}>{h}</option>)}</select></label>)}
      <h3 className="wide" style={{margin: 0}}>4. Defaults for anything the file does not say</h3>
      <label>Source<select value={dflt.source} onChange={e => setDflt(p => ({...p, source: e.target.value}))}>{Object.entries(SOURCE).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
      <label>Stage<select value={dflt.stage} onChange={e => setDflt(p => ({...p, stage: e.target.value}))}>{(track === 'school' ? [['new', 'New'], ['contacted', 'Contacted'], ['requirement', 'Requirement noted'], ['qualified', 'Qualified']] : [['new', 'New'], ['contacted', 'Contacted'], ['requirement', 'Requirement noted'], ['proposal', 'Proposal sent']]).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
      <label>Priority<select value={dflt.priority} onChange={e => setDflt(p => ({...p, priority: e.target.value}))}>{Object.entries(PRIORITY).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
      <label>Tags for every row<input value={dflt.tags} onChange={e => setDflt(p => ({...p, tags: e.target.value}))} placeholder="for example: old-sheet, 2025-fair" /></label>
      <label>Do you hold their consent to contact?<select value={dflt.consent} onChange={e => setDflt(p => ({...p, consent: e.target.value}))}><option value="unknown">Not known (recorded as not recorded)</option><option value="given">Yes, they agreed to be contacted</option></select></label>
      <h3 className="wide" style={{margin: 0}}>5. Owners</h3>
      <label>Assign owners<select value={ownerMode} onChange={e => setOwnerMode(e.target.value)}><option value="none">Leave unassigned</option><option value="fixed">All to one person</option><option value="round_robin">Share between counsellors in turn</option><option value="file">From the owner email column</option></select></label>
      {ownerMode === 'fixed' && <label>Owner<select value={ownerId} onChange={e => setOwnerId(e.target.value)} required><option value="">Choose a person</option>{staff.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}</select></label>}
      <label style={{display: 'flex', gap: 8, alignItems: 'center'}}><input type="checkbox" style={{width: 18, minHeight: 18}} checked={firstFollowup} onChange={e => setFirst(e.target.checked)} />Create a first follow-up (due tomorrow) for open enquiries without a date</label>
      <label style={{display: 'flex', gap: 8, alignItems: 'center'}}><input type="checkbox" style={{width: 18, minHeight: 18}} checked={notify} onChange={e => setNotify(e.target.checked)} />Tell each owner how many were assigned to them</label>
      <label>Save this mapping as a template<input value={saveName} onChange={e => setSaveName(e.target.value)} placeholder="Optional name, for example: Old college sheet" /></label>
      <div className="wide"><button className="fc-btn primary" disabled={busy || !map.name}>{busy ? 'Checking…' : `Check ${rows.length} rows`}</button></div></form>}
    <Msg m={msg} />
    {prev && <div style={{display: 'grid', gap: 10}}>
      <p><b>{prev.willAdd}</b> will be added, <b>{prev.willUpdate}</b> updated, <b>{prev.skipped.length}</b> skipped{prev.committed ? ' (done)' : ''}.</p>
      {prev.sample.length > 0 && <table className="fc-table"><thead><tr><th>Row</th><th>Name</th><th>Phone</th><th>Action</th><th>Source</th><th>Stage</th><th>Owner</th></tr></thead><tbody>{prev.sample.map((s: any) => <tr key={s.row}><td>{s.row}</td><td>{s.name}</td><td>{s.phone || <Unknown />}</td><td>{s.action}</td><td>{SOURCE[s.source] ?? s.source}</td><td>{s.stage}</td><td>{s.ownerKnown ? 'Matched' : <Unknown what="Unassigned" />}</td></tr>)}</tbody></table>}
      {prev.skipped.length > 0 && <details open><summary>Rows that will not be imported <button type="button" className="fc-btn small" onClick={() => download(prev.skipped, 'skipped-rows.csv')}>Download as CSV</button></summary><ul className="fc-timeline plain">{prev.skipped.slice(0, 100).map((s: any) => <li key={s.row}>Row {s.row}{s.name ? ` (${s.name})` : ''}: {s.reason}</li>)}</ul></details>}
      {!prev.committed && prev.willAdd + prev.willUpdate > 0 && <div><button type="button" className="fc-btn primary" disabled={busy} onClick={() => void run(true)}>Import {prev.willAdd + prev.willUpdate} records</button></div>}
    </div>}
    <section className="fc-panel"><h3>Import history</h3>{(hist.d?.imports ?? []).length ? <table className="fc-table"><thead><tr><th>When</th><th>File</th><th>Added</th><th>Updated</th><th>Skipped</th><th>By</th><th /></tr></thead><tbody>{hist.d.imports.map((i: any) => <tr key={i.id}><td>{dayOnly(i.created)}<br /><small className="fc-sub">{i.track}</small></td><td>{i.filename || 'a spreadsheet'}</td><td>{i.added}</td><td>{i.updated}</td><td>{i.skipped}{i.skippedDetail.length > 0 && <> <button type="button" className="fc-btn small" onClick={() => download(i.skippedDetail, 'skipped-' + i.id.slice(0, 6) + '.csv')}>CSV</button></>}</td><td>{i.by ?? ''}</td>
      <td>{i.canUndo ? <button type="button" className="fc-btn small" onClick={async () => { if (!window.confirm('Remove the records this import added? Records someone has already worked on are kept. Updates to existing records are not reversed.')) return; try { const r = await call('/api/followup', {action: 'import-undo', id: i.id}); setMsg({t: 'ok', m: `${r.removed} removed, ${r.kept} kept because they had been worked on.`}); hist.reload(); onDone(); } catch (e) { setMsg({t: 'err', m: (e as Error).message}); } }}>Undo</button> : i.status === 'undone' ? <small className="fc-sub">Undone: {i.undoDetail}</small> : ''}</td></tr>)}</tbody></table> : <p className="fc-sub">No imports yet.</p>}</section>
    <WhatsAppStatus />
    {track === 'school' && <section className="fc-note"><b>Website enquiries.</b> New enquiries from the website form appear here automatically. Press the button to copy any that are still missing, for example older ones.<br /><LeadCopy onDone={onDone} /></section>}
  </div>;
}
function LeadCopy({onDone}: {onDone: () => void}) {
  const [m, setM] = useState<any>(null), [b, setB] = useState(false);
  return <><button type="button" className="fc-btn small" disabled={b} onClick={async () => { setB(true); try { const r = await call('/api/followup', {action: 'import-leads'}); setM({t: 'ok', m: r.added || r.linked || r.repeats ? `Copied ${r.added}, linked ${r.linked} to existing people, ${r.repeats} repeat enquiries noted.` : 'Nothing new to copy.'}); onDone(); } catch (e) { setM({t: 'err', m: (e as Error).message}); } finally { setB(false); } }}>Copy website enquiries now</button><Msg m={m} /></>;
}

function StartApplication({e, course, disabled, onStarted}: {e: Enq; course: {id: string; title: string}; disabled: boolean; onStarted: () => Promise<void>}) {
  const [aud, setAud] = useState('college'), [note, setNote] = useState(''), [msg, setMsg] = useState<any>(null), [busy, setBusy] = useState(false);
  return <details className="fc-sec" open><summary>Start an admission application</summary>
    <form className="fc-form" onSubmit={async ev => { ev.preventDefault(); setBusy(true); setMsg(null); try { await call('/api/admissions', {action: 'create', leadId: e.leadId, courseId: course.id, audience: aud, note}); await onStarted(); } catch (x) { setMsg({t: 'err', m: (x as Error).message}); } finally { setBusy(false); } }}>
      <label>Course<input value={course.title ?? course.id} disabled /></label>
      <label>Learning stage<select value={aud} onChange={ev => setAud(ev.target.value)}><option value="school">School student</option><option value="college">College student</option><option value="professional">Working professional</option></select></label>
      <label className="wide">Note for the approver (optional)<input value={note} maxLength={500} onChange={ev => setNote(ev.target.value)} /></label>
      <div className="wide"><button className="fc-btn" disabled={disabled || busy}>{busy ? 'Saving…' : 'Create application'}</button> <small className="fc-sub">A different administrator decides it on the Applications page.</small></div><div className="wide"><Msg m={msg} /></div></form></details>;
}
