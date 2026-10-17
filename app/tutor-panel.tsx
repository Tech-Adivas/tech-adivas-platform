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
      <div role="log" aria-live="polite" aria-label="Conversation" style={{maxHeight: 360, overflow: 'auto', display: 'grid', gap: 8, margin: '8px 0'}}>
        {st.messages.map(m => <div key={m.id} style={{justifySelf: m.role === 'user' ? 'end' : 'start', maxWidth: '90%', padding: '8px 12px', borderRadius: 12, background: m.role === 'user' ? '#fde8ea' : '#f4f4f5', whiteSpace: 'pre-wrap', overflowWrap: 'anywhere'}}>
          <span className="sr-only">{m.role === 'user' ? 'You: ' : 'Tutor (AI): '}</span>{m.content}
          {m.role === 'assistant' && <div><small><button className="sec" onClick={async () => { const reason = prompt('What was wrong with this answer?'); if (!reason) return; try { await api('/api/tutor', {action: 'report', messageId: m.id, reason}); setNote('Thank you. Your trainers will review this answer.'); } catch (x) { setErr((x as Error).message); } }}>Report a problem</button></small></div>}
        </div>)}
        <div ref={end} />
      </div>
      {err && <p className="st-msg err" role="alert">{err}</p>}{note && <p className="st-msg ok" role="status">{note}</p>}
      <form onSubmit={send}>
        <label>Your question<textarea rows={3} maxLength={1000} value={text} onChange={e => setText(e.target.value)} style={{width: '100%'}} /></label>
        <p><button type="submit" disabled={busy || !text.trim()}>{busy ? 'Thinking…' : 'Ask'}</button>{' '}
          {!!st.messages.length && <button type="button" className="sec" onClick={async () => { if (confirm('Delete this whole conversation?')) { await api('/api/tutor', {action: 'clear', courseId}); await load(); } }}>Delete conversation</button>}</p>
      </form>
    </section>
  );
}
