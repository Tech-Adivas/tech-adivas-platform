import data from './programmes.data.json';

/** Planned programmes for the next school catalogue. Staged for review: no fees, no alignment claims, status is always "Planned". */
export type Programme = {tagline?: string; lede?: string; modules?: string[]; graduates?: string[]; code: string; slug: string; title: string; tier: number; tierName: string; audience: string; roles: string; duration: string; hours: string; stack: string; compute: string; cap: string; capstone: string; weeks: {week: number; module: string; concepts: string; lab: string; deliverable: string; sessions?: {n: number; type: string; topic: string; target: string; practical: string; evidence: string}[]}[]; hardware?: string; assessment?: {rows: string[][]; scoring: string; passRule: string; gates: string[]; gatesNote: string; individual: string; reassessment: string}; included?: {intro: string; rows: string[][]; notes: string[]}; intro?: string; outcomes?: string[]; fee?: number};
export const programmes = data as Programme[];
/** First cohort: only this programme is public. The others stay in the data file, off every list, and their pages answer not-found. */
export const featured = new Set(['FS-MSE-AI']);
export const unlisted = new Set(programmes.filter(p => !featured.has(p.code)).map(p => p.code));
export const listedProgrammes = programmes.filter(p => !unlisted.has(p.code));
/** Only listed programmes can be opened by their address; a hidden programme answers not-found. */
export const programmeBySlug = (slug: string) => listedProgrammes.find(p => p.slug === slug);
export const tierNames = [...new Map(listedProgrammes.map(p => [p.tier, p.tierName])).entries()].sort((a, b) => a[0] - b[0]);
/** "6 weeks · 48 h (20 I / 28 L): …" becomes "48 hours: 20 instruction, 28 guided lab". */
export function hoursLabel(s: string) {
  const c = s.match(/(\d+) h \((\d+) C \/ (\d+) ([SP])\)/);
  if (c) return `${c[1]} hours: ${c[2]} in class, ${c[3]} ${c[4] === 'P' ? 'independent practice' : 'self-investigation'}`;
  const m = s.match(/(\d+) h \((\d+) I \/ (\d+) L\)/);
  return m ? `${m[1]} hours: ${m[2]} instruction, ${m[3]} guided lab` : s;
}

/** "16" becomes "Up to 16 learners"; "24 in teams of 3–4" becomes "Up to 24 learners, in teams of 3–4". An unknown shape is shown as given. */
export function capLabel(cap: string) {
  if (/^\d+$/.test(cap)) return `Up to ${cap} learners`;
  const m = cap.match(/^(\d+) (.+)$/);
  return m ? `Up to ${m[1]} learners, ${m[2]}` : cap;
}

/** Planned programmes that cover ground a live course already covers. Each says how it differs, in its own terms only, and names the live course by its catalogue id. */
export const overlaps: Record<string, {courseId: string; difference: string}> = {
  'FS-JAVA-AI': {courseId: 'java-full-stack-ai', difference: 'This planned programme goes deeper into enterprise Java: Spring Boot 3, Spring AI, Kafka events, pgvector search and fault-injection drills, and ends in a capstone you present and defend.'},
  'FS-PY-AI': {courseId: 'python-full-stack-genai', difference: 'This planned programme focuses on asynchronous Python back ends: FastAPI, Redis and Celery queues, token streaming and microservices, and ends in a capstone you present and defend.'},
  'AML-DI': {courseId: 'data-science', difference: 'This planned programme is written for Classes 9 to 12 and beginners: NumPy, Pandas, scikit-learn and a Streamlit app, built on data you collect yourself.'},
  'FS-MSE-AI': {courseId: 'python-full-stack-genai', difference: 'This programme is about the whole software lifecycle rather than one stack: discovering the customer problem, drafting and checking requirements with AI help, Figma-to-code, tests and CI/CD, a staged release and handover, and it ends in an individual defence.'},
  'PAISE': {courseId: 'generative-ai', difference: 'This planned programme is about production AI systems: asynchronous Python, tool servers, local model serving, graph retrieval, agents and privacy guardrails, and ends in a capstone you present and defend.'},
};
