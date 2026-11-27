/** Navigation for the signed-in areas, by role. Pure data so it can be tested; hiding a link is never the access control (the server checks every request). */
import {CRM_URL} from './cutover';
export type NavLink = {href: string; label: string};
const learner: NavLink[] = [
  {href: '/learn/home', label: 'Dashboard'}, {href: '/learn/quiz', label: 'Quizzes'}, {href: '/learn/work', label: 'My work'}, {href:'/learn/gradebook',label:'Gradebook'}, {href: '/learn/attendance', label: 'Attendance'}, {href: '/learn/fees', label: 'My fees'}, {href: '/learn/certificates', label: 'Certificates'},
  {href: '/learn/interview', label: 'Mock interview'}, {href: '/learn/profile', label: 'My profile'},
];
const trainer: NavLink[] = [
  {href: '/trainer', label: 'My batches'}, {href: '/trainer/attendance', label: 'Attendance'}, {href: '/trainer/quizzes', label: 'Assessments'}, {href: '/trainer/work', label: 'Student work'}, {href:'/trainer/gradebook',label:'Gradebook'}, {href: '/trainer/announcements', label: 'Announcements'}, {href: '/admin/studio', label: 'Content studio'}, {href: '/admin/videos', label: 'Module videos'}, {href: '/admin/tutor-reports', label: 'Tutor reports'},
];
const academic: NavLink[] = [
  {href: '/admin/courses', label: 'Catalogue'}, {href: '/admin/batches', label: 'Batches'}, {href: '/admin/attendance', label: 'Attendance'}, {href:'/admin/assessments',label:'Assessments'}, {href: '/trainer/work', label: 'Student work'}, {href:'/admin/question-coverage',label:'Question coverage'}, {href:'/trainer/gradebook',label:'Gradebook'}, {href: '/trainer/announcements', label: 'Announcements'}, {href: '/admin/studio', label: 'Content studio'}, {href: '/admin/videos', label: 'Module videos'},
  {href: '/admin/certificates', label: 'Certificates'}, {href: '/admin/guardians', label: 'Guardians'}, {href: '/admin/tutor-reports', label: 'Tutor reports'}, {href: '/admin/recommendations', label: 'Recommendations'}, {href: '/admin/ai-usage', label: 'AI usage'}, {href: '/admin/ask-insights', label: 'Ask ADIVAS insights'}, {href: '/admin/fees', label: 'Fees'}, {href: '/admin/commercial', label: 'Commercial terms'},
];
const admin: NavLink[] = [
  {href: '/admin', label: 'Overview'}, {href: '/admin/leads', label: 'Leads'}, {href: '/admin/follow-up', label: 'Follow-up centre'}, {href: '/admin/admissions', label: 'Applications'}, {href: '/admin/batches', label: 'Batches'}, {href: '/admin/attendance', label: 'Attendance'}, {href: '/admin/certificates', label: 'Certificates'}, {href: '/admin/guardians', label: 'Guardians'},
  {href:'/admin/assessments',label:'Assessments'}, {href:'/admin/question-coverage',label:'Question coverage'}, {href:'/trainer/gradebook',label:'Gradebook'}, {href: '/admin/studio', label: 'Content studio'}, {href: '/admin/videos', label: 'Module videos'}, {href: '/admin/tutor-reports', label: 'Tutor reports'}, {href: '/admin/recommendations', label: 'Recommendations'}, {href: '/admin/bulk-accounts', label: 'Bulk accounts'}, {href: '/admin/ai-usage', label: 'AI usage'}, {href: '/admin/ask-insights', label: 'Ask ADIVAS insights'}, {href: '/admin/data-requests', label: 'Data requests'}, {href: '/admin/audit', label: 'Audit log'},
];
// Finance and admissions each get a home page built from the records they work with (lib/desk.ts).
// Company cash flow is a separate company-finance grant (finance_access), not a school role: the school Finance login sees school features only.
const finance: NavLink[] = [{href: '/admin/collections', label: 'Collections'}, {href: '/admin/invoices', label: 'Invoices'}, {href: '/admin/fees', label: 'Fees'}, {href: '/admin/commercial', label: 'Commercial terms'}, {href: '/admin/policies', label: 'Enrolment policy'}, {href: '/admin/cancellations', label: 'Cancellations'}];
// Managing director, directors and managers: read-only oversight pages.
const oversight: NavLink[] = [{href: '/admin', label: 'Overview'}, {href: '/admin/leads', label: 'Leads'}, {href: '/admin/follow-up', label: 'Follow-up centre'}, {href: '/admin/courses', label: 'Catalogue'}];
const counsellor: NavLink[] = [{href: '/admin/my-day', label: 'My day'}, {href: '/admin/leads', label: 'Leads'}, {href: '/admin/follow-up', label: 'Follow-up centre'}, {href: '/admin/admissions', label: 'Applications'}];
export const roleLabel: Record<string, string> = {
  learner: 'Learner', trainer: 'Trainer', parent: 'Parent', counsellor: 'Counsellor', finance_admin: 'Finance', academic_head: 'Academic head', md: 'Managing director', director: 'Director', manager: 'Manager',
  admin: 'Administrator', institute_admin: 'Administrator', super_admin: 'Super administrator',
};
/** Module videos are a release switch (lib/features.ts): their staff link is offered only when the server says the feature is on. The server refuses the address either way. */
export type NavExtra = {corporateQueries?: boolean; moduleVideos?: boolean; crmMoved?: boolean};
export function linksFor(role: string | null, extra: {moduleVideos?: boolean} = {}): NavLink[] {
  const all = roleLinks(role);
  return extra.moduleVideos ? all : all.filter(l => l.href !== '/admin/videos');
}
function roleLinks(role: string | null): NavLink[] {
  switch (role) {
    case 'learner': return learner;
    case 'trainer': return trainer;
    case 'academic_head': return academic;
    case 'admin': case 'institute_admin': return admin;
    // Fees are a finance matter: only Finance and the Super administrator see them
    case 'super_admin': { const i = admin.findIndex(l => l.href === '/admin/studio'); return [...admin.slice(0, i + 1), {href: '/admin/courses', label: 'Catalogue'}, ...finance, ...admin.slice(i + 1)]; }
    case 'finance_admin': return finance;
    case 'counsellor': return counsellor;
    case 'md': case 'director': case 'manager': return oversight;
    case 'parent': return [{href: '/parent', label: 'My children'}];
      default: return [];
  }
}
/** Where each role lands after signing in: the first page they actually use, never an empty overview. */
export const homeFor = (role: string | null) => role === 'learner' ? '/learn/home' : role === 'trainer' ? '/trainer' : role === 'parent' ? '/parent'
  : role === 'counsellor' ? '/admin/my-day' : role === 'finance_admin' ? '/admin/collections' : role === 'academic_head' ? '/admin/batches' : role ? '/admin' : '/learn';
export const workspaceName = (role: string | null) => role === 'learner' ? 'Learner workspace' : role === 'trainer' ? 'Trainer workspace' : role === 'parent' ? 'Parent workspace' : role ? 'Staff workspace' : 'Workspace';

/**
 * Where to send someone after they sign in: the page they were trying to reach, if it is a safe, same-site page their role may open.
 * Anything else (another site, a protocol-relative link, the sign-in page itself, a page for a different role) falls back to their own home.
 */
export function safeNext(next: unknown, role: string | null): string | null {
  if (typeof next !== 'string' || !role) return null;
  if (next.length > 200 || !next.startsWith('/') || next.startsWith('//') || /[\\\u0000-\u001F\u007F]/.test(next)) return null;
  const path = next.split(/[?#]/)[0].replace(/\/+$/, '') || '/';
  // Finance sign-in is a hand-off that starts on the finance site: after the school sign-in, continue it (the grant and MFA are re-checked there).
  if (/^\/api\/finance-login\?op=authorize&state=[a-f0-9]{64}$/.test(next) && role !== 'learner' && role !== 'parent') return next;
  if(path==='/finance'&&['finance_admin','super_admin'].includes(role))return next;
  const area = role === 'learner' ? ['/learn/home', '/learn/quiz', '/learn/work', '/learn/results', '/learn/gradebook', '/learn/announcements', '/learn/attendance', '/learn/fees', '/learn/certificates', '/learn/interview', '/learn/profile', '/learn/course/', '/notifications']
    : role === 'parent' ? ['/parent', '/notifications'] : ['/trainer', '/admin', '/notifications'];
  return area.some(p => (p.endsWith('/') ? path.startsWith(p) : path === p || path.startsWith(p + '/'))) ? next : null;
}
/** The sign-in address that brings the person back to `path` afterwards. */
export const signInHref = (path?: string | null) => (path && path !== '/learn' && path.startsWith('/') ? `/learn?next=${encodeURIComponent(path)}` : '/learn');

// ---- the staff sidebar: the same destinations as linksFor, grouped the way people think about the work -------------------------------------
export type StaffItem = {href: string; label: string; icon: string};
export type StaffGroup = {label: string; items: StaffItem[]};
const where: Record<string, {group: string; icon: string; label?: string}> = {
  '/admin': {group: 'Workspace', icon: 'home', label: 'Summary'}, '/trainer': {group: 'Workspace', icon: 'home', label: 'My batches'},
  '/admin/my-day': {group: 'Admissions', icon: 'home'}, '/admin/leads': {group: 'Admissions', icon: 'users'}, '/admin/follow-up': {group: 'Admissions', icon: 'clipboard'}, '/admin/admissions': {group: 'Admissions', icon: 'clipboard'},
  '/admin/batches': {group: 'Teaching', icon: 'calendar'}, '/admin/attendance': {group: 'Teaching', icon: 'check', label: 'Attendance'}, '/trainer/attendance': {group: 'Teaching', icon: 'check', label: 'Attendance'}, '/trainer/quizzes': {group: 'Teaching', icon: 'check'}, '/trainer/work': {group: 'Teaching', icon: 'clipboard', label: 'Student work'},
  '/admin/assessments':{group:'Teaching',icon:'clipboard'}, '/admin/question-coverage':{group:'Teaching',icon:'chart'}, '/trainer/gradebook':{group:'Records',icon:'check'},
  '/trainer/announcements': {group: 'Teaching', icon: 'megaphone'}, '/admin/questions': {group: 'Teaching', icon: 'help'}, '/admin/studio': {group: 'Teaching', icon: 'book'}, '/admin/videos': {group: 'Teaching', icon: 'video'},
  '/admin/certificates': {group: 'Records', icon: 'award'}, '/admin/guardians': {group: 'Records', icon: 'shield'},
  '/admin/tutor-reports': {group: 'Records', icon: 'message'}, '/admin/recommendations': {group: 'Records', icon: 'sparkles'},
  '/finance': {group:'Finance',icon:'wallet'}, '/admin/collections': {group: 'Finance', icon: 'chart'}, '/admin/invoices': {group: 'Finance', icon: 'file'}, '/admin/fees': {group: 'Finance', icon: 'wallet'}, '/admin/commercial': {group: 'Finance', icon: 'wallet'}, '/admin/policies': {group: 'Finance', icon: 'file'}, '/admin/cancellations': {group: 'Finance', icon: 'file'}, '/admin/courses': {group: 'Teaching', icon: 'book', label: 'Catalogue'},
  '/admin/bulk-accounts': {group: 'Administration', icon: 'users'}, '/admin/data-requests': {group: 'Administration', icon: 'lock'}, '/admin/audit': {group: 'Administration', icon: 'lock'}, '/admin/ai-usage': {group: 'Administration', icon: 'cpu'}, '/admin/ask-insights': {group: 'Administration', icon: 'sparkles'},
  '/admin/corporate-queries': {group: 'Administration', icon: 'mail'},
};
const panelTabs = (role: string): StaffItem[] => {
  const adminLevel = ['admin', 'institute_admin', 'super_admin'].includes(role);
  return [
    ...(adminLevel ? [{href: '/admin?tab=accounts', label: 'Accounts', icon: 'users'}, {href: '/admin?tab=assignments', label: 'Access assignments', icon: 'settings'}] : []),
    ...(adminLevel || role === 'trainer' ? [{href: '/admin?tab=reports', label: 'Private reports', icon: 'clipboard'}] : []),
    ...(adminLevel ? [{href: '/admin?tab=audit', label: 'Audit and enquiries', icon: 'scroll'}] : []),
  ];
};
const groupOf = (href: string) => href === CRM_URL ? 'Admissions' : (href.startsWith('/admin?tab=') ? (href.endsWith('content') ? 'Teaching' : 'Administration') : where[href]?.group ?? 'Workspace');
export function staffGroups(role: string | null, extra: NavExtra = {}): StaffGroup[] {
  if (!role || role === 'learner' || role === 'parent') return [];
  const items: StaffItem[] = [...linksFor(role, extra).map(l => extra.crmMoved && l.href === '/admin/follow-up' ? {href: CRM_URL, label: 'CRM (follow-ups)', icon: 'clipboard'} : {href: l.href, label: where[l.href]?.label ?? l.label, icon: where[l.href]?.icon ?? 'dot'}), ...panelTabs(role),
    ...(extra.corporateQueries && ['admin', 'institute_admin', 'super_admin'].includes(role) ? [{href: '/admin/corporate-queries', label: 'Corporate queries', icon: 'mail'}] : [])];
  const order = ['Workspace', 'Admissions', 'Teaching', 'Records', 'Finance', 'Administration'];
  return order.map(label => ({label, items: items.filter(i => groupOf(i.href) === label)})).filter(g => g.items.length);
}
/** Whether a sidebar item is the current page. Items that carry ?tab= match on the tab; the plain /admin item is active only without one. */
export function staffItemActive(href: string, path: string, tab: string | null) {
  const [p, q] = href.split('?'), want = q ? new URLSearchParams(q).get('tab') : null;
  if (want) return path === p && tab === want;
  if (p === '/admin') return path === '/admin' && !tab;
  if (p === '/trainer') return path === '/trainer' || path.startsWith('/trainer/batch/') || path.startsWith('/trainer/learner/');
  // the one Assessments item covers its three screens
  const assess = ['/admin/questions', '/admin/assessments', '/trainer/quizzes'];
  if (assess.includes(p)) return assess.some(a => path === a || path.startsWith(a + '/')) || (path === '/admin' && tab === 'content');
  return path === p || path.startsWith(p + '/');
}

// ---- every signed-in role gets the same frame; only the groups differ -----------------------------------------------------------------
export function learnerGroups(): StaffGroup[] {
  return [
    {label: 'Learn', items: [{href: '/learn/home', label: 'Dashboard', icon: 'home'}, {href: '/learn/quiz', label: 'Quizzes', icon: 'check'}, {href: '/learn/work', label: 'My work', icon: 'clipboard'}, {href: '/learn/gradebook', label: 'Grades', icon: 'chart'}, {href: '/learn/attendance', label: 'Attendance', icon: 'calendar'}, {href: '/learn/fees', label: 'My fees', icon: 'wallet'}]},
    {label: 'Grow', items: [{href: '/learn/certificates', label: 'Certificates', icon: 'award'}, {href: '/learn/interview', label: 'Mock interview', icon: 'message'}]},
    {label: 'Account', items: [{href: '/notifications', label: 'Notifications', icon: 'bell'}, {href: '/learn/profile', label: 'My profile', icon: 'user'}]},
  ];
}
export const parentGroups = (): StaffGroup[] => [{label: 'Family', items: [{href: '/parent', label: 'My children', icon: 'users'}, {href: '/notifications', label: 'Notifications', icon: 'bell'}]}];
export function workspaceGroups(role: string | null, extra: NavExtra = {}): StaffGroup[] {
  if (role === 'learner') return learnerGroups();
  if (role === 'parent') return parentGroups();
  return staffGroups(role, extra);
}

// ---- workspace search (Ctrl/Cmd+K) and breadcrumbs ----------------------------------------------------------------------------------
export type Entry = {label: string; href: string; hint: string};
const adminLevel = (role: string | null) => !!role && ['admin', 'institute_admin', 'super_admin'].includes(role);

/** Shortcuts to common jobs, offered in the workspace search next to every page the role can open. */
export function quickActions(role: string | null): Entry[] {
  const out: Entry[] = [];
  if (adminLevel(role)) out.push({label: 'Invite a person', href: '/admin?tab=accounts', hint: 'Shortcut'}, {label: 'Create a batch', href: '/admin/batches', hint: 'Shortcut'}, {label: 'Import questions', href: '/admin/questions', hint: 'Shortcut'}, {label: 'Download leads (CSV)', href: '/admin/leads', hint: 'Shortcut'});
  if (role === 'academic_head') out.push({label: 'Create a batch', href: '/admin/batches', hint: 'Shortcut'}, {label: 'Write or import questions', href: '/admin/questions', hint: 'Shortcut'});
  if (role === 'trainer') out.push({label: 'Post an announcement', href: '/trainer/announcements', hint: 'Shortcut'}, {label: 'Assign a quiz to a batch', href: '/trainer/quizzes', hint: 'Shortcut'});
  if (role === 'counsellor') out.push({label: 'Follow-ups due today', href: '/admin/leads', hint: 'Shortcut'});
  if (role === 'finance_admin') out.push({label: 'Propose a fee change', href: '/admin/fees', hint: 'Shortcut'});
  if (role === 'learner') out.push({label: 'Take a quiz', href: '/learn/quiz', hint: 'Shortcut'});
  return out;
}

/** Everything the search can open for this role: each sidebar page, then the shortcuts. */
export function paletteEntries(role: string | null, extra: NavExtra = {}): Entry[] {
  const pages = workspaceGroups(role, extra).flatMap(g => g.items.map(i => ({label: i.label, href: i.href, hint: g.label})));
  const seen = new Set(pages.map(p => p.label + p.href));
  return [...pages, ...quickActions(role).filter(a => !seen.has(a.label + a.href))];
}

/** Rank entries for a typed query: label starts with it, then label contains it, then every word appears in label or section. Empty query keeps the order. */
export function searchEntries(entries: Entry[], query: string): Entry[] {
  const q = query.trim().toLowerCase();
  if (!q) return entries;
  const words = q.split(/\s+/);
  const score = (e: Entry) => {
    const l = e.label.toLowerCase(), h = (e.label + ' ' + e.hint).toLowerCase();
    if (l.startsWith(q)) return 0; if (l.includes(q)) return 1; if (words.every(w => h.includes(w))) return 2; return -1;
  };
  return entries.map((e, i) => ({e, i, s: score(e)})).filter(x => x.s >= 0).sort((a, b) => a.s - b.s || a.i - b.i).map(x => x.e);
}

export type Crumb = {label: string; href?: string};
const nested: {prefix: string; parent: Crumb; label: string}[] = [
  {prefix: '/learn/course/', parent: {label: 'Dashboard', href: '/learn/home'}, label: 'Course'},
  {prefix: '/parent/child/', parent: {label: 'My children', href: '/parent'}, label: 'Progress'},
  {prefix: '/trainer/batch/', parent: {label: 'My batches', href: '/trainer'}, label: 'Batch'},
  {prefix: '/trainer/learner/', parent: {label: 'My batches', href: '/trainer'}, label: 'Learner'},
];
/** "Workspace › Section › Page" for the page being viewed. Home pages have no trail: the page title says where you are. */
export function breadcrumbsFor(role: string | null, path: string, tab: string | null, extra: NavExtra = {}): Crumb[] {
  if (!role) return [];
  const home = homeFor(role), root: Crumb = {label: workspaceName(role), href: home};
  const n = nested.find(x => path.startsWith(x.prefix));
  if (n) return [root, n.parent, {label: n.label}];
  for (const g of workspaceGroups(role, extra)) for (const i of g.items) {
    if (!staffItemActive(i.href, path, tab)) continue;
    if (i.href === home && path === home.split('?')[0]) return [];
    return [root, {label: g.label}, {label: i.label}];
  }
  return [];
}
