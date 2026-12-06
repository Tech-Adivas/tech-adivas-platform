'use client';
import {useCallback, useEffect, useState} from 'react';
import {Card, Chip, Empty, PageHeader, type Tone} from '@/app/ds';
import {publicCourses} from '@/lib/taxonomy';
import '../finance-ui.css';
import {Skeleton} from '@tech-adivas-tass/platform-kit/ui/skeleton';

type Kind = 'method' | 'plan' | 'offer' | 'terms';
type Row = Record<string, any>;
async function call(url: string, body?: unknown) {
  const r = await fetch(url, body ? {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(body)} : {cache: 'no-store'});
  const j = await r.json();
  if (!r.ok) throw new Error(j.error || 'Request failed');
  return j;
}

type Field = {k: string; col: string; label: string; type?: 'text' | 'area' | 'number' | 'date' | 'tri' | 'bool' | 'select'; options?: [string, string][]; hint?: string; required?: boolean};
const money = (n: number | null | undefined) => (n === null || n === undefined ? 'not stated' : '₹' + Number(n).toLocaleString('en-IN'));
const IST = 19_800_000;
const dayText = (ms: number | null) => (ms ? new Date(Number(ms) + IST).toISOString().slice(0, 10) : '');
const dayShow = (ms: number | null) => (ms ? new Date(Number(ms)).toLocaleDateString('en-IN', {timeZone: 'Asia/Kolkata', day: 'numeric', month: 'long', year: 'numeric'}) : '');
const courseOptions = [['', 'All school courses'], ...publicCourses.map(c => [c.id, c.title] as [string, string])] as [string, string][];
const courseTitle = (id: string) => publicCourses.find(c => c.id === id)?.title || id;

const FIELDS: Record<Kind, Field[]> = {
  method: [{k: 'label', col: 'label', label: 'Name (for example UPI, bank transfer)', required: true}, {k: 'instructions', col: 'instructions', label: 'How to pay (shown to visitors)', type: 'area'}],
  plan: [
    {k: 'name', col: 'name', label: 'Plan name', required: true}, {k: 'courseId', col: 'course_id', label: 'Course', type: 'select', options: courseOptions},
    {k: 'instalments', col: 'instalments', label: 'Number of instalments (2 to 60)', type: 'number', required: true}, {k: 'downPaymentPercent', col: 'down_payment_percent', label: 'Down payment (% of the fee, 0 to 90)', type: 'number'}, {k: 'intervalDays', col: 'interval_days', label: 'Days between instalments (1 to 180)', type: 'number'}, {k: 'schedule', col: 'schedule', label: 'Schedule and due dates', type: 'area'},
    {k: 'downPaymentText', col: 'down_payment_text', label: 'Down payment', type: 'area'}, {k: 'chargesText', col: 'charges_text', label: 'Charges, interest or fees (write "No extra charges" if none)', type: 'area'},
    {k: 'chargesAmount', col: 'charges_amount', label: 'Total charges in rupees (enter 0 if none). Needed to show the full amount payable', type: 'number'},
    {k: 'validFrom', col: 'valid_from', label: 'Valid from', type: 'date'}, {k: 'validTo', col: 'valid_to', label: 'Valid until', type: 'date'}],
  offer: [
    {k: 'kind', col: 'kind', label: 'Type', type: 'select', options: [['starter_sprint', 'Starter Sprint'], ['scholarship_voucher', 'Scholarship voucher'], ['other', 'Other offer']], required: true},
    {k: 'title', col: 'title', label: 'Title', required: true}, {k: 'price', col: 'price', label: 'Price in rupees', type: 'number'}, {k: 'discountAmount', col: 'discount_amount', label: 'Discount in rupees', type: 'number'},
    {k: 'creditPercent', col: 'credit_percent', label: 'Credited towards a full programme (percent)', type: 'number'}, {k: 'weeks', col: 'weeks', label: 'Length in weeks (visitors see months)', type: 'number'},
    {k: 'eligibility', col: 'eligibility', label: 'Who is eligible', type: 'area'}, {k: 'courseIds', col: 'course_ids', label: 'Course ids, comma separated (empty means all school courses)'},
    {k: 'quantity', col: 'quantity', label: 'Number of places (empty means no limit stated)', type: 'number'}, {k: 'validFrom', col: 'valid_from', label: 'Valid from', type: 'date'}, {k: 'validTo', col: 'valid_to', label: 'Valid until', type: 'date'},
    {k: 'stackable', col: 'stackable', label: 'Can be combined with other offers', type: 'bool'}, {k: 'refundPolicy', col: 'refund_policy', label: 'Refund policy', type: 'area'}, {k: 'terms', col: 'terms', label: 'Terms', type: 'area'}],
  terms: [
    {k: 'onlineAvailable', col: 'online_available', label: 'Online available', type: 'tri'}, {k: 'classroomAvailable', col: 'classroom_available', label: 'Classroom available', type: 'tri'},
    {k: 'materialFee', col: 'material_fee', label: 'Study material fee in rupees', type: 'number'}, {k: 'projectEvaluationFee', col: 'project_evaluation_fee', label: 'Project evaluation fee in rupees', type: 'number'}],
};
const toInput = (fields: Field[], row: Row | null) => Object.fromEntries(fields.map(f => {
  const v = row?.[f.col];
  return [f.k, f.type === 'date' ? dayText(v) : f.type === 'tri' ? (v === true ? 'yes' : v === false ? 'no' : '') : f.type === 'bool' ? !!v : v === null || v === undefined ? (f.k === 'kind' ? 'other' : '') : String(v)];
}));
const toData = (fields: Field[], form: Row) => Object.fromEntries(fields.map(f => [f.k, f.type === 'number' ? (form[f.k] === '' ? null : Number(form[f.k])) : form[f.k]]));

const tone = (s: string): Tone => (s === 'approved' ? 'ok' : s === 'proposed' ? 'warn' : s === 'retired' ? 'neutral' : 'info');
const statusText: Record<string, string> = {draft: 'Draft', proposed: 'Waiting for approval', approved: 'Approved', retired: 'Retired'};

/** "Visible to visitors: yes/no" with the dates that apply. */
function preview(row: Row, kind: Kind, now: number) {
  const dated = kind === 'plan' || kind === 'offer', from = dated ? row.valid_from : null, to = dated ? row.valid_to : null;
  const live = row.status === 'approved' && (!from || from <= now) && (!to || to >= now);
  const range = from || to ? `${from ? 'from ' + dayShow(from) : ''}${from && to ? ' ' : ''}${to ? 'to ' + dayShow(to) : ''}` : 'no dates set';
  const why = row.status !== 'approved' ? 'not approved yet' : live ? range : 'outside its dates, ' + range;
  return <p className="ds-note" data-visible={live ? 'yes' : 'no'}>Visible to visitors: <strong>{live ? 'yes' : 'no'}</strong> ({why}).</p>;
}

function Form({kind, row, onSave, onCancel}: {kind: Kind; row: Row | null; onSave: (data: Row) => void; onCancel: () => void}) {
  const fields = FIELDS[kind], [form, setForm] = useState<Row>(toInput(fields, row));
  const set = (k: string, v: unknown) => setForm(f => ({...f, [k]: v}));
  return <form className="fee-form fin-form" style={{maxWidth: 900}} onSubmit={e => { e.preventDefault(); onSave(toData(fields, form)); }}>
    {fields.map(f => <label key={f.k} className={f.type === 'area' || f.type === 'bool' ? 'wide' : undefined} style={{display: 'grid', gap: 4}}>{f.type === 'bool' ? <span><input type="checkbox" checked={!!form[f.k]} onChange={e => set(f.k, e.target.checked)} /> {f.label}</span> : <>
      <span>{f.label}</span>
      {f.type === 'area' ? <textarea rows={3} maxLength={2000} value={form[f.k]} onChange={e => set(f.k, e.target.value)} />
        : f.type === 'select' ? <select value={form[f.k]} onChange={e => set(f.k, e.target.value)}>{f.options!.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
        : f.type === 'tri' ? <select value={form[f.k]} onChange={e => set(f.k, e.target.value)}><option value="">Not stated</option><option value="yes">Yes</option><option value="no">No</option></select>
        : <input type={f.type === 'number' ? 'number' : f.type === 'date' ? 'date' : 'text'} min={f.type === 'number' ? 0 : undefined} required={f.required} value={form[f.k]} onChange={e => set(f.k, e.target.value)} />}</>}</label>)}
    <div className="ds-actions wide" style={{gridColumn: '1 / -1'}}><button type="submit">Save draft</button><button type="button" className="sec" onClick={onCancel}>Cancel</button></div>
  </form>;
}

function summary(kind: Kind, r: Row): string[] {
  if (kind === 'method') return [r.instructions || 'No instructions'];
  if (kind === 'plan') return [`${r.instalments} instalments. Course: ${r.course_id ? courseTitle(r.course_id) : 'all school courses'}`, `Schedule: ${r.schedule || 'not stated'}`, `Down payment: ${r.down_payment_text || 'not stated'}`, `Charges: ${r.charges_text || 'not stated'} (${money(r.charges_amount)})`];
  if (kind === 'offer') return [[r.price !== null && 'Price ' + money(r.price), r.discount_amount !== null && 'Discount ' + money(r.discount_amount), r.credit_percent !== null && r.credit_percent + '% credited', r.weeks && r.weeks + ' weeks'].filter(Boolean).join('. ') || 'No amounts yet',
    `Eligibility: ${r.eligibility || 'not stated'}`, `Refund policy: ${r.refund_policy || 'not stated'}`, `Terms: ${r.terms || 'not stated'}`];
  const tri = (v: boolean | null) => (v === null ? 'not stated' : v ? 'yes' : 'no');
  return [`Online: ${tri(r.online_available)}. Classroom: ${tri(r.classroom_available)}`, `Material: ${money(r.material_fee)}. Project evaluation: ${money(r.project_evaluation_fee)}`];
}

export default function CommercialPage() {
  const [data, setData] = useState<any>(null), [msg, setMsg] = useState<{t: 'ok' | 'err'; m: string} | null>(null), [denied, setDenied] = useState(false);
  const [tab, setTab] = useState<Kind>('method'), [editing, setEditing] = useState<string>(''), [now] = useState(() => Date.now()), [termsCourse, setTermsCourse] = useState('');
  const load = useCallback(() => call('/api/commercial?op=list').then(setData).catch(e => { if (/permission|Sign in/i.test(e.message)) setDenied(true); else setMsg({t: 'err', m: e.message}); }), []);
  useEffect(() => { void load(); }, [load]);
  const run = async (fn: () => Promise<unknown>, ok: string) => { try { await fn(); setMsg({t: 'ok', m: ok}); setEditing(''); await load(); } catch (e) { setMsg({t: 'err', m: (e as Error).message}); } };

  if (denied) return <main id="main" className="ds-page fin-page"><PageHeader title="Commercial terms" /><p role="alert">You do not have access to commercial terms. They are for Finance, the Academic head and the Super administrator.</p></main>;
  if (!data) return <main id="main" className="ds-page fin-page"><PageHeader title="Commercial terms" />{msg?.m ? <p role="status">{msg?.m}</p> : <Skeleton />}</main>;
  const tabs: [Kind, string, string][] = [['method', 'Payment methods', 'methods'], ['plan', 'Instalment plans', 'plans'], ['terms', 'Course terms', 'terms'], ['offer', 'Offers', 'offers']];
  const rows: Row[] = data[tabs.find(t => t[0] === tab)![2]];
  const idOf = (r: Row) => (tab === 'terms' ? r.course_id : r.id);
  const save = (id: string | null, d: Row) => run(() => tab === 'terms' ? call('/api/commercial', {action: 'terms', item: 'terms', id: id!, data: d}) : id ? call('/api/commercial', {action: 'update', item: tab, id, data: d}) : call('/api/commercial', {action: 'create', item: tab, data: d}), 'Saved as a draft. Propose it when it is ready.');
  const act = (action: string, r: Row, ok: string) => run(() => call('/api/commercial', {action, item: tab, id: idOf(r)}), ok);
  const mine = (r: Row) => r.proposed_by === data.me;

  return (
    <main id="main" className="ds-page fin-page">
      <PageHeader eyebrow="Finance" title="Commercial terms" subtitle="Nothing here is public until a different authorised person approves it. Visitors see only approved items that are inside their dates." />
      {msg && <p className={'st-msg ' + msg.t} role={msg.t === 'err' ? 'alert' : 'status'}>{msg.m}</p>}
      <div role="tablist" aria-label="Commercial terms" className="fin-tabs">{tabs.map(([k, label, key]) => <button key={k} type="button" role="tab" aria-selected={tab === k} onClick={() => { setTab(k); setEditing(''); setMsg(null); }}>{label}<span className="fin-count">{data[key].length}</span></button>)}</div>

      {tab === 'terms' ? <Card title="Course terms" className="ds-mb">
        <p className="ds-note">A blank field means not stated: visitors are told to ask. Saving changes returns the course terms to draft until a second person approves them.</p>
        <label>Course <select value={termsCourse} onChange={e => { setTermsCourse(e.target.value); setEditing(''); }}><option value="">Choose a course</option>{publicCourses.map(c => <option key={c.id} value={c.id}>{c.title}</option>)}</select></label>
        {termsCourse && <Form key={termsCourse + (data.terms.find((t: Row) => t.course_id === termsCourse)?.updated ?? '')} kind="terms" row={data.terms.find((t: Row) => t.course_id === termsCourse) ?? null} onSave={d => void save(termsCourse, d)} onCancel={() => setTermsCourse('')} />}
      </Card> : (data.canPropose && (editing === 'new' ? <Card title={'New ' + tabs.find(t => t[0] === tab)![1].toLowerCase().replace(/s$/, '')} className="ds-mb"><Form kind={tab} row={null} onSave={d => void save(null, d)} onCancel={() => setEditing('')} /></Card>
        : <p><button type="button" onClick={() => setEditing("new")}>Add {tab === 'method' ? 'a payment method' : tab === 'plan' ? 'an instalment plan' : 'an offer'}</button></p>))}

      {!rows.length ? <Empty title="Nothing entered yet" text="Visitors see the standard counsellor wording until something is entered and approved." /> : rows.map(r => <Card key={idOf(r)} className="ds-mb" title={<>{tab === 'terms' ? courseTitle(r.course_id) : r.label || r.name || r.title} <Chip tone={tone(r.status)}>{statusText[r.status]}</Chip></>}>
        {editing === idOf(r) && tab !== 'terms' ? <Form kind={tab} row={r} onSave={d => void save(idOf(r), d)} onCancel={() => setEditing('')} /> : <>
          {summary(tab, r).map((l, i) => <p key={i} className="ds-note"><small>{l}</small></p>)}
          {preview(r, tab, now)}
          <p className="ds-note"><small>{r.proposed_by_name ? 'Last written or proposed by ' + r.proposed_by_name + '. ' : ''}{r.approved_by_name ? 'Approved by ' + r.approved_by_name + '.' : ''}</small></p>
          <div className="ds-actions">
            {r.status === 'draft' && data.canPropose && <>{tab !== 'terms' && <button className="ds-btn" onClick={() => setEditing(idOf(r))}>Edit</button>}{tab === 'terms' && <button className="ds-btn" onClick={() => setTermsCourse(r.course_id)}>Edit</button>}{' '}
              <button className="ds-btn primary" onClick={() => void act('propose', r, 'Proposed. A different authorised person can now approve it.')}>Propose for approval</button>{' '}</>}
            {r.status === 'proposed' && (mine(r) || !data.canApprove ? <small>Waiting for another authorised person</small>
              : <button className="ds-btn primary" onClick={() => void act('approve', r, 'Approved. It is now visible to visitors inside its dates.')}>Approve</button>)}{' '}
            {r.status === 'approved' && tab === 'terms' && data.canPropose && <button className="ds-btn" onClick={() => setTermsCourse(r.course_id)}>Change (returns to draft)</button>}{' '}
            {r.status !== 'retired' && data.canPropose && <button className="ds-btn" onClick={() => { if (confirm('Retire this item? Visitors stop seeing it.')) void act('retire', r, 'Retired.'); }}>Retire</button>}
          </div></>}
      </Card>)}
    </main>
  );
}
