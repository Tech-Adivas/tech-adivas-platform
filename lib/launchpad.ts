import type {Db} from './db-types';
import {Denied, type Actor} from './rbac';

/**
 * The Career Launchpad: one prioritised checklist that joins the career features a learner already has (verified skills, approved work, resume, soft skills,
 * mock interviews, placement support, applications). It reports FACTS from the learner's own records and the next action for each; it never scores
 * "employability" and never promises an outcome. Skills count only when a trainer verified them; opening a lesson counts for nothing here.
 */
export type StageStatus = 'todo' | 'started' | 'done' | 'na';
export type Stage = {id: string; title: string; why: string; status: StageStatus; facts: string[]; href: string; cta: string};
export const SOFT_SKILLS_COURSE = 'soft-skills-career-development';

const num = async (db: Db, sql: string, ...args: unknown[]) => Number((await db.prepare(sql).bind(...args).first<{n: number}>())?.n ?? 0);

export async function launchpad(db: Db, actor: Actor | null) {
  if (!actor) throw new Denied(403, 'Sign in to continue.');
  if (actor.role !== 'learner') throw new Denied(403, 'This is a learner view.');
  const id = actor.id, me = await db.prepare('SELECT audience FROM students WHERE id=?').bind(id).first<{audience: string}>(), school = me?.audience === 'school';
  const competencies = await num(db, 'SELECT count(*)::int AS n FROM competency_records WHERE student_id=?', id);
  const accepted = await num(db, "SELECT count(*)::int AS n FROM assignment_submissions WHERE student_id=? AND status='accepted'", id);
  const capstones = await num(db, "SELECT count(*)::int AS n FROM assignment_submissions s JOIN assignments a ON a.id=s.assignment_id WHERE s.student_id=? AND s.status='accepted' AND a.component='capstone'", id);
  const recent = (await db.prepare("SELECT a.title,s.score FROM assignment_submissions s JOIN assignments a ON a.id=s.assignment_id WHERE s.student_id=? AND s.status='accepted' ORDER BY s.reviewed_at DESC NULLS LAST LIMIT 3").bind(id).all<{title: string; score: number | null}>()).results;
  const resume = await db.prepare('SELECT data FROM resumes WHERE student_id=?').bind(id).first<{data: string}>();
  const resumeFilled = !!resume && (() => { try { const d = JSON.parse(resume.data); return !!(d.headline || d.summary || (d.education?.length) || (d.experience?.length) || (d.skills?.length)); } catch { return false; } })();
  const shares = await num(db, 'SELECT count(*)::int AS n FROM passport_shares WHERE user_id=? AND revoked_at IS NULL AND expires>?', id, Date.now());
  const soft = await db.prepare("SELECT 1 AS ok FROM enrolments WHERE student_id=? AND course_id=? AND active=1").bind(id, SOFT_SKILLS_COURSE).first();
  const softDone = soft ? await num(db, "SELECT count(*)::int AS n FROM progress WHERE student_id=? AND lesson_id LIKE ?", id, `wk:${SOFT_SKILLS_COURSE}:%`) : 0;
  const interviews = await num(db, "SELECT count(*)::int AS n FROM interview_sessions WHERE user_id=? AND status='complete'", id);
  const profile = await db.prepare('SELECT opted_in FROM placement_profiles WHERE user_id=?').bind(id).first<{opted_in: number}>();
  const applications = await num(db, "SELECT count(*)::int AS n FROM job_applications WHERE user_id=? AND status<>'withdrawn'", id);
  const stages: Stage[] = [
    {id: 'skills', title: 'Show skills your trainer has verified', why: 'Employers and counsellors trust skills a trainer has checked, not lessons you have opened.', status: competencies ? 'done' : accepted ? 'started' : 'todo',
      facts: [`${competencies} trainer-verified skill${competencies === 1 ? '' : 's'}`, `${accepted} accepted piece${accepted === 1 ? '' : 's'} of work`], href: '/learn/passport', cta: 'Open your Skill Passport'},
    {id: 'portfolio', title: 'Build work you can show', why: 'Describe your projects and practical work in your resume.', status: capstones ? 'done' : accepted ? 'started' : 'todo',
      facts: recent.length ? recent.map(r => `${r.title}${r.score !== null ? ` (${r.score}/100)` : ''}`) : ['Nothing accepted yet'], href: '/learn/resume', cta: 'Add projects to your resume'},
    {id: 'resume', title: 'Write your resume', why: 'Your verified skills and certificates are added automatically; you write the rest.', status: resumeFilled ? 'done' : 'todo', facts: [resumeFilled ? 'Resume started' : 'No resume yet'], href: '/learn/resume', cta: resumeFilled ? 'Edit your resume' : 'Start your resume'},
    {id: 'share', title: 'Choose what to share (optional)', why: 'You decide which verified achievements to show, for how long, and you can stop at any time.', status: shares ? 'done' : 'todo', facts: [shares ? `${shares} active share link${shares === 1 ? '' : 's'}` : 'Nothing shared'], href: '/learn/passport', cta: 'Manage sharing'},
    {id: 'soft', title: 'Soft skills and communication', why: 'Teamwork and communication are assessed activities, not just reading.', status: soft ? (softDone ? 'started' : 'todo') : 'na', facts: [soft ? `${softDone} week${softDone === 1 ? '' : 's'} completed` : 'You are not enrolled in the soft skills course yet'], href: soft ? '/learn/course/' + SOFT_SKILLS_COURSE : '/school/courses/' + SOFT_SKILLS_COURSE, cta: soft ? 'Open the course' : 'See the course'},
    {id: 'interview', title: 'Practise interviews', why: 'Practice and feedback build confidence. A practice result is not a measure of how an employer will judge you.', status: school ? 'na' : interviews ? 'done' : 'todo', facts: [school ? 'For college and professional learners' : `${interviews} completed practice interview${interviews === 1 ? '' : 's'}`], href: '/learn/interview', cta: 'Open mock interviews'},
    {id: 'placement', title: 'Placement support (optional)', why: 'Opt in to see openings staff have checked and apply. We cannot promise a job; you can stop at any time.', status: school ? 'na' : profile?.opted_in ? 'done' : 'todo', facts: [school ? 'For college and professional learners' : profile?.opted_in ? 'Placement support is on' : 'Not switched on'], href: '/learn/placements', cta: profile?.opted_in ? 'See openings' : 'Learn more'},
    {id: 'applications', title: 'Your applications', why: 'Track where each application stands.', status: school ? 'na' : applications ? 'started' : 'todo', facts: [school ? 'For college and professional learners' : `${applications} application${applications === 1 ? '' : 's'}`], href: '/learn/placements', cta: 'Open placements'},
  ];
  const open = stages.find(s => s.status === 'todo' || s.status === 'started') ?? null;
  return {stages, next: open ? {id: open.id, title: open.title, href: open.href, cta: open.cta} : null};
}
