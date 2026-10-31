'use client';
import {useCallback, useEffect, useState} from 'react';
import {Download, FileText} from 'lucide-react';

type Info = {source: 'upload' | 'built-in' | 'none'; name?: string; size?: number; created?: number; by?: string; builtIn: boolean};
const kb = (n: number) => (n >= 1048576 ? (n / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(n / 1024)) + ' KB');
const day = (ms: number) => new Date(ms).toLocaleDateString('en-IN', {day: 'numeric', month: 'short', year: 'numeric'});

/** The programme brochure visitors can request on the public site. Upload a PDF to replace it; removing the upload brings back the one that shipped with the release. */
export function BrochureManager({code}: {code: string}) {
  const [info, setInfo] = useState<Info | null>(null), [msg, setMsg] = useState<{t: 'ok' | 'err'; m: string} | null>(null), [busy, setBusy] = useState(false);
  const load = useCallback(async () => {
    try { const r = await fetch('/api/files?op=brochure&code=' + encodeURIComponent(code), {cache: 'no-store'}), j = await r.json(); if (!r.ok) throw new Error(j.error); setInfo(j); }
    catch (e) { setInfo(null); setMsg({t: 'err', m: (e as Error).message}); }
  }, [code]);
  useEffect(() => { void load(); }, [load]);
  async function upload(file: File) {
    setBusy(true); setMsg(null);
    try { const fd = new FormData(); fd.append('brochureFor', code); fd.append('files', file); const r = await fetch('/api/files', {method: 'POST', body: fd}), j = await r.json(); if (!r.ok) throw new Error(j.error); setMsg({t: 'ok', m: `Uploaded "${j.name}". Visitors now receive this brochure.`}); await load(); }
    catch (e) { setMsg({t: 'err', m: (e as Error).message}); } finally { setBusy(false); }
  }
  async function remove() {
    if (!confirm('Remove the uploaded brochure? Visitors will get the brochure that came with the release instead' + (info?.builtIn ? '.' : ', and there is none, so the download will be switched off.'))) return;
    setBusy(true); setMsg(null);
    try { const r = await fetch('/api/files?brochure=' + encodeURIComponent(code), {method: 'DELETE'}), j = await r.json(); if (!r.ok) throw new Error(j.error); setMsg({t: 'ok', m: 'The uploaded brochure was removed.'}); await load(); }
    catch (e) { setMsg({t: 'err', m: (e as Error).message}); } finally { setBusy(false); }
  }
  return (
    <section className="stl-brochure" aria-labelledby="bro-h">
      <div className="stl-brochure__head"><span className="stl-brochure__ico" aria-hidden="true"><FileText size={22} /></span>
        <div><h3 id="bro-h">Programme brochure</h3>
          <p>{!info ? 'Loading…' : info.source === 'upload' ? <>Uploaded: <b>{info.name}</b> ({kb(info.size!)}), added by {info.by} on {day(info.created!)}.</>
            : info.source === 'built-in' ? 'Using the brochure that came with the release. Upload a PDF to replace it.' : 'No brochure yet, so the download button is hidden on the public site. Upload a PDF to switch it on.'}</p></div></div>
      <div className="stl-brochure__act">
        <label className={'stl-open' + (busy ? ' is-off' : '')}>{info?.source === 'upload' ? 'Replace PDF' : 'Upload PDF'}<input type="file" accept="application/pdf,.pdf" hidden disabled={busy} onChange={e => { const f = e.target.files?.[0]; e.target.value = ''; if (f) void upload(f); }} /></label>
        {info?.source === 'upload' && <button type="button" className="stl-danger" disabled={busy} onClick={() => void remove()}>Remove upload</button>}
        {info && info.source !== 'none' && <a className="stl-ghost stl-brochure__dl" href={'/api/files?op=brochure-file&code=' + encodeURIComponent(code)} download><Download size={16} aria-hidden="true" /> Download current</a>}
      </div>
      {msg && <p role={msg.t === 'err' ? 'alert' : 'status'} className={'st-msg ' + msg.t}>{msg.m}</p>}
      <p className="tf-help">PDF only, up to 10 MB. Visitors still give their contact details before they can download it. Do not put the fee in the brochure.</p>
    </section>
  );
}
