import {certificationGradeRows} from './gradebook';
import type {Db} from '@tech-adivas-tass/platform-kit/lib/db-types';
import type {CertificationPolicy} from './course-content';

/**
 * Weighted certification for courses whose content carries a `certification` policy (for example Data Analytics & Power BI).
 * Scores are the trainer-reviewed scores (0-100) of the course's coded assignments; only work a reviewer ACCEPTED counts, and the best accepted attempt is used.
 * A component's score is the average of its items (missing work counts as 0); the overall score is the weighted sum. Mandatory components and gates can never be
 * overridden: a learner who has not completed them cannot be issued a certificate, whatever the reason given.
 */
export type PolicyCheck = {name: string; ok: boolean; detail: string; blocking: true};
export type ComponentScore = {id: string; label: string; weight: number; score: number; complete: boolean; items: {code: string; title: string; score: number | null; accepted: boolean}[]};
export type PolicyResult = {checks: PolicyCheck[]; overall: number; components: ComponentScore[]};

const round1 = (n: number) => Math.round(n * 10) / 10;

export async function evaluatePolicy(db: Db, studentId: string, courseId: string, policy: CertificationPolicy): Promise<PolicyResult> {
  const rows = await certificationGradeRows(db,studentId,courseId);
  const title = new Map<string, string>(), best = new Map<string, number>();
  for (const r of rows) { title.set(r.code, r.title); if (r.status === 'accepted' && typeof r.score === 'number') best.set(r.code, Math.max(best.get(r.code) ?? -1, Number(r.score))); }
  const components: ComponentScore[] = policy.components.map(c => {
    const items = c.items.map(code => ({code, title: title.get(code) ?? code, score: best.has(code) ? best.get(code)! : null, accepted: best.has(code)}));
    const score = items.reduce((a, i) => a + (i.score ?? 0), 0) / items.length;
    return {id: c.id, label: c.label, weight: c.weight, score: round1(score), complete: items.every(i => i.accepted), items};
  });
  const overall = round1(components.reduce((a, c) => a + c.score * c.weight, 0) / 100);
  const checks: PolicyCheck[] = [];
  for (const c of policy.components) {
    const comp = components.find(x => x.id === c.id)!;
    if (!c.mandatory) continue;
    const missing = comp.items.filter(i => !i.accepted).map(i => i.title);
    checks.push({name: `${c.label}${c.trainerApproval ? ' (trainer-approved)' : ''}`, ok: comp.complete, detail: comp.complete ? 'Submitted and accepted by a reviewer' : `Not yet accepted: ${missing.join('; ')}`, blocking: true});
  }
  for (const g of policy.gates) {
    const sc = best.get(g.code);
    checks.push({name: `${g.label}: at least ${g.percent}%`, ok: sc !== undefined && sc >= g.percent, detail: sc === undefined ? 'Not yet assessed' : `${sc}%`, blocking: true});
  }
  checks.push({name: `Weighted overall score at least ${policy.overallPercent}%`, ok: overall >= policy.overallPercent, detail: `${overall}% (${components.map(c => `${c.label} ${c.score}% × ${c.weight}%`).join(', ')})`, blocking: true});
  return {checks, overall, components};
}
