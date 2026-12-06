'use client';
import {useEffect, useState} from 'react';
import {Bars, Card, Chip, Empty, PageHeader, Stat, type Tone} from '@/app/ds';
import {Flame, Inbox, PhoneCall, UserCheck} from 'lucide-react';
import {Skeleton} from '@tech-adivas-tass/platform-kit/ui/skeleton';

async function call(url: string, body?: unknown) {
  const r = await fetch(url, body ? {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(body)} : {cache: 'no-store'});
  const j = await r.json();
  if (!r.ok) throw new Error(j.error || 'Request failed');
  return j;
}
const statuses = [['new', 'New'], ['contacted', 'Contacted'], ['qualified', 'Qualified'], ['demo_scheduled', 'Demo scheduled'], ['demo_attended', 'Demo attended'], ['admission_offered', 'Admission offered'], ['enrolled', 'Enrolled'], ['lost', 'Lost']];
/** Starts an application for this lead (course = the one they asked about). A different administrator decides it on the Admissions page. */
function StartApplication({lead}: {lead: any}) {
  const [open, setOpen] = useState(false), [audience, setAudience] = useState('college'), [note, setNote] = useState(''), [msg, setMsg] = useState<{t: 'ok' | 'err'; m: string} | null>(null), [busy, setBusy] = useState(false);
  if (['lost', 'enrolled'].includes(lead.status)) return null;
  if (!lead.interest_course_id) return <p className="ds-note"><small>Set the course the applicant wants before starting an application.</small></p>;
  return (
    <div className="ds-notes">
      <button type="button" className="ds-linkbtn" aria-expanded={open} onClick={() => setOpen(o => !o)}>{open ? 'Cancel application' : 'Start application'}</button>
      {open && <form onSubmit={async e => { e.preventDefault(); setBusy(true); setMsg(null); try { const r = await call('/api/admissions', {action: 'create', leadId: lead.id, courseId: lead.interest_course_id, audience, note}); setMsg({t: 'ok', m: `Application ${r.reference} created. It now waits for an administrator on the Admissions page.`}); setOpen(false); } catch (err) { setMsg({t: 'err', m: (err as Error).message}); } finally { setBusy(false); } }}>
        <label>Learning stage<select value={audience} onChange={e => setAudience(e.target.value)}><option value="school">School student</option><option value="college">College student</option><option value="professional">Working professional</option></select></label>
        <label>Note for the approver (optional)<input value={note} maxLength={500} onChange={e => setNote(e.target.value)} /></label>
        <button type="submit" className="ds-btn" disabled={busy}>{busy ? 'Saving…' : 'Create application'}</button>
      </form>}
      {msg && <p className={'st-msg ' + msg.t} role={msg.t === 'err' ? 'alert' : 'status'}>{msg.m}</p>}
    </div>
  );
}
function Notes({lead}: {lead: any}) {
  const [open, setOpen] = useState(false), [notes, setNotes] = useState<any[] | null>(null), [text, setText] = useState(''), [err, setErr] = useState(''), [busy, setBusy] = useState(false);
  const load = () => call('/api/leads?op=notes&id=' + encodeURIComponent(lead.id)).then(j => setNotes(j.notes)).catch(e => setErr(e.message));
  return (
    <div className="ds-notes">
      <button type="button" className="ds-linkbtn" aria-expanded={open} onClick={() => { const next = !open; setOpen(next); if (next && !notes) void load(); }}>{open ? 'Hide notes' : 'Notes'}</button>
      {open && <div>
        <form noValidate onSubmit={async e => { e.preventDefault(); setErr(''); if (text.trim().length < 3) { setErr('Write at least 3 characters.'); return; } setBusy(true); try { await call('/api/leads', {action: 'note', id: lead.id, note: text}); setText(''); await load(); } catch (x) { setErr((x as Error).message); } finally { setBusy(false); } }}>
          <label><span className="sr-only">Note for {lead.name}</span><textarea rows={2} maxLength={1000} value={text} onChange={e => setText(e.target.value)} placeholder="What was said or agreed?" aria-invalid={err ? true : undefined} /></label>
          {err && <small className="fld-err" role="alert">{err}</small>}
          <button type="submit" className="ds-btn" disabled={busy}>{busy ? 'Saving…' : 'Add note'}</button>
        </form>
        {notes && (notes.length ? <ul>{notes.map(n => <li key={n.id}><small>{new Date(n.created).toLocaleString('en-IN', {dateStyle: 'medium', timeStyle: 'short'})} · {n.by}</small><p>{n.note}</p></li>)}</ul> : <p className="ds-col-empty">No notes yet.</p>)}
      </div>}
    </div>
  );
}
// A follow-up is a calendar day in India. It is stored as the start of that day in India time, so every viewer sees the same date.
const IST = 19_800_000, DAY = 86_400_000;
const istDay = (ms: number) => new Date(ms + IST).toISOString().slice(0, 10);
const startOfIstDay = (day: string) => Date.parse(day + 'T00:00:00.000Z') - IST;
const endOfTodayIst = () => startOfIstDay(istDay(Date.now())) + DAY - 1;
const lostChoices: [string, string][] = [['price', 'Price'], ['timing', 'Timing'], ['chose_competitor', 'Chose another institute'], ['no_response', 'No response'], ['not_eligible', 'Not eligible'], ['other', 'Other']];
const lostLabel = (v: string) => lostChoices.find(([k]) => k === v)?.[1] || v;
const ago = (ms: number) => new Date(ms).toLocaleString('en-IN', {timeZone: 'Asia/Kolkata', dateStyle: 'medium', timeStyle: 'short'});
/** Extra details a status change needs: why a lead was lost, or why a closed lead is being re-opened. Returns null when the person cancels. */
function statusExtras(l: any, status: string): Record<string, string> | null {
  if (status === 'lost') {
    const pick = window.prompt('Why was this lead lost? Type one of: ' + lostChoices.map(([k]) => k).join(', '), 'no_response');
    if (!pick) return null;
    const lostReason = pick.trim();
    const lostDetail = lostReason === 'other' ? (window.prompt('Briefly say why') || '') : (window.prompt('Anything to add? (optional)') || '');
    return {lostReason, lostDetail};
  }
  if (l.status === 'enrolled' || l.status === 'lost') { const reason = window.prompt('Why is this lead being re-opened? (at least 10 characters)'); return reason ? {reason} : null; }
  if (status === 'enrolled') { const w = window.prompt('Course won (course id, optional)', l.interest_course_id || ''); return w === null ? null : {wonCourseId: w}; }
  return {};
}
const priTone: Record<string, Tone> = {hot: 'danger', warm: 'warn', normal: 'neutral'};
const types: Record<string, string> = {enquiry: 'Question', fee_request: 'Fee request', demo: 'Free demo', counselling: 'Counselling', callback: 'Callback', visit: 'Centre visit'};

export default function LeadsPage() {
  const [leads, setLeads] = useState<any[] | null>(null), [moved, setMoved] = useState(false);
  useEffect(() => { fetch('/api/portal', {cache: 'no-store'}).then(r => r.json()).then(j => setMoved(!!j?.features?.followupMoved)).catch(() => {}); }, []);
  const [counsellors, setCounsellors] = useState<any[] | null>(null);
  const [msg, setMsg] = useState<{t: 'ok' | 'err'; m: string} | null>(null);
  const [denied, setDenied] = useState(false);
  const [more, setMore] = useState<number | null>(null);
  const [view, setView] = useState<'board' | 'list'>('board');
  const load = () => {
    call('/api/leads').then(j => { setLeads(j.leads); setMore(j.hasMore ? j.nextOffset : null); if (j.canAssign) call('/api/leads?op=counsellors').then(c => setCounsellors(c.counsellors)).catch(() => setCounsellors(null)); else setCounsellors(null); }).catch(e => { if (/permission|Sign in/i.test(e.message)) setDenied(true); else setMsg({t: 'err', m: e.message}); });
  };
  useEffect(load, []);
  const run = async (fn: () => Promise<unknown>, ok: string) => { try { await fn(); setMsg({t: 'ok', m: ok}); load(); } catch (e) { setMsg({t: 'err', m: (e as Error).message}); load(); } };

  if (denied) return <main id="main" className="ds-page"><PageHeader title="Leads pipeline" /><p role="alert">You do not have access to lead management.</p></main>;
  if (!leads) return <main id="main" className="ds-page"><PageHeader title="Leads pipeline" />{msg?.m ? <p role="status">{msg?.m}</p> : <Skeleton />}</main>;
  const count = (st: string) => leads.filter(l => l.status === st).length;
  const open = leads.filter(l => !['enrolled', 'lost'].includes(l.status));
  const today = endOfTodayIst();
  const due = open.filter(l => l.next_follow_up && l.next_follow_up <= today).length;
  const move = (l: any, status: string) => { const x = statusExtras(l, status); if (!x) { load(); return; } return run(() => call('/api/leads', {action: 'update', id: l.id, base: l.version, status, ...x}), 'Status updated.'); };
  const loadMore = () => more == null ? undefined : call('/api/leads?offset=' + more).then(j => { setLeads(old => [...(old || []), ...j.leads]); setMore(j.hasMore ? j.nextOffset : null); }).catch(e => setMsg({t: 'err', m: e.message}));
  return (
    <main id="main" className="ds-page">
      <PageHeader eyebrow="Admissions" title="Leads pipeline" subtitle="Everyone who asked for fees, a demo, counselling or a callback. New leads go to the counsellor with the fewest open leads, hot ones first." actions={<><div className="ds-seg" role="group" aria-label="View"><button type="button" className={view === 'board' ? 'on' : ''} aria-pressed={view === 'board'} onClick={() => setView('board')}>Board</button><button type="button" className={view === 'list' ? 'on' : ''} aria-pressed={view === 'list'} onClick={() => setView('list')}>List</button></div><a className="ds-btn" href="/api/exports?op=leads" download>Download CSV</a></>} />
      <p className="ds-note" role="status"><b>This list is now a read-only intake log.</b> Every website enquiry also appears in the {moved ? <a href="https://crm.techadivas.com" target="_blank" rel="noopener noreferrer">CRM (crm.techadivas.com)</a> : <a href="/admin/follow-up">Follow-up centre</a>}, where you work on it: reply deadlines, follow-ups, notes, handoff, applications and imports. Changes made there are not shown here.</p>
      <fieldset disabled style={{border: 0, padding: 0, margin: 0, minWidth: 0}}>
      <div className="ds-grid cols-4" style={{marginBottom: 20}}>
        <Stat icon={Inbox} label="Open leads" value={open.length} />
        <Stat icon={Flame} tone="danger" label="Hot" value={open.filter(l => l.priority === 'hot').length} />
        <Stat icon={PhoneCall} tone={due ? 'warn' : 'ok'} label="Follow-ups due" value={due} hint="today or overdue" />
        <Stat icon={UserCheck} tone="ok" label="Enrolled" value={count('enrolled')} />
      </div>
      {!!leads.length && <Card title="Where your leads are" className="ds-mb"><Bars items={statuses.map(([v, t]) => ({label: t, value: count(v), tone: v === 'enrolled' ? 'ok' : v === 'lost' ? 'neutral' : 'brand'}))} /></Card>}
      {msg && <p className={'st-msg ' + msg.t} role={msg.t === 'err' ? 'alert' : 'status'}>{msg.m}</p>}
      {!leads.length ? <Card><Empty icon={Inbox} title="No leads yet" text="When someone asks for fees, a demo or counselling on the website, they appear here." /></Card> : view === 'board' ? <div className="ds-board">{statuses.map(([v, t]) => <section key={v} className="ds-col" aria-label={t}>
        <h2>{t} <span>{count(v)}</span></h2>
        {leads.filter(l => l.status === v).map(l => <article key={l.id} className="ds-lead">
          <div className="ds-lead-top"><strong>{l.name}</strong><Chip tone={priTone[l.priority] || 'neutral'}>{l.priority === 'hot' ? 'Hot' : l.priority === 'warm' ? 'Warm' : 'Normal'}</Chip></div>
          <p>{types[l.request_type] || l.request_type}{l.interest_course_id ? ' · ' + l.interest_course_id : ''}{l.first_contacted_at ? <small> · first contact {ago(l.first_contacted_at)}</small> : l.status === 'new' ? <small> · not contacted yet</small> : null}{l.status === 'lost' && l.lost_reason ? <small> · lost: {lostLabel(l.lost_reason)}{l.lost_detail ? ' (' + l.lost_detail + ')' : ''}</small> : null}{l.status === 'enrolled' && l.won_course_id ? <small> · won: {l.won_course_id}</small> : null}</p>
          <p><a href={'tel:' + l.phone}>{l.phone}</a>{l.next_follow_up ? <small> · follow up {new Date(l.next_follow_up + IST).toLocaleDateString('en-IN', {timeZone: 'UTC', day: 'numeric', month: 'short', year: 'numeric'})}</small> : null}</p>
          <label><span className="sr-only">Move {l.name} to</span><select value={l.status} onChange={e => move(l, e.target.value)}>{statuses.map(([sv, st]) => <option key={sv} value={sv}>{st}</option>)}</select></label>
          <Notes lead={l} /><StartApplication lead={l} />
        </article>)}
        {!count(v) && <p className="ds-col-empty">None</p>}
      </section>)}</div> : <div className="st-wrap"><table className="leads-table"><thead><tr><th scope="col">Priority</th><th scope="col">Received</th><th scope="col">Prospect</th><th scope="col">Request</th><th scope="col">Status</th>{counsellors && <th scope="col">Assigned to</th>}<th scope="col">Follow up</th></tr></thead><tbody>
        {leads.map(l => <tr key={l.id}>
          <td><span className={'pri pri-' + l.priority}>{l.priority === 'hot' ? 'Hot' : l.priority === 'warm' ? 'Warm' : 'Normal'}</span></td>
          <td>{new Date(l.created).toLocaleDateString('en-IN')}{l.source_detail && <><br /><small>{l.source_detail}</small></>}{l.site && <><br /><small>Site: {l.site === 'tcps' ? 'TCPS' : l.site}</small></>}{l.consent_version && <><br /><small>Consent: {l.consent_site} notice {l.consent_version}</small></>}{l.landing && <><br /><small>Page: {l.landing}</small></>}{l.callback_window && l.callback_window !== 'any' && <><br /><small>Prefers a call in the {l.callback_window}</small></>}</td>
          <td><strong>{l.name}</strong><br /><a href={'tel:' + l.phone}>{l.phone}</a>{l.email && <><br />{l.email} <small>{l.email_verified > 0 ? "· verified" : "· not verified"}</small></>}<small> · {l.phone_verified > 0 ? "phone verified" : "phone not verified"}</small>{(l.organisation || l.place) && <><br /><small>{[l.organisation, l.place].filter(Boolean).join(" · ")}</small></>}<br /><small>Prefers {l.contact_pref}{l.interest_course_id ? ' · ' + l.interest_course_id : ''}</small><Notes lead={l} /><StartApplication lead={l} /></td>
          <td>{types[l.request_type] || l.request_type}{l.message && <><br /><small>{l.message}</small></>}</td>
          <td><label><span className="sr-only">Status for {l.name}</span><select value={l.status} onChange={e => move(l, e.target.value)}>{statuses.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select></label></td>
          {counsellors && <td><label><span className="sr-only">Assign {l.name}</span><select value={l.owner_id || ''} onChange={e => e.target.value && run(() => call('/api/leads', {action: 'assign', id: l.id, counsellorId: e.target.value}), 'Lead assigned.')}><option value="">Unassigned</option>{counsellors.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label></td>}
          <td><label><span className="sr-only">Next follow-up for {l.name}</span><input type="date" defaultValue={l.next_follow_up ? istDay(l.next_follow_up) : ''} onChange={e => run(() => call('/api/leads', {action: 'update', id: l.id, base: l.version, nextFollowUp: e.target.value ? startOfIstDay(e.target.value) : null}), 'Follow-up saved.')} /></label></td>
        </tr>)}
      </tbody></table></div>}
      </fieldset>
      {more != null && <p className="st-msg" role="status">Showing the first {leads.length} leads (hot first). <button type="button" className="ds-btn" onClick={loadMore}>Load more leads</button></p>}
    </main>
  );
}
