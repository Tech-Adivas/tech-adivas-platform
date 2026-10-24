import {roleMatrix, type Permission, type Role} from './rbac';

/** One plain-English phrase per permission. The roles screen is generated from roleMatrix through this table, so it cannot drift; tests/admin-platform-fixes.test.mjs checks every permission has a phrase. */
export const permissionPhrase: Record<Permission, string> = {
  'videos.read': 'see the module videos of their courses', 'videos.write': 'attach, edit, order and retire module videos (trainers for their own courses) and send them for review', 'videos.publish': 'review and publish module videos made by someone else',
  'courses.read': 'see the course registry', 'courses.write': 'create, edit, switch on or off and delete courses in the registry',
  'fees.read': 'see the fee schedule', 'fees.propose': 'propose fee changes', 'fees.approve': 'approve or reject fee proposals', 'fees.quote': 'quote approved fees to enquirers',
  'commercial.read': 'see payment methods, instalment plans, course terms and offers', 'commercial.propose': 'write and propose payment methods, instalment plans, course terms and offers', 'commercial.approve': 'approve what someone else proposed in commercial terms',
  'invoices.read_all': 'see all invoices', 'invoices.write': 'raise invoices, record payments and refunds, cancel unpaid invoices',
  'leads.read_all': 'see every lead', 'leads.read_assigned': 'see leads assigned to them', 'leads.write': 'follow up leads and record counselling notes', 'leads.assign': 'assign leads to counsellors',
  'questions.write': 'draft questions', 'content.approve': 'approve content and questions', 'quizzes.manage': 'author and publish quizzes', 'quizzes.assign': 'assign approved quizzes to batches', 'announcements.post': 'post announcements', 'grades.override': 'override grades', 'analytics.read': 'view analytics',
  'batches.manage': 'manage batches', 'attendance.mark': 'mark attendance', 'assignments.manage': 'set assignments', 'assignments.review': 'review assignments and give feedback', 'progress.read': 'see learner progress', 'certificates.issue': 'issue certificates', 'guardians.manage': 'manage guardian links',
  'content.edit': 'edit course content', 'content.publish': 'publish course content', 'placement.manage': 'manage placements', 'recommendations.manage': 'manage recommendations',
  'permissions.grant': 'grant individual permissions', 'audit.read': 'read the audit log',
};
const NAMES: Record<Role, [string, string]> = {
  super_admin: ['Super administrator', 'Whole institute'], institute_admin: ['Institute administrator', 'Whole institute'],
  admin: ['Legacy administrator (same powers as institute administrator, may manage administrator accounts)', 'Whole institute'],
  finance_admin: ['Finance administrator', 'Fees and invoices'], academic_head: ['Academic head', 'Programmes and assessments'], trainer: ['Trainer', 'Assigned courses only'], counsellor: ['Counsellor', 'Assigned leads only'],
  learner: ['Learner', 'Own learning'], parent: ['Parent', 'A linked child'], recruiter: ['Recruiter', 'Own employer’s openings and applicants'],
};
const STATIC: Partial<Record<Role, string>> = {
  learner: 'Courses, assignments, quizzes and results once released',
  parent: 'Attendance, progress, released results and trainer feedback; cannot see submitted work',
  recruiter: 'See applicants to their own openings and move them to shortlisted, interview, offered or rejected',
};
/** Roles in the order shown: staff roles as listed in roleMatrix, then people who are not staff. */
export function roleDescriptions() {
  return (Object.keys(roleMatrix) as Role[]).map(r => ({role: NAMES[r][0], scope: NAMES[r][1], does: STATIC[r] ?? (roleMatrix[r].map(p => permissionPhrase[p]).join('; ') || 'No institute permissions')}));
}
