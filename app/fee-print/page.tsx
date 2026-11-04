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
          <div><img src="/brand/invoice-logo.png" alt={d.institute.name} className="idoc-logo" /></div>
          <div className="idoc-title"><span className="idoc-kicker">{d.institute.tagline.toUpperCase().replace(' AND ', ' & ')}</span><h1>{title}</h1></div>
        </header>
        <p className="idoc-addr">{d.institute.addressLines.map((l: string) => <span key={l}>{l}<br /></span>)}<b>Ph: {d.institute.phone}</b>{d.institute.gstin ? <><br /><b>GSTIN: {d.institute.gstin}</b></> : null}</p>

        <div className="idoc-meta">
          {pay ? <>{cell('RECEIPT NUMBER', pay.receipt_no)}{cell('RECEIPT DATE', day(pay.received_on))}{cell('INVOICE NUMBER', d.invoice_no)}</>
            : <>{cell('INVOICE NUMBER', d.invoice_no)}{cell('ISSUE DATE', day(d.issued_on))}{cell('DUE DATE', day(d.due_on))}</>}
        </div>

        <section className="idoc-two">
          <div className="idoc-billed"><h2>BILLED TO</h2>
            <div className="idoc-line"><span className="idoc-sub">Name</span><span>{d.learner.name}</span></div>
            <div className="idoc-line"><span className="idoc-sub">Address</span><span>{d.learner.place}</span></div>
            <div className="idoc-line"><span className="idoc-sub">Phone / email</span><span>{[d.learner.phone, d.learner.email].filter(Boolean).join(' · ')}</span></div>
          </div>
          <div className="idoc-learner"><h2>LEARNER &amp; PROGRAMME</h2>
            <div className="idoc-grid">
              {cell('STUDENT NAME', d.learner.name)}{cell('ADMISSION ID', d.admission_ref)}
              <div className="idoc-span">{cell('PROGRAMME / COURSE', d.course)}</div>
              {cell('BATCH', d.batch)}{cell('FEE PERIOD', d.fee_period ? `${day(d.fee_period.from)}${d.fee_period.to !== d.fee_period.from ? ' – ' + day(d.fee_period.to) : ''}` : '')}
            </div>
          </div>
        </section>

        <section>
          <div className="idoc-sech"><h2>Fee breakdown</h2><span>All amounts in INR</span></div>
          <table className="idoc-table"><thead><tr><th>FEE PARTICULARS</th><th className="n">QTY</th><th className="n">RATE</th><th className="n">AMOUNT</th></tr></thead>
            <tbody>{d.lines.map((l: any, i: number) => <tr key={i}><td>{l.particular}</td><td className="n">{l.qty}</td><td className="n">{inr(l.rate)}</td><td className="n">{inr(l.amount)}</td></tr>)}
              {d.instalments.length > 1 && <tr className="idoc-soft"><td colSpan={4}>Payable in {d.instalments.length} instalments: {d.instalments.map((x: any) => `${day(x.due_on)} ${inr(x.amount)}`).join(' · ')}</td></tr>}</tbody></table>
        </section>

        <section className="idoc-bottom">
          <div className="idoc-left">
            <h3>Payment record</h3>
            <table className="idoc-pay"><thead><tr><th>Date</th><th>Method</th><th>Reference</th><th className="n">Amount</th></tr></thead>
              <tbody>{rows.length ? rows.map((p: any) => <tr key={p.receipt_no}><td>{day(p.received_on)}</td><td>{methods[p.method] || p.method}{p.clearance === 'pending' ? ' (cheque, awaiting clearance)' : ''}{p.clearance === 'bounced' ? ' (returned)' : ''}</td><td>{p.reference || p.receipt_no}</td><td className="n">{p.kind === 'refund' ? '−' : ''}{inr(p.amount)}</td></tr>) : <tr><td colSpan={4} className="idoc-none">No payment received yet.</td></tr>}</tbody></table>
            <p className="idoc-methods">Cash · UPI · Card · Bank transfer · Cheque · Online</p>
            <h3>NOTES &amp; PAYMENT TERMS</h3>
            <ol className="idoc-note idoc-terms">
              <li>Payments are recorded upon successful confirmation or settlement. Cheques are subject to realisation.</li>
              {d.balance > 0 && <li>Any outstanding balance is payable according to the agreed instalment schedule.</li>}
              <li>Please quote the invoice number when making payment or raising a billing query.</li>
              <li>Cancellation, batch transfer and refunds are governed by the Student Enrolment &amp; Fee Policy applicable to this enrolment, subject to law.{d.policy ? ` Policy version ${d.policy.version}: school.techadivas.com/school/policy.` : ''}</li>
            </ol>
            <p className="idoc-note">Billing support: {d.institute.phone || '7904490016'}{d.voided ? `. Cancelled: ${d.voided}.` : ''}</p>
            <h3>Invoice total in words</h3>
            <p className="idoc-note">{d.words}</p>
          </div>
          <div className="idoc-right">
            <dl className="idoc-sum">
              <div><dt>Subtotal</dt><dd>{inr(d.subtotal)}</dd></div>
              <div><dt>Discount</dt><dd>{d.discount ? '−' + inr(d.discount) : inr(0)}</dd></div>
              <div className="last"><dt>Tax{d.gst_percent ? ` (GST ${d.gst_percent}%)` : ', if applicable'}</dt><dd>{inr(d.tax)}</dd></div>
              <div className="strong"><dt>Invoice total</dt><dd>{inr(d.total)}</dd></div>
              <div><dt>Amount received</dt><dd>{inr(d.received)}</dd></div>
            </dl>
            <div className="idoc-balance"><span>BALANCE DUE</span><b>{inr(d.balance)}</b><small>INR</small></div>
            <div className="idoc-sign"><img src="/brand/invoice-signature.png" alt="Signature" /><b>{d.institute.signatory.name}</b><span>{d.institute.signatory.title}</span></div>
          </div>
        </section>

        <footer className="idoc-foot"><b>{d.institute.name}</b><span>{d.institute.city}  |  Ph: {d.institute.phone}</span></footer>
      </article>
    </main>
  );
}
