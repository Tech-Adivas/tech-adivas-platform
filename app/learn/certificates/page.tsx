'use client';
import {useEffect, useState} from 'react';
import {Award, Download, ExternalLink} from 'lucide-react';
import {Gate, fmtDate, useLoad} from '@/app/portal-kit';
import {PageHeader, Empty} from '@/app/ds';

/** My certificates: pick one, read it in the page (the PDF is shown inline) and download it as a PDF. Only issued, not withdrawn, certificates have a PDF. */
export default function Certificates() {
  const {data, state, error} = useLoad<any>('/api/learn?op=certificates');
  const outlook = useLoad<any>('/api/learn?op=certificate-outlook').data?.outlook as any[] | undefined;
  const list: any[] = (data?.certificates ?? []).filter((c: any) => !c.revoked_at);
  const [id, setId] = useState('');
  useEffect(() => { const want = new URLSearchParams(location.search).get('id'); setId(x => x || (list.find(c => c.id === want) ? want! : list[0]?.id ?? '')); }, [list.length]);   // eslint-disable-line react-hooks/exhaustive-deps
  const cur = list.find(c => c.id === id);
  return (
    <main id="main" className="st ds-page">
      <PageHeader eyebrow="Learning" title="My certificates" subtitle="Your ADIVAS certificates of completion. Read one here, or download it as a PDF to print or share. Anyone can check a certificate with its code." />
      {outlook && outlook.length > 0 && <section className="db-hero" aria-label="What is left to earn a certificate"><h2>Working towards a certificate</h2>
        {outlook.map(o => <div key={o.courseId}><h3>{o.title}</h3><p>{o.eligible ? 'You meet every requirement. The institute will issue your certificate.' : `${o.left} ${o.left === 1 ? 'thing is' : 'things are'} left.`}</p>
          <ul className="plain">{o.checks.map((c: any) => <li key={c.name}><span aria-hidden="true">{c.ok ? '✓' : '○'}</span> <strong>{c.name}</strong>: {c.detail}<span className="sr-only">{c.ok ? ' (done)' : ' (still to do)'}</span></li>)}</ul></div>)}</section>}
      <Gate state={state} error={error}>
        {!list.length ? <Empty icon={Award} title="No certificates yet" text="When you complete a programme and the institute issues your certificate, it appears here." /> : <>
          {list.length > 1 && <div className="cert-tabs" role="tablist" aria-label="Choose a certificate">{list.map(c => <button key={c.id} role="tab" aria-selected={c.id === id} className={c.id === id ? 'on' : ''} onClick={() => setId(c.id)}>{c.course_title}</button>)}</div>}
          {cur && <section className="cert-view" aria-label={`Certificate: ${cur.course_title}`}>
            <div className="cert-bar"><div><strong>{cur.course_title}</strong><small>Issued {fmtDate(cur.issued_at)} · Code {cur.verify_code}</small></div>
              <div className="cert-actions"><a className="btn" href={`/api/certs?op=pdf&id=${encodeURIComponent(cur.id)}&download=1`}><Download size={16} aria-hidden="true" /> Download PDF</a><a className="btn ghost" href={`/verify/${encodeURIComponent(cur.verify_code)}`}><ExternalLink size={16} aria-hidden="true" /> Public check page</a></div></div>
            <iframe key={cur.id} title={`Certificate PDF: ${cur.course_title}`} src={`/api/certs?op=pdf&id=${encodeURIComponent(cur.id)}#toolbar=0&navpanes=0&view=FitH`} className="cert-frame" />
            <p className="cert-note">If the certificate does not appear, your browser may not show PDFs inside a page. Use <strong>Download PDF</strong> instead.</p>
          </section>}
        </>}
      </Gate>
    </main>
  );
}
