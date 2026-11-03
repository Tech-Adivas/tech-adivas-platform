import type {Db} from './db-types';

/**
 * Deny-by-default permission model. Every protected action calls require(); UI hiding is never relied on.
 * "admin" is the legacy institute-administrator role kept so existing accounts keep working.
 */
export type Role = 'super_admin' | 'institute_admin' | 'admin' | 'finance_admin' | 'academic_head' | 'md' | 'director' | 'manager' | 'trainer' | 'counsellor' | 'learner' | 'parent';
export const staffRoles: Role[] = ['super_admin', 'institute_admin', 'admin', 'finance_admin', 'academic_head', 'md', 'director', 'manager', 'trainer', 'counsellor'];
export const allRoles: Role[] = [...staffRoles, 'learner', 'parent'];

export type Permission =
  | 'fees.read' | 'fees.propose' | 'fees.approve' | 'fees.quote'
  | 'commercial.read' | 'commercial.propose' | 'commercial.approve'
  | 'invoices.read_all' | 'invoices.write'
  | 'leads.read_all' | 'leads.read_assigned' | 'leads.write' | 'leads.assign'
  | 'questions.write' | 'content.approve' | 'quizzes.manage' | 'quizzes.assign' | 'announcements.post' | 'grades.override' | 'analytics.read'
  | 'batches.manage' | 'attendance.mark' | 'assignments.manage' | 'assignments.review' | 'progress.read' | 'certificates.issue' | 'guardians.manage' | 'content.edit' | 'content.publish' | 'recommendations.manage'
  | 'courses.read' | 'courses.write'
  | 'videos.read' | 'videos.write' | 'videos.publish'
  | 'permissions.grant' | 'audit.read';

/** Permissions that can be granted to an individual user on top of their role (explicit, audited). */
export const grantable: Permission[] = ['fees.quote'];

const academic: Permission[] = ['questions.write', 'content.approve', 'quizzes.manage', 'quizzes.assign', 'announcements.post', 'grades.override', 'analytics.read', 'batches.manage', 'attendance.mark', 'assignments.manage', 'assignments.review', 'progress.read', 'certificates.issue', 'guardians.manage', 'content.edit', 'content.publish', 'recommendations.manage', 'videos.read', 'videos.write'];
/** Course content (studio versions) and question approval belong to the academic head, with the super administrator as fallback (decided 2026-10-20). Checked in lib/studio.ts and lib/quiz.ts. */
export const ACADEMIC_APPROVERS = ['academic_head', 'super_admin'];
export function requireAcademicApprover(actor: Actor | null) { if (!actor || !ACADEMIC_APPROVERS.includes(actor.role)) throw new Denied(403, 'Course content and questions are approved by the academic head.'); }
// Institute administrators can quote an approved fee to an enquirer, but fee records are for Finance, the Academic head and the Super administrator.
// Fee changes are maker-checker (decided 2026-10-23): Finance and the Academic head can each propose and each approve or reject the other's; the Super administrator can too.
// Nobody approves their own proposal (checked in lib/fees.ts and by a database constraint).
// Module videos (lib/video.ts): trainers (for their own courses) and academic roles attach and edit; only the academic head and super administrator publish, and never their own work.
// Payment methods, instalment plans, course terms and offers (lib/commercial.ts): the same maker-checker rule. Nothing is public until a second person approves it.
const COMMERCIAL: Permission[] = ['commercial.read', 'commercial.propose', 'commercial.approve'];
const admin: Permission[] = [...academic, 'fees.quote', 'leads.read_all', 'leads.write', 'leads.assign', 'permissions.grant', 'audit.read'];
const OVERSIGHT: Permission[] = ['analytics.read', 'progress.read', 'courses.read', 'leads.read_all'];
export const roleMatrix: Record<Role, Permission[]> = {
  super_admin: [...admin, 'videos.publish', 'courses.read', 'courses.write', 'fees.read', 'fees.propose', 'fees.approve', 'invoices.read_all', 'invoices.write', ...COMMERCIAL],
  institute_admin: admin,
  admin,
  finance_admin: ['fees.read', 'fees.propose', 'fees.approve', 'fees.quote', 'invoices.read_all', 'invoices.write', ...COMMERCIAL],
  academic_head: [...academic, 'videos.publish', 'courses.read', 'courses.write', 'fees.read', 'fees.propose', 'fees.approve', ...COMMERCIAL],
  // Managing director, directors and managers (added 2026-11-03) have read-only oversight: reports, progress, the catalogue and leads. They cannot edit, approve or see fees.
  md: OVERSIGHT, director: OVERSIGHT, manager: OVERSIGHT,
  // Trainers get these only for courses they are assigned to (checked in lib/quiz.ts).
  trainer: ['questions.write', 'quizzes.assign', 'announcements.post', 'grades.override', 'analytics.read', 'attendance.mark', 'assignments.manage', 'assignments.review', 'progress.read', 'content.edit', 'videos.read', 'videos.write'],   // trainers draft questions and edit content, assign approved quizzes to their own batches, and mark; they never author, approve or publish quizzes
  counsellor: ['leads.read_assigned', 'leads.write'],
  learner: [],
  parent: [],
};

export type Actor = {id: string; role: Role};

export class Denied extends Error {
  constructor(public status: 400 | 403 | 404 | 409 | 429 | 503 = 403, message = 'You do not have permission to do this.') { super(message); }
}

export async function can(db: Db, actor: Actor | null, permission: Permission): Promise<boolean> {
  if (!actor || !allRoles.includes(actor.role)) return false;
  if (roleMatrix[actor.role].includes(permission)) return true;
  if (!grantable.includes(permission)) return false;
  return !!await db.prepare('SELECT 1 AS ok FROM user_permissions WHERE user_id=? AND permission=?').bind(actor.id, permission).first();
}

export async function requirePermission(db: Db, actor: Actor | null, permission: Permission): Promise<Actor> {
  if (!actor) throw new Denied(403, 'Sign in to continue.');
  if (!await can(db, actor, permission)) throw new Denied(403);
  return actor;
}

/**
 * Appends to the audit log. `detail` records what changed (old and new values, counts, reasons) and must never hold passwords, tokens or
 * free-text personal messages. The database chains each row to the previous one by hash and refuses edits (migration 041; lib/audit-chain.ts).
 */
export async function audit(db: Db, actor: Actor | {id: string; role: string}, action: string, resource: string, detail: Record<string, unknown> = {}) {
  await db.prepare('INSERT INTO audit(id,actor,role,action,resource,created,detail) VALUES(?,?,?,?,?,?,?::jsonb)').bind(crypto.randomUUID(), actor.id, actor.role, action, resource, Date.now(), JSON.stringify(detail)).run();
}

/** Roles that hold full institute-administrator powers in the older (pre-RBAC) staff routes. */
export const isAdminRole = (role: string | undefined) => role === 'admin' || role === 'institute_admin' || role === 'super_admin';
