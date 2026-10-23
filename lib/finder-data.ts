import {publicCourses, levelLabel, durationLabel} from './taxonomy';
import {contentProvider} from './content-store';
import type {FinderCourse} from './path-finder';

/** One line for a course card: its outcome, cut at a word boundary. */
export const oneLine = (s: string, n = 110) => (s.length <= n ? s : s.slice(0, n).replace(/\s+\S*$/, '').replace(/[,;:]$/, '') + '…');

/** The public courses the finder chooses from, with one plain line each. Public data only: the same outcome line a course page shows. */
export async function finderCourses(): Promise<FinderCourse[]> {
  const provide = await contentProvider();
  return publicCourses.map(c => {
    const x = provide(c.id);
    return {id: c.id, title: c.title, level: c.level, weeks: c.weeks, outcome: oneLine(x?.oneLineOutcome || c.summary), tiers: [...new Set((x?.audiences ?? []).map(a => a.tier))],
      skills: (x?.modules ?? []).slice(0, 4).map(m => m.title), project: x?.projects?.[0]?.title};
  });
}

/** The courses the home page leads with: AI first, then full-stack and cloud engineering. */
export const START_HERE = ['python-full-stack-genai', 'java-full-stack-ai', 'generative-ai', 'data-science', 'ai-machine-learning', 'cloud-devops'] as const;
export async function startCards() {
  const all = await finderCourses();
  return START_HERE.map(id => all.find(c => c.id === id)).filter((c): c is FinderCourse => !!c).map(c => ({id: c.id, title: c.title, outcome: c.outcome, months: durationLabel(c.weeks), level: levelLabel(c.level), project: c.project}));
}
