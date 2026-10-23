'use client';
import {signInHref} from '@/lib/nav';
import {useCallback, useEffect, useRef, useState} from 'react';
import {Diagram} from '@/app/diagram';
import {ListChecks} from 'lucide-react';
import {Card, Empty, PageHeader} from '@/app/ds';

type Lang = 'en' | 'ta';
async function api(url: string, body?: unknown) {
  const r = await fetch(url, body ? {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(body)} : {cache: 'no-store'});
  const j = await r.json();
  if (!r.ok) throw Object.assign(new Error(j.error || 'Please try again.'), {status: r.status});
  return j;
}
const ui = {
  en: {unanswered: 'unanswered question(s).', closesAt: 'Closes', title: 'Quizzes and assessments', none: 'No quizzes are open for you right now.', start: 'Start', resume: 'Resume', attemptsLeft: 'attempts left', unlimited: 'unlimited practice', mins: 'minutes', questions: 'questions', time: 'Time left', submit: 'Submit my answers', confirm: 'Submit now? You cannot change your answers afterwards.', saved: 'Saved', saving: 'Saving…', retrying: 'Not saved, retrying…', submitFailed: 'Your answers could not be submitted. Check your connection, then try again.', retry: 'Try submitting again', leave: 'You have answers that are not saved yet.', result: 'Your result', hidden: 'Your answers were received. Results will be shown when your trainer releases them.', score: 'Score', passed: 'Passed', notPassed: 'Not passed yet', back: 'Back to quizzes', yours: 'Your answer', correct: 'Correct answer', why: 'Why', up: 'Move up', down: 'Move down', choose: 'Choose…', previous: 'Your previous attempts', pick: 'Select all that apply.', overridden: 'Marks adjusted by your trainer', late: 'Submitted after time ran out; only answers saved in time were marked.', signin: 'Sign in with your learner account to take quizzes.'},
  ta: {unanswered: 'பதிலளிக்காத கேள்வி(கள்).', closesAt: 'முடிவு நேரம்', title: 'வினாடி வினாக்கள் மற்றும் மதிப்பீடுகள்', none: 'இப்போது உங்களுக்கு திறந்த வினாடி வினா எதுவும் இல்லை.', start: 'தொடங்கு', resume: 'தொடர்க', attemptsLeft: 'முயற்சிகள் மீதம்', unlimited: 'வரம்பற்ற பயிற்சி', mins: 'நிமிடங்கள்', questions: 'கேள்விகள்', time: 'மீதமுள்ள நேரம்', submit: 'என் பதில்களைச் சமர்ப்பி', confirm: 'இப்போது சமர்ப்பிக்கவா? பிறகு பதில்களை மாற்ற முடியாது.', saved: 'சேமிக்கப்பட்டது', saving: 'சேமிக்கிறது…', retrying: 'சேமிக்கப்படவில்லை, மீண்டும் முயல்கிறது…', submitFailed: 'உங்கள் பதில்களைச் சமர்ப்பிக்க முடியவில்லை. இணைப்பைச் சரிபார்த்து மீண்டும் முயலவும்.', retry: 'மீண்டும் சமர்ப்பிக்க முயல்க', leave: 'சேமிக்கப்படாத பதில்கள் உள்ளன.', result: 'உங்கள் முடிவு', hidden: 'உங்கள் பதில்கள் பெறப்பட்டன. பயிற்றுநர் வெளியிடும்போது முடிவுகள் காட்டப்படும்.', score: 'மதிப்பெண்', passed: 'தேர்ச்சி', notPassed: 'இன்னும் தேர்ச்சி பெறவில்லை', back: 'வினாடி வினாக்களுக்குத் திரும்பு', yours: 'உங்கள் பதில்', correct: 'சரியான பதில்', why: 'ஏன்', up: 'மேலே', down: 'கீழே', choose: 'தேர்ந்தெடுங்கள்…', previous: 'உங்கள் முந்தைய முயற்சிகள்', pick: 'பொருந்தும் அனைத்தையும் தேர்ந்தெடுக்கவும்.', overridden: 'பயிற்றுநர் மதிப்பெண்ணைத் திருத்தியுள்ளார்', late: 'நேரம் முடிந்த பிறகு சமர்ப்பிக்கப்பட்டது; நேரத்திற்குள் சேமித்த பதில்கள் மட்டுமே மதிப்பிடப்பட்டன.', signin: 'வினாடி வினாக்களை எழுத உங்கள் கற்பவர் கணக்கில் உள்நுழையவும்.'},
};

export default function QuizPage() {
  const [wantLang, setLang] = useState<Lang>('en');
  const [list, setList] = useState<any[] | null>(null);
  const [past, setPast] = useState<any[]>([]);
  const [att, setAtt] = useState<any>(null);
  useEffect(() => { document.body.classList.toggle('focus-mode', !!att); return () => document.body.classList.remove('focus-mode'); }, [att]);   // the frame steps aside during a timed paper
  const [answers, setAnswers] = useState<Record<string, any>>({});
  const [result, setResult] = useState<any>(null);
  const [error, setError] = useState('');
  const [signedOut, setSignedOut] = useState(false);
  const [saveState, setSaveState] = useState<'' | 'saving' | 'saved' | 'retrying'>(''), [submitFailed, setSubmitFailed] = useState(false);
  const school = [att, result].some(x => x?.questions?.length && x.questions.every((q: any) => q.tier === 'school'));   // Tamil is offered on school-level papers only
  const lang: Lang = school ? wantLang : 'en', T = ui[lang];
  const [left, setLeft] = useState(0);
  const offset = useRef(0), dirty = useRef(false), submitting = useRef(false), autoFired = useRef(false), latest = useRef<Record<string, any>>({}), submitRef = useRef<(auto?: boolean) => Promise<void>>(async () => {});

  const load = useCallback(async () => {
    try { setList((await api('/api/quiz?op=available')).quizzes); setPast((await api('/api/quiz?op=attempts')).attempts); }
    catch (e: any) { if (e.status === 403) setSignedOut(true); else setError(e.message); }
  }, []);
  useEffect(() => { void load(); }, [load]);

  const begin = (a: any) => { offset.current = a.serverTime - Date.now(); setAtt(a); setAnswers(a.answers || {}); latest.current = a.answers || {}; dirty.current = false; autoFired.current = false; setSubmitFailed(false); setSaveState(''); setResult(null); setError(''); };
  async function start(id: string) { try { begin(await api('/api/quiz', {action: 'start', quizId: id})); } catch (e: any) { setError(e.message); } }

  async function submit(auto = false) {
    if (!att || submitting.current) return;
    const blank = att.questions.filter((q: any) => { const a = answers[q.id]; return q.type === 'mcq' ? a === undefined : q.type === 'multi' ? !(Array.isArray(a) && a.length) : q.type === 'match' ? !(Array.isArray(a) && a.length === q.en.lefts.length && a.every((x: number) => x >= 0)) : false; }).length;
    if (!auto && !window.confirm((blank ? `${blank} ${T.unanswered}\n\n` : '') + T.confirm)) return;
    submitting.current = true; setSubmitFailed(false);
    try {
      await api('/api/quiz', {action: 'submit', attemptId: att.attemptId, answers});
      dirty.current = false; setResult(await api('/api/quiz?op=result&id=' + att.attemptId)); setAtt(null); void load();
    } catch (e: any) { setError(e.message); setSubmitFailed(true); } finally { submitting.current = false; }
  }
  submitRef.current = submit;

  // Server-timed countdown; the server, not this clock, decides what counts. The interval is created once per attempt and the
  // automatic submit fires once; if it fails the learner gets a retry button instead of a loop.
  useEffect(() => {
    if (!att) return;
    const tick = () => { const ms = att.deadline - (Date.now() + offset.current); setLeft(Math.max(0, ms)); if (ms <= 0 && !autoFired.current) { autoFired.current = true; void submitRef.current(true); } };
    tick();
    const t = setInterval(tick, 500);
    return () => clearInterval(t);
  }, [att]);
  // Autosave shortly after each change; a failure shows "Not saved, retrying…" and retries with growing delays until it works.
  useEffect(() => {
    if (!att || !dirty.current) return;
    latest.current = answers; setSaveState('saving');
    let cancelled = false, timer: ReturnType<typeof setTimeout>, tries = 0;
    const attempt = async () => {
      const sent = latest.current;
      try { await api('/api/quiz', {action: 'save', attemptId: att.attemptId, answers: sent}); if (cancelled) return; if (latest.current === sent) { dirty.current = false; setSaveState('saved'); } }
      catch (e: any) { if (cancelled) return; if (e.status === 409) { setSaveState(''); return; }   // already submitted or time is up: retrying cannot help
        setSaveState('retrying'); timer = setTimeout(attempt, Math.min(15_000, 2000 * 2 ** tries++)); }
    };
    timer = setTimeout(attempt, 1200);
    return () => { cancelled = true; clearTimeout(timer); };
  }, [answers, att]);
  // Warn before leaving the page while an open attempt has changes that are not saved.
  const unsaved = !!att && (saveState === 'saving' || saveState === 'retrying');
  useEffect(() => {
    if (!unsaved) return;
    const h = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = ''; };
    window.addEventListener('beforeunload', h);
    return () => window.removeEventListener('beforeunload', h);
  }, [unsaved]);

  const set = (id: string, v: any) => { dirty.current = true; setAnswers(a => ({...a, [id]: v})); };

  const langBar = !school ? null : <div role="group" aria-label="Language" className="pl-lang"><button className={lang === 'en' ? 'on' : ''} aria-pressed={lang === 'en'} onClick={() => setLang('en')}>English</button><button lang="ta" className={lang === 'ta' ? 'on' : ''} aria-pressed={lang === 'ta'} onClick={() => setLang('ta')}>தமிழ்</button></div>;

  if (signedOut) return <main id="main" className="ds-page"><h1>{ui.en.title}</h1><p>{ui.en.signin} <a href={signInHref('/learn/quiz')}>Sign in</a></p></main>;

  if (result) return (
    <main id="main" className="ds-page" lang={lang}>
      {langBar}<h1>{T.result}: {result.title}</h1>
      {result.late && <p className="st-msg err">{T.late}</p>}
      {!result.resultsAvailable ? <p className="st-msg ok" role="status">{T.hidden}</p> : <>
        <p className="st-msg ok" role="status"><strong>{T.score}: {result.score} / {result.maxScore} ({result.percent}%)</strong> · {result.passed ? T.passed : T.notPassed}</p>
        <ol>{result.questions.map((q: any) => <li key={q.id}><strong>{q.skill}</strong> — {q.earned}/{q.max} {q.correct ? '✓' : '✗'}{q.overridden && <em> ({T.overridden})</em>}<br /><span>{T.correct}: {q.correctAnswer[lang]}</span><br /><span>{T.why}: {q.explanation[lang]}</span></li>)}</ol></>}
      <button onClick={() => { setResult(null); void load(); }}>{T.back}</button>
    </main>
  );

  if (att) {
    const mm = Math.floor(left / 60000), ss = String(Math.floor((left % 60000) / 1000)).padStart(2, '0');
    return (
      <main id="main" className="ds-page" lang={lang}>
        {langBar}
        <p role="timer" aria-live="off" style={{fontWeight: 700}}>{T.time}: {mm}:{ss} <span style={{fontWeight: 400, marginLeft: 12}} role="status" aria-live="polite">{saveState === 'saving' ? T.saving : saveState === 'saved' ? T.saved : saveState === 'retrying' ? T.retrying : ''}</span></p>
        {error && <p className="st-msg err" role="alert">{error}</p>}
        <ol className="qz">
          {att.questions.map((q: any) => { const l = q[lang], a = answers[q.id]; return (
            <li key={q.id} className="qz-q">
              <p className="cx-eyebrow">{q.marks} mark{q.marks > 1 ? 's' : ''} · {q.skill}</p>
              {l.scenario && <pre className="qz-sc">{l.scenario}</pre>}
              <h2 style={{fontSize: '1.125rem'}}>{l.q}</h2>
              {q.diagram && <Diagram d={q.diagram} lang={lang} />}
              {(q.type === 'mcq' || q.type === 'multi') && <fieldset className="qz-opts"><legend className="sr-only">{l.q}</legend>{q.type === 'multi' && <p>{T.pick}</p>}
                {l.options.map((o: string, i: number) => { const on = q.type === 'mcq' ? a === i : Array.isArray(a) && a.includes(i); return (
                  <label key={i}><input type={q.type === 'mcq' ? 'radio' : 'checkbox'} name={q.id} checked={on} onChange={() => q.type === 'mcq' ? set(q.id, i) : set(q.id, on ? a.filter((x: number) => x !== i) : [...(Array.isArray(a) ? a : []), i])} /> {o}</label>); })}</fieldset>}
              {q.type === 'sequence' && (() => { const order: number[] = Array.isArray(a) ? a : l.items.map((_: any, i: number) => i); return <ol className="qz-seq">{order.map((d, pos) => <li key={d}><span>{l.items[d]}</span><span><button type="button" aria-label={`${T.up}: ${l.items[d]}`} disabled={pos === 0} onClick={() => { const o = [...order]; [o[pos - 1], o[pos]] = [o[pos], o[pos - 1]]; set(q.id, o); }}>↑</button><button type="button" aria-label={`${T.down}: ${l.items[d]}`} disabled={pos === order.length - 1} onClick={() => { const o = [...order]; [o[pos + 1], o[pos]] = [o[pos], o[pos + 1]]; set(q.id, o); }}>↓</button></span></li>)}</ol>; })()}
              {q.type === 'match' && <div className="qz-match">{l.lefts.map((left: string, i: number) => <label key={i}><span>{left}</span><select value={Array.isArray(a) && a[i] >= 0 ? a[i] : ''} onChange={e => { const v = Array.isArray(a) ? [...a] : l.lefts.map(() => -1); v[i] = e.target.value === '' ? -1 : Number(e.target.value); set(q.id, v); }}><option value="">{T.choose}</option>{l.rights.map((r: string, d: number) => <option key={d} value={d}>{r}</option>)}</select></label>)}</div>}
            </li>); })}
        </ol>
        {submitFailed && <p className="st-msg err" role="alert">{T.submitFailed}</p>}
        <button onClick={() => void submit(submitFailed && left <= 0)}>{submitFailed ? T.retry : T.submit}</button>
      </main>
    );
  }

  return (
    <main id="main" className="ds-page" lang={lang}>
      <PageHeader eyebrow="Learn" title={T.title} actions={langBar} />
      {error && <p className="st-msg err" role="alert">{error}</p>}
      {!list ? <p role="status">…</p> : !list.length ? <Card><Empty icon={ListChecks} title={T.none} /></Card> : <ul className="qz-list ds-qz">{list.map(q => <li key={q.id}><div><strong>{q.title}</strong><br /><small>{q.course_title} · {q.pool_size} {T.questions} · {q.duration_minutes} {T.mins} · {q.max_attempts === 0 ? T.unlimited : `${q.max_attempts - q.used} ${T.attemptsLeft}`}{q.closes ? ` · ${T.closesAt} ${new Date(q.closes).toLocaleString(lang === 'ta' ? 'ta-IN' : 'en-IN', {dateStyle: 'medium', timeStyle: 'short'})}` : ''}</small></div><button onClick={() => void start(q.id)}>{q.open_attempt ? T.resume : T.start}</button></li>)}</ul>}
      {!!past.length && <><h2>{T.previous}</h2><ul>{past.map(a => <li key={a.id}>{a.title} · #{a.attemptNo} · {a.status === 'submitted' ? (a.resultsAvailable ? `${a.score}/${a.maxScore}` : '—') : '…'} {a.status === 'submitted' && <button className="sec" onClick={async () => setResult(await api('/api/quiz?op=result&id=' + a.id))}>{T.result}</button>}</li>)}</ul></>}
    </main>
  );
}
