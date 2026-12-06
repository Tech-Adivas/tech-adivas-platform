/** Pure schedule maths for invoices (whole rupees, dates in milliseconds). Kept free of the database so it can be tested on its own. */
const IST = 19_800_000, DAY = 86_400_000;

/** The first moment of an India-time day, from YYYY-MM-DD or a time in milliseconds. */
export function dayStart(v: unknown): number | null {
  if (typeof v === 'number' && Number.isFinite(v) && v > 0) return Math.floor((v + IST) / DAY) * DAY - IST;
  const m = typeof v === 'string' ? /^(\d{4})-(\d{2})-(\d{2})$/.exec(v.trim()) : null;
  if (!m) return null;
  const t = Date.UTC(+m[1], +m[2] - 1, +m[3]);
  return new Date(t).getUTCDate() === +m[3] && +m[1] >= 2020 ? t - IST : null;
}

export type PlanShape = {instalments: number; down_payment_percent?: number | null; interval_days?: number | null};
export type Instalment = {due_on: number; amount: number};

/**
 * With a down payment, the first instalment is that percentage of the total, due on the start day, and the rest is split equally every interval_days.
 * Without one, the total is split equally. Any rupees left over go on the last instalment, so the parts always add up to the total.
 */
export function buildSchedule(total: number, plan: PlanShape, startOn: number): Instalment[] {
  const n = Math.floor(plan.instalments), pct = plan.down_payment_percent ?? 0, step = (plan.interval_days ?? 30) * DAY;
  if (!Number.isInteger(total) || total < 1 || n < 1 || total < n) throw new RangeError('The amount is too small for this many instalments.');
  const out: Instalment[] = [];
  let rest = total, left = n;
  if (pct > 0 && n > 1) { const down = Math.min(total - (n - 1), Math.max(1, Math.round(total * pct / 100))); out.push({due_on: startOn, amount: down}); rest -= down; left -= 1; }
  const each = Math.floor(rest / left);
  for (let k = 0; k < left; k++) out.push({due_on: startOn + (out.length) * step, amount: k === left - 1 ? rest - each * (left - 1) : each});
  return out;
}

/** Checks a hand-written schedule: positive whole rupees, valid dates, in date order, adding up to the total. */
export function checkSchedule(total: number, items: unknown): Instalment[] {
  if (!Array.isArray(items) || items.length < 1 || items.length > 60) throw new RangeError('Give between 1 and 60 instalments.');
  const out = items.map(i => {
    const due = dayStart((i as any)?.dueOn ?? (i as any)?.due_on), amount = (i as any)?.amount;
    if (due === null || typeof amount !== 'number' || !Number.isInteger(amount) || amount < 1) throw new RangeError('Each instalment needs a date and a whole-rupee amount.');
    return {due_on: due, amount};
  });
  for (let k = 1; k < out.length; k++) if (out[k].due_on < out[k - 1].due_on) throw new RangeError('Put the instalments in date order.');
  if (out.reduce((a, i) => a + i.amount, 0) !== total) throw new RangeError('The instalments must add up to the amount to be collected.');
  return out;
}
