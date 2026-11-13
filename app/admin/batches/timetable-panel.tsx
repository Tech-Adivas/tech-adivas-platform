'use client';
import {useEffect, useState} from 'react';
import {api, fromIstInput} from '@/app/portal-kit';
import {roomLabel} from '@/lib/batch-labels';

const dayNames = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const hhmm = (m: number) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
const classes = (n: number) => `${n} ${n === 1 ? 'class' : 'classes'}`;
const addDays = (iso: string, n: number) => new Date(Date.parse(iso + 'T00:00:00Z') + n * 86400_000).toISOString().slice(0, 10);
const today = () => new Date(Date.now() + 19_800_000).toISOString().slice(0, 10);
const ist = (ms: number) => new Date(ms).toLocaleString('en-IN', {timeZone: 'Asia/Kolkata', weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit'});

/**
 * Scheduling for one batch, in two ways. "One class" is a single date with a start time (nothing repeats, so there is no weekday and no range).
 * "Repeat weekly" is a pattern: the days, a first date and how long it runs (a last date, or a number of weeks, which is how courses are planned). A pattern needs
 * that range because it has to know where to stop; a single class does not. Repeating patterns are previewed (nothing saved) before they are created and can be ended from a date; to change one, end it and create the new pattern (the server also offers change-timetable, which has no screen yet).
 */
export function TimetablePanel({batchId, mode, rooms, onChanged, courseWeeks}: {batchId: string; mode: string; rooms: any[]; onChanged: () => void; courseWeeks?: number}) {
  const [rules, setRules] = useState<any[]>([]), [days, setDays] = useState<number[]>([]), [kind, setKind] = useState<'one' | 'repeat'>('one'), [until, setUntil] = useState<'weeks' | 'date'>('weeks'), [busy, setBusy] = useState(false);
  const [hc, setHc] = useState<any[]>([]), [pv, setPv] = useState<any>(null), [msg, setMsg] = useState<{t: 'ok' | 'err'; m: string} | null>(null), [conf, setConf] = useState<any[]>([]);
  const load = () => { api('/api/ops?op=timetables&id=' + batchId).then(d => setRules(d.timetables)).catch(e => { setRules([]); setMsg({t: 'err', m: 'The existing patterns could not be loaded: ' + e.message}); }); api('/api/ops?op=holiday-conflicts').then(d => setHc(d.classes.filter((c: any) => c.batch))).catch(() => { setHc([]); setMsg(m => m ?? {t: 'err', m: 'Holiday clashes could not be checked. Reload before relying on this timetable.'}); }); };
  useEffect(() => { setPv(null); setMsg(null); void load(); }, [batchId]);

  const read = (form: HTMLFormElement) => {
    const f = new FormData(form), [h, m] = String(f.get('time')).split(':').map(Number), from = String(f.get('from'));
    const to = until === 'weeks' ? addDays(from, Math.max(1, Number(f.get('weeks') || 1)) * 7 - 1) : String(f.get('to'));
    return {weekdays: days, startMinute: h * 60 + m, durationMinutes: Math.round(Number(f.get('hours')) * 60), roomId: String(f.get('room') || '') || undefined, topic: String(f.get('topic') || ''), from, to};
  };
  async function scheduleOne(form: HTMLFormElement) {
    const f = new FormData(form), start = fromIstInput(`${f.get('date')}T${f.get('time')}`), mins = Math.round(Number(f.get('hours')) * 60);
    setBusy(true); setMsg(null);
    try { await api('/api/ops', {action: 'schedule', batchId, starts: start, ends: start + mins * 60_000, roomId: String(f.get('room') || '') || undefined, topic: String(f.get('topic') || '')}, {reason: true}); setMsg({t: 'ok', m: `Class scheduled for ${ist(start)}.`}); form.reset(); await load(); onChanged(); }
    catch (e: any) { setMsg({t: 'err', m: e.message}); }
    finally { setBusy(false); }
  }
  const call = async (body: any, ok: (r: any) => string) => {
    setMsg(null); setConf([]); setBusy(true);
    try { const r = await api('/api/ops', body, {reason: true}); setMsg({t: 'ok', m: ok(r)}); await load(); onChanged(); return r; }
    catch (e: any) { setMsg({t: 'err', m: e.message}); }
    finally { setBusy(false); }
  };
  return (
    <section aria-labelledby="tt-h">
      <h3 id="tt-h">Schedule classes</h3>
      <p>Add one class on a date, or set a weekly pattern once and ADIVAS creates every class, skipping holidays and checking the trainer and room for clashes first.</p>
      <div className="ds-seg" role="group" aria-label="How to schedule"><button type="button" className={kind === 'one' ? 'on' : ''} aria-pressed={kind === 'one'} onClick={() => { setKind('one'); setPv(null); setMsg(null); }}>One class</button><button type="button" className={kind === 'repeat' ? 'on' : ''} aria-pressed={kind === 'repeat'} onClick={() => { setKind('repeat'); setMsg(null); }}>Repeat weekly</button></div>
      {msg && <p className={'st-msg ' + msg.t} role={msg.t === 'err' ? 'alert' : 'status'}>{msg.m}</p>}
      {!!conf.length && <p role="alert">Clashing dates: {[...new Set(conf.map((c: any) => `${c.date} (${c.kind})`))].join(', ')}</p>}
      {!!hc.length && <p role="alert"><strong>{hc.length} upcoming class(es) fall on a holiday:</strong> {hc.slice(0, 8).map((c: any) => `${c.batch} on ${c.day}`).join(', ')}. Move or cancel them in the class list.</p>}
      {kind === 'one' ? <form className="bx-tt" onSubmit={e => { e.preventDefault(); void scheduleOne(e.currentTarget); }}>
        <label>Date<input name="date" type="date" min={today()} defaultValue={today()} required /></label>
        <label>Start time (India)<input name="time" type="time" defaultValue="18:00" required /></label>
        <label>Hours<input name="hours" type="number" min={0.25} max={12} step={0.25} defaultValue={2} required /></label>
        {mode !== 'online' && <label>Room or lab<select name="room" required={mode === 'offline'} defaultValue="">{mode === 'hybrid' ? <option value="">Online (no room)</option> : <option value="" disabled>Choose a room…</option>}{rooms.map((r: any) => <option key={r.id} value={r.id}>{r.name} · {roomLabel(r.kind)} · {r.capacity} seats</option>)}</select></label>}
        <label>Topic <span>(optional)</span><input name="topic" maxLength={200} /></label>
        <p><button type="submit" disabled={busy}>{busy ? 'Scheduling…' : 'Schedule class'}</button></p>
      </form> : <form className="bx-tt" onSubmit={async e => { e.preventDefault(); if (!days.length) { setMsg({t: 'err', m: 'Choose at least one day of the week.'}); return; } const body = {action: 'preview-timetable', batchId, ...read(e.currentTarget)}; try { setPv(await api('/api/ops', body, {reason: true})); setMsg(null); } catch (x: any) { setPv(null); setMsg({t: 'err', m: x.message}); } }}>
        <fieldset className="ds-days"><legend>Days</legend><div className="ds-days__row">{dayNames.map((d, i) => <label key={d} className="ds-day"><input type="checkbox" checked={days.includes(i + 1)} onChange={e => { setPv(null); setDays(e.target.checked ? [...days, i + 1] : days.filter(x => x !== i + 1)); }} /> <span>{d}</span></label>)}</div></fieldset>
        <label>Start time (India)<input name="time" type="time" defaultValue="18:00" required /></label>
        <label>Hours<input name="hours" type="number" min={0.25} max={12} step={0.25} defaultValue={2} required /></label>
        {mode !== 'online' && <label>Room or lab<select name="room" required={mode === 'offline'} defaultValue="">{mode === 'hybrid' ? <option value="">Online (no room)</option> : <option value="" disabled>Choose a room…</option>}{rooms.map((r: any) => <option key={r.id} value={r.id}>{r.name} · {roomLabel(r.kind)} · {r.capacity} seats</option>)}</select></label>}
        <label>Topic <span>(optional)</span><input name="topic" maxLength={200} /></label>
        <label>Starting on<input name="from" type="date" min={today()} defaultValue={today()} required onChange={() => setPv(null)} /></label>
        <label>Runs<select value={until} onChange={e => { setUntil(e.target.value as 'weeks' | 'date'); setPv(null); }}><option value="weeks">For a number of weeks</option><option value="date">Until a date</option></select></label>
        {until === 'weeks' ? <label>Number of weeks<input name="weeks" type="number" min={1} max={52} defaultValue={courseWeeks && courseWeeks <= 52 ? courseWeeks : 4} required onChange={() => setPv(null)} /></label> : <label>Last date<input name="to" type="date" required onChange={() => setPv(null)} /></label>}
        <p><button type="submit" disabled={busy}>Preview</button></p>
        {pv && <div role="status"><p><strong>{classes(pv.classes.length)}</strong> would be created.{!!pv.skippedHolidays.length && <> Skipped for holidays: {pv.skippedHolidays.join(', ')}.</>}</p>
          {!!pv.conflicts.length && <p role="alert">Clashes on: {[...new Set(pv.conflicts.map((c: any) => `${c.date} (${c.kind})`))].join(', ')}. Nothing is created unless you choose to skip them.</p>}
          <details><summary>Show the classes</summary><ul>{pv.classes.map((c: any) => <li key={c.date}>{ist(c.starts)}</li>)}</ul></details>
          <p><button type="button" disabled={busy || !pv.classes.length || !!pv.conflicts.length} onClick={e => { const form = (e.currentTarget.closest('form') as HTMLFormElement); void call({action: 'create-timetable', batchId, ...read(form)}, r => `Created ${classes(r.created)}.`).then(r => r && setPv(null)); }}>Create {classes(pv.classes.length)}</button>{' '}
            {!!pv.conflicts.length && <button type="button" className="sec" disabled={busy} onClick={e => { const form = (e.currentTarget.closest('form') as HTMLFormElement); void call({action: 'create-timetable', batchId, skipConflicts: true, ...read(form)}, r => `Created ${classes(r.created)}; skipped ${r.skippedConflicts.length} clashing date${r.skippedConflicts.length === 1 ? '' : 's'}.`).then(r => r && setPv(null)); }}>Create, skipping clashing dates</button>}</p></div>}
      </form>}
      {!!rules.length && <><h4>Patterns for this batch</h4><ul>{rules.map(r => <li key={r.id} style={{margin: '0 0 8px'}}>
        {r.weekdays.map((d: number) => dayNames[d - 1]).join('/')} {hhmm(r.startMinute)} for {r.durationMinutes / 60} h{r.room ? ` in ${r.room}` : ''} · {r.from} to {r.to} · <strong>{r.status}</strong> · {classes(Number(r.classes))}{' '}
        {r.status === 'active' && <button className="sec" onClick={() => { const d = prompt('End this pattern from which date? (YYYY-MM-DD). Classes from that date that nobody has edited and that have no attendance are removed.'); if (d) void call({action: 'end-timetable', ruleId: r.id, fromDate: d}, x => `Ended. ${x.removed} future class(es) removed${x.keptEditedClasses.length ? `; ${x.keptEditedClasses.length} edited class(es) kept` : ''}.`); }}>End from a date…</button>}
      </li>)}</ul></>}
    </section>
  );
}
