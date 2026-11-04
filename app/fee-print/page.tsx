'use client';
import {useEffect, useState} from 'react';
import './invoice-doc.css';

/* The printed invoice or receipt, laid out like the institute's invoice template (Open Sans, red rules, logo, signatory). Opened by Finance staff, the learner it is billed to, or a linked parent. */
const inr = (n: number) => '₹' + Number(n || 0).toLocaleString('en-IN');
const day = (ms: number | null) => (ms ? new Date(ms).toLocaleDateString('en-IN', {timeZone: 'Asia/Kolkata', day: '2-digit', month: 'short', year: 'numeric'}) : '');
const methods: Record<string, string> = {upi: 'UPI', cash: 'Cash', card: 'Card', bank_transfer: 'Bank transfer', cheque: 'Cheque', other: 'Online'};

export default function FeePrint() {
  const [d, setD] = useState<any>(null), [err, setErr] = useState('');
  const [q] = useState(() => (typeof location === 'undefined' ? new URLSearchParams() : new URLSearchParams(location.search)));
  const id = q.get('id') || '', receipt = q.get('receipt') || '', child = q.get('child') || '';
  useEffect(() => {
    fetch(`/api/fees?op=document&id=${encodeURIComponent(id)}${child ? '&child=' + encodeURIComponent(child) : ''}`, {cache: 'no-store'})
      .then(async r => { const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(r.status === 403 ? 'Please sign in to open this document.' : 'We could not find that document, or you may not open it.'); setD(j.document); })
      .catch(e => setErr(e.message));
  }, [id, child]);
  if (err) return <main id="main" className="idoc-msg"><p role="alert">{err}</p></main>;
  if (!d) return <main id="main" className="idoc-msg"><p role="status">Loading…</p></main>;
  const pay = receipt ? d.payments.find((p: any) => p.receipt_no === receipt) : null;
  if (receipt && !pay) return <main id="main" className="idoc-msg"><p role="alert">Receipt not found.</p></main>;
  const title = pay ? (pay.kind === 'refund' ? 'Refund receipt' : 'Receipt') : d.gst_percent > 0 ? 'Tax invoice' : 'Invoice';
  const cell = (label: string, value: string) => <div className="idoc-cell"><span className="idoc-label">{label}</span><span className="idoc-val">{value || ' '}</span></div>;
  const rows = pay ? [pay] : d.payments;
  return (
    <main id="main" className="idoc-wrap">
      <p className="idoc-noprint"><button type="button" onClick={() => window.print()}>Print or save as PDF</button></p>
      <article className="idoc" aria-label={title + ' ' + d.invoice_no}>
        <div className="idoc-rule" />
        <header className="idoc-head">
          <div><img src="/brand/invoice-logo.png" alt={d.institute.name} className="idoc-logo" />
            <p className="idoc-addr">{d.institute.addressLines.join(', ')}<br /><span>Ph: {d.institute.phone}  |  school.techadivas.com</span>{d.institute.gstin ? <><br /><b>GSTIN: {d.institute.gstin}</b></> : null}</p></div>
          <div className="idoc-title"><h1>{title.toUpperCase()}</h1><span className="idoc-kicker">TRAINING &amp; PROGRAMME FEES</span>
            <dl className="idoc-meta">
              {pay ? <><div><dt>RECEIPT NO.</dt><dd>{pay.receipt_no}</dd></div><div><dt>RECEIPT DATE</dt><dd>{day(pay.received_on)}</dd></div><div><dt>INVOICE NO.</dt><dd>{d.invoice_no}</dd></div></>
                : <><div><dt>INVOICE NO.</dt><dd>{d.invoice_no}</dd></div><div><dt>ISSUE DATE</dt><dd>{day(d.issued_on)}</dd></div><div><dt>DUE DATE</dt><dd>{day(d.due_on)}</dd></div></>}
            </dl></div>
        </header>
        <hr className="idoc-sep" />

        <section className="idoc-two">
          <div className="idoc-box"><h2><i />BILL TO / PAYER</h2>
            <div className="idoc-f"><span>NAME / ORGANISATION</span><b>{d.learner.name}</b></div>
            <div className="idoc-f"><span>CONTACT / EMAIL</span><b>{[d.learner.phone, d.learner.email].filter(Boolean).join(' · ')}</b></div>
            <div className="idoc-f"><span>BILLING ADDRESS</span><b>{d.learner.place}</b></div>
          </div>
          <div className="idoc-box"><h2><i />STUDENT &amp; PROGRAMME</h2>
            <div className="idoc-f"><span>STUDENT NAME</span><b>{d.learner.name}</b></div>
            <div className="idoc-f"><span>COURSE / PROGRAMME</span><b>{d.course}</b></div>
            <div className="idoc-f2"><div className="idoc-f"><span>STUDENT ID</span><b>{d.admission_ref}</b></div><div className="idoc-f"><span>BATCH</span><b>{d.batch}</b></div></div>
          </div>
        </section>

        <section>
          <div className="idoc-sech"><h2>FEE BREAKDOWN</h2><span>CURRENCY: INR</span></div>
          <table className="idoc-table"><thead><tr><th>DESCRIPTION / FEE COMPONENT</th><th className="n">QTY</th><th className="n">RATE</th><th className="n">AMOUNT</th></tr></thead>
            <tbody>{d.lines.map((l: any, i: number) => <tr key={i}><td>{l.particular}</td><td className="n">{l.qty}</td><td className="n">{inr(l.rate)}</td><td className="n">{inr(l.amount)}</td></tr>)}
              {d.instalments.length > 1 && <tr className="idoc-soft"><td colSpan={4}>Payable in {d.instalments.length} instalments: {d.instalments.map((x: any) => `${day(x.due_on)} ${inr(x.amount)}`).join(' · ')}</td></tr>}</tbody></table>
        </section>

        <section className="idoc-bottom">
          <div className="idoc-left">
            <div className="idoc-sech"><h2>PAYMENT RECORD</h2><span>SETTLED TRANSACTIONS</span></div>
            <table className="idoc-pay"><thead><tr><th>DATE</th><th>METHOD</th><th>REFERENCE</th><th className="n">AMOUNT</th></tr></thead>
              <tbody>{rows.length ? rows.map((p: any) => <tr key={p.receipt_no}><td>{day(p.received_on)}</td><td>{methods[p.method] || p.method}{p.clearance === 'pending' ? ' (cheque, awaiting clearance)' : ''}{p.clearance === 'bounced' ? ' (returned)' : ''}</td><td>{p.reference || p.receipt_no}</td><td className="n">{p.kind === 'refund' ? '−' : ''}{inr(p.amount)}</td></tr>) : <tr><td colSpan={4} className="idoc-none">No payment received yet.</td></tr>}</tbody></table>
            <p className="idoc-small">Only confirmed payments are included in amounts received.</p>
            <div className="idoc-notes"><h3><i />NOTES &amp; PAYMENT TERMS</h3>
              <ol className="idoc-terms">
                <li>Payments are recorded upon successful confirmation or settlement. Cheques are subject to realisation.</li>
                {d.balance > 0 && <li>Any outstanding balance is payable according to the agreed instalment schedule.</li>}
                <li>Please quote the invoice number when making payment or raising a billing query.</li>
                <li>Cancellation, batch transfer and refunds are governed by the Student Enrolment &amp; Fee Policy applicable to this enrolment, subject to law.{d.policy ? ` Policy version ${d.policy.version}: school.techadivas.com/school/policy.` : ''}</li>
              </ol>
              <p className="idoc-support"><b>Billing support: {d.institute.phone || '7904490016'}</b>{d.voided ? ` · Cancelled: ${d.voided}.` : ''}</p>
              <p className="idoc-small">{d.words}</p></div>
          </div>
          <div className="idoc-right">
            <dl className="idoc-sum"><h3>INVOICE SUMMARY</h3>
              <div><dt>Subtotal</dt><dd>{inr(d.subtotal)}</dd></div>
              <div><dt>Discount</dt><dd>{d.discount ? '−' + inr(d.discount) : inr(0)}</dd></div>
              <div><dt>{d.gst_percent ? `GST (${d.gst_percent}%)` : 'Other charges'}</dt><dd>{inr(d.tax)}</dd></div>
              <div><dt>Invoice total</dt><dd>{inr(d.total)}</dd></div>
              <div><dt>Amount received</dt><dd>{inr(d.received)}</dd></div>
            </dl>
            <div className="idoc-balance"><span>BALANCE DUE</span><b>{inr(d.balance)}</b></div>
            <div className="idoc-sign"><img src="/brand/invoice-signature.png" alt="Signature" /><hr /><b>AUTHORISED SIGNATORY</b><span>{d.institute.name}</span></div>
          </div>
        </section>

        <footer className="idoc-foot"><b>{d.institute.name}</b><span>school.techadivas.com</span></footer>
      </article>
    </main>
  );
}
