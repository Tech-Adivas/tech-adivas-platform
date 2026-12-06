'use client';
import {useCallback, useEffect, useState} from 'react';

type Asset = {id: string; name: string; size: number; created: number; by: string};
const kb = (n: number) => (n >= 1048576 ? (n / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(n / 1024)) + ' KB');

/** Teaching files of one course: add, replace (same id, so lesson links keep working) and delete. */
export function TeachingFiles({courseId}: {courseId: string}) {
  const [files, setFiles] = useState<Asset[] | null>(null);
  const [msg, setMsg] = useState<{t: 'ok' | 'err'; m: string} | null>(null);
  const [busy, setBusy] = useState(false);
  const load = useCallback(async () => {
    try { const r = await fetch('/api/files?op=assets&courseId=' + encodeURIComponent(courseId)), j = await r.json(); if (!r.ok) throw new Error(j.error); setFiles(j.files); }
    catch (e) { setFiles([]); setMsg({t: 'err', m: (e as Error).message}); }
  }, [courseId]);
  useEffect(() => { void load(); }, [load]);
  async function send(fd: FormData, done: string) {
    setBusy(true); setMsg(null);
    try { const r = await fetch('/api/files', {method: 'POST', body: fd}), j = await r.json(); if (!r.ok) throw new Error(j.error); setMsg({t: 'ok', m: done.replace('{name}', j.name).replace('{id}', j.id)}); await load(); }
    catch (e) { setMsg({t: 'err', m: (e as Error).message}); } finally { setBusy(false); }
  }
  async function remove(f: Asset) {
    if (!confirm(`Delete "${f.name}"? Learners lose access to it straight away. Lessons that link to it will have nothing to download.`)) return;
    setBusy(true); setMsg(null);
    try { const r = await fetch('/api/files?id=' + encodeURIComponent(f.id), {method: 'DELETE'}), j = await r.json(); if (!r.ok) throw new Error(j.error); setMsg({t: 'ok', m: `Deleted "${f.name}".`}); await load(); }
    catch (e) { setMsg({t: 'err', m: (e as Error).message}); } finally { setBusy(false); }
  }
  return (
    <section className="tf" aria-label="Teaching files">
      <h3>Teaching files</h3>
      <p className="tf-help">PDF, slides, worksheets or datasets. Add a file to a lesson as a "file" resource using its id. Replacing a file keeps its id, so lessons need no change.</p>
      <label className="tf-add">Add a teaching file
        <input type="file" disabled={busy} onChange={e => { const f = e.target.files?.[0]; if (!f) return; const fd = new FormData(); fd.append('courseId', courseId); fd.append('files', f); void send(fd, 'Uploaded "{name}". Use this file id in a lesson resource: {id}'); e.target.value = ''; }} /></label>
      {msg && <p role={msg.t === 'err' ? 'alert' : 'status'} className={'st-msg ' + msg.t}>{msg.m}</p>}
      {files === null ? <p>Loading files…</p> : files.length === 0 ? <p className="tf-empty">No teaching files yet.</p> : (
        <ul className="tf-list">{files.map(f => (
          <li key={f.id}>
            <div><a href={'/api/files?id=' + encodeURIComponent(f.id)} download><b>{f.name}</b></a><small>{kb(f.size)} · added by {f.by} · id <code>{f.id}</code></small></div>
            <div className="tf-actions">
              <label className={'tf-btn' + (busy ? ' is-off' : '')}>Replace<input type="file" hidden disabled={busy} onChange={e => { const x = e.target.files?.[0]; if (!x) return; const fd = new FormData(); fd.append('replaceId', f.id); fd.append('files', x); void send(fd, 'Replaced with "{name}". The file id is unchanged.'); e.target.value = ''; }} /></label>
              <button type="button" className="tf-btn tf-danger" disabled={busy} onClick={() => void remove(f)}>Delete</button>
            </div>
          </li>))}</ul>)}
    </section>
  );
}
