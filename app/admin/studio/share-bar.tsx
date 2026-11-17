'use client';
import {useState} from 'react';
import {Download, Mail, MessageCircle} from 'lucide-react';

/**
 * Download or forward the curriculum PDF. On a phone the share sheet attaches the file to WhatsApp or the mail app. On a computer a link cannot attach a file,
 * so the PDF is downloaded first and WhatsApp Web or the mail app opens with the message ready: attach the downloaded file there.
 */
export function ShareBar({id, title, version}: {id: string; title: string; version: number | string}) {
  const [to, setTo] = useState(''), [busy, setBusy] = useState(''), [msg, setMsg] = useState<{t: 'ok' | 'err'; m: string} | null>(null);
  const href = '/api/studio?op=pdf&id=' + encodeURIComponent(id), name = 'adivas-' + title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60) + '-curriculum.pdf';
  const note = `Hello, here is the ${title} curriculum from ADIVAS School of Future Technologies, Madurai. For batch dates and enrolment, call 79044 90016.`;
  async function file() { const r = await fetch(href, {cache: 'no-store'}); if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error || 'The PDF could not be made.'); return new File([await r.blob()], name, {type: 'application/pdf'}); }
  function save(f: File) { const u = URL.createObjectURL(f), a = document.createElement('a'); a.href = u; a.download = f.name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 4000); }
  async function run(kind: 'download' | 'whatsapp' | 'email') {
    setBusy(kind); setMsg(null);
    try {
      const f = await file(), nav = navigator as Navigator & {canShare?: (d: ShareData) => boolean};
      if (kind !== 'download' && nav.share && nav.canShare?.({files: [f]})) { try { await nav.share({files: [f], title, text: note}); setMsg({t: 'ok', m: 'Shared.'}); return; } catch (e) { if ((e as Error).name === 'AbortError') return; } }
      save(f);
      if (kind === 'whatsapp') { const n = to.replace(/\D/g, ''), num = n.length === 10 ? '91' + n : n; window.open('https://wa.me/' + num + '?text=' + encodeURIComponent(note), '_blank', 'noopener'); setMsg({t: 'ok', m: 'The PDF is downloaded. Attach it in the WhatsApp chat that opened.'}); }
      else if (kind === 'email') { const em = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to.trim()) ? to.trim() : ''; window.location.href = 'mailto:' + em + '?subject=' + encodeURIComponent(title + ' curriculum | ADIVAS') + '&body=' + encodeURIComponent(note + '\n\nThe PDF is attached.'); setMsg({t: 'ok', m: 'The PDF is downloaded. Attach it to the email that opened.'}); }
      else setMsg({t: 'ok', m: 'Downloaded.'});
    } catch (e) { setMsg({t: 'err', m: (e as Error).message}); } finally { setBusy(''); }
  }
  return <section className="sb" aria-label="Share the curriculum" data-noprint>
    <div className="sb-main"><div><strong>Curriculum PDF</strong><small>Version {version} · branded, A4, ready to share</small></div>
      <div className="sb-act">
        <button type="button" className="sb-btn sb-pri" disabled={!!busy} onClick={() => void run('download')}><Download size={16} aria-hidden="true" /> {busy === 'download' ? 'Preparing…' : 'Download PDF'}</button>
        <button type="button" className="sb-btn sb-wa" disabled={!!busy} onClick={() => void run('whatsapp')}><MessageCircle size={16} aria-hidden="true" /> WhatsApp</button>
        <button type="button" className="sb-btn" disabled={!!busy} onClick={() => void run('email')}><Mail size={16} aria-hidden="true" /> Email</button>
      </div></div>
    <label className="sb-to"><span>Send to (optional)</span><input value={to} onChange={e => setTo(e.target.value)} inputMode="email" placeholder="Mobile number for WhatsApp, or email address" autoComplete="off" /></label>
    {msg && <p role={msg.t === 'err' ? 'alert' : 'status'} className={'sb-msg ' + msg.t}>{msg.m}</p>}
  </section>;
}
