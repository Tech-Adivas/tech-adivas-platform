'use client';
import {useEffect, useRef, useState} from 'react';
import {Gate, Msg, api, useLoad} from '@/app/portal-kit';
import {MessageSquare} from 'lucide-react';
import {Card, Empty, PageHeader} from '@/app/ds';

const kindLabel: Record<string, string> = {technical: 'Technical (from your course)', behavioural: 'Behavioural (workplace situations)'};

export default function Interview() {
  const st = useLoad<any>('/api/interview?op=status');
  const courses = useLoad<any>('/api/learn?op=dashboard');
  const [sid, setSid] = useState<string | null>(null), [view, setView] = useState<any>(null);
  const [course, setCourse] = useState(''), [kind, setKind] = useState('technical'), [text, setText] = useState('');
  const [busy, setBusy] = useState(false), [msg, setMsg] = useState<{t: 'ok' | 'err'; m: string} | null>(null);
  const end = useRef<HTMLDivElement>(null);
  const open = async (id: string) => { setSid(id); setView(await api('/api/interview?op=session&id=' + id)); };
  useEffect(() => { if (st.data?.openSessionId && !sid) void open(st.data.openSessionId); }, [st.data]);
  useEffect(() => { end.current?.scrollIntoView({block: 'nearest'}); }, [view?.turns?.length]);
  const run = async (fn: () => Promise<any>) => { setBusy(true); setMsg(null); try { return await fn(); } catch (e) { setMsg({t: 'err', m: (e as Error).message}); } finally { setBusy(false); } };

  const enrolled: any[] = courses.data?.courses || [];
  const d = st.data;
  return (
    <>
      
      <main id="main" className="st ds-page">
        <PageHeader eyebrow="Grow" title="Mock interview" />
        <Gate state={st.state} error={st.error}>{d && <>
          <Msg m={msg} />
          {!d.available && <Card><Empty icon={MessageSquare} title="Mock interviews are not switched on yet" text="Ask your trainer about interview practice in class. This page will show your practice sessions when the feature is on." /></Card>}
          {d.available && !d.consented && <section aria-labelledby="how">
            <h2 id="how">How this works</h2>
            <ul>
              <li>This is <strong>practice only</strong>. An AI plays the interviewer and asks {d.total} questions, one at a time. It is not a real employer and does not know any company&apos;s real questions.</li>
              <li>You get written feedback on what you said. <strong>There is no score or rating</strong>, and nothing is shared with your trainer, your institute or anyone else.</li>
              <li>Your answers are sent to an AI service to produce the questions and feedback, without your name or contact details. The interview is kept for 90 days, and you can delete it at any time.</li>
              <li>The AI can be wrong. Treat feedback as a starting point and talk to your trainer.</li>
            </ul>
            <button disabled={busy} onClick={() => run(async () => { await api('/api/interview', {action: 'consent'}); st.reload(); })}>I understand and want to practise</button>
          </section>}

          {d.available && d.consented && !view && <section aria-labelledby="new">
            <h2 id="new">Start an interview</h2>
            {!enrolled.length ? <p>You need to be enrolled in a course to practise.</p> : <form onSubmit={e => { e.preventDefault(); void run(async () => { const r = await api('/api/interview', {action: 'start', courseId: course || enrolled[0].courseId, kind}); await open(r.id); }); }}>
              <label>Course<select value={course} onChange={e => setCourse(e.target.value)}>{enrolled.map((c: any) => <option key={c.courseId} value={c.courseId}>{c.title}</option>)}</select></label>
              <label>Type<select value={kind} onChange={e => setKind(e.target.value)}>{Object.entries(kindLabel).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
              <p><button type="submit" disabled={busy}>{busy ? 'Starting…' : 'Begin'}</button></p>
            </form>}
          </section>}

          {view && <section aria-label="Interview">
            <p><small>{view.course} · {kindLabel[view.kind]} · AI practice interviewer</small></p>
            <div role="log" aria-live="polite" style={{display: 'grid', gap: 8, margin: '8px 0'}}>
              {view.turns.map((t: any) => <div key={t.n} style={{justifySelf: t.role === 'candidate' ? 'end' : 'start', maxWidth: '90%', padding: '8px 12px', borderRadius: 12, background: t.role === 'candidate' ? '#fde8ea' : '#f4f4f5', whiteSpace: 'pre-wrap', overflowWrap: 'anywhere'}}>
                <span className="sr-only">{t.role === 'candidate' ? 'You: ' : 'Interviewer (AI): '}</span>{t.content}</div>)}
              <div ref={end} />
            </div>
            {view.status === 'active' && <form onSubmit={e => { e.preventDefault(); void run(async () => { const r = await api('/api/interview', {action: 'answer', id: sid, answer: text}); setText(''); await open(sid!); if (r.done && !r.feedback) setMsg({t: 'err', m: 'The feedback is not ready. Use “Try feedback again”.'}); }); }}>
              <label>Your answer<textarea rows={5} maxLength={2000} value={text} onChange={e => setText(e.target.value)} style={{width: '100%'}} /></label>
              <p><button type="submit" disabled={busy || !text.trim()}>{busy ? 'Thinking…' : 'Send answer'}</button>{' '}
                <button type="button" className="sec" onClick={() => run(async () => { await api('/api/interview', {action: 'end', id: sid}); setView(null); setSid(null); st.reload(); })}>End interview</button></p>
            </form>}
            {view.status === 'awaiting_feedback' && <p><button disabled={busy} onClick={() => run(async () => { await api('/api/interview', {action: 'retry', id: sid}); await open(sid!); })}>Try feedback again</button></p>}
            {view.feedback && <article className="cc-week" aria-labelledby="fb">
              <h2 id="fb">Your feedback</h2>
              <p><small>AI-generated practice feedback, private to you. It is not an assessment and it is not a rating of you.</small></p>
              <p>{view.feedback.summary}</p>
              {!!view.feedback.strengths.length && <><h3>What went well</h3><ul>{view.feedback.strengths.map((x: string, i: number) => <li key={i}>{x}</li>)}</ul></>}
              {!!view.feedback.improvements.length && <><h3>What to work on</h3><ul>{view.feedback.improvements.map((x: string, i: number) => <li key={i}>{x}</li>)}</ul></>}
              {!!view.feedback.perAnswer.length && <><h3>Answer by answer</h3><ol>{view.feedback.perAnswer.map((x: string, i: number) => <li key={i}>{x}</li>)}</ol></>}
              {!!view.feedback.practiceNext.length && <><h3>Practise next</h3><ul>{view.feedback.practiceNext.map((x: string, i: number) => <li key={i}>{x}</li>)}</ul></>}
            </article>}
            {['complete', 'abandoned'].includes(view.status) && <p>
              <button onClick={() => { setView(null); setSid(null); st.reload(); }}>Back</button>{' '}
              <button className="sec" onClick={() => { if (confirm('Delete this interview and its feedback?')) void run(async () => { await api('/api/interview', {action: 'delete', id: sid}); setView(null); setSid(null); st.reload(); }); }}>Delete this interview</button></p>}
          </section>}
        </>}</Gate>
      </main>
    </>
  );
}
