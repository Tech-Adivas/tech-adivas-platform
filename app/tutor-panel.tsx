'use client';
import {useEffect, useRef, useState} from 'react';

async function api(url: string, body?: unknown) {
  const r = await fetch(url, body ? {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(body)} : {cache: 'no-store'});
  const j = await r.json();
  if (!r.ok) throw new Error(j.error || 'Request failed');
  return j;
}

/** Chat with the course tutor. Replies are shown as plain text only. */
export function TutorPanel({courseId}: {courseId: string}) {
  const [st, setSt] = useState<{messages: any[]; remainingToday: number; available: boolean} | null>(null);
  const [reporting, setReporting] = useState<string | null>(null), [reason, setReason] = useState(''), [confirmClear, setConfirmClear] = useState(false);
  const [off, setOff] = useState(''), [text, setText] = useState(''), [busy, setBusy] = useState(false), [err, setErr] = useState(''), [note, setNote] = useState('');
  const end = useRef<HTMLDivElement>(null);
  const load = () => api('/api/tutor?op=history&course=' + encodeURIComponent(courseId)).then(setSt).catch(e => setOff(e.message));
  useEffect(() => { void load(); }, [courseId]);
  useEffect(() => { end.current?.scrollIntoView({block: 'nearest'}); }, [st?.messages.length]);
  if (off) return <section aria-labelledby="tutor-h"><h2 id="tutor-h">Ask the tutor</h2><p>{off}</p></section>;
  if (!st) return null;
  if (!st.available) return <section aria-labelledby="tutor-h"><h2 id="tutor-h">Ask the tutor</h2><p>The AI tutor is not switched on yet. Ask your trainer in class.</p></section>;
  const send = async (e: React.FormEvent) => {
    e.preventDefault(); if (!text.trim() || busy) return;
    setBusy(true); setErr(''); setNote('');
    try { const r = await api('/api/tutor', {action: 'ask', courseId, message: text}); setText(''); await load(); if (r?.offTopic) setNote(r.reply); } catch (x) { setErr((x as Error).message); }
    setBusy(false);
  };
  return (
    <section aria-labelledby="tutor-h">
      <h2 id="tutor-h">Ask the tutor</h2>
      <p><small>An AI helper that answers questions about this course only, in simple English. It can make mistakes, so check important things with your trainer. It will give hints, not finished answers to assessed quizzes. {st.remainingToday} questions left today.</small></p>
      <div role="log" aria-live="polite" aria-label="Conversation" className="chat-log" style={{maxHeight: 360, overflow: 'auto'}}>
        {st.messages.map(m => <div key={m.id} className={m.role === 'user' ? 'chat-bubble me' : 'chat-bubble'}>
          <span className="sr-only">{m.role === 'user' ? 'You: ' : 'Tutor (AI): '}</span>{m.content}
          {m.role === 'assistant' && (reporting === m.id
            ? <form className="chat-report" onSubmit={async e => { e.preventDefault(); if (!reason.trim()) return; try { await api('/api/tutor', {action: 'report', messageId: m.id, reason: reason.trim()}); setNote('Thank you. Your trainers will review this answer.'); setReporting(null); setReason(''); } catch (x) { setErr((x as Error).message); } }}>
              <label>What was wrong with this answer?<textarea rows={2} maxLength={500} value={reason} onChange={e => setReason(e.target.value)} autoFocus /></label>
              <span><button type="submit" disabled={!reason.trim()}>Send report</button>{' '}<button type="button" className="sec" onClick={() => { setReporting(null); setReason(''); }}>Cancel</button></span>
            </form>
            : <div><small><button className="sec" onClick={() => { setReporting(m.id); setReason(''); }}>Report a problem</button></small></div>)}
        </div>)}
        <div ref={end} />
      </div>
      {err && <p className="st-msg err" role="alert">{err}</p>}{note && <p className="st-msg ok" role="status">{note}</p>}
      <form onSubmit={send}>
        <label>Your question<textarea rows={3} maxLength={1000} value={text} onChange={e => setText(e.target.value)} style={{width: '100%'}} /></label>
        <p><button type="submit" disabled={busy || !text.trim()}>{busy ? 'Thinking…' : 'Ask'}</button>{' '}
          {!!st.messages.length && (confirmClear
            ? <span role="alert">Delete this whole conversation? <button type="button" onClick={async () => { setConfirmClear(false); try { await api('/api/tutor', {action: 'clear', courseId}); await load(); } catch (x) { setErr((x as Error).message); } }}>Yes, delete</button>{' '}<button type="button" className="sec" onClick={() => setConfirmClear(false)}>Keep it</button></span>
            : <button type="button" className="sec" onClick={() => setConfirmClear(true)}>Delete conversation</button>)}</p>
      </form>
    </section>
  );
}
