'use client';
import {SequenceInput} from './question-input';
import {useEffect, useMemo, useState} from 'react';
import {track} from './track';
import {Diagram, type Lang} from './diagram';
import {tiers, type Question, type Tier} from '@/lib/course-content';

type Answer = {sel?: number; multi?: number[]; order?: number[]; match?: Record<number, string>; confidence?: 'sure' | 'unsure'; checked?: boolean; hint?: boolean};

// Deterministic shuffle so server and client render the same order.
function seeded(seed: string) {
  let h = 1779033703 ^ seed.length;
  for (let i = 0; i < seed.length; i++) { h = Math.imul(h ^ seed.charCodeAt(i), 3432918353); h = (h << 13) | (h >>> 19); }
  return () => { h = Math.imul(h ^ (h >>> 16), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); return ((h ^= h >>> 16) >>> 0) / 4294967296; };
}
function shuffled(n: number, seed: string): number[] {
  const a = Array.from({length: n}, (_, i) => i), r = seeded(seed);
  for (let i = n - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return n > 1 && a.every((v, i) => v === i) ? [...a.slice(1), a[0]] : a;
}

const tierTa: Record<Tier, string> = {school: '6–12 வகுப்புகள்: அன்றாட எடுத்துக்காட்டுகள், முன் அறிவு தேவையில்லை', college: 'கல்லூரி மாணவர்கள் மற்றும் புதிய பட்டதாரிகள்: பாடப்பயன்பாட்டுச் சிக்கல்கள்', professional: 'பணிபுரிவோர் மற்றும் துறை மாறுவோர்: பணியிடச் சூழல்கள்'};
const ui = {
  en: {practice: 'Practice only. Nothing here is graded or saved.', sure: 'I am sure', unsure: 'Not sure', confidence: 'How sure are you?', check: 'Check my answer', next: 'Next question', finish: 'See my summary', hint: 'Show a hint', correct: 'Correct', wrong: 'Not quite', explain: 'Why', yourOrder: 'Your order (use the arrows)', match: 'Choose the matching item', choose: 'Choose…', restart: 'Try this level again', score: 'You answered', of: 'of', right: 'correctly', revisit: 'Skills to revisit', strong: 'Skills you showed', calibration: 'You felt sure but the answer was different. That is a useful signal: re-read the explanation.', lucky: 'You were unsure but got it right. Worth practising once more to build confidence.', q: 'Question', pick2: 'Select all that apply.', up: 'Move up', down: 'Move down'},
  ta: {practice: 'இது பயிற்சிக்கு மட்டும். இங்குள்ளவை மதிப்பிடப்படவோ சேமிக்கப்படவோ மாட்டாது.', sure: 'உறுதியாக உள்ளேன்', unsure: 'உறுதியில்லை', confidence: 'எவ்வளவு உறுதியாக உள்ளீர்கள்?', check: 'என் பதிலைச் சரிபார்', next: 'அடுத்த கேள்வி', finish: 'என் சுருக்கத்தைப் பார்', hint: 'குறிப்பைக் காட்டு', correct: 'சரி', wrong: 'முழுமையாகச் சரியில்லை', explain: 'ஏன்', yourOrder: 'உங்கள் வரிசை (அம்புகளைப் பயன்படுத்துங்கள்)', match: 'பொருந்தும் ஒன்றைத் தேர்ந்தெடுங்கள்', choose: 'தேர்ந்தெடுங்கள்…', restart: 'இந்த நிலையை மீண்டும் முயல்க', score: 'நீங்கள் பதிலளித்தது', of: 'இல்', right: 'சரியாக', revisit: 'மீண்டும் பார்க்க வேண்டிய திறன்கள்', strong: 'நீங்கள் காட்டிய திறன்கள்', calibration: 'நீங்கள் உறுதியாக இருந்தீர்கள்; ஆனால் பதில் வேறு. இது பயனுள்ள அறிகுறி: விளக்கத்தை மீண்டும் படியுங்கள்.', lucky: 'நீங்கள் உறுதியில்லாமல் இருந்தும் சரியாகப் பதிலளித்தீர்கள். நம்பிக்கை வர இன்னும் ஒருமுறை பயிற்சி செய்யுங்கள்.', q: 'கேள்வி', pick2: 'பொருந்தும் அனைத்தையும் தேர்ந்தெடுக்கவும்.', up: 'மேலே நகர்த்து', down: 'கீழே நகர்த்து'},
};

function isCorrect(q: Question, a: Answer): boolean {
  const e = q.en;
  switch (q.type) {
    case 'mcq': return a.sel === q.answer;
    case 'multi': { const want = [...(q.answer as number[])].sort().join(), got = [...(a.multi || [])].sort().join(); return want === got; }
    case 'sequence': return !!a.order && a.order.every((v, i) => v === i);
    case 'match': return !!e.pairs && e.pairs.every((p, i) => a.match?.[i] === p.r);
  }
}

const seqText = {en: {drag: 'Drag the steps into the right order. With a keyboard, focus a handle and press the up or down arrow.', handle: 'Drag to reorder'}, ta: {drag: 'படிகளை இழுத்து சரியான வரிசையில் வையுங்கள். விசைப்பலகையில், கைப்பிடியைத் தேர்ந்தெடுத்து மேல் அல்லது கீழ் அம்புக்குறியை அழுத்தவும்.', handle: 'இழுத்து வரிசைப்படுத்துங்கள்'}};
export function PracticeLab({questions, courseId}: {questions: Question[]; courseId?: string}) {
  const available = tiers.filter(t => questions.some(q => q.tier === t.id));
  const [tier, setTier] = useState<Tier>(available[0]?.id ?? 'school');
  const [wantLang, setLang] = useState<Lang>('en');
  const lang: Lang = tier === 'school' ? wantLang : 'en';   // Tamil is offered on school-level questions only
  const [idx, setIdx] = useState(0);
  const [answers, setAnswers] = useState<Record<string, Answer>>({});
  const [done, setDone] = useState(false);
  const list = useMemo(() => questions.filter(q => q.tier === tier), [questions, tier]);
  const T = ui[lang];
  const q = list[idx];

  function reset(t: Tier) { setTier(t); setIdx(0); setDone(false); setAnswers(a => { const n = {...a}; for (const x of questions.filter(x => x.tier === t)) delete n[x.id]; return n; }); }
  const set = (id: string, patch: Partial<Answer>) => setAnswers(a => ({...a, [id]: {...a[id], ...patch}}));

  useEffect(() => { if (done && courseId && location.pathname.startsWith('/school/')) track('trial_done', courseId); }, [done, courseId]);   // public skill trial only, not LMS practice
  if (!q) return null;
  const a = answers[q.id] || {};
  const txt = q[lang];
  const base = q.en;
  const order = a.order ?? (q.type === 'sequence' ? shuffled(base.items!.length, q.id) : []);
  const rightOptions = q.type === 'match' ? shuffled(base.pairs!.length, q.id).map(i => txt.pairs![i].r) : [];
  const rightCanon = q.type === 'match' ? shuffled(base.pairs!.length, q.id).map(i => base.pairs![i].r) : [];
  const ready = q.type === 'mcq' ? a.sel !== undefined : q.type === 'multi' ? (a.multi?.length ?? 0) > 0 : q.type === 'sequence' ? true : base.pairs!.every((_, i) => a.match?.[i]);
  const ok = a.checked ? isCorrect(q, q.type === 'sequence' ? {...a, order} : a) : false;

  function move(i: number, d: number) {
    const o = [...order], j = i + d;
    if (j < 0 || j >= o.length) return;
    [o[i], o[j]] = [o[j], o[i]];
    set(q.id, {order: o});
  }

  if (done) {
    const results = list.map(x => ({x, ok: isCorrect(x, x.type === 'sequence' ? {...answers[x.id], order: answers[x.id]?.order ?? shuffled(x.en.items!.length, x.id)} : answers[x.id] || {}), a: answers[x.id] || {}}));
    const right = results.filter(r => r.ok).length;
    const skillsOk = [...new Set(results.filter(r => r.ok).map(r => r.x.skill))], skillsNo = [...new Set(results.filter(r => !r.ok).map(r => r.x.skill))];
    const overconfident = results.some(r => !r.ok && r.a.confidence === 'sure'), lucky = results.some(r => r.ok && r.a.confidence === 'unsure');
    return (
      <div className="pl" lang={lang === 'ta' ? 'ta' : 'en'}>
        <h3 className="pl-big">{T.score} {right} {T.of} {list.length} {T.right}.</h3>
        {!!skillsNo.length && <><h4>{T.revisit}</h4><ul className="pl-skills no">{skillsNo.map(s => <li key={s}>{s}</li>)}</ul></>}
        {!!skillsOk.length && <><h4>{T.strong}</h4><ul className="pl-skills ok">{skillsOk.map(s => <li key={s}>{s}</li>)}</ul></>}
        {overconfident && <p className="pl-note">{T.calibration}</p>}
        {lucky && <p className="pl-note">{T.lucky}</p>}
        <div className="pl-next"><button className="pl-btn" onClick={() => reset(tier)}>{T.restart}</button>{courseId && <a className="pl-btn pl-enquire" href="#request" onClick={() => { try { sessionStorage.setItem('trial:' + courseId, `${right} of ${list.length}`); } catch { /* optional */ } }}>Discuss this course with a counsellor</a>}</div>
      </div>
    );
  }

  return (
    <div className="pl" lang={lang === 'ta' ? 'ta' : 'en'}>
      <div className="pl-bar">
        <div role="tablist" aria-label="Audience level" className="pl-tabs">
          {available.map(t => <button key={t.id} role="tab" aria-selected={tier === t.id} className={tier === t.id ? 'on' : ''} onClick={() => reset(t.id)}>{t.label}</button>)}
        </div>
        {tier === 'school' && (
        <div className="pl-lang" role="group" aria-label="Language">
          <button aria-pressed={lang === 'en'} className={lang === 'en' ? 'on' : ''} onClick={() => setLang('en')}>English</button>
          <button aria-pressed={lang === 'ta'} className={lang === 'ta' ? 'on' : ''} onClick={() => setLang('ta')} lang="ta">தமிழ்</button>
        </div>
        )}
      </div>
      <p className="pl-blurb">{lang === 'ta' ? tierTa[tier] : tiers.find(t => t.id === tier)!.blurb}. {T.practice}</p>

      <article className="pl-q" aria-live="polite">
        <p className="pl-count">{T.q} {idx + 1} / {list.length} · {q.skill}</p>
        {txt.scenario && <p className="pl-scenario">{txt.scenario.split('\n').map((l, i) => <span key={i}>{l}<br /></span>)}</p>}
        <h3>{txt.q}</h3>
        {q.diagram && <Diagram d={q.diagram} lang={lang} />}

        {(q.type === 'mcq' || q.type === 'multi') && (
          <fieldset className="pl-opts" disabled={a.checked}>
            <legend className="sr-only">{txt.q}</legend>
            {q.type === 'multi' && <p className="pl-hintline">{T.pick2}</p>}
            {txt.options!.map((o, i) => {
              const picked = q.type === 'mcq' ? a.sel === i : !!a.multi?.includes(i);
              const should = q.type === 'mcq' ? q.answer === i : (q.answer as number[]).includes(i);
              return (
                <label key={i} className={'pl-opt' + (picked ? ' picked' : '') + (a.checked && should ? ' right' : '') + (a.checked && picked && !should ? ' wrong' : '')}>
                  <input type={q.type === 'mcq' ? 'radio' : 'checkbox'} name={q.id} checked={picked} onChange={() => q.type === 'mcq' ? set(q.id, {sel: i}) : set(q.id, {multi: picked ? a.multi!.filter(x => x !== i) : [...(a.multi || []), i]})} />
                  <span>{o}</span>
                </label>
              );
            })}
          </fieldset>
        )}

        {q.type === 'sequence' && (
          <SequenceInput items={txt.items!} value={order} onChange={o => set(q.id, {order: o})} disabled={!!a.checked} t={{up: T.up, down: T.down, drag: seqText[lang].drag, handle: seqText[lang].handle}} status={(orig, pos) => (a.checked ? (orig === pos ? 'right' : 'wrong') : '')} />
        )}

        {q.type === 'match' && (
          <div className="pl-match">
            {txt.pairs!.map((p, i) => (
              <label key={i} className={a.checked ? (a.match?.[i] === base.pairs![i].r ? 'right' : 'wrong') : ''}>
                <span>{p.l}</span>
                <select disabled={a.checked} value={a.match?.[i] ? rightOptions[rightCanon.indexOf(a.match[i])] ?? '' : ''} onChange={e => { const k = rightOptions.indexOf(e.target.value); set(q.id, {match: {...a.match, [i]: k >= 0 ? rightCanon[k] : ''}}); }}>
                  <option value="">{T.choose}</option>
                  {rightOptions.map(r => <option key={r} value={r}>{r}</option>)}
                </select>
              </label>
            ))}
          </div>
        )}

        {!a.checked && (
          <div className="pl-actions">
            {txt.hint && <button className="pl-link" onClick={() => set(q.id, {hint: true})}>{T.hint}</button>}
            {a.hint && txt.hint && <p className="pl-hintbox">{txt.hint}</p>}
            <fieldset className="pl-conf">
              <legend>{T.confidence}</legend>
              <button aria-pressed={a.confidence === 'sure'} className={a.confidence === 'sure' ? 'on' : ''} onClick={() => set(q.id, {confidence: 'sure'})}>{T.sure}</button>
              <button aria-pressed={a.confidence === 'unsure'} className={a.confidence === 'unsure' ? 'on' : ''} onClick={() => set(q.id, {confidence: 'unsure'})}>{T.unsure}</button>
            </fieldset>
            <button className="pl-btn" disabled={!ready || !a.confidence} onClick={() => set(q.id, {checked: true, order})}>{T.check}</button>
          </div>
        )}

        {a.checked && (
          <div className={'pl-result ' + (ok ? 'ok' : 'no')} role="status">
            <strong>{ok ? T.correct : T.wrong}</strong>
            <p><b>{T.explain}: </b>{txt.explain}</p>
            <button className="pl-btn" onClick={() => idx + 1 < list.length ? setIdx(idx + 1) : setDone(true)}>{idx + 1 < list.length ? T.next : T.finish}</button>
          </div>
        )}
      </article>
    </div>
  );
}
