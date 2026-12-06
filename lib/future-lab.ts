/**
 * Logic and data of the ADIVAS Future Lab on the public homepage: four small, honest demonstrations that run entirely in the browser.
 * Nothing here calls an AI service or any server. Every demonstration is labelled as a prepared or simulated example on screen.
 * Kept free of React so the behaviour can be unit-tested.
 */

// ---- Python: a prepared example ------------------------------------------------------------------------------------------------------
export const GST_RATES = [5, 12, 18, 28] as const;
export type PythonResult = {ok: true; output: string; code: string} | {ok: false; error: string};
/** Python prints a float with one decimal at least (1180.0) and an integer-valued rounded float the same way. */
export const pyFloat = (n: number) => (Number.isInteger(n) ? n.toFixed(1) : String(n));
export function parsePrices(text: string): {ok: true; prices: number[]} | {ok: false; error: string} {
  const parts = text.split(/[,\s]+/).filter(Boolean);
  if (!parts.length) return {ok: false, error: 'Enter at least one price, for example 250, 450, 300.'};
  if (parts.length > 12) return {ok: false, error: 'Use up to 12 prices.'};
  const prices = parts.map(Number);
  if (prices.some(p => !Number.isFinite(p) || p < 0 || p > 1_000_000)) return {ok: false, error: 'Prices must be numbers from 0 to 1,000,000.'};
  return {ok: true, prices};
}
/** The same arithmetic as the displayed Python: round(sum(prices) * (1 + gst), 2). */
export function runPython(pricesText: string, gstPercent: number): PythonResult {
  const p = parsePrices(pricesText);
  if (!p.ok) return p;
  if (!(GST_RATES as readonly number[]).includes(gstPercent)) return {ok: false, error: 'Choose one of the listed GST rates.'};
  const gst = gstPercent / 100, total = Math.round(p.prices.reduce((a, b) => a + b, 0) * (1 + gst) * 100) / 100;
  const code = `def total(prices, gst=${gst}):\n    return round(sum(prices) * (1 + gst), 2)\n\nprint(total([${p.prices.join(', ')}], ${gst}))`;
  return {ok: true, output: pyFloat(total), code};
}

// ---- Data: a small sample dashboard -------------------------------------------------------------------------------------------------
/** Sample numbers (thousands of rupees) for illustration only. They describe no real business. */
export const SAMPLE = {months: ['October', 'November', 'December'], branches: ['Chennai', 'Coimbatore', 'Madurai'], sales: [[62, 48, 35], [71, 52, 40], [88, 63, 47]]} as const;
export type DataView = {total: number; best: string; bestValue: number; changePct: number | null; rows: {branch: string; value: number; shown: boolean}[]};
export function dataView(month: number, shown: boolean[] = [true, true, true]): DataView {
  const cur = SAMPLE.sales[month], prev = month > 0 ? SAMPLE.sales[month - 1] : null;
  const rows = SAMPLE.branches.map((branch, i) => ({branch, value: cur[i], shown: !!shown[i]}));
  const on = rows.filter(r => r.shown), total = on.reduce((a, r) => a + r.value, 0);
  const best = [...on].sort((a, b) => b.value - a.value)[0];
  const prevTotal = prev ? SAMPLE.branches.reduce((a, _, i) => a + (shown[i] ? prev[i] : 0), 0) : 0;
  return {total, best: best?.branch ?? 'None selected', bestValue: best?.value ?? 0, changePct: prev && prevTotal > 0 ? Math.round((total - prevTotal) / prevTotal * 1000) / 10 : null, rows};
}

// ---- Workflow: a simulated enquiry workflow -----------------------------------------------------------------------------------------
export type StepState = 'done' | 'stopped' | 'skipped';
export function runWorkflow(hasPhone: boolean): {steps: {label: string; state: StepState; detail: string}[]; outcome: string} {
  const steps: {label: string; state: StepState; detail: string}[] = [
    {label: 'Enquiry arrives from the website form', state: 'done', detail: 'The form was submitted with a name, a course interest and consent.'},
    {label: 'Details are checked', state: hasPhone ? 'done' : 'stopped', detail: hasPhone ? 'A phone number is present and looks valid.' : 'No phone number: the workflow stops here and asks the visitor to add one.'},
    {label: 'Enquiry is saved', state: hasPhone ? 'done' : 'skipped', detail: hasPhone ? 'Saved with the source of the enquiry.' : 'Nothing is saved until the details are complete.'},
    {label: 'A counsellor is notified', state: hasPhone ? 'done' : 'skipped', detail: hasPhone ? 'The assigned counsellor gets a short notification.' : 'No notification is sent.'},
    {label: 'A follow-up date is set', state: hasPhone ? 'done' : 'skipped', detail: hasPhone ? 'The follow-up is set for the next working day.' : 'No follow-up is created.'},
  ];
  return {steps, outcome: hasPhone ? 'The enquiry reached a counsellor with a follow-up date.' : 'The visitor is asked to correct the phone number before anything else happens.'};
}

// ---- AI prompt check: verify an AI-style answer against the data ---------------------------------------------------------------------
export const AI_PROMPT = 'Using the table, summarise December sales by branch and say how November compares.';
export type Claim = {id: string; text: string; evaluate: () => {holds: boolean; evidence: string}};
const dec = SAMPLE.sales[2], nov = SAMPLE.sales[1];
export const AI_CLAIMS: Claim[] = [
  {id: 'top', text: 'Chennai had the highest sales in December.', evaluate: () => ({holds: dec[0] === Math.max(...dec), evidence: `December: Chennai ${dec[0]}, Coimbatore ${dec[1]}, Madurai ${dec[2]} (thousand rupees).`})},
  {id: 'total', text: 'Total December sales were 198 thousand rupees.', evaluate: () => { const t = dec.reduce((a, b) => a + b, 0); return {holds: t === 198, evidence: `${dec.join(' + ')} = ${t}.`}; }},
  {id: 'madurai', text: 'Madurai sales grew by 25% from November to December.', evaluate: () => { const g = Math.round((dec[2] - nov[2]) / nov[2] * 1000) / 10; return {holds: g === 25, evidence: `(${dec[2]} - ${nov[2]}) / ${nov[2]} = ${g}%, not 25%.`}; }},
  {id: 'every', text: 'Every branch sold more in December than in November.', evaluate: () => ({holds: dec.every((v, i) => v > nov[i]), evidence: SAMPLE.branches.map((b, i) => `${b} ${nov[i]} to ${dec[i]}`).join('; ') + '.'})},
];
export const AI_ANSWER_INTRO = 'December was strong. Four statements from the AI-style answer follow; check each one against the table.';
