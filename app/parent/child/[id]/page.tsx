'use client';
import {useEffect, useState} from 'react';
import {useParams} from 'next/navigation';
import {Gate, fmtDate, fmtDateTime, useLoad} from '@/app/portal-kit';
import {Card, Chip, PageHeader, Ring} from '@/app/ds';
import {FeeStatement} from '@/app/fee-statement';

const T = {
  en: {back: '← My children', family: 'Family', verify: 'verify', lang: 'Language', sub: 'A read-only summary from the institute. It states facts; please talk to the trainer for anything you want to understand better.', attendance: 'Attendance', progress: 'Course progress', notices: 'Things to know', none: 'Nothing to flag right now.', upcoming: 'Upcoming classes', recent: 'Recent classes', results: 'Assessment results', pending: 'Result will be shown when the institute releases it.', certs: 'Certificates', holidays: 'Upcoming holidays', weeks: 'weeks', behind: 'weeks behind', cls: (n: number) => `${n} ${n === 1 ? 'class' : 'classes'}`, wk: (c: any) => `week ${c.currentWeek} open`, st: {present: 'Present', late: 'Late', absent: 'Absent', excused: 'Excused'} as Record<string, string>, online: 'Online', noClasses: 'No classes recorded yet.'},
  ta: {back: '← என் குழந்தைகள்', family: 'குடும்பம்', verify: 'சரிபார்க்க', lang: 'மொழி', sub: 'நிறுவனத்திலிருந்து வரும் படிக்க மட்டுமான சுருக்கம். இது உண்மைகளை மட்டுமே கூறுகிறது; மேலும் புரிந்துகொள்ள பயிற்றுநரிடம் பேசுங்கள்.', attendance: 'வருகைப் பதிவு', progress: 'பாட முன்னேற்றம்', notices: 'தெரிந்துகொள்ள வேண்டியவை', none: 'இப்போது குறிப்பிட எதுவும் இல்லை.', upcoming: 'வரவிருக்கும் வகுப்புகள்', recent: 'சமீபத்திய வகுப்புகள்', results: 'மதிப்பீட்டு முடிவுகள்', pending: 'நிறுவனம் வெளியிட்டதும் முடிவு காட்டப்படும்.', certs: 'சான்றிதழ்கள்', holidays: 'வரவிருக்கும் விடுமுறைகள்', weeks: 'வாரங்கள்', behind: 'வாரங்கள் பின்தங்கியுள்ளது', cls: (n: number) => `${n} வகுப்புகள்`, wk: (c: any) => `${c.currentWeek}-ஆம் வாரம் நடைபெறுகிறது`, st: {present: 'வந்திருந்தார்', late: 'தாமதமாக வந்தார்', absent: 'வரவில்லை', excused: 'அனுமதியுடன் விடுப்பு'} as Record<string, string>, online: 'ஆன்லைன்', noClasses: 'இன்னும் வகுப்புகள் பதிவு செய்யப்படவில்லை.'},
};
type Lang = 'en' | 'ta';

function Fees({id}: {id: string}) {
  const {data, state, error} = useLoad<any>(`/api/parent?op=fees&id=${encodeURIComponent(id)}`);
  return <section style={{marginTop: 16}}><h2>Fees</h2><Gate state={state} error={error}>{data && <FeeStatement data={data} printFor={id} />}</Gate></section>;
}

export default function Child() {
  const {id} = useParams<{id: string}>();
  const {data: d, state, error} = useLoad<any>(`/api/parent?op=child&id=${encodeURIComponent(String(id))}`);
  const [lang, setLang] = useState<Lang>('en'), t = T[lang];
  useEffect(() => { try { const v = localStorage.getItem('adivas-parent-lang'); if (v === 'ta' || v === 'en') setLang(v); } catch {} }, []);
  const choose = (l: Lang) => { setLang(l); try { localStorage.setItem('adivas-parent-lang', l); } catch {} };
  return (
    <>
      <main id="main" className="ds-page">
        <p style={{margin: '0 0 10px', display: 'flex', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap'}}><a className="ds-link" href="/parent" lang={lang}>{t.back}</a>
          <span role="group" aria-label={T.en.lang + ' / ' + T.ta.lang} style={{display: 'inline-flex', gap: 6}}><button type="button" className="ds-btn" aria-pressed={lang === 'en'} onClick={() => choose('en')} lang="en">English</button><button type="button" className="ds-btn" aria-pressed={lang === 'ta'} onClick={() => choose('ta')} lang="ta">தமிழ்</button></span></p>
        <div lang={lang}><Gate state={state} error={error}>{d && <>
          <PageHeader eyebrow={t.family} title={d.child.name} subtitle={t.sub} />
          <Card title={t.notices} action={<Chip tone={d.notices.length ? 'warn' : 'ok'}>{d.notices.length ? d.notices.length : '✓'}</Chip>} className="ds-mb">{d.notices.length ? <ul>{d.notices.map((n: any, i: number) => <li key={i}>{n[lang] || n.en}</li>)}</ul> : <p style={{margin: 0}}>{t.none}</p>}</Card>
          <div className="ds-grid cols-2">
            <Card title={t.attendance}>{d.summary.attendancePercent === null ? <p>{t.noClasses}</p> : <><div style={{display: 'flex', gap: 16, alignItems: 'center'}}><Ring value={d.summary.attendancePercent} size={92} label={d.summary.attendancePercent + '%'} /><small>{t.cls(d.summary.classesHeld)}</small></div></>}</Card>
            <Card title={t.progress}>{d.summary.courses.map((c: any) => <div key={c.id} className="db-prog"><strong>{c.title}</strong><div className="db-bar" role="img" aria-label={`${c.percent}%`}><span style={{width: c.percent + '%'}} /></div><small>{c.weeksDone}/{c.weeks} {t.weeks} · {t.wk(c)}{c.behind >= 2 ? ` · ${c.behind} ${t.behind}` : ''}</small></div>)}</Card>
            <Card title={t.upcoming}>{d.upcomingClasses.length ? <ul>{d.upcomingClasses.map((u: any, i: number) => <li key={i}>{fmtDateTime(u.starts)} · {u.courseTitle}{u.topic ? ` · ${u.topic}` : ''} · {u.room ? u.room : u.mode === 'offline' ? '' : t.online}</li>)}</ul> : <p>—</p>}</Card>
            <Card title={t.recent}>{d.recentClasses.length ? <ul>{d.recentClasses.map((c: any, i: number) => <li key={i}>{fmtDateTime(c.starts)} · {t.st[c.status]}</li>)}</ul> : <p>—</p>}</Card>
            <Card title={t.results}>{d.results.length ? <ul>{d.results.map((r: any, i: number) => <li key={i}>{r.title}: {r.released ? <strong>{r.score}/{r.maxScore} ({r.percent}%)</strong> : <em>{t.pending}</em>}</li>)}</ul> : <p>—</p>}</Card>
            <Card title={t.certs}>{d.certificates.length ? <ul>{d.certificates.map((c: any) => <li key={c.verifyCode}>{c.course} · {fmtDate(c.issuedAt)} · <a href={`/verify/${c.verifyCode}`}>{t.verify}</a></li>)}</ul> : <p>—</p>}</Card>
            <Card title={t.holidays}>{d.holidays.length ? <ul>{d.holidays.map((h: any) => <li key={h.day}>{h.day} · {h.name}</li>)}</ul> : <p>—</p>}</Card>
          </div>
        </>}</Gate><Fees id={String(id)} /></div>
      </main>
    </>
  );
}
