'use client';
import {Gate, useLoad} from '@/app/portal-kit';
import {PageHeader} from '@/app/ds';
import {FeeStatement} from '@/app/fee-statement';
import {PolicyRequests} from '@/app/policy-requests';

/** My fees: invoices, payment dates, receipts and the balance, for the signed-in learner. */
export default function MyFees() {
  const {data, state, error} = useLoad<any>('/api/fees?op=my-fees');
  return (
    <main id="main" className="st ds-page">
      <PageHeader eyebrow="Learning" title="My fees" subtitle="What has been billed, when each payment is due, and your receipts." />
      <Gate state={state} error={error}>{data && <><FeeStatement data={data} /><PolicyRequests invoices={data.invoices} /></>}</Gate>
    </main>
  );
}
