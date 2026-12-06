import type {Db} from '@tech-adivas-tass/platform-kit/lib/db-types';
import {Denied} from '@tech-adivas-tass/platform-kit/lib/rbac';
import type {TutorProvider, TutorRequest} from './tutor';

/**
 * Every call to the AI provider is recorded (who, which feature, tokens) and counted against a monthly budget, so AI cost is visible and
 * capped. Token counts come from the provider's own response when it gives them; a cost figure appears only when the institute has set the
 * prices (AI_PRICE_INPUT_PER_MTOK and AI_PRICE_OUTPUT_PER_MTOK, US dollars per million tokens), otherwise it is left empty rather than guessed.
 */
export const monthlyTokenBudget = () => { const n = Number(process.env.AI_MONTHLY_TOKEN_BUDGET); return Number.isFinite(n) && n > 0 ? Math.floor(n) : 3_000_000; };
export const monthStart = (now: number) => { const d = new Date(now + 19_800_000); return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1) - 19_800_000; };
export const costMicro = (input: number, output: number) => {
  const pi = Number(process.env.AI_PRICE_INPUT_PER_MTOK), po = Number(process.env.AI_PRICE_OUTPUT_PER_MTOK);
  return Number.isFinite(pi) && Number.isFinite(po) && pi >= 0 && po >= 0 && (pi || po) ? Math.round(input * pi + output * po) : null;   // micro-dollars: tokens x ($/M) = micro-dollars
};

export async function usedThisMonth(db: Db, now = Date.now()) {
  const r = await db.prepare('SELECT COALESCE(sum(input_tokens+output_tokens),0)::bigint AS n FROM ai_usage WHERE created>=?').bind(monthStart(now)).first<{n: number}>();
  return Number(r?.n ?? 0);
}

/** Wraps a provider: refuses once the month's budget is spent, and records every call (including failures). */
export function metered(db: Db, userId: string | null, feature: string, provider: TutorProvider | null, now = Date.now()): TutorProvider | null {
  if (!provider) return null;
  return async (r: TutorRequest) => {
    if (await usedThisMonth(db, now) >= monthlyTokenBudget()) throw new Denied(429, 'The institute\'s AI budget for this month has been used. It resets next month; ask an administrator if you need it sooner.');
    let usage: {input: number; output: number; model: string} = {input: 0, output: 0, model: ''}, ok = 1;
    try { return await provider({...r, onUsage: u => { usage = u; }}); }
    catch (e) { ok = 0; throw e; }
    finally {
      try { await db.prepare('INSERT INTO ai_usage(id,user_id,feature,model,input_tokens,output_tokens,cost_micro_usd,ok,created) VALUES(?,?,?,?,?,?,?,?,?)').bind(crypto.randomUUID(), userId, feature, usage.model, usage.input, usage.output, costMicro(usage.input, usage.output), ok, now).run(); } catch { /* a recording problem must not break the learner's request */ }
    }
  };
}

export async function usageSummary(db: Db, now = Date.now()) {
  const from = monthStart(now);
  const byFeature = (await db.prepare('SELECT feature,count(*)::int AS calls,COALESCE(sum(input_tokens),0)::bigint AS input,COALESCE(sum(output_tokens),0)::bigint AS output,COALESCE(sum(cost_micro_usd),0)::bigint AS cost,COALESCE(sum(1-ok),0)::int AS failed FROM ai_usage WHERE created>=? GROUP BY feature ORDER BY feature').bind(from).all<any>()).results;
  const used = byFeature.reduce((n, r) => n + Number(r.input) + Number(r.output), 0);
  return {month: new Date(from + 19_800_000).toISOString().slice(0, 7), budget: monthlyTokenBudget(), used, byFeature: byFeature.map(r => ({feature: r.feature, calls: r.calls, failed: r.failed, inputTokens: Number(r.input), outputTokens: Number(r.output), costUsd: Number(r.cost) / 1e6})),
    pricesSet: costMicro(1, 1) !== null};
}

import {can, type Actor} from '@tech-adivas-tass/platform-kit/lib/rbac';
/** For administrators: this month's AI calls and tokens by feature against the budget. */
export async function usageReport(db: Db, actor: Actor | null) {
  if (!actor) throw new Denied(403, 'Sign in to continue.');
  if (!await can(db, actor, 'audit.read') && !await can(db, actor, 'content.approve')) throw new Denied(403, 'You do not have permission to view AI usage.');
  return usageSummary(db);
}
