'use client';
import {Gate, useLoad} from '@/app/portal-kit';
import {PageHeader} from '@/app/ds';

const fmt = (n: number) => n.toLocaleString('en-IN');
export default function AiUsage() {
  const d = useLoad<any>('/api/ai'), u = d.data, pct = u ? Math.min(100, Math.round(100 * u.used / u.budget)) : 0;
  return (
    <main id="main" className="st">
      <PageHeader eyebrow="Administration" title="AI usage" />
      <p>Every call to the AI provider is recorded here: the question generator, the learner tutor and the mock interview. The monthly budget stops all AI use when it is reached.</p>
      <Gate state={d.state} error={d.error} who="staff">{u && <>
        <p role="status">{u.configured ? 'The AI provider is configured.' : 'The AI provider is not configured, so the AI features are switched off.'}</p>
        <section className="db-hero"><h2>{u.month}</h2>
          <div className="db-bar" role="img" aria-label={`${pct}% of the monthly token budget used`}><span style={{width: pct + '%'}} /></div>
          <p>{fmt(u.used)} of {fmt(u.budget)} tokens used ({pct}%).</p>
          {u.byFeature.length ? <div className="st-wrap"><table><thead><tr><th scope="col">Feature</th><th scope="col">Calls</th><th scope="col">Failed</th><th scope="col">Input tokens</th><th scope="col">Output tokens</th><th scope="col">Cost (US$)</th></tr></thead><tbody>
            {u.byFeature.map((f: any) => <tr key={f.feature}><td>{f.feature}</td><td>{f.calls}</td><td>{f.failed}</td><td>{fmt(f.inputTokens)}</td><td>{fmt(f.outputTokens)}</td><td>{u.pricesSet ? f.costUsd.toFixed(4) : '—'}</td></tr>)}</tbody></table></div> : <p>No AI calls this month.</p>}
          {!u.pricesSet && <p className="cc-note">Costs are not shown because the token prices have not been set (AI_PRICE_INPUT_PER_MTOK and AI_PRICE_OUTPUT_PER_MTOK). Tokens are counted from the provider's own responses.</p>}
        </section></>}</Gate>
    </main>
  );
}
