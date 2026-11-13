'use client';
import {useEffect, useState} from 'react';
import {api} from '@/app/portal-kit';
import {roomLabel} from '@/lib/batch-labels';

const dayNames = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const hhmm = (m: number) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
const ist = (ms: number) => new Date(ms).toLocaleString('en-IN', {timeZone: 'Asia/Kolkata', weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit'});

/** Weekly pattern builder for one batch: preview (nothing saved), then create. Existing patterns can be changed or ended from a date. */
export function TimetablePanel({batchId, mode, rooms, onChanged}: {batchId: string; mode: string; rooms: any[]; onChanged: () => void}) {
  const [rules, setRules] = useState<any[]>([]), [days, setDays] = useState<number[]>([1, 3, 5]);
  const [hc, setHc] = useState<any[]>([]), [pv, setPv] = useState<any>(null), [msg, setMsg] = useState<{t: 'ok' | 'err'; m: string} | null>(null), [conf, setConf] = useState<any[]>([]);
  const load = () => { api('/api/ops?op=timetables&id=' + batchId).then(d => setRules(d.timetables)).catch(() => setRules([])); api('/api/ops?op=holiday-conflicts').then(d => setHc(d.classes.filter((c: any) => c.batch))).catch(() => setHc([])); };
  useEffect(() => { setPv(null); setMsg(null); void load(); }, [batchId]);

  const read = (form: HTMLFormElement) => {
    const f = new FormData(form), [h, m] = String(f.get('time')).split(':').map(Number);
    return {weekdays: days, startMinute: h * 60 + m, durationMinutes: Math.round(Number(f.get('hours')) * 60), roomId: String(f.get('room') || '') || undefined, topic: String(f.get('topic') || ''), from: String(f.get('from')), to: String(f.get('to'))};
  };
  const call = async (body: any, ok: (r: any) => string) => {
    setMsg(null); setConf([]);
    try { const r = await api('/api/ops', body); setMsg({t: 'ok', m: ok(r)}); await load(); onChanged(); return r; }
    catch (e: any) { setMsg({t: 'err', m: e.message}); }
  };
  return (
    <section aria-labelledby="tt-h">
      <h3 id="tt-h">Weekly timetable</h3>
      <p>Set the pattern once and ADIVAS creates every class, skipping holidays and checking the trainer and room for clashes first.</p>
      {msg && <p className={'st-msg ' + msg.t} role={msg.t === 'err' ? 'alert' : 'status'}>{msg.m}</p>}
      {!!conf.length && <p role="alert">Clashing dates: {[...new Set(conf.map((c: any) => `${c.date} (${c.kind})`))].join(', ')}</p>}
      {!!hc.length && <p role="alert"><strong>{hc.length} upcoming class(es) fall on a holiday:</strong> {hc.slice(0, 8).map((c: any) => `${c.batch} on ${c.day}`).join(', ')}. Move or cancel them in the class list.</p>}
      <form className="bx-tt" onSubmit={async e => { e.preventDefault(); const body = {action: 'preview-timetable', batchId, ...read(e.currentTarget)}; try { setPv(await api('/api/ops', body)); setMsg(null); } catch (x: any) { setPv(null); setMsg({t: 'err', m: x.message}); } }}>
        <fieldset className="ds-days"><legend>Days</legend><div className="ds-days__row">{dayNames.map((d, i) => <label key={d} className="ds-day"><input type="checkbox" checked={days.includes(i + 1)} onChange={e => setDays(e.target.checked ? [...days, i + 1] : days.filter(x => x !== i + 1))} /> <span>{d}</span></label>)}</div></fieldset>
        <label>Start time (India)<input name="time" type="time" defaultValue="18:00" required /></label>
        <label>Hours<input name="hours" type="number" min={0.25} max={12} step={0.25} defaultValue={2} required /></label>
        {mode !== 'online' && <label>Room or lab<select name="room" required={mode === 'offline'} defaultValue="">{mode === 'hybrid' ? <option value="">Online (no room)</option> : <option value="" disabled>Choose a room…</option>}{rooms.map((r: any) => <option key={r.id} value={r.id}>{r.name} · {roomLabel(r.kind)} · {r.capacity} seats</option>)}</select></label>}
        <label>Topic <span>(optional)</span><input name="topic" maxLength={200} /></label>
        <label>First date<input name="from" type="date" required /></label><label>Last date<input name="to" type="date" required /></label>
        <p><button type="submit">Preview</button></p>
        {pv && <div role="status"><p><strong>{pv.classes.length} classes</strong> would be created.{!!pv.skippedHolidays.length && <> Skipped for holidays: {pv.skippedHolidays.join(', ')}.</>}</p>
          {!!pv.conflicts.length && <p role="alert">Clashes on: {[...new Set(pv.conflicts.map((c: any) => `${c.date} (${c.kind})`))].join(', ')}. Nothing is created unless you choose to skip them.</p>}
          <details><summary>Show the classes</summary><ul>{pv.classes.map((c: any) => <li key={c.date}>{ist(c.starts)}</li>)}</ul></details>
          <p><button type="button" onClick={e => { const form = (e.currentTarget.closest('form') as HTMLFormElement); void call({action: 'create-timetable', batchId, ...read(form)}, r => `Created ${r.created} classes.`).then(r => r && setPv(null)).catch(() => {}); }} disabled={!pv.classes.length}>Create {pv.classes.length} classes</button>{' '}
            {!!pv.conflicts.length && <button type="button" className="sec" onClick={e => { const form = (e.currentTarget.closest('form') as HTMLFormElement); void call({action: 'create-timetable', batchId, skipConflicts: true, ...read(form)}, r => `Created ${r.created} classes; skipped ${r.skippedConflicts.length} clashing date(s).`).then(r => r && setPv(null)); }}>Create, skipping clashing dates</button>}</p></div>}
      </form>
      {!!rules.length && <><h4>Patterns for this batch</h4><ul>{rules.map(r => <li key={r.id} style={{margin: '0 0 8px'}}>
        {r.weekdays.map((d: number) => dayNames[d - 1]).join('/')} {hhmm(r.startMinute)} for {r.durationMinutes / 60} h{r.room ? ` in ${r.room}` : ''} · {r.from} to {r.to} · <strong>{r.status}</strong> · {r.classes} classes{' '}
        {r.status === 'active' && <button className="sec" onClick={() => { const d = prompt('End this pattern from which date? (YYYY-MM-DD). Classes from that date that nobody has edited and that have no attendance are removed.'); if (d) void call({action: 'end-timetable', ruleId: r.id, fromDate: d}, x => `Ended. ${x.removed} future class(es) removed${x.keptEditedClasses.length ? `; ${x.keptEditedClasses.length} edited class(es) kept` : ''}.`); }}>End from a date…</button>}
      </li>)}</ul></>}
    </section>
  );
}
