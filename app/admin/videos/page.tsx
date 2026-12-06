'use client';
import {useEffect, useState} from 'react';
import {Video} from 'lucide-react';
import {Card, Chip, Empty, PageHeader, type Tone} from '@/app/ds';
import './videos.css';
import {Skeleton} from '@tech-adivas-tass/platform-kit/ui/skeleton';

async function call(url: string, body?: unknown) {
  const r = await fetch(url, body ? {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(body)} : {cache: 'no-store'});
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(j.error || 'Request failed'), {fields: j.fields || {}});
  return j;
}
const status: Record<string, [string, Tone]> = {draft: ['Draft', 'neutral'], in_review: ['Waiting for review', 'info'], published: ['Published', 'ok'], retired: ['Retired', 'warn']};
const check: Record<string, [string, Tone]> = {matched: ['On the ADIVAS channel', 'ok'], unconfirmed: ['Channel not confirmed', 'warn'], unreachable: ['Not checked (YouTube unreachable)', 'warn']};
const clock = (s: number | null) => (s ? `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}` : 'length not set');
/** "12:30", "1:02:03" or a plain number of seconds. */
const seconds = (t: string): number | null | 'bad' => { const s = t.trim(); if (!s) return null; if (/^\d+$/.test(s)) return Number(s); const m = /^(?:(\d+):)?(\d{1,2}):(\d{2})$/.exec(s); return m ? Number(m[1] || 0) * 3600 + Number(m[2]) * 60 + Number(m[3]) : 'bad'; };
const resText = (r: {title: string; url: string}[]) => r.map(x => `${x.title} | ${x.url}`).join('\n');
const textRes = (t: string) => t.split('\n').map(l => l.trim()).filter(Boolean).map(l => { const i = l.lastIndexOf('|'); return {title: l.slice(0, i).trim(), url: l.slice(i + 1).trim()}; });

export default function Videos() {
  const [courses, setCourses] = useState<any[] | null>(null), [denied, setDenied] = useState(false), [cid, setCid] = useState(''), [data, setData] = useState<any>(null);
  const [msg, setMsg] = useState<{t: 'ok' | 'err'; m: string} | null>(null), [busy, setBusy] = useState(false);
  const [link, setLink] = useState(''), [pv, setPv] = useState<any>(null), [fields, setFields] = useState<Record<string, string>>({}), [confirm, setConfirm] = useState(false);
  const [week, setWeek] = useState('1'), [mod, setMod] = useState(''), [title, setTitle] = useState(''), [desc, setDesc] = useState(''), [dur, setDur] = useState('');
  const [edit, setEdit] = useState<any>(null);
  const course = courses?.find(c => c.id === cid);
  const fail = (e: any) => { setFields(e.fields || {}); setMsg({t: 'err', m: e.message}); };
  const loadList = (id: string) => call('/api/video?op=list&course=' + encodeURIComponent(id)).then(setData).catch(fail);
  useEffect(() => { call('/api/video?op=courses').then(d => { setCourses(d.courses); if (d.courses[0]) setCid(d.courses[0].id); }).catch(e => { if (/permission|Sign in/i.test(e.message)) setDenied(true); else setMsg({t: 'err', m: e.message}); }); }, []);
  useEffect(() => { if (cid) { setData(null); void loadList(cid); } }, [cid]);   // eslint-disable-line react-hooks/exhaustive-deps
  const run = async (fn: () => Promise<unknown>, ok: string) => { setBusy(true); try { await fn(); setMsg({t: 'ok', m: ok}); setFields({}); await loadList(cid); return true; } catch (e) { fail(e); return false; } finally { setBusy(false); } };

  const checkLink = async () => {
    setBusy(true); setMsg(null); setFields({}); setPv(null); setConfirm(false);
    try { const p = await call('/api/video?op=preview&link=' + encodeURIComponent(link)); setPv(p); if (p.title && !title) setTitle(p.title); } catch (e) { fail(e); } finally { setBusy(false); }
  };
  const add = async (e: React.FormEvent) => {
    e.preventDefault(); const d = seconds(dur); if (d === 'bad') return setFields({duration: 'Write the length as 12:30, or in seconds.'});
    const ok = await run(() => call('/api/video', {op: 'add', courseId: cid, week: Number(week), module: mod, link, title, description: desc, durationSeconds: d, confirmUnverified: confirm}), 'Video added as a draft. Send it for review when it is ready.');
    if (ok) { setLink(''); setPv(null); setTitle(''); setDesc(''); setDur(''); setConfirm(false); }
  };
  const saveEdit = async (e: React.FormEvent) => {
    e.preventDefault(); const d = seconds(edit.dur); if (d === 'bad') return setFields({duration: 'Write the length as 12:30, or in seconds.'});
    if (edit.status === 'published' && !confirm_('Editing a published video takes it back to draft, and learners stop seeing it until it is reviewed and published again. Continue?')) return;
    const ok = await run(() => call('/api/video', {op: 'update', id: edit.id, title: edit.title, description: edit.description, module: edit.module, durationSeconds: d, transcript: edit.transcript, resources: textRes(edit.resources), confirmUnpublish: true}), 'Saved.');
    if (ok) setEdit(null);
  };
  const confirm_ = (t: string) => window.confirm(t);
  const move = (w: number, id: string, by: number) => { const ids = data.videos.filter((v: any) => v.week === w && v.status !== 'retired').map((v: any) => v.id), i = ids.indexOf(id), j = i + by; if (j < 0 || j >= ids.length) return; [ids[i], ids[j]] = [ids[j], ids[i]]; void run(() => call('/api/video', {op: 'reorder', courseId: cid, week: w, ids}), 'Order saved.'); };

  if (denied) return <main id="main" className="ds-page"><PageHeader title="Module videos" /><p role="alert">You do not have access to module videos.</p></main>;
  if (!courses) return <main id="main" className="ds-page"><PageHeader title="Module videos" />{msg?.m ? <p role="status">{msg?.m}</p> : <Skeleton />}</main>;
  const weeks: number[] = data ? [...new Set<number>(data.videos.map((v: any) => v.week))].sort((a, b) => a - b) : [];
  return (
    <main id="main" className="ds-page">
      <PageHeader eyebrow="Teaching" title="Module videos" subtitle="Attach recorded videos to the weeks of a course. Learners see a video only when its week has opened for them and a second person has published it." />
      <div className="vd-banner" role="note"><p><strong>Pilot hosting on YouTube (unlisted).</strong> Anyone who has the link could watch the video; learners never see the link, and their name is shown over the player. Our own storage comes later.</p><p>Set each video to Unlisted, with comments off, embedding allowed, ads and monetisation off, and captions on. Never upload personal data, learner faces or voices, or anything confidential.</p></div>
      {msg && <p className={'st-msg ' + msg.t} role={msg.t === 'err' ? 'alert' : 'status'}>{msg.m}</p>}
      {!courses.length ? <Empty icon={Video} title="No courses to show" text="Trainers see the courses they teach. Ask the academic head to assign you to a course." /> : <>
      <div className="vd-pick"><label>Course<select value={cid} onChange={e => { setCid(e.target.value); setEdit(null); setMsg(null); }}>{courses.map(c => <option key={c.id} value={c.id}>{c.title} ({c.published} published)</option>)}</select></label></div>

      <Card title="Add a YouTube video" className="ds-mb">
        <form className="vd-form" onSubmit={add} noValidate>
          <label>YouTube link or video id<input value={link} onChange={e => { setLink(e.target.value); setPv(null); }} placeholder="https://youtu.be/…" aria-invalid={!!fields.link} aria-describedby="vd-link-h" autoComplete="off" maxLength={300} />
            <span id="vd-link-h" className={fields.link ? 'bad' : 'hint'} role={fields.link ? 'alert' : undefined}>{fields.link || 'The link is checked with YouTube and is not saved; only the video id is kept.'}</span></label>
          <div><button type="button" className="ds-btn" disabled={busy || !link.trim()} onClick={checkLink}>Check link</button></div>
          {pv && <div className="vd-preview" role="status">{pv.thumbnail ? <img src={pv.thumbnail} alt="" /> : <div />}<div><strong>{pv.title || 'Title not available'}</strong><br /><small>{pv.authorName}</small><br /><Chip tone={check[pv.check][1]}>{check[pv.check][0]}</Chip></div></div>}
          {pv && pv.check !== 'matched' && <label className="check"><input type="checkbox" checked={confirm} onChange={e => setConfirm(e.target.checked)} aria-invalid={!!fields.confirm} /><span>I confirm this video is on the ADIVAS YouTube channel{fields.confirm && <span className="bad" role="alert"> {fields.confirm}</span>}</span></label>}
          <div className="row">
            <label>Week<select value={week} onChange={e => setWeek(e.target.value)}>{Array.from({length: course?.weeks || 1}, (_, i) => <option key={i} value={i + 1}>Week {i + 1}</option>)}</select>{fields.week && <span className="bad" role="alert">{fields.week}</span>}</label>
            <label>Module name (optional)<input value={mod} onChange={e => setMod(e.target.value)} maxLength={120} /></label>
            <label>Length<input value={dur} onChange={e => setDur(e.target.value)} placeholder="12:30" inputMode="numeric" aria-invalid={!!fields.duration} />{fields.duration && <span className="bad" role="alert">{fields.duration}</span>}</label>
          </div>
          <label>Title<input value={title} onChange={e => setTitle(e.target.value)} maxLength={150} aria-invalid={!!fields.title} />{fields.title && <span className="bad" role="alert">{fields.title}</span>}</label>
          <label>Description (optional)<textarea value={desc} onChange={e => setDesc(e.target.value)} maxLength={2000} /></label>
          <div><button type="submit" className="ds-btn primary" disabled={busy || !link.trim()}>{busy ? 'Working…' : 'Add as draft'}</button></div>
        </form>
      </Card>

      {!data ? <p role="status">Loading videos…</p> : !data.videos.length ? <Empty icon={Video} title="No videos for this course yet" text="Add the first one above. It stays a draft until a second person publishes it." /> : weeks.map(w => {
        const vs = data.videos.filter((v: any) => v.week === w), live = vs.filter((v: any) => v.status !== 'retired');
        return <section key={w} aria-label={`Week ${w}`}><h2 className="vd-week">Week {w}</h2>
          <ul className="vd-list">{vs.map((v: any) => {
            const own = v.createdBy === data.me, i = live.findIndex((x: any) => x.id === v.id);
            return <li key={v.id}><div className="vd-row">{v.thumbnail ? <img src={v.thumbnail} alt="" loading="lazy" /> : <div />}<div>
              <p className="vd-title">{v.title}</p>
              <p className="vd-sub"><Chip tone={status[v.status][1]}>{status[v.status][0]}</Chip> {v.source === 'drive' ? <Chip tone="info">Live class recording (Drive)</Chip> : <Chip tone={check[v.channelCheck][1]}>{check[v.channelCheck][0]}</Chip>} · {clock(v.durationSeconds)}{v.module ? ` · ${v.module}` : ''}</p>
              <p className="vd-sub">Added by {v.creator}{v.reviewer ? `, published by ${v.reviewer}` : ''}{v.status === 'published' ? ` · ${v.learners} started, ${v.completed} complete` : ''}</p>
              <div className="vd-acts">
                {v.status !== 'retired' && <button className="ds-btn" disabled={busy} onClick={() => { setFields({}); setEdit({id: v.id, status: v.status, title: v.title, description: v.description, module: v.module, dur: v.durationSeconds ? String(v.durationSeconds) : '', transcript: v.transcript, resources: resText(v.resources)}); }}>Edit</button>}
                {v.status !== 'retired' && <button className="ds-btn" disabled={busy || i <= 0} onClick={() => move(w, v.id, -1)} aria-label={`Move ${v.title} up`}>Move up</button>}
                {v.status !== 'retired' && <button className="ds-btn" disabled={busy || i < 0 || i >= live.length - 1} onClick={() => move(w, v.id, 1)} aria-label={`Move ${v.title} down`}>Move down</button>}
                {v.status === 'draft' && <button className="ds-btn primary" disabled={busy} onClick={() => run(() => call('/api/video', {op: 'submit', id: v.id}), 'Sent for review.')}>Send for review</button>}
                {v.status === 'in_review' && (data.canPublish ? (own ? <small className="vd-sub">You added this, so a different person must publish it.</small> : <>
                  <button className="ds-btn primary" disabled={busy} onClick={() => run(() => call('/api/video', {op: 'publish', id: v.id}), 'Published. Learners can see it when the week has opened for them.')}>Publish</button>
                  <button className="ds-btn" disabled={busy} onClick={() => run(() => call('/api/video', {op: 'reject', id: v.id}), 'Sent back to draft.')}>Send back</button></>) : <small className="vd-sub">Waiting for the academic head or super administrator.</small>)}
                {v.status !== 'retired' && <button className="ds-btn" disabled={busy} onClick={() => { if (confirm_(`Retire "${v.title}"? Learners will stop seeing it.`)) void run(() => call('/api/video', {op: 'retire', id: v.id}), 'Retired.'); }}>Retire</button>}
              </div></div></div>
              {edit?.id === v.id && <form className="vd-form vd-edit" onSubmit={saveEdit} noValidate>
                <label>Title<input value={edit.title} onChange={e => setEdit({...edit, title: e.target.value})} maxLength={150} />{fields.title && <span className="bad" role="alert">{fields.title}</span>}</label>
                <div className="row"><label>Module name<input value={edit.module} onChange={e => setEdit({...edit, module: e.target.value})} maxLength={120} /></label>
                  <label>Length<input value={edit.dur} onChange={e => setEdit({...edit, dur: e.target.value})} placeholder="12:30" />{fields.duration && <span className="bad" role="alert">{fields.duration}</span>}</label></div>
                <label>Description<textarea value={edit.description} onChange={e => setEdit({...edit, description: e.target.value})} maxLength={2000} /></label>
                <label>Transcript<textarea rows={6} value={edit.transcript} onChange={e => setEdit({...edit, transcript: e.target.value})} maxLength={60000} />{fields.t && <span className="bad" role="alert">{fields.t}</span>}</label>
                <label>Resources <span className="hint">One per line: Title | https://link</span><textarea rows={3} value={edit.resources} onChange={e => setEdit({...edit, resources: e.target.value})} />{(fields.title || fields.url) && !fields.t && <span className="bad" role="alert">{fields.url || ''}</span>}{fields.resources && <span className="bad" role="alert">{fields.resources}</span>}</label>
                {edit.status !== 'draft' && <p className="vd-sub">Saving takes this video back to draft for a new review.</p>}
                <div className="vd-acts"><button type="submit" className="ds-btn primary" disabled={busy}>Save</button><button type="button" className="ds-btn" onClick={() => setEdit(null)}>Cancel</button></div>
              </form>}</li>; })}</ul></section>; })}
      </>}
    </main>
  );
}
