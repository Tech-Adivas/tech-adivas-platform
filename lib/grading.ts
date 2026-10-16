/**
 * Pure grading functions. Marks are integers. Partial credit:
 *  - mcq: all or nothing.
 *  - multi: (correct picks - wrong picks) / number of correct options, never below zero, floored to whole marks.
 *  - sequence / match: share of items in the right position or pairing, floored to whole marks.
 * Responses refer to ORIGINAL option indexes (the service maps the learner's shuffled positions back first).
 */
export type GradeInput = {type: 'mcq' | 'multi' | 'sequence' | 'match'; marks: number; itemCount: number; answer?: number | number[]};
export type Graded = {earned: number; correct: boolean};

const ints = (r: unknown): number[] | null => (Array.isArray(r) && r.every(x => Number.isInteger(x)) ? (r as number[]) : null);

export function gradeQuestion(q: GradeInput, response: unknown): Graded {
  const none = {earned: 0, correct: false};
  if (response === undefined || response === null) return none;
  switch (q.type) {
    case 'mcq': {
      const ok = Number.isInteger(response) && response === q.answer;
      return {earned: ok ? q.marks : 0, correct: ok};
    }
    case 'multi': {
      const r = ints(response), key = q.answer as number[];
      if (!r || !key?.length) return none;
      const picked = new Set(r), good = key.filter(k => picked.has(k)).length, bad = [...picked].filter(p => !key.includes(p)).length;
      const earned = Math.floor(q.marks * Math.max(0, good - bad) / key.length);
      return {earned, correct: good === key.length && bad === 0};
    }
    case 'sequence': {
      const r = ints(response);
      if (!r || r.length !== q.itemCount) return none;
      const right = r.filter((v, i) => v === i).length;
      return {earned: Math.floor(q.marks * right / q.itemCount), correct: right === q.itemCount};
    }
    case 'match': {
      const r = ints(response);
      if (!r || r.length !== q.itemCount) return none;
      const right = r.filter((v, i) => v === i).length;
      return {earned: Math.floor(q.marks * right / q.itemCount), correct: right === q.itemCount};
    }
  }
}

/** Deterministic Fisher-Yates driven by a string seed (attempt id), so a served paper can be reproduced for audit. */
export function seededOrder(n: number, seed: string): number[] {
  let h = 1779033703 ^ seed.length;
  for (let i = 0; i < seed.length; i++) { h = Math.imul(h ^ seed.charCodeAt(i), 3432918353); h = (h << 13) | (h >>> 19); }
  const next = () => { h = Math.imul(h ^ (h >>> 16), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); return ((h ^= h >>> 16) >>> 0) / 4294967296; };
  const a = Array.from({length: n}, (_, i) => i);
  for (let i = n - 1; i > 0; i--) { const j = Math.floor(next() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
