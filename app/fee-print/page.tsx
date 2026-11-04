'use client';
import {useEffect, useState} from 'react';

/* A plain page to print or save as PDF: an invoice, or one receipt. The learner, a linked parent or Finance staff can open it; everyone else is refused by the server. */
const money = (n: number) => '₹' + Number(n || 0).toLocaleString('en-IN');
const day = (ms: number) => new Date(ms).toLocaleDateString('en-IN', {timeZone: 'Asia/Kolkata', day: 'numeric', month: 'long', year: 'numeric'});
const methods: Record<string, string> = {upi: 'UPI', cash: 'Cash', card: 'Card', bank_transfer: 'Bank transfer', cheque: 'Cheque', other: 'Other'};

export default function FeePrint() {
  const [inv, setInv] = useState<any>(null), [err, setErr] = useState(''), [q] = useState(() => (typeof location === 'undefined' ? new URLSearchParams() : new URLSearchParams(location.search)));
  const id = q.get('id') || '', receipt = q.get('receipt') || '', child = q.get('child') || '';
  useEffect(() => {
    (async () => {
      try {
        const own = await fetch('/api/fees?op=invoice&id=' + encodeURIComponent(id), {cache: 'no-store'});
        if (own.ok) { setInv((await own.json()).invoice); return; }
        if (child) { const r = await fetch('/api/parent?op=fees&id=' + encodeURIComponent(child), {cache: 'no-store'}); if (r.ok) { const j = await r.json(); const x = j.invoices.find((v: any) => v.id === id); if (x) { setInv({...x, learner: '', payments: x.payments}); return; } } }
        const mine = await fetch('/api/fees?op=my-fees', {cache: 'no-store'});
        if (mine.ok) { const j = await mine.json(); const x = j.invoices.find((v: any) => v.id === id); if (x) { setInv({...x, learner: ''}); return; } }
        setErr('We could not find that, or you may not open it. Please sign in.');
      } catch { setErr('Something went wrong. Please try again.'); }
    })();
  }, [id, child]);
  if (err) return <main id="main" style={{padding: 24}}><p role="alert">{err}</p></main>;
  if (!inv) return <main id="main" style={{padding: 24}}><p role="status">Loading…</p></main>;
  const pay = receipt ? inv.payments.find((p: any) => p.receipt_no === receipt) : null;
  if (receipt && !pay) return <main id="main" style={{padding: 24}}><p role="alert">Receipt not found.</p></main>;
  const taxed = inv.gst_percent > 0, balanceAfter = pay ? Math.max(0, inv.amount - inv.payments.filter((p: any) => p.kind === 'payment' && p.received_on <= pay.received_on).reduce((a: number, p: any) => a + p.amount, 0)) : inv.balance;
  return (
    <main id="main" style={{maxWidth: 760, margin: '0 auto', padding: 24, color: '#111', background: '#fff', fontSize: 15}}>
      <style>{'@media print{.noprint{display:none!important}body{background:#fff}}table{width:100%;border-collapse:collapse}th,td{text-align:left;padding:6px 8px;border-bottom:1px solid #ddd}td.n,th.n{text-align:right}'}</style>
      <p className="noprint" style={{textAlign: 'right'}}><button type="button" onClick={() => window.print()}>Print or save as PDF</button></p>
      <header style={{display: 'flex', justifyContent: 'space-between', borderBottom: '2px solid #111', paddingBottom: 8}}>
        <div><h1 style={{margin: 0, fontSize: 22}}>Tech Adivas · ADIVAS School</h1>{inv.institute?.gstin ? <p style={{margin: '4px 0 0'}}>GSTIN {inv.institute.gstin}</p> : null}</div>
        <div style={{textAlign: 'right'}}><h2 style={{margin: 0, fontSize: 20}}>{pay ? (pay.kind === 'refund' ? 'Refund receipt' : 'Payment receipt') : taxed ? 'Tax invoice' : 'Invoice'}</h2><p style={{margin: '4px 0 0'}}>{pay ? pay.receipt_no : inv.invoice_no}</p></div>
      </header>
      <section style={{margin: '14px 0'}}>
        {inv.learner ? <p style={{margin: 0}}><b>{inv.learner}</b></p> : null}
        <p style={{margin: 0}}>{inv.title || inv.course} · Invoice {inv.invoice_no} dated {day(inv.created)}</p>
        {pay && <p style={{margin: '4px 0 0'}}>{pay.kind === 'refund' ? 'Refunded' : 'Received'} on {day(pay.received_on)} by {methods[pay.method] || pay.method}</p>}
      </section>
      {pay ? <table><tbody><tr><td>{pay.kind === 'refund' ? 'Amount refunded' : 'Amount received'}</td><td className="n"><b>{money(pay.amount)}</b></td></tr><tr><td>Invoice total</td><td className="n">{money(inv.amount)}</td></tr><tr><td>Balance still to pay after this receipt</td><td className="n">{money(balanceAfter)}</td></tr></tbody></table>
        : <>
          <table><tbody>
            <tr><td>{inv.title || inv.course}{inv.list_amount !== inv.amount ? ' (after concessions)' : ''}</td><td className="n">{money(taxed ? inv.base_amount : inv.amount)}</td></tr>
            {taxed && <><tr><td>GST @ {inv.gst_percent}%</td><td className="n">{money(inv.gst_amount)}</td></tr></>}
            <tr><td><b>Total</b></td><td className="n"><b>{money(inv.amount)}</b></td></tr>
            <tr><td>Received so far</td><td className="n">{money(inv.paid)}</td></tr><tr><td><b>Balance to pay</b></td><td className="n"><b>{money(inv.balance)}</b></td></tr></tbody></table>
          {inv.instalments?.length > 0 && <><h3>Payment schedule</h3><table><thead><tr><th>#</th><th>Due</th><th className="n">Amount</th><th className="n">Paid</th></tr></thead><tbody>{inv.instalments.map((x: any) => <tr key={x.seq}><td>{x.seq}</td><td>{day(x.due_on)}</td><td className="n">{money(x.amount)}</td><td className="n">{money(x.paid)}</td></tr>)}</tbody></table></>}
        </>}
      <p style={{marginTop: 24, fontSize: 13, color: '#555'}}>This is a computer-generated document.</p>
    </main>
  );
}
