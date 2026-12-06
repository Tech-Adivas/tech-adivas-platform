'use client';
import {Card, Chip, Empty} from '@/app/ds';

/* A learner's fees as the learner or a parent sees them: what was billed, the schedule, receipts and what is left. Read only. */
const money = (n: number) => '₹' + Number(n || 0).toLocaleString('en-IN');
const day = (ms: number) => new Date(ms).toLocaleDateString('en-IN', {timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short', year: 'numeric'});
const methods: Record<string, string> = {upi: 'UPI', cash: 'Cash', card: 'Card', bank_transfer: 'Bank transfer', cheque: 'Cheque', other: 'Other'};
const startOfToday = () => Math.floor((Date.now() + 19_800_000) / 86_400_000) * 86_400_000 - 19_800_000;

export function FeeStatement({data, printFor}: {data: any; printFor?: string}) {
  const today = startOfToday(), t = data.totals;
  if (!data.invoices.length) return <Empty title="No fees yet" text="When the institute raises an invoice for you, it appears here with its payment dates and receipts. Questions about a fee? Ask the front desk or use the contact page." action={<a className="ds-btn" href="/school/contact">Contact the institute</a>} />;
  return (<>
    <div className="ds-stats" style={{marginBottom: 16}}>
      <div className="ds-stat"><span>Billed</span><strong>{money(t.billed)}</strong></div>
      <div className="ds-stat"><span>Paid (after refunds)</span><strong>{money(t.paid)}</strong></div>
      <div className="ds-stat"><span>Still to pay</span><strong>{money(t.balance)}</strong></div>
    </div>
    {data.invoices.map((i: any) => <Card key={i.id} title={`${i.course} · ${i.invoice_no}`} className="ds-mb" action={<a className="ds-link" href={`/fee-print?id=${encodeURIComponent(i.id)}${printFor ? '&child=' + encodeURIComponent(printFor) : ''}`} target="_blank" rel="noopener">Print or save as PDF</a>}>
      <p>Raised {day(i.created)} · <Chip tone={i.status === 'paid' ? 'ok' : i.status === 'cancelled' ? 'neutral' : 'warn'}>{i.status === 'due' && i.paid > 0 ? 'part paid' : i.status}</Chip>{' '}
        <b>{money(i.amount)}</b>{i.gst_percent > 0 ? ` (includes GST ${i.gst_percent}%: ${money(i.gst_amount)})` : ''}{i.list_amount !== i.amount ? ` · fee was ${money(i.list_amount)}` : ''} · paid {money(i.paid - i.refunded)} · <b>to pay {money(i.balance)}</b></p>
      <div className="st-wrap"><table><thead><tr><th scope="col">#</th><th scope="col">Due</th><th scope="col">Amount</th><th scope="col">Paid</th><th scope="col">Status</th></tr></thead>
        <tbody>{i.instalments.map((x: any) => <tr key={x.seq}><td>{x.seq}</td><td>{day(x.due_on)}</td><td>{money(x.amount)}</td><td>{money(x.paid)}</td><td><Chip tone={x.balance === 0 ? 'ok' : x.due_on < today ? 'danger' : 'warn'}>{x.balance === 0 ? 'paid' : x.due_on < today ? 'overdue' : x.paid > 0 ? 'part paid' : 'upcoming'}</Chip></td></tr>)}</tbody></table></div>
      {i.payments.length > 0 && <><h3 style={{marginTop: 12}}>Receipts</h3><div className="st-wrap"><table><thead><tr><th scope="col">Date</th><th scope="col">Receipt</th><th scope="col">How</th><th scope="col">Amount</th><th scope="col" /></tr></thead>
        <tbody>{i.payments.map((p: any) => <tr key={p.receipt_no}><td>{day(p.received_on)}</td><td>{p.receipt_no}</td><td>{methods[p.method] || p.method}{p.clearance === 'pending' ? ' · awaiting clearance' : ''}{p.clearance === 'bounced' ? ' · returned by the bank' : ''}</td><td>{p.kind === 'refund' ? '−' : ''}{money(p.amount)}</td>
          <td><a className="ds-link" href={`/fee-print?id=${encodeURIComponent(i.id)}&receipt=${encodeURIComponent(p.receipt_no)}${printFor ? '&child=' + encodeURIComponent(printFor) : ''}`} target="_blank" rel="noopener">Print</a></td></tr>)}</tbody></table></div></>}
    </Card>)}
    <p className="dk-note">Questions about a payment? Please contact the office with the receipt number.</p>
  </>);
}
